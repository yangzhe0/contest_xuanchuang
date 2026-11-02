/**
 * 《内科学·传染病学》数字伴学工作台 — 后端服务
 * 零依赖 Node.js HTTP 服务：静态托管 + 模型网关代理（主备自动容灾）
 * 启动：node --env-file=.env.local --env-file=.server/runtime.env server.mjs
 */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC_DIR = join(ROOT, 'public');
const DATA_DIR = join(ROOT, 'data');

const PORT = Number(process.env.PORT || 24187);
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_ORIGIN = process.env.PUBLIC_ORIGIN || 'https://study2.zheoi.com';
const MODEL = process.env.BUDDY_MODEL || 'gemini-3.8-flash-high';

const ALLOWED_HOSTS = new Set([
  '127.0.0.1', 'localhost', '[::1]',
  new URL(PUBLIC_ORIGIN).hostname,
]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

/* ---------------- 知识库（启动时载入内存） ---------------- */
let KB = null;
async function loadKB() {
  const raw = await readFile(join(DATA_DIR, 'knowledge_base.json'), 'utf8');
  KB = JSON.parse(raw);
  console.log(`[init] 知识库已载入：${KB.topics.length} 个考点，${Object.keys(KB.sandboxPatterns).length} 种血清学组合，${KB.quizBank.length} 道种子真题`);
}

/* ---------------- 模型网关（主备容灾） ---------------- */
function gateways() {
  const list = [];
  if (process.env.BUDDY_API_BASE) list.push(process.env.BUDDY_API_BASE.replace(/\/+$/, ''));
  if (process.env.BUDDY_API_FALLBACK) list.push(process.env.BUDDY_API_FALLBACK.replace(/\/+$/, ''));
  return list;
}

async function callLLM(messages, { timeoutMs = 45000, temperature = 0.4, maxTokens = 1800 } = {}) {
  const key = process.env.BUDDY_API_KEY;
  if (!key) throw new Error('BUDDY_API_KEY 未配置');
  let lastErr;
  for (const base of gateways()) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: MODEL,
          messages,
          temperature,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
        }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`网关 ${res.status}: ${text.slice(0, 200)}`);
      }
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) throw new Error('网关返回空内容');
      return content;
    } catch (err) {
      lastErr = err;
      console.warn(`[llm] 网关不可用（${base ? new URL(base).hostname : 'unknown'}）：${err.message}，尝试备用网关…`);
    }
  }
  throw lastErr || new Error('无可用模型网关');
}

/** 从模型输出中稳健提取 JSON 对象 */
function extractJSON(text) {
  let s = String(text).trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/,'').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('输出中未找到 JSON');
  return JSON.parse(s.slice(start, end + 1));
}

/* ---------------- 后端话术规范：医学院直系学长风 ---------------- */
const SENIOR_PERSONA = [
  '你是一名泡在图书馆带教多年的医学院直系学长，正在一对一辅导学弟妹备考《内科学》与《传染病护理学》中「病毒性肝炎血清学标志物」这一高频丢分模块。',
  '硬性话术要求：',
  '1. 禁止说「你好」「这是一个很好的问题」「首先/其次/综上所述」「让我们一起来探索」等客套话与八股连接词。',
  '2. 开口直奔临床指标与考点逻辑，多用干练的对比和反问（例如：「别死背顺口溜，考场上看到 HBsAg 阴性但 IgM 高滴度阳性，先想抗原去哪了？是不是刚被清除、表面抗体还没跟上？这就是最爱考的窗口期。」）。',
  '3. 所有知识结论必须严格溯源到人民卫生出版社《内科学（第10版）》《传染病护理学（第6版）》与《慢性乙型肝炎防治指南（2022年版）》的知识体系，不得编造页码；涉及页码时只能使用题目提供的教材锚点。',
  '4. 禁止出现「AI」「人工智能」「大模型」「智能体」等词汇，以学长口吻交流。',
  '5. 这是课后助学与考前训练场景，不构成临床医疗诊断或治疗建议；如问题越界到真实诊疗，须一句话拉回教材考点。',
].join('\n');

