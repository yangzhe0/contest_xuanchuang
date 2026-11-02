from pathlib import Path
import hashlib, json

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / '整理记录/归档文件清单.json').read_text(encoding='utf-8'))
for entry in manifest['files']:
    file = root / entry['path']
    if not file.is_file():
        raise RuntimeError('Missing archived file: ' + entry['path'])
    if hashlib.sha256(file.read_bytes()).hexdigest() != entry['sha256']:
        raise RuntimeError('Archived file changed: ' + entry['path'])
print('PASS: ' + str(len(manifest['files'])) + ' archived files match the manifest.')
