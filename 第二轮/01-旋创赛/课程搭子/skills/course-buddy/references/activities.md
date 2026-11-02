# 根据当前资料创建活动

活动是一次局部观察或自测。由Agent读取本次课程资料、确定目的、核对题目后提供JSON，脚本只负责呈现和保存。题目适合直接在对话完成时，无需开网页。

## 活动文件

定义含`schemaVersion:2`、`topicId`、`title`、`goal`、`instructions`、`sourceRanges`、`questions`与`rubric.criteria`。sourceRanges使用实际已导入的定位。可选stimulus包含：

- `text`：本次要观察的材料，可含换行。
- `table`：`columns`表头字符串数组、`rows`等宽二维数组、`caption`、`selectable:true`。数值单元格可点选，选区会随作答保存。
- `chart`：`kind:"bars"`或`"line"`、`unit`、`values:[{"label":"数据名","value":有限数值}]`、`caption`，可用`editable:true`观察数据修改。它只显示传入数据，不自动推导课程公式或因果模型。
- `media`：数组，每项含实际HTTP(S)`url`、`alt`、图外`caption`、原始`sourceUrl`、`credit`和`license`。可以用远程图片/GIF，无需先复制到网站。

questions中每题含唯一`id`、`prompt`、`type`。single使用`choices:[{"id":"选项id","text":"文本"}]`，number可带unit，text保留开放回答。设置`requireReason:true`同时收取原始理由。客观题可提供`reference:{"answer":...}`，数值容差用`tolerance`；text题只写rubric，不做关键词判分。

rubric.criteria写清正确推理依据与课程条件，rubric.misconceptions可记录可能误解、如何区分以及下一步。它们只供Agent读取，不会交给学生页面。先用计算工具独立核对答案，图表必须能支持题目要求的观察。

## 本机交卷

```sh
node scripts/activity.mjs create --workspace "<学习目录>" --input "<本次定义JSON>" --expect <实际revision>
```

返回本次id和learnerLink，后台服务仅监听本机，命令返回后Agent继续对话。提供链接，宿主支持时调用实际打开工具；服务启动不代表页面已经打开。任务说明不提前公布本次答案。

页面暂存原始选择、数值、文字和观察条件，交卷后不可覆盖。先确认保存，再提供返回对话说明；普通标签页不保证自动关闭。保存失败时保留当前输入，不宣称已交卷。

```sh
node scripts/activity.mjs result --workspace "<学习目录>" --activity "<实际id>"
node scripts/activity.mjs collect --workspace "<学习目录>" --activity "<实际id>" --expect <实际revision>
```

未交卷只返回draft，不能当成已交试卷。collect返回originalResponse、客观核对、rubric和资料定位，重复读取不会重复记一份试卷。Agent依据原始理由判读并在对话中反馈，再用course record关联activityId。数值或选项核对不是完整判卷。

中断后`activity.mjs resume`恢复同一id；`stop`请求本次服务自行退出，结果仍保留。这些命令同样带workspace和activity参数，不终止任意PID或占用端口的其他程序。

## 公开网页模式

`activity.mjs export --workspace ... --activity ... --output "<学习者活动JSON>"`只导出题干、媒体和公开来源，不含rubric或答案。网站新版`/activity/`可在浏览器打开它，作答不会上传，交卷后下载结果JSON。远程站点版本按实际资源目录核对。

用户交回结果文件后，用`activity.mjs import-result --workspace ... --activity ... --input "<结果JSON>"`核对身份并导入，再collect。公开网页模式没有自动回传接口，需要真实取得文件；不能用“已经打开”“已经点交卷”推断Agent拿到了回答。需要无文件交接时优先本机活动。

## 课程专用交互

当表格和基础图表不足时，可以用宿主代码工具生成本次课程的专用HTML、SVG或动画。说明它实际能操作和保存哪些数据，核对来源和计算。尚未接入本协议时以真实观察和学习者解释继续，不能宣称通用播放器已经能执行任意公式、仿真实验或读取任意网页结果。