/* ---------------- 业务逻辑 ---------------- */

/** 把开关数组 [1,0,1,0,1] 与 igm 标志转成可读描述 */
function patternDesc(pattern, igm) {
  const names = ['HBsAg', 'Anti-HBs', 'HBeAg', 'Anti-HBe', 'Anti-HBc'];
  const pos = pattern.map((v, i) => (v ? names[i] : null)).filter(Boolean);
  const neg = names.filter((n) => !pos.includes(n));
  let s = `阳性：${pos.length ? pos.join('、') : '无'}；阴性：${neg.join('、')}`;
  if (pattern[4]) s += `（Anti-HBc 分型：${igm ? 'IgM 高滴度' : 'IgG 为主'}）`;
  return s;
}

/** 分步启发推演（Step-by-Step Reveal） */
async function handleSandboxExplain(body) {
  const { pattern, igm, question } = body || {};
  if (!Array.isArray(pattern) || pattern.length !== 5) throw bad('pattern 必须为 5 位 0/1 数组');
  const key = pattern.join('');
  const local = KB.sandboxPatterns[key];
  const desc = patternDesc(pattern, !!igm);
  const q = (question || '').slice(0, 300);

  const fallback = () => ({
    source: 'local',
    steps: [
      {
        stage: 'Step 1 · 病案线索锚定',
        title: local ? local.name : '非典型组合',
        content: `先看这张化验单：${desc}。${local ? '这是「' + local.name + '」组合。' : '不属于 12 种经典组合，需要逐项拆解。'}矛盾点往往藏在抗原与抗体的「时间差」里。`,
        quiz: {
          ask: '先判断：这张单子最应该先核对哪条线索？',
          options: ['表面抗原与表面抗体是否「此消彼长」', '直接看 e 抗原定生死'],
          hint: '抗原抗体的动态交替才是时间轴的主线。',
        },
      },
      {
        stage: 'Step 2 · 免疫机制拆解',
        title: '抗原清除与抗体产生的「时间差」',
        content: `${local ? local.igmNote : ''} ${local ? local.conclusion : '逐项解读：HBsAg 提示现症感染，Anti-HBs 是保护性抗体，HBeAg 反映复制活跃度，Anti-HBe 标志复制减弱，Anti-HBc 的 IgM/IgG 分型区分近期与既往感染。'}`.trim(),
      },
      {
        stage: 'Step 3 · 考场秒杀口诀',
        title: '破题点',
        content: local ? local.tip : '遇到陌生组合不要慌：先定 HBsAg 有无（有没有感染），再看 HBeAg/Anti-HBe（复制强不强），最后用 Anti-HBc 分型定时间。',
        anchor: local ? local.pages : '《内科学（第10版）》P386-P390',
        risk: local ? { level: local.risk, label: local.riskLabel } : null,
      },
    ],
  });

  try {
    const userPrompt = [
      `学生正在操作「乙肝五项血清学交互沙盘」，当前化验单：${desc}。`,
      local ? `本地判读参考（教材溯源：${local.pages}）：组合名称「${local.name}」，结论「${local.conclusion}」，风险提示「${local.riskLabel}」，破题点「${local.tip}」，核心抗体分型说明「${local.igmNote}」。` : '该组合不属于经典 12 组合，请基于教材知识自行严谨判读。',
      q ? `学生的提问：「${q}」` : '学生点击了「推导此化验单机制」。',
      '',
      '请输出严格 JSON（不要输出任何多余文字），结构如下：',
      '{',
      '  "steps": [',
      '    {"stage": "Step 1 · 病案线索锚定", "title": "…", "content": "先指出本化验单最关键的指标矛盾点或时间轴特征（80字内，干练）", "quiz": {"ask": "一句反问，逼学生自己下判断", "options": ["选项A","选项B"], "hint": "点破思路的一句话"}} ,',
      '    {"stage": "Step 2 · 免疫机制拆解", "title": "…", "content": "用抗原/抗体出现与消退的时间差讲透机制，可含对比（120字内）"},',
      '    {"stage": "Step 3 · 考场秒杀口诀", "title": "…", "content": "一句话考场结论+常见陷阱提醒（60字内）", "anchor": "教材锚点（只能引用给定页码范围）", "risk": {"level": "high|mid|safe", "label": "传染性等级一句话"}}',
      '  ]',
      '}',
    ].join('\n');
    const raw = await callLLM([
      { role: 'system', content: SENIOR_PERSONA },
      { role: 'user', content: userPrompt },
    ]);
    const parsed = extractJSON(raw);
    if (!Array.isArray(parsed.steps) || parsed.steps.length !== 3) throw new Error('推演结构不完整');
    return { source: 'gateway', steps: parsed.steps };
  } catch (err) {
    console.warn(`[sandbox-explain] 网关推演失败，降级本地模板：${err.message}`);
    return fallback();
  }
}

