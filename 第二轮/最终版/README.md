# 内科学·传染病学数字伴学工作台｜最终版

第二轮A03，团队2的10次幂。正式访问：https://study3.zheoi.com 。

本目录是原旋创赛3的有效维护源码，保留五考点、双锚点、12组合、6组预置推演、10道原创情境题及10道独立变式、在线主备网关与反馈采集。

## 正式提交与文档

- 正式提交材料/：原始总ZIP、13页说明书、168.6秒视频、正式README和测试说明。
- docs/submission/PROJECT_MANUAL_FINAL.md：说明书可编辑正文。
- docs/WorkBuddy使用证明/：原始截图、实际审查产物和采用说明。
- docs/submission/真实用户试用反馈.md：五人实名原文与局限。
- docs/screenshots/：历史r2截图，日期见manifest；当前操作图位于WorkBuddy使用证明下的证据截图目录。
- docs/VERIFICATION.md：历史r2验证；最新联动边界见docs/INTERACTION_REVIEW.md。
- 完整参赛介绍与协作说明见正式提交材料/README.md；其中提交源码包路径仅适用于ZIP内部。

网站不提供项目说明书页面，文档是独立交付物。OpenAPI与skills保留为可复用接口/技能说明，不将未执行的外部加载写成完成项。

## 运行与检查

Node.js22+，后端没有npm运行依赖。已附本地前端组件，只有重建Tailwind才需要npm ci。

```powershell
# clone后先复制模板；本机归档已保留忽略的原配置，不必覆盖
Copy-Item .env.example .env.local
npm start
npm run check
node scripts/integration.mjs
```

默认127.0.0.1:24188；在线功能配置BUDDY_API_BASE、BUDDY_API_KEY、BUDDY_MODEL与可选BUDDY_API_FALLBACK、BUDDY_API_FALLBACK_KEY、BUDDY_API_FALLBACK_MODEL。Base已含/v1，后端只追加/chat/completions。密钥不进入前端。

集成检查使用独立反馈文件与模拟网关；运行时需24188空闲，不会把测试评价写进真实数据库。

## 修改说明书

直接编辑docs/submission/PROJECT_MANUAL_FINAL.md。安装reportlab、pypdf、Pillow后，可执行：

```powershell
python scripts/build-final-manual.py
```

Windows构建使用系统微软雅黑及其粗体。新PDF写到output/说明书重建/，不会覆盖正式提交材料里的原始PDF或ZIP。图片引用使用已归档的证明目录，不依赖已删除的主目录重复截图、准备稿或私有反馈快照。

## 部署

服务器仍是/home/y/文档/旋创赛3、127.0.0.1:24188、xcs3-web。scripts/deploy.ps1已适配当前归档目录，只在明确要求发布时执行；整理过程没有调用它或变更线上服务。

