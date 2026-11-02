# 流行病学：筛检试验评价

本节学习灵敏度、特异度与阳性预测值的对象和分母。前置知识是比例、百分数及二维表。例题使用合成数据，不代表某种实际疾病或检测产品，也不用于个人诊断。

## 先区分两个观察方向

灵敏度从已有目标状态的人群出发，看其中多少检测为阳性，计算为真阳性÷（真阳性＋假阴性）。特异度从没有目标状态的人群出发，看其中多少检测为阴性，计算为真阴性÷（假阳性＋真阴性）。定义核对FDA《Statistical Guidance on Reporting Results from Studies Evaluating Diagnostic Tests》附录7.1。

阳性预测值从检测已经为阳性的人群出发，问其中多少确实具有目标状态，计算为真阳性÷（真阳性＋假阳性）。条件方向与灵敏度不同。定义与基线患病率的关系核对NCI《Cancer Screening Overview》“Screening test performance”小节。

## 用人数看分母

合成例题：1000人中，100人具有目标状态；在该例题中，检测的灵敏度与特异度均为90%。有目标状态的100人里，90人阳性、10人阴性；无目标状态的900人里，90人阳性、810人阴性。

|检测结果|有目标状态|无目标状态|
|---|---:|---:|
|阳性|90|90|
|阴性|10|810|

算灵敏度时，分母是有目标状态这一列的100人；算阳性预测值时，分母是阳性这一行的180人。两者的分子都是90人，分母所指的人群不同，所以本例分别为90%与50%。解释时应说清“在谁里面看什么”，不能只说“检测准确率”。

## 改变条件后再检查

若仍有1000人，改为10人具有目标状态，且假设灵敏度、特异度仍为90%，则真阳性9人、假阴性1人、假阳性99人、真阴性891人。阳性预测值为9÷108，约8.33%。这些结果由题设概率直接构造，不是实际样本测量，也不表示所有人群更换后实际检测性能必定不变。

## 这节要能解释什么

先指出自己所选指标的分子与分母，再用对象解释差异。能背出两个公式，只说明记住了表达式；在条件改变时仍能选出相应人群，才为本次理解提供进一步证据。

## 资料定位

- FDA，2007，Statistical Guidance on Reporting Results from Studies Evaluating Diagnostic Tests，附录7.1。https://www.fda.gov/regulatory-information/search-fda-guidance-documents/statistical-guidance-reporting-results-studies-evaluating-diagnostic-tests-guidance-industry-and-fda
- NCI，Cancer Screening Overview (PDQ)，Screening test performance。https://www.cancer.gov/about-cancer/screening/hp-screening-overview-pdq
- Christy N Bazan，2026，Principles of Epidemiology: A Primer，第4章，表4.3、4.4及Sensitivity and Specificity Testing，CC BY 4.0。https://iopn.library.illinois.edu/pressbooks/epidemiologyaprimer/chapter/chapter-4-screening-and-diagnostic-tests/

本文件为独立编写的中文学习材料；人数表与练习为合成设计。FDA与NCI用于定义核对，开放教材用于课程结构和二维表形式参考。原教材部分表述存在对象混写，因此以FDA定义及二维表公式交叉核对，未照搬该处文字。访问核对日期：2026-10-29。