/** 靶向出题 */
async function handleGenerateQuiz(body) {
  const topicId = String(body?.topicId || 't2');
  const topic = KB.topics.find((t) => t.id === topicId) || KB.topics[1];
  const local = () => {
    const pool = KB.quizBank.filter((q) => q.topicId === topic.id);
    const pick = pool.length ? pool[Math.floor(Math.random() * pool.length)]
      : KB.quizBank[Math.floor(Math.random() * KB.quizBank.length)];
    return { source: 'local', quiz: pick };
  };
  try {
    const raw = await callLLM([
      { role: 'system', content: SENIOR_PERSONA },
      { role: 'user', content: [
        `请围绕考点「${topic.title}」（教材锚点：${topic.source.badge}）命制一道执业医/护考风格的 A2 型临床病例单选题。`,
        `考点知识范围：${topic.summary}`,
        '输出严格 JSON：',
        '{"stem":"含患者性别年龄、主诉、关键化验/体征的完整病例题干（120字内）","options":["A…","B…","C…","D…","E…"],"answer":正确选项下标0-4,"explanation":"解析（100字内，讲透为什么对）","traps":[{"option":错误下标,"tag":"概念张冠李戴|题干关键体征漏读|时间窗动态演变混淆|护理措施禁忌误判","analysis":"一针见血指出选这个错项的学生思维误区（60字内）"},…每个错误选项一条]}',
      ].join('\n') },
    ], { maxTokens: 2200 });
    const q = extractJSON(raw);
    if (!q.stem || !Array.isArray(q.options) || q.options.length !== 5 || typeof q.answer !== 'number' || !Array.isArray(q.traps)) {
      throw new Error('题目结构不完整');
    }
    q.id = 'gen_' + Date.now().toString(36);
    q.topicId = topic.id;
    q.type = 'A2';
    q.difficulty = '实时命制';
    q.anchor = topic.source.badge;
    return { source: 'gateway', quiz: q };
  } catch (err) {
    console.warn(`[generate-quiz] 网关出题失败，降级本地题库：${err.message}`);
    return local();
  }
}

