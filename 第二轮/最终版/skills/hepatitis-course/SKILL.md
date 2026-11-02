---
name: hepatitis-course
description: 为高校医护专业学生读取病毒性肝炎课程考点，执行三步血清学推演、靶向命题与具体错选复盘。仅限合成教学病例，不用于个人医疗诊断。
---

# 血清学课程协同

通过公网后端完成真实课程任务，不在本地保存或索要网关密钥。

## 调用约定

- 服务地址：`https://study3.zheoi.com`，接口定义见项目根目录 `openapi-skill.json`。
- 若当前平台支持OpenAPI工具导入，导入该文件；若不支持，使用HTTP请求工具或终端的curl调用下列接口。不要宣称所有WorkBuddy版本都支持直接导入OpenAPI。
- 先GET `/api/health`、`/api/knowledge`核对服务和可用考点。
- 请求头 `Content-Type: application/json`。POST超时建议95秒；请求过密时等待后重试一次，不循环刷接口。
- 不发送真实患者姓名、病历号、联系方式等信息。拒绝个人诊断和处方任务，转回课程机制。

## 三项实质任务

1. **分步推演** POST `/api/sandbox-explain`。示例请求：
   `{"state":{"s":false,"a":false,"e":false,"b":false,"c":true,"ig":"IgM","dna":"unknown"},"topicId":"window","question":"为什么两个表面指标阴性仍不能排除感染？"}`
   展示第1张卡片与两个判断选项，等待学生选择后展示第2张机制卡片，再展示第3张口诀。不要把三步一次性贴成大段文字。
2. **靶向训练** POST `/api/generate-quiz`，请求 `{"topicId":"window"}`。先展示病例与A–E五项，不展示answer；学生回答后对照0起始下标判分。
3. **错因诊断** POST `/api/diagnose-error`，传入quizId、完整quiz、selected；指定variant:true可生成变式。展示tag、thinking、explanation和anchorTopicId，回到knowledge对应切片核对。

## 真实性与边界

- mode=live表示在线生成；mode=preset为已内置的独立课程内容；mode=local为故障兜底，不能伪装在线结果。
- 教材使用真实版次的篇/章/节定位，指南使用公开条款；不补造教材原文或印刷页码。
- HBeAg阴性不能直接推出无复制或无传染性；隐匿性感染需要DNA证据。
- 保存真实操作截图，记录日期、任务、输入、输出及成果用途；不能伪造WorkBuddy使用证明或用户反馈。

## 路演用的即时路径

- POST `/api/sandbox-explain`，使用上述窗口期state但不传question，默认返回预置三步卡片；只有自定义问题或realtime:true进入在线推演。
- POST `/api/diagnose-error`，请求 `{"quizId":"q1","selected":1,"variant":true,"prepared":true}`，即时返回该题独立新病例变式。
- 真实试用评价由学生自行填写，不代替学生生成反馈。POST `/api/feedback`需consent:true；完整导出须独立反馈管理码，不能索要或使用模型密钥替代。
