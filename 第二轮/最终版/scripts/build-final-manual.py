from pathlib import Path
import json, re, html, io
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, PageBreak, KeepTogether, Flowable
from pypdf import PdfReader, PdfWriter
from PIL import Image as PILImage

ROOT=Path(__file__).resolve().parents[1]
CFG=json.loads((ROOT/'docs/submission/project.json').read_text(encoding='utf-8-sig'))
KB=json.loads((ROOT/'data/knowledge_base.json').read_text(encoding='utf-8-sig'))
OUT=ROOT/'output/说明书重建'
TMP=ROOT/'.server/manual-build'; TMP.mkdir(parents=True,exist_ok=True); OUT.mkdir(parents=True,exist_ok=True)

for fname in ['msyh.ttc','simhei.ttf','simsun.ttc']:
    font_path=Path('C:/Windows/Fonts')/fname
    if font_path.exists():
        try:
            pdfmetrics.registerFont(TTFont('Chinese',str(font_path),subfontIndex=0)); break
        except Exception: pass
else: raise RuntimeError('No suitable embedded Chinese font')
pdfmetrics.registerFont(TTFont('ChineseBold','C:/Windows/Fonts/msyhbd.ttc',subfontIndex=0))
pdfmetrics.registerFontFamily('Chinese',normal='Chinese',bold='ChineseBold',italic='Chinese',boldItalic='ChineseBold')
NAVY=colors.HexColor('#102a43'); TEAL=colors.HexColor('#087f8c'); INK=colors.HexColor('#101820'); SLATE=colors.HexColor('#263b4f'); LINE=colors.HexColor('#9eb2c2'); SOFT=colors.HexColor('#eaf2f8')
W,H=A4; M=43; CW=W-M*2
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='BodyCN',fontName='Chinese',fontSize=10.5,leading=18.5,textColor=INK,spaceAfter=8,wordWrap='CJK'))
styles.add(ParagraphStyle(name='H1CN',fontName='ChineseBold',fontSize=17,leading=26,textColor=colors.white,backColor=NAVY,borderPadding=7,spaceBefore=22,spaceAfter=18,keepWithNext=True,wordWrap='CJK'))
styles.add(ParagraphStyle(name='H2CN',fontName='ChineseBold',fontSize=12.5,leading=20,textColor=NAVY,spaceBefore=13,spaceAfter=8,keepWithNext=True,wordWrap='CJK'))
styles.add(ParagraphStyle(name='CellCN',fontName='Chinese',fontSize=9,leading=14,textColor=INK,wordWrap='CJK'))
styles.add(ParagraphStyle(name='CellBold',fontName='ChineseBold',fontSize=9,leading=14,textColor=NAVY,wordWrap='CJK'))
styles.add(ParagraphStyle(name='CellHeader',fontName='ChineseBold',fontSize=9.3,leading=14.5,textColor=colors.white,wordWrap='CJK'))
styles.add(ParagraphStyle(name='SmallCN',fontName='Chinese',fontSize=8.5,leading=14,textColor=SLATE,spaceAfter=7,wordWrap='CJK'))
styles.add(ParagraphStyle(name='CoverCN',fontName='ChineseBold',fontSize=30,leading=43,textColor=colors.white,spaceAfter=12,wordWrap='CJK'))
styles.add(ParagraphStyle(name='CoverKicker',fontName='ChineseBold',fontSize=12,leading=18,textColor=colors.HexColor('#99f6e4'),spaceAfter=8))
styles.add(ParagraphStyle(name='CoverSub',fontName='ChineseBold',fontSize=12,leading=21,textColor=colors.white,spaceAfter=8,wordWrap='CJK'))
styles.add(ParagraphStyle(name='MetaCN',fontName='ChineseBold',fontSize=10.7,leading=18,textColor=NAVY,spaceAfter=7,wordWrap='CJK'))
def inline(s):
    s=html.escape(str(s)).replace('\\|','|')
    s=re.sub(r'`([^`]+)`',r'<font color="#0f766e">\1</font>',s)
    s=re.sub(r'\*\*([^*]+)\*\*',r'<b>\1</b>',s)
    s=re.sub(r'(使用感受（原文）：|改进建议（原文）：|体验模块：)',r'<b>\1</b>',s)
    return s.replace('\n','<br/>')