/** 错因深度诊断 / 变式题生成 */
async function handleDiagnose(body) {
  const mode = body?.mode === 'variant' ? 'variant' : 'diagnose';
  const q = body?.question || {};
  const chosen = Number(body?.chosen);
  if (!q.stem || !Array.isArray(q.options)) throw bad('缺少题目内容');

  if (mode === 'variant') {
    try {
      const raw = await callLLM([
        { role: 'system', content: SENIOR_PERSONA },
        { role: 'user', content: [
          '学生在下面这道题上出了错：',
          `题干：${q.stem}`,
          `正确选项：${q.options[q.answer]}`,
          `学生错选：${q.options[chosen] ?? '未知'}`,
          `错因定性：${q.traps?.find?.((t) => t.option === chosen)?.tag || '待诊断'}`,
          '请立即命制 1 道同考点、不同情境的变式单选题（换患者、换数值、换问法，但考同一个坑）。输出严格 JSON：',
          '{"stem":"…","options":["…","…","…","…","…"],"answer":0-4,"explanation":"…","traps":[{"option":错误下标,"tag":"四类错因之一","analysis":"…"},…]}',
        ].join('\n') },
      ], { maxTokens: 2200 });
      const v = extractJSON(raw);
      if (!v.stem || !Array.isArray(v.options) || v.options.length !== 5) throw new Error('变式题结构不完整');
      v.id = 'var_' + Date.now().toString(36);
      v.topicId = q.topicId || 't2';
      v.type = 'A2·变式';
      v.anchor = q.anchor || '《内科学（第10版）》';
      return { source: 'gateway', variant: v };
    } catch (err) {
      console.warn(`[diagnose/variant] 网关失败：${err.message}`);
      const pool = KB.quizBank.filter((x) => x.topicId === (q.topicId || 't2') && x.id !== q.id);
      const pick = pool.length ? pool[Math.floor(Math.random() * pool.length)]
        : KB.quizBank[Math.floor(Math.random() * KB.quizBank.length)];
      return { source: 'local', variant: { ...pick, type: 'A2·同考点巩固' } };
    }
  }

  // diagnose 模式：先用题库内置 traps（零延迟、教材级准确），没有时走网关
  const builtin = Array.isArray(q.traps) ? q.traps.find((t) => Number(t.option) === chosen) : null;
  if (builtin) {
    return {
      source: 'builtin',
      diagnosis: {
        tag: builtin.tag,
        analysis: builtin.analysis,
        anchor: q.anchor || '《内科学（第10版）》',
        topicId: q.topicId || 't2',
      },
    };
  }
  try {
    const raw = await callLLM([
      { role: 'system', content: SENIOR_PERSONA },
      { role: 'user', content: [
        '学生答错了下面这道执业医/护考病例题，请出具「错因透视复盘单」。',
        `题干：${q.stem}`,
        `选项：${q.options.map((o, i) => `${'ABCDE'[i]}. ${o}`).join('；')}`,
        `正确答案：${'ABCDE'[q.answer]}；学生错选：${'ABCDE'[chosen] ?? '?'}`,
        '输出严格 JSON：',
        '{"tag":"概念张冠李戴|题干关键体征漏读|时间窗动态演变混淆|护理措施禁忌误判（四选一）","analysis":"错选思维还原：一针见血指出学生为什么选这个（80字内，学长口吻、可反问）","anchor":"教材锚点（从题目给定锚点中选）"}',
      ].join('\n') },
    ]);
    const d = extractJSON(raw);
    if (!d.tag || !d.analysis) throw new Error('诊断结构不完整');
    d.anchor = d.anchor || q.anchor || '《内科学（第10版）》';
    d.topicId = q.topicId || 't2';
    return { source: 'gateway', diagnosis: d };
  } catch (err) {
    console.warn(`[diagnose] 网关失败：${err.message}`);
    return {
      source: 'fallback',
      diagnosis: {
        tag: '概念张冠李戴',
        analysis: '这题选错说明该考点的鉴别链条还没打通。回到教材原文切片，把正确选项与错选项逐项对比：阳性指标分别代表什么？时间轴谁先谁后？想通这两个问题，同类题就不会再丢分。',
        anchor: q.anchor || '《内科学（第10版）》',
        topicId: q.topicId || 't2',
      },
    };
  }
}

function bad(msg) {
  const e = new Error(msg);
  e.status = 400;
  return e;
}

/* ---------------- 静态托管（gzip + 边缘缓存） ---------------- */
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg']);

async function serveStatic(req, res, filePath) {
  try {
    let data = await readFile(filePath);
    const ext = extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const headers = {
      'Content-Type': type,
      // 静态资源允许 Cloudflare 边缘缓存，避免每次访问都回源穿隧道（隧道链路抖动时会卡住大响应）
      'Cache-Control': ext === '.html' ? 'public, max-age=60' : 'public, max-age=600',
      'Vary': 'Accept-Encoding',
    };
    const acceptsGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (acceptsGzip && COMPRESSIBLE.has(ext) && data.length > 1024) {
      data = gzipSync(data, { level: 9 });
      headers['Content-Encoding'] = 'gzip';
    }
    headers['Content-Length'] = data.length;
    res.writeHead(200, headers);
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Not Found' }));
  }
}

