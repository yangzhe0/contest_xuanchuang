# 《内科学·传染病学》数字伴学工作台

> 2026「旋创赛」第二轮 · 赛道一（智慧树·大健康学习与实践）方向 A：大健康课程「私人学习搭子」
> 锁定高校医护核心课高频丢分模块——**病毒性肝炎血清学标志物（乙肝两对半）动态演变与临床鉴别**

## 公网访问地址

- **作品入口**：https://study2.zheoi.com
- 健康检查：https://study2.zheoi.com/api/health
- OpenAPI 规范（可直接导入 WorkBuddy 作为 Skill 调用）：`openapi-skill.json` 或 https://study2.zheoi.com/openapi-skill.json

## 功能亮点（一个方向 A 页面内的五大闭环）

| 赛题要求 | 本作品实现 |
| --- | --- |
| 重点梳理 | 左栏「五大核心考点树」：病原学分型、五项动态演变、窗口期/OBI、重型肝炎分期、肝性脑病护理，配 Mermaid 交互全景图与掌握度徽章（未学/易混/已掌握） |
| 分步讲解 | 中栏「PBL 三步启发式推演」：Step 1 病案线索锚定（含互动判断选项）→ Step 2 免疫机制拆解 → Step 3 考场秒杀口诀，逐层解锁而非一次性灌输 |
| 答疑 | 中栏底部启发式追问入口，学生提问被转化为同样的三步推演卡片 |
| 自测出题 | 右栏 10 道内置经典真题（保底秒开）+「针对当前考点实时命题」（A2 型临床病例题，含每个错误选项的错因分析） |
| 错因诊断 | 答错即弹出「错因透视复盘单」：四类错因定性标签 + 错选思维还原 + 教材锚点，点击可**自动联动左栏对应考点高亮闪烁并展开教材原文切片**，另有一键生成同考点变式题巩固 |

### 核心交互教具

- **乙肝五项（两对半）血清学动态交互沙盘**：仿医院检验报告单样式，5 个拨动开关（含 Anti-HBc IgM/IgG 分型切换）+ 6 个典型病例一键加载（大三阳/小三阳/窗口期/恢复期/疫苗应答/隐匿性乙肝），判读结论、传染性等级徽章、考场破题点与教材页码**纯前端零延迟**实时刷新。
- **五维考点掌握度雷达图（Chart.js）**：随答题记录实时更新，数据保存在本机浏览器。

### 可核查与合规

- 全部知识点标注教材锚点：人民卫生出版社《内科学（第10版）》P382-P394、《传染病护理学（第6版）》P55-P62、《慢性乙型肝炎防治指南（2022年版）》，左栏提供教材原文切片与结构化对比表。
- 底部常驻教学合规声明：仅供课后助学与考前训练，**不构成任何临床医疗诊断或治疗建议**；演示数据均为虚拟教具数据，不含真实患者信息。

## 文件结构

```
旋创赛2/
├── server.mjs              # Node.js 后端（零依赖）：静态托管（gzip+边缘缓存）+ 模型网关代理（主备自动容灾）
├── run.sh                  # 启动脚本：exec node --env-file=.env.local --env-file=.server/runtime.env server.mjs
├── openapi-skill.json      # OpenAPI 3.0 规范，可导入 WorkBuddy 作为 Skill
├── README.md               # 本文件
├── package.json            # 仅构建期使用（Tailwind/DaisyUI），运行时零依赖
├── tailwind.config.js      # Tailwind + DaisyUI 编译配置（content 扫描 public/**/*.html）
├── src/
│   └── input.css           # 样式入口（@tailwind base/components/utilities）
├── data/
│   └── knowledge_base.json # 知识库：5 大考点（教材页码+原文切片）、12 种两对半组合判读、10 道种子真题（含错因分析）
├── public/
│   ├── index.html          # 前端工作台：三栏布局 + 全部交互逻辑（Alpine.js 驱动）
│   └── app.css             # Tailwind + DaisyUI 预编译产物（含工具类，约 47KB / gzip 9KB）
├── .env.local              # 模型网关凭据（不入库、不进前端，权限 600）
└── .server/runtime.env     # 端口/域名/项目名（服务器端初始化提供）
```

