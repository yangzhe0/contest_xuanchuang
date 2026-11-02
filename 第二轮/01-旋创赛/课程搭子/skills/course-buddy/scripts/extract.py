"""Extract supplied PDF, DOCX or HTML without executing document content."""
import json, sys, re, zipfile
from html.parser import HTMLParser
from xml.etree import ElementTree

class PageText(HTMLParser):
    def __init__(self):
        super().__init__(); self.skip=0; self.lines=[]
    def handle_starttag(self, tag, attrs):
        if tag in ('script','style','nav','header','footer','noscript'): self.skip+=1
        if not self.skip and tag in ('p','h1','h2','h3','h4','li','tr','section','article','br'): self.lines.append('\n')
    def handle_endtag(self, tag):
        if tag in ('script','style','nav','header','footer','noscript') and self.skip: self.skip-=1
        if not self.skip and tag in ('p','h1','h2','h3','li','tr'): self.lines.append('\n')
    def handle_data(self, data):
        if not self.skip: self.lines.append(data)

path, kind = sys.argv[1:3]
segments=[]
if kind=='pdf':
    try:
        from pypdf import PdfReader
        document=PdfReader(path)
        count=len(document.pages)
        extract_page=lambda number: document.pages[number-1].extract_text() or ''
    except ImportError:
        try:
            import fitz
            document=fitz.open(path)
            count=len(document)
            extract_page=lambda number: document[number-1].get_text()
        except ImportError:
            sys.exit('PDF文字提取需要PyMuPDF或pypdf；也可由宿主读取指定页后以带页码摘录导入。')
    requested=sys.argv[3] if len(sys.argv)>3 else ''
    chosen=set()
    if requested:
        for part in requested.split(','):
            bounds=[int(x) for x in part.split('-')]
            if len(bounds)>2 or min(bounds)<1 or max(bounds)>count or bounds[-1]<bounds[0]: sys.exit('PDF页码范围无效')
            chosen.update(range(bounds[0],bounds[-1]+1))
    else: chosen=set(range(1,count+1))
    for number in sorted(chosen):
        text=extract_page(number)
        if not text.strip(): sys.exit(f'PDF第{number}页未取得文字；请由宿主查看页面并OCR，不能把空白当作已读。')
        for line, value in enumerate(text.splitlines(),1):
            if value.strip(): segments.append({'locator':f'PDF页{number}，文字行{line}','text':value.strip()})
elif kind=='docx':
    with zipfile.ZipFile(path) as document:
        tree=ElementTree.fromstring(document.read('word/document.xml'))
    ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    for number,p in enumerate(tree.findall('.//w:p',ns),1):
        value=''.join(t.text or '' for t in p.findall('.//w:t',ns))
        if value.strip(): segments.append({'locator':f'段落{number}','text':value.strip()})
elif kind=='html':
    with open(path,encoding='utf-8-sig') as source: text=source.read()
    parser=PageText(); parser.feed(text)
    for number,value in enumerate(''.join(parser.lines).splitlines(),1):
        value=re.sub(r'\s+',' ',value).strip()
        if value: segments.append({'locator':f'网页提取行{number}','text':value})
else: sys.exit('不支持的格式')
print(json.dumps({'segments':segments,'method':kind+'_text_extraction'},ensure_ascii=False))