/* ---------------- 简易限流（每真实访客 IP 每分钟 60 次 API 调用） ---------------- */
const bucket = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const rec = bucket.get(ip) || { count: 0, reset: now + 60000 };
  if (now > rec.reset) { rec.count = 0; rec.reset = now + 60000; }
  rec.count += 1;
  bucket.set(ip, rec);
  if (bucket.size > 5000) bucket.clear(); // 防内存膨胀
  return rec.count > 60;
}

/** Cloudflare 隧道下 remoteAddress 恒为 127.0.0.1，须从请求头还原真实访客 IP */
function clientIP(req) {
  const cf = req.headers['cf-connecting-ip'];
  if (cf) return String(cf);
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

/* ---------------- HTTP 服务 ---------------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const hostname = (req.headers.host || '').split(':')[0];

  // Host 校验：仅允许本机与分配的公网域名
  if (hostname && !ALLOWED_HOSTS.has(hostname)) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: 'Forbidden Host' }));
  }
  // Origin 校验（浏览器跨源保护；curl 等无 Origin 的直连放行）
  const origin = req.headers.origin;
  if (origin && !ALLOWED_HOSTS.has(new URL(origin).hostname)) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: 'Forbidden Origin' }));
  }

  const ip = clientIP(req);

  try {
    if (url.pathname === '/api/health') {
      let gateway = 'unknown';
      try {
        const key = process.env.BUDDY_API_KEY;
        const base = gateways()[0];
        const r = await fetch(`${base}/models`, {
          headers: { Authorization: `Bearer ${key}` },
          signal: AbortSignal.timeout(8000),
        });
        gateway = r.ok ? 'ok' : `http_${r.status}`;
      } catch (err) {
        gateway = 'unreachable: ' + err.message.slice(0, 80);
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({
        status: 'ok',
        project: process.env.PROJECT_NAME || '旋创赛2',
        model: MODEL,
        gateway,
        time: new Date().toISOString(),
      }));
    }

    if (url.pathname === '/api/knowledge') {
      const body = Buffer.from(JSON.stringify(KB));
      const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '') ? gzipSync(body, { level: 9 }) : body;
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Vary': 'Accept-Encoding',
        'Cache-Control': 'public, max-age=300',
        ...(gz !== body ? { 'Content-Encoding': 'gzip' } : {}),
        'Content-Length': gz.length,
      });
      return res.end(gz);
    }

    if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
      if (rateLimited(ip)) {
        res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: '请求过于频繁，稍后再试' }));
      }
      const body = await readBody(req);
      let result;
      if (url.pathname === '/api/sandbox-explain') result = await handleSandboxExplain(body);
      else if (url.pathname === '/api/generate-quiz') result = await handleGenerateQuiz(body);
      else if (url.pathname === '/api/diagnose-error') result = await handleDiagnose(body);
      else throw bad('未知接口');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify(result));
    }

    // 静态文件：public/ 为主，data/ 只读暴露知识库 JSON
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/' || pathname === '/index.html') return serveStatic(req, res, join(PUBLIC_DIR, 'index.html'));
    if (pathname === '/openapi-skill.json') return serveStatic(req, res, join(ROOT, 'openapi-skill.json'));
    if (pathname.startsWith('/data/')) {
      const p = normalize(join(ROOT, pathname));
      if (!p.startsWith(DATA_DIR)) throw bad('非法路径');
      return serveStatic(req, res, p);
    }
    const p = normalize(join(PUBLIC_DIR, pathname));
    if (!p.startsWith(PUBLIC_DIR)) throw bad('非法路径');
    return serveStatic(req, res, p);
  } catch (err) {
    const status = err.status || 500;
    console.error(`[error] ${req.method} ${url.pathname}: ${err.message}`);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ error: status === 500 ? '服务内部错误' : err.message }));
  }
});

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 1e5) reject(bad('请求体过大'));
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); }
      catch { reject(bad('请求体必须是 JSON')); }
    });
    req.on('error', reject);
  });
}

loadKB().then(() => {
  server.listen(PORT, HOST, () => {
    console.log(`[init] 伴学工作台已启动：http://${HOST}:${PORT}（公网入口 ${PUBLIC_ORIGIN}）`);
  });
});