> 说明：`daisyui/dist/full.min.css` 只含组件样式、不含 Tailwind 工具类（`flex`/`gap`/`text-xs` 等会全部失效），因此本项目改为**本地预编译**：`tailwind.config.js` 以插件方式装入 DaisyUI，产出 `public/app.css`。修改 `index.html` 类名后需重新执行 `npm run build:css`。

## 运行步骤

### 服务器端（已部署）

```bash
ssh linux                      # 使用预配置 SSH 别名
cd '/home/y/文档/旋创赛2'
tmux attach -t xcs2-web        # Ctrl+B 后按 D 可退出，程序继续运行
./run.sh                       # 启动服务（127.0.0.1:24187）
```

公网经 Cloudflare Tunnel 路由 `study2.zheoi.com → http://127.0.0.1:24187` 访问，无需额外开放端口。

### 本机开发

```bash
node --env-file=.env.local server.mjs   # 默认 PORT=24187 HOST=127.0.0.1
# 浏览器访问 http://127.0.0.1:24187
```

### 修改样式后重新编译

```bash
npm install          # 仅首次，安装 tailwindcss / daisyui（构建期依赖）
npm run build:css    # 生成 public/app.css，随后刷新页面即可
```

### 依赖条件

- Node.js ≥ 20（服务器端 v24.18.1，本机 v22.17.1），无任何 npm 第三方依赖。
- `.env.local` 提供 `BUDDY_API_BASE` / `BUDDY_API_KEY` / `BUDDY_MODEL`（默认 `gemini-3.8-flash-high`）/ `BUDDY_API_FALLBACK`；Base URL 已含 `/v1`，后端请求 `/chat/completions` 时不会重复拼接。
- 主网关超时或失败时自动降级备用网关；网关整体不可用时，推演/出题/诊断接口自动回退到内置教材知识模板，**页面核心功能（沙盘判读、真题刷题、错因复盘）离线可用**。

## 接口一览（详见 openapi-skill.json）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查（服务状态、模型名、网关连通性，不含凭据） |
| GET | `/api/knowledge` | 完整知识库 JSON |
| POST | `/api/sandbox-explain` | 血清学化验单三步启发式推演（可附学生提问） |
| POST | `/api/generate-quiz` | 针对考点实时命制 A2 型病例题 |
| POST | `/api/diagnose-error` | 错因透视诊断（mode=diagnose）/ 同考点变式题（mode=variant） |

### 测试示例

```bash
# 健康检查
curl https://study2.zheoi.com/api/health

# 大三阳化验单推演
curl -X POST https://study2.zheoi.com/api/sandbox-explain \
  -H 'Content-Type: application/json' \
  -d '{"pattern":[1,0,1,0,1],"igm":false}'

# 针对「五项动态演变」考点命题
curl -X POST https://study2.zheoi.com/api/generate-quiz \
  -H 'Content-Type: application/json' \
  -d '{"topicId":"t2"}'
```

## WorkBuddy 协同说明（实质性使用环节）

1. **全栈开发与部署**：本作品的知识库编写、`server.mjs` 后端、三栏交互前端、OpenAPI 规范与远程部署（SSH 同步 + tmux 进程管理 + 连通性验证）均由 WorkBuddy 在对话中直接完成。
2. **运行时模型接入**：工作台后端通过 `.env.local` 中的模型网关（`gemini-3.8-flash-high`）提供实时推演、命题与错因诊断能力，主备网关自动容灾；API Key 仅存在于服务器端环境变量，不进入前端与日志。
3. **Skill 化调用**：`openapi-skill.json` 指向公网域名，可在 WorkBuddy 中导入为 Skill，让伴学工作台的四大接口成为可被 WorkBuddy 直接调用的能力（例如在学习对话中直接请求「针对窗口期考点出一道题」）。
4. **赛题材料研读**：两份赛题 PDF 由 WorkBuddy 提取并解析，作品功能点逐条对齐方向 A 的五大要求与合规条款。

## 已实现 vs 待完善

- **已实现**：三栏工作台全部交互、12 种两对半组合判读字典、10 道种子真题与错因复盘、实时命题/推演/诊断接口、主备网关容灾、本地学情雷达、教材溯源联动闪烁、合规声明。
- **待完善**：对接更多课程模块（肝硬化、肾综合征出血热等）；接入课程班级维度的学情汇总后台；依据真实用户试用反馈迭代命题难度梯度。
