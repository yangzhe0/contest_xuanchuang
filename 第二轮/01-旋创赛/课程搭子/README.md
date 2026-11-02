# 课程学习搭子

学生给出正在学的课程资料、章节或具体问题，Agent在Skill指导下读取相应内容，开展答疑、分步讲解、重点梳理、自测与错因诊断。需要看图、比较数据或集中作答时，再打开局部工具。讨论后的原始回答与剩余问题保存在独立学习目录，下次继续。

本版为2.0.0，开发分支`v2/course-buddy`。主Skill不绑定课程；课程资料、题目和专业资源按当前学习准备。网站是延伸，WorkBuddy承担用户安排的实际开发或验证。

2026-11-01的整体Demo使用《传染病学》乙肝血清学小节。当前采用现成的DeepTutor作为本机学习宿主，复用其资料阅读、聊天、Skill加载和会话记录；本项目维护教学Skill、课程适配与局部观察工具。先看[宿主安装与使用](integrations/deeptutor/README.md)及[演示用法](docs/今晚演示.md)。

准备好的DeepTutor界面在`http://127.0.0.1:3782`；按适配说明启动并准备课程后进入阅读活动。既有`npm run demo:web`与4183聊天页保留为早期检查实现，不作为继续扩展的主入口。配置格式见`.env.example`，密钥和个人记录不进入交付包。静态部署仅提供辅助工具。

## 加载与开始学习

使用`skills/course-buddy/SKILL.md`，或将`build/site/downloads/course-buddy.zip`完整解压后导入宿主。宿主需要读取关联文件；检索与媒体使用宿主实际提供的工具。保存记录、创建本机活动与读取交卷需要Node.js 20+，无需模型API密钥或第三方Node运行依赖。

PDF直接提取还需要Python 3与pypdf或PyMuPDF；DOCX、HTML提取使用Python标准库。扫描PDF、复杂公式和图像由宿主查看/OCR后按实际页码登记，不声称文字提取能可靠读懂它们。也可用MD/TXT材料或让宿主提供带原文定位的摘录。

给搭子的输入可以是：

> 我在学这门课。用这份讲义陪我理解标出的这一节，先回答我的疑问，需要时让我看图或做个练习。

短答疑可以直接进行。DeepTutor使用课程工作区与原生会话；独立脚本宿主使用当前项目的`.learning/<课程id>`，换课用另一目录。只采用当前宿主的一套记录。用户已经指定范围时直接读取，不要求先补齐整本课件。工作区含原文摘录和个人回答，不上传Git或公开网站。

## 运行网站与打包

```sh
npm run check
npm run dev
```

dev会先构建，再启动`http://localhost:4182`。更换端口：`npm run dev -- --port 4183`。仅构建用`npm run build`，检查构建产物用`npm run preview`，生成独立Skill包与项目ZIP用`npm run pack`。不需要npm install。

构建入口为web与Skill自带播放器，输出到build/site。保留的旧public/src/dist不参与新版构建和打包。构建遇到输出目录中的未知文件会停止，避免发布不属于当前版本的残留文件。

|入口|作用|
|---|---|
|skills/course-buddy/SKILL.md|教学判断与按需工具调用|
|integrations/deeptutor/|现成学习宿主的依赖、配置与课程准备|
|scripts/course.mjs（Skill内）|导入、定位资料，选择主题，记录、续学与重学|
|scripts/activity.mjs（Skill内）|创建本次活动、交卷读取、导入导出|
|/activity/|浏览器载入本次活动，观察与作答|
|/compare/|按当前数据生成条形/折线并导出观察条件|
|/observe/screening/|筛检人群观察：改变人群组成，突出不同分母，保留猜想与解释|
|/help/|面向学生的练习打开、暂存与交回说明|
|/data/resources.json|供Agent读取的网站实际能力目录|
|/observe/hepatitis/|乙肝血清学：结构与指标、虚构结果比较、原始判断与理由|
|/chat/|可选本机模型宿主；使用npm run demo:web启动，静态发布不带模型服务|
|build/site/downloads/course-buddy.zip|独立可导入Skill|
|build/course-buddy-project.zip|带根README的新版项目包|