def p(s,style='BodyCN'):return Paragraph(inline(s),styles[style])
def table(rows,widths=None):
    body=[[p(c,'CellHeader' if i==0 else 'CellBold' if j==0 else 'CellCN') for j,c in enumerate(row)] for i,row in enumerate(rows)]
    t=Table(body,colWidths=widths or [CW/len(rows[0])]*len(rows[0]),repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),NAVY),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,SOFT]),('GRID',(0,0),(-1,-1),.6,LINE),('LINEBELOW',(0,0),(-1,0),2,TEAL),('VALIGN',(0,0),(-1,-1),'TOP'),('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8)]))
    return t
def fit_image(file,width=CW,max_height=260):
    with PILImage.open(file) as im: iw,ih=im.size
    scale=min(width/iw,max_height/ih)
    return Image(str(file),width=iw*scale,height=ih*scale,hAlign='CENTER')
def footer(c,doc,offset=0):
    if doc.page==1 and offset==0:
        c.saveState();c.setFillColor(NAVY);c.rect(0,H-300,W,300,fill=1,stroke=0);c.setFillColor(TEAL);c.rect(0,H-308,W,8,fill=1,stroke=0);c.setStrokeColor(colors.HexColor('#2c536f'));c.setLineWidth(18);c.circle(W-10,H-40,112,fill=0,stroke=1);c.restoreState()
    pw,ph=doc.pagesize;c.saveState();c.setStrokeColor(LINE);c.line(M,35,pw-M,35);c.setFont('Chinese',8);c.setFillColor(SLATE);c.drawString(M,22,'A03 · 2的10次幂 | 内科学·传染病学数字伴学工作台');c.drawRightString(pw-M,22,str(doc.page+offset));c.restoreState()
class Architecture(Flowable):
    def __init__(self):Flowable.__init__(self);self.width=CW;self.height=190
    def draw(self):
        c=self.canv;bw=(CW-32)/3
        for i,(title,lines) in enumerate([('Web工作台',['教材与指南 / 动态沙盘','三步推演 / 病例训练']),('同源Node后端',['Host、Origin与JSON校验','预置即时响应 / 在线容灾']),('运行资源',['课程知识库与预置内容','主备模型网关 / 反馈存储'])]):
            x=i*(bw+16);c.setFillColor(SOFT);c.setStrokeColor(LINE);c.roundRect(x,100,bw,72,7,fill=1,stroke=1);c.setFillColor(NAVY);c.setFont('ChineseBold',11);c.drawCentredString(x+bw/2,151,title);c.setFillColor(INK);c.setFont('Chinese',8)
            for j,line in enumerate(lines):c.drawCentredString(x+bw/2,132-j*15,line)
            if i<2:c.setStrokeColor(TEAL);c.line(x+bw+2,136,x+bw+14,136);c.line(x+bw+10,139,x+bw+14,136);c.line(x+bw+10,133,x+bw+14,136)
        c.setFillColor(colors.HexColor('#fff4d6'));c.setStrokeColor(colors.HexColor('#d69e2e'));c.roundRect(0,12,CW,65,7,fill=1,stroke=1);c.setFillColor(INK);c.setFont('ChineseBold',9);c.drawString(12,57,'开发与验收协作：WorkBuddy参与开发、问题排查和材料审查。');c.setFont('Chinese',9);c.drawString(12,40,'团队完成最终工程、医学内容校正与部署；最终成果形态为网站。');c.setFont('Chinese',8);c.setFillColor(SLATE);c.drawString(12,24,'直接通过网站访问，不要求评委安装或加载Skill。')

md=(ROOT/'docs/submission/PROJECT_MANUAL_FINAL.md').read_text(encoding='utf-8-sig')
# The archived final Markdown is the editable source; rebuilding never overwrites it.

story=[Spacer(1,24),p('A03  /  赛道一 · 方向A','CoverKicker'),Spacer(1,12),p('内科学·传染病学\n数字伴学工作台','CoverCN'),p('病毒性肝炎血清学动态演变与临床鉴别','CoverSub'),Spacer(1,72)]
story += [p('参赛团队：2的10次幂','MetaCN'),p('队长：杨哲　　学号：M440224101','MetaCN'),p('第一轮团队序号：42　　第二轮编号：A03','MetaCN'),p('公开访问：https://study3.zheoi.com','MetaCN'),Spacer(1,14),table([['已上线范围','当前成果'],['五大核心考点','教材与指南来源、课程卡片与联动训练'],['六组典型推演','预置即时展开，自定义问题可在线讲解'],['10道标准题及10道变式','逐选项错因、教材回溯、同考点巩固'],['5份实际试用反馈','保留姓名与原文，平均帮助评分3.8/5']],[CW*.3,CW*.7]),Spacer(1,16),p('本项目为单知识模块课程伴学原型，不替代教师授课或临床诊疗。说明书区分已实现、已验证与后续计划。','SmallCN'),PageBreak()]
lines=md.splitlines();i=0
while i<len(lines):
    line=lines[i].strip();i+=1
    if not line or line.startswith('# ') or (i<10 and not line.startswith('##')):continue
    if line.startswith('## '):story.append(p(line[3:],'H1CN'));continue
    if line.startswith('### '):story.append(p(line[4:],'H2CN'));continue
    if line=='<!--SUBMISSION-ARCHITECTURE-->':story.append(Architecture());continue
    if line=='<!--FEEDBACK-->':continue
    if line=='<!--CURRENT-UI-->':
        for name,caption in [('01-考点切换-护理.png','图1 当前网站：护理考点的课程内容、推演与题目联动。'),('03-错题错因复盘.png','图2 当前网站：错选后的逐选项复盘与同考点巩固入口。')]:
            file=ROOT/'docs/WorkBuddy使用证明/02-功能验收与测试/证据截图'/name
            story.extend([fit_image(file,max_height=285),p(caption,'SmallCN'),Spacer(1,8)])
        continue
    if line=='<!--BLUEPRINT-->':
        story.append(p('附表：标准命题考点映射','H2CN'))
        items=[['题号','考点','认知层级','对应教材章节']]
        for q in KB['quizzes']:items.append([q['id'],next(t['short'] for t in KB['topics'] if t['id']==q['topicId']),q['cognitiveLevel'],'；'.join(a['title']+' · '+a['locator'] for a in q['textbookAnchors'])])
        story += [table(items,[CW*.07,CW*.16,CW*.17,CW*.60]),Spacer(1,10)];continue
    if line=='<!--SOURCES-->':
        story.append(p('教材与公开指南来源','H2CN'))
        for b in KB['textbooks']:story += [p(b['title']+'，ISBN '+b['isbn']+'；'+b['locator']),p(b['url'],'SmallCN')]
        for s in KB['sources']:story += [p(s['title']+'；'+s['citation']+'；定位：'+s['locator']),p(s['url'],'SmallCN')]
        continue
    if line.startswith('<!--'):continue
    if line.startswith('|'):
        block=[line]
        while i<len(lines) and lines[i].strip().startswith('|'):block.append(lines[i].strip());i+=1
        cells=[]
        for row in block:
            if re.fullmatch(r'\|[\s:|\-]+\|',row):continue
            cells.append([c.strip().replace('\\|','|') for c in re.split(r'(?<!\\)\|',row[1:-1])])
        if cells and cells[0][0]=='姓名':
            for r in cells[1:]:
                story.append(KeepTogether([p(r[0]+'｜'+r[1]+'｜评分 '+r[3],'H2CN'),p('体验模块：'+r[2],'SmallCN'),p('使用感受（原文）：'+r[4]),p('改进建议（原文）：'+r[5]),Spacer(1,5)]))
        elif cells:
            n=len(cells[0]);widths=([CW*.25,CW*.30,CW*.45] if n==3 else None);story += [table(cells,widths),Spacer(1,9)]
        continue
    image=re.match(r'^!\[([^\]]+)\]\(([^)]+)\)$',line)
    if image:
        file=ROOT/'docs/submission'/image.group(2)
        if file.exists():story += [fit_image(file),p(image.group(1),'SmallCN')]
        continue
    story.append(p(re.sub(r'^\d+\. ','',line)))

body=TMP/'body.pdf';SimpleDocTemplate(str(body),pagesize=A4,rightMargin=M,leftMargin=M,topMargin=43,bottomMargin=49,title=CFG['projectTitle'],author='2的10次幂 · 杨哲').build(story,onFirstPage=footer,onLaterPages=footer)
proofs=[
 ('docs/WorkBuddy使用证明/01-原始开发与界面方案/01-02版本开发任务与交付.png','附录图A1｜02版本原始开发任务与交付记录','原始任务、开发交付说明与study2地址可见。最终Study3参考其配色与布局；旧版页码不作为最终引用。'),
 ('docs/WorkBuddy使用证明/01-原始开发与界面方案/02-02版本前端排查与界面方案.png','附录图A2｜前端问题排查与界面改进记录','画面保留前端缺陷、交互展开、关系图与服务端限流风险的排查描述，作为历史开发协作证据。'),
 ('docs/WorkBuddy使用证明/03-提交材料校验/03-提交材料核对与产物.png','附录图A3｜最终提交材料审查与实际文稿产物','材料审查产生了具体差距清单及Markdown文稿。本项目据此进行最终一致性复核，并保留其未读取通知、未操作验收等限制。')]
proof_pdf=TMP/'proof.pdf';pw,ph=landscape(A4);proof_story=[]
for index,(name,title,caption) in enumerate(proofs):
    if index:proof_story.append(PageBreak())
    proof_story += [p(title,'H1CN'),fit_image(ROOT/name,width=pw-72,max_height=ph-142),p(caption,'SmallCN')]
body_pages=len(PdfReader(body).pages)
proof_footer=lambda c,d:footer(c,d,body_pages)
SimpleDocTemplate(str(proof_pdf),pagesize=landscape(A4),rightMargin=36,leftMargin=36,topMargin=25,bottomMargin=42,title='WorkBuddy实际使用证明',author='2的10次幂').build(proof_story,onFirstPage=proof_footer,onLaterPages=proof_footer)
writer=PdfWriter()
for file in [body,proof_pdf]:writer.append(PdfReader(file))
writer.add_metadata({'/Title':'A03 内科学·传染病学数字伴学工作台 项目说明书','/Author':'2的10次幂 · 杨哲','/Subject':'含实名试用反馈及WorkBuddy使用证明'})
target=OUT/'02-项目说明书.pdf'
with target.open('wb') as f:writer.write(f)
reader=PdfReader(target);text='\n'.join(page.extract_text() or '' for page in reader.pages)
for token in ['杨哲','M440224101','邱宇强','江媛','张新成','方子昊','白璐','附录图A1','附录图A2','附录图A3']:
    if token not in text:raise RuntimeError('Missing final PDF content: '+token)
for token in ['截图整理中','WorkBuddy执行中','不作为已齐备的最终提交件','真实试用者1（采集后填写）']:
    if token in text:raise RuntimeError('Unfinished placeholder remains: '+token)
print(json.dumps({'pdf':str(target),'pages':len(reader.pages),'bytes':target.stat().st_size,'realNamesPreserved':True,'workbuddyScreenshots':3},ensure_ascii=False))
