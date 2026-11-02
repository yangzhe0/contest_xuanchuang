# DeepTutor宿主

本项目采用[HKUDS/DeepTutor](https://github.com/HKUDS/DeepTutor)作为本机学习宿主，复用聊天、资料阅读、Skill加载和会话记录，保留course-buddy负责教学判断。固定版本1.7.1，许可Apache-2.0；通过官方Python包安装，保留其原有署名，不把上游代码记为本项目自研。

本目录只包含依赖声明与小型适配脚本。界面、模型调用循环、材料解析和历史记录由上游维护；没有复制上游源码。原始学校课件、密钥和学生记录不进公开包。

## 本机启动

在仓库根目录的PowerShell中执行。需要Python 3.11+、网络以及本机`.env.local`中的模型配置；本机已用Python 3.13.5验证。第一次安装：

```powershell
python -m venv ../.runtime/dt-venv
../.runtime/dt-venv/Scripts/python.exe -m pip install -r integrations/deeptutor/requirements.txt
../.runtime/dt-venv/Scripts/python.exe integrations/deeptutor/manage.py configure
```

日常启动：

```powershell
../.runtime/dt-venv/Scripts/python.exe integrations/deeptutor/manage.py start
../.runtime/dt-venv/Scripts/python.exe integrations/deeptutor/manage.py prepare
```

等待`http://127.0.0.1:8001/health/ready`可访问后再prepare。它会输出课程入口，在浏览器打开即可。默认界面端口3782、后端8001；冲突时先解决当前进程占用，不自动杀掉其他程序。停止仅此宿主：

```powershell
../.runtime/dt-venv/Scripts/python.exe integrations/deeptutor/manage.py stop
```

运行目录默认是仓库外的`../.runtime/deeptutor`，可用`XCS_DEEPTUTOR_HOME`指定。所有命令使用同一目录。configure从本机配置读取密钥，通过子进程环境交给上游；DeepTutor会在自己的私有设置中保存凭据，勿分享该目录。API须支持兼容OpenAI的聊天与工具调用；本机私有网关不能假定其他设备可访问。

prepare更新本项目Skill及关联文件，将独立编写的`examples/hepatitis/material.md`上传到课程工作区，并加入课程教学提示。重复执行保留材料身份、现有会话与回答；正文更改后不会静默替换已学习版本，应在宿主另建材料与阅读活动。不上传学校原始PDF，不同步个人回答到公开站。

## 学生怎样使用

进入输出的阅读活动，点击“打开搭子”（英文界面为Open the companion），开始新对话，选择course-buddy Skill。提问例如：

> 陪我理解这一节：抗-HBs和抗-HBc都是抗体，为什么阳性的意思不同？先讲清一小步，再让我试着解释。

搭子读取材料，学生在对话中解释或作答，反馈依据实际理由。刷新后打开原会话继续，无需重新导入材料。原生会话记录不再复制到独立脚本的.learning目录。原生批量出题、自动评分与掌握模型尚未列入本项目验收范围。

需要结构观察时，另运行`npm run dev`，使用`http://localhost:4182/observe/hepatitis/`。观察记录需要复制或下载后交回搭子，没有自动回传。公开静态网站不包含DeepTutor服务。

## 已知边界

本机实际检查了Skill读取、材料读取、对话自测、错误理由反馈和刷新续学，输入均为开发者合成。初次回答出现英文、冗长安装提示和医学表述过强，已加入中文会话设置与课程教学条件；提示不能保证医学准确性。详细结果见[验证记录](../../docs/验证.md)。当前采用完整官方安装，部分模块组合曾导致工具列表500；不自行修补上游模块依赖。

DeepTutor本身具有更多功能，本项目只承诺实际验证的部分。仍需目标演示环境试跑、独立专业复核、真实用户试学和WorkBuddy真实贡献。

复用主要节省开发维护。原生工具循环仍有较大上下文与多次模型请求，首次合成检查界面显示累计约160.1K Token（缓存命中84.9%）；尚未核对网关计费，不能据此宣称省Token。先限定一个小节，不继续扩展平台功能。