## 两种作答方式

本机专属活动由搭子用activity.mjs create发起，返回本次learnerLink。活动保留独立身份与当前课程轮次，草稿可恢复；交卷原文不可覆盖，重复读取不会重复登记。交卷后回到对话，搭子collect读取选择、文字、理由和观察条件，再依据当前材料判读。普通网页不保证自行关闭，页面保存后提供明确返回说明。

公开网页可载入搭子export出的学习者活动文件，不上传文件，不包含答案依据。交卷后下载结果，将它交给搭子import-result再collect；这种模式没有自动回传接口。网站不运行在线模型，也不替Agent判读开放理由。

## 展示课程与复用检查

当前主展示为《传染病学》“乙肝血清学”：从抗原、抗体的检测对象进入，比较虚构结果，解释能支持与不能支持的结论。真实课程定位、实际取得材料及使用边界见[展示课程](docs/展示课程与来源.md)。课堂与医学解释以当次资料为依据，不将旧课件整体当作当前准确结论。

学生首页提供练习入口与具体观察问题，不呈现源码、调用协议或项目验证信息。筛检观察页固定检测条件、改变人群组成，支持突出观察人群、人数表核对、与10%题设比较，并下载学生的猜想和解释。该独立观察文件需交回Agent读取；它不是已交卷的活动结果，不能用activity import-result冒充交卷。通用数据页用名称和数值表格输入，下载时同时保留文字观察。

另一类输入为健康教育学“主信息与行动要求”，练习文字理解与改写。既有筛检示例保留为工具检查，不再作为本轮主展示。更换资料、目标和题目，共用同一组运行脚本与播放器；这些例子不是默认课程，也不能证明任意材料均可可靠教学。

需要直接核对工具时，在一个尚未使用的工作区运行：

```sh
node scripts/exercise.mjs --example screening --workspace .checks/screening
node scripts/exercise.mjs --example communication --workspace .checks/communication
node scripts/exercise.mjs --example hepatitis --workspace .checks/hepatitis
```

命令只初始化资料、当前主题和活动，不生成学生回答或学习结论。今晚的Agent演示可用`npm run demo`准备`.learning/hepatitis-demo`；重复运行保留原始回答。真实试学输入、换课与WorkBuddy任务见[试学说明](docs/试学与WorkBuddy任务.md)，实际检查范围见[验证记录](docs/验证.md)。本机聊天按浏览器独立会话保存到`.learning/web-*`，恢复依赖同一浏览器会话标识；没有跨设备账号同步。

## 视频开场与说明书

网站`/presentation/`是独立逐页开场，用左右方向键切页，之后切到真实Agent教学与WorkBuddy开发或验证画面。它与`/activity/`教学辅助页用途不同。

[中文作品说明书](docs/作品说明书.pdf)解释学习问题、方案、课程实例、系统构成和当前证据范围；[LaTeX源文件](docs/作品说明书.tex)可维护。源码编译使用`node scripts/build-report.mjs "<xelatex可执行路径>"`。说明书中的本地合成截图不作为真人反馈或WorkBuddy使用证明。

## GitHub与Vercel

本版使用独立开发分支，不改写main。正式域名https://a.zheoi.com由用户此前部署；在新版实际发布前，它可能仍是旧版。Skill会读取实际能力目录，不把本地代码当作线上已上线功能。

Vercel使用仓库根、Framework Preset=Other、Build Command=`npm run build`、Output Directory=`build/site`，对应vercel.json。源码、Skill与示例可独立构建，不读取父项目，不配置模型密钥或在线数据库。分支推送与预览不等于已替换正式站点。

## 证据与限制

本地工具和合成作答检查不能代替目标宿主的教学表现、独立专业复核或真实用户反馈。WorkBuddy由用户操作；当前新版代码不能记为其贡献。赛事仍需其真实任务成果与3张代表性截图、至少3名真实用户反馈、说明书与3分钟内视频。

课程来源随材料定位保留，专业媒体逐项核对许可。仅用于学习，不提供个人诊疗结论。代码许可见LICENSE；来源文件中的第三方许可和不背书说明独立保留。
