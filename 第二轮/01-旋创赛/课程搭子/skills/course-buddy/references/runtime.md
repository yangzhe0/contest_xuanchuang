# 资料与记录工具

脚本需要Node.js 20+。下面命令相对Skill目录执行，路径含空格时加引号。学习目录放在Skill目录和公开网站以外，例如项目的`.learning/<自定课程id>`；每门课程一个目录。脚本返回完整状态后再继续，不能虚构返回值。

## 建立课程、导入并读取范围

```sh
node scripts/course.mjs init --workspace "<学习目录>" --id "<课程id>" --title "<实际课程名>" --scope "<本次章节或资料范围>"
node scripts/course.mjs source --workspace "<学习目录>" --file "<学生资料路径>" --title "<资料标题>"
node scripts/course.mjs status --workspace "<学习目录>"
node scripts/course.mjs read --workspace "<学习目录>" --source "<实际sourceId>" --start 1 --end 20
```

MD/TXT按原始行定位；PDF使用`--pages "3-5"`选择PDF页，可用`--python "<可用Python路径>"`。PDF提取需要PyMuPDF或pypdf。DOCX与HTML提取使用Python标准库。网页资料可以把`--file`换成`--url "<实际URL>"`，动态/登录页面应由宿主读取后登记实际取得的范围。提取不会执行网页或文档中的脚本，也不会理解图片。

宿主已读过指定页、截图或原网页时，可创建JSON摘录并导入：`source --file "<摘录JSON>" --excerpt true --origin "<真实原件路径或URL>" --title "<标题>"`。摘录格式为`{"segments":[{"locator":"实际页码或小节","text":"实际读到的正文"}]}`。不要拿模型概括冒充原文摘录。`--rights`登记已核对的使用条件，未核实时只作本地学习。

返回的sourceId与段序号用于后续定位。段序号是导入文本的索引，原始页码或行号保留在locator；read只返回指定范围。导入不代表读完，文字提取不代表看过图片。修改原件后重新导入，不把新内容的含义强塞给旧来源标识。

## 当前主题与每轮记录

先status取得revision，再创建主题JSON：

```json
{"id":"current-topic","title":"当前要理解的关系","goal":"本轮具体学习目标","sourceRanges":[{"sourceId":"实际sourceId","start":1,"end":5}],"next":"从资料里的具体疑问开始"}
```

运行`node scripts/course.mjs focus --workspace "<学习目录>" --expect <实际revision> --input "<主题JSON>"`。主题标识来自当前课程，可以是一章、一节或本次问题；换主题不必重建课程。

教学或反馈后创建本轮JSON，运行`course.mjs record`，参数同focus。JSON含`topicId`、`learnerQuestion`、`learnerAnswer`、`feedback`、`unresolved`、`next`、`sourceRanges`，有活动时加`activityId`。问题和回答保留原文；没有回答时`learnerAnswer`为空字符串。feedback写实际给过的解释，next具体到下次要处理的问题。不要把计划中的讲解写成已经发生。

record关联活动前必须collect；它保留活动所属主题与轮次。旧轮次迟到结果可以记录历史反馈，不覆盖新轮次的next。脚本不自动评估理解，也不生成任何掌握分。

## 继续与重学

新对话中用`node scripts/course.mjs list --root "<项目根>/.learning"`找回课程目录。它只列出可读取的课程标题、范围、最近位置和时间，不新建记录。用户指定过其他根目录时用那个目录；不扫描无关个人文件。定位到实际workspace后再status，不能只按文件名推测历史。

status提供课程范围、来源、各主题位置、当前轮次最近讨论、下一步、未完成/未讨论活动与已交卷记录。明确要继续时直接承接，不重复询问选择。需要活动时先result确认实际交卷状态。

```sh
node scripts/course.mjs restart --workspace "<学习目录>" --topic "<明确要重学的主题id>" --expect <实际revision>
```

restart保留历史，当前主题新建轮次，其他主题不受影响。写入后马上给出本主题的教学或观察任务；旧讨论与旧活动不作为新轮次起点。没有记录就正常开始，不声称已经保存或恢复。版本、路径或并发冲突发生时先说明具体问题，重读后再写，不能直接覆盖。
