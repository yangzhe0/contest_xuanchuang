"""Small adapter around DeepTutor's CLI and native material/Skill APIs."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import requests

ROOT = Path(__file__).resolve().parents[2]
HOME = Path(os.environ.get('XCS_DEEPTUTOR_HOME', ROOT.parent / '.runtime' / 'deeptutor')).resolve()
BASE = 'http://127.0.0.1:8001'
FRONT = 'http://127.0.0.1:3782'
CLI = Path(sys.executable).with_name('deeptutor.exe' if os.name == 'nt' else 'deeptutor')
STATE = HOME / 'integration.json'


def cli(*args, env=None):
    result = subprocess.run([str(CLI), *args, '--home', str(HOME)], env=env,
                            capture_output=True, text=True, encoding='utf-8', errors='replace')
    if result.returncode:
        # Upstream configuration output may contain credentials. Do not echo it.
        raise RuntimeError(f'DeepTutor {args[0]} failed (exit {result.returncode}); inspect local logs.')


def configure():
    values = {}
    for line in (ROOT / '.env.local').read_text(encoding='utf-8-sig').splitlines():
        if line.strip() and not line.lstrip().startswith('#') and '=' in line:
            key, value = line.split('=', 1)
            values[key.strip()] = value.strip().strip('"\'')
    for key in ('BUDDY_API_BASE', 'BUDDY_API_KEY', 'BUDDY_MODEL'):
        if not values.get(key):
            raise RuntimeError(f'.env.local missing {key}')
    HOME.mkdir(parents=True, exist_ok=True)
    cli('init', '--non-interactive')
    setup = {'llm': {'provider': 'custom', 'model': values['BUDDY_MODEL'],
                    'base_url': values['BUDDY_API_BASE'], 'api_key_env': 'XCS_DEEPTUTOR_SETUP_KEY',
                    'api_format': 'openai_chat'},
             'system': {'backend_port': 8001, 'frontend_port': 3782}}
    path = HOME / 'setup.json'
    path.write_text(json.dumps(setup), encoding='utf-8')
    env = dict(os.environ, XCS_DEEPTUTOR_SETUP_KEY=values['BUDDY_API_KEY'], PYTHONUTF8='1')
    cli('config', 'apply', str(path), env=env)
    print('Model configuration applied locally. No credentials printed.')


def request(method, route, workspace=None, **kwargs):
    headers = {'x-deeptutor-workspace': workspace} if workspace else {}
    response = requests.request(method, BASE + route, headers=headers, timeout=60, **kwargs)
    response.raise_for_status()
    return response.json()


def prepare():
    state = json.loads(STATE.read_text(encoding='utf-8')) if STATE.exists() else {}
    instructions = ('用中文陪学生学习《传染病学》乙肝血清学，使用course-buddy Skill。'
                    '先读当前材料并回应当前疑问，解释简洁，按需看图与自测。'
                    '引用Markdown小节标题，不把section编号称为PDF页码。'
                    '材料阅读与对话可用时，不为学习请求检查安装或讨论未配置的可选功能。\n\n'
                    '结构观察入口为http://localhost:4182/observe/hepatitis/，需由演示者另行启动npm run dev；'
                    '确认能访问后再引导使用，不假装已收到其中的作答。\n\n'
                    + (ROOT / 'examples/hepatitis/teaching.md').read_text(encoding='utf-8'))
    if not state.get('workspaceId'):
        workspace = request('POST', '/api/settings/workspace/registrations', json={
            'name': '传染病学 · 乙肝血清学',
            'instructions': instructions,
            'resources': {'skills': None, 'mcp': [], 'knowledge_bases': []}})['workspace']
        state['workspaceId'] = workspace['workspace_id']
        STATE.write_text(json.dumps(state), encoding='utf-8')
    ws = state['workspaceId']
    registrations = request('GET', '/api/settings/workspace/registrations')
    course_workspace = next(w for w in registrations['workspaces'] if w['workspace_id'] == ws)
    course_root = Path(course_workspace['path']).resolve()
    if not course_root.is_relative_to(HOME):
        raise RuntimeError('Course destination is outside this runtime home')
    activity_folder = course_root / 'outputs' / 'course-buddy'
    activity_folder.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / 'examples/hepatitis/structure.html', activity_folder / 'structure.html')
    request('PATCH', '/api/settings/workspace/registrations/' + ws,
            json={'instructions': instructions,
                  'resources': {'skills': ['course-buddy'], 'mcp': [], 'knowledge_bases': []}})
    source = ROOT / 'skills' / 'course-buddy'
    content = (source / 'SKILL.md').read_text(encoding='utf-8')
    description = next(line.split(':', 1)[1].strip() for line in content.splitlines()
                       if line.startswith('description:'))
    existing = requests.get(BASE + '/api/skills/course-buddy', timeout=30)
    if existing.status_code == 404:
        request('POST', '/api/skills/create', json={'name': 'course-buddy', 'description': description, 'content': content})
    else:
        existing.raise_for_status()
        request('PUT', '/api/skills/course-buddy', json={'content': content, 'description': description})
    registrations = request('GET', '/api/settings/workspace/registrations')
    system = next(w for w in registrations['workspaces'] if w['kind'] == 'system')
    # The API owns Skills in the account's system workspace, not the course folder.
    target = Path(system['path']).resolve() / 'skills' / 'course-buddy'
    if not target.is_relative_to(HOME):
        raise RuntimeError('Skill destination is outside this runtime home')
    target.mkdir(parents=True, exist_ok=True)
    for name in ('references', 'scripts', 'assets'):
        if (source / name).exists():
            shutil.copytree(source / name, target / name, dirs_exist_ok=True)
    shutil.copyfile(source / 'LICENSE', target / 'LICENSE')
    if not state.get('materialId'):
        with (ROOT / 'examples/hepatitis/material.md').open('rb') as material:
            result = request('POST', '/api/reading/materials', ws,
                             files={'file': ('乙肝血清学.md', material, 'text/markdown')})
        state['materialId'] = result['material_id']
        STATE.write_text(json.dumps(state), encoding='utf-8')
    if not state.get('collectionId'):
        result = request('POST', '/api/reading/workspaces', ws, json={
            'title': '乙肝血清学 · 从疑问开始', 'description': '单章学习演示',
            'material_ids': [state['materialId']]})
        state['collectionId'] = result['workspace']['workspace_id']
        STATE.write_text(json.dumps(state), encoding='utf-8')
    request('PUT', '/api/settings/ui', json={'language': 'zh', 'response_language': 'zh'})
    print(f"{FRONT}/learning/reading/{state['collectionId']}?dt_workspace={ws}")
    print('Existing conversations and answers preserved. Uploaded source MD is not replaced automatically.')


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('action', choices=['configure', 'start', 'stop', 'prepare'])
action = parser.parse_args().action
if action == 'configure':
    configure()
elif action == 'prepare':
    prepare()
else:
    cli(action, *(['--detach', '--no-browser'] if action == 'start' else []))
    print(FRONT if action == 'start' else 'DeepTutor stopped.')
