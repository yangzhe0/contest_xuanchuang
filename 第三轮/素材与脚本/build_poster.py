# -*- coding: utf-8 -*-
import os
import sys
import shutil
from pathlib import Path
from PIL import Image, ImageFilter
from pptx import Presentation
from pptx.util import Cm, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

sys.stdout.reconfigure(encoding='utf-8')

ROOT = Path(__file__).resolve().parents[2]  # 仓库根：第三轮/素材与脚本/ → ../..
TEMPLATE_PATH = ROOT / "第三轮" / "官方文件" / "展示模板-易拉宝_80x200cm.pptx"
OUT_DIR = ROOT / "第三轮" / "展示版面"
ASSETS_DIR = OUT_DIR / "assets"
OUT_DIR.mkdir(parents=True, exist_ok=True)
ASSETS_DIR.mkdir(parents=True, exist_ok=True)

PPTX_MAIN = OUT_DIR / "赛道一（03）2的10次幂.pptx"
PPTX_ALT = OUT_DIR / "赛道一（3）2的10次幂.pptx"
PPTX_LONG = OUT_DIR / "旋创赛-赛道一-内科学·传染病学数字伴学工作台-杨哲-展示版面.pptx"
PDF_MAIN = OUT_DIR / "赛道一（03）2的10次幂.pdf"
PREVIEW_PNG = OUT_DIR / "展示版面预览.png"

BP_ASSETS = ROOT / "第三轮" / "简明商业计划书" / "assets"  # 去重后二维码/配图唯一副本
QR_STUDY3 = BP_ASSETS / "qr_study3.png"
QR_VOTE = ASSETS_DIR / "qr_vote.png"  # 投票码仅在处理后素材中保留的唯一副本

# Crop out empty browser side gutters & scrollbar (165..2035 x 0..1173 -> 1870x1173)
# and upscale 2x with Lanczos + crisp UnsharpMask so screenshots are ultra-sharp in PPTX/PDF
RAW_S1 = ROOT / "ScreenShot_2026-11-09_040947_931.png"
RAW_S2 = ROOT / "ScreenShot_2026-11-09_041014_101.png"
IMG_UI_1 = ASSETS_DIR / "ui_overview_hd.png"
IMG_UI_2 = ASSETS_DIR / "ui_diagnosis_hd.png"

for src, dst in [(RAW_S1, IMG_UI_1), (RAW_S2, IMG_UI_2)]:
    if src.exists():
        with Image.open(src) as im:
            cropped = im.crop((165, 0, 2035, 1173))
            upscaled = cropped.resize((cropped.width * 2, cropped.height * 2), resample=Image.Resampling.LANCZOS)
            sharpened = upscaled.filter(ImageFilter.UnsharpMask(radius=1.2, percent=130, threshold=2))
            sharpened.save(dst, format="PNG", dpi=(600, 600), compress_level=1)

# Color Palette
C_NAVY = RGBColor(0x10, 0x2A, 0x43)      # Deep academic navy
C_TEAL = RGBColor(0x0D, 0x7A, 0x75)      # Clinical teal
C_TEAL_LIGHT = RGBColor(0xE6, 0xF4, 0xF1)# Soft teal tint
C_ORANGE = RGBColor(0xD9, 0x6B, 0x1E)    # Warm template accent orange
C_ORANGE_DARK = RGBColor(0x9A, 0x34, 0x12)
C_ORANGE_BG = RGBColor(0xFF, 0xF4, 0xE6) # Soft warm tint
C_INK = RGBColor(0x10, 0x18, 0x20)       # Primary dark ink
C_SLATE = RGBColor(0x33, 0x4E, 0x68)     # Secondary slate text
C_MUTED = RGBColor(0x62, 0x7D, 0x98)     # Muted caption text
C_WHITE = RGBColor(0xFF, 0xFF, 0xFF)
C_CANVAS = RGBColor(0xF4, 0xF6, 0xF9)    # Crisp light background inside main frame
C_BORDER = RGBColor(0xCB, 0xD5, 0xE1)    # Subtle card border
C_AMBER_BG = RGBColor(0xFF, 0xF8, 0xE7)  # Compliance alert background
C_AMBER_BD = RGBColor(0xD9, 0x77, 0x06)  # Compliance alert border


def set_run(run, text, size_pt, bold=False, color=C_INK, font_name="微软雅黑"):
    run.text = text
    run.font.name = font_name
    run.font.size = Pt(size_pt)
    run.font.bold = bold
    run.font.color.rgb = color


def add_box(slide, x_cm, y_cm, w_cm, h_cm, fill_color=C_WHITE, line_color=None, line_pt=1.0, rounded=False):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    sp = slide.shapes.add_shape(shape_type, Cm(x_cm), Cm(y_cm), Cm(w_cm), Cm(h_cm))
    if rounded and hasattr(sp, "adjustments") and len(sp.adjustments) > 0:
        sp.adjustments[0] = 0.03
    if fill_color is not None:
        sp.fill.solid()
        sp.fill.fore_color.rgb = fill_color
    else:
        sp.fill.background()
    if line_color is not None:
        sp.line.color.rgb = line_color
        sp.line.width = Pt(line_pt)
    else:
        sp.line.fill.background()
    return sp


def add_section_header(slide, x_cm, y_cm, w_cm, h_cm, num_str, title_str, right_tag=""):
    add_box(slide, x_cm, y_cm, w_cm, h_cm, fill_color=C_NAVY, line_color=None, rounded=False)
    badge_w = 1.60
    badge = add_box(slide, x_cm, y_cm, badge_w, h_cm, fill_color=C_ORANGE, line_color=None, rounded=False)
    tf_b = badge.text_frame
    tf_b.word_wrap = False
    tf_b.margin_left = tf_b.margin_right = tf_b.margin_top = tf_b.margin_bottom = 0
    tf_b.vertical_anchor = MSO_ANCHOR.MIDDLE
    p_b = tf_b.paragraphs[0]
    p_b.alignment = PP_ALIGN.CENTER
    set_run(p_b.add_run(), num_str, 17.0, bold=True, color=C_WHITE)

    tb = slide.shapes.add_textbox(Cm(x_cm + badge_w + 0.32), Cm(y_cm), Cm(w_cm - badge_w - 0.45), Cm(h_cm))
    tf = tb.text_frame
    tf.word_wrap = False
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    set_run(p.add_run(), title_str, 16.0, bold=True, color=C_WHITE)
    if right_tag:
        set_run(p.add_run(), f"   ｜   {right_tag}", 12.6, bold=False, color=RGBColor(0x99, 0xF6, 0xE4))


def add_card_with_paragraphs(slide, x_cm, y_cm, w_cm, h_cm, title, items,
                             header_bg=C_TEAL_LIGHT, header_color=C_NAVY,
                             accent_color=C_TEAL, title_size=13.0, body_size=11.4,
                             line_spacing=1.13, space_after_pt=2.2, header_align=PP_ALIGN.LEFT):
    card = add_box(slide, x_cm, y_cm, w_cm, h_cm, fill_color=C_WHITE, line_color=C_BORDER, line_pt=1.0)
    add_box(slide, x_cm, y_cm, w_cm, 0.12, fill_color=accent_color, line_color=None)
    hdr_h = 0.80
    hdr = add_box(slide, x_cm, y_cm + 0.12, w_cm, hdr_h, fill_color=header_bg, line_color=None)
    tf_h = hdr.text_frame
    tf_h.word_wrap = False
    tf_h.margin_left = Cm(0.26)
    tf_h.margin_right = Cm(0.20)
    tf_h.margin_top = tf_h.margin_bottom = 0
    tf_h.vertical_anchor = MSO_ANCHOR.MIDDLE
    p_h = tf_h.paragraphs[0]
    p_h.alignment = header_align
    set_run(p_h.add_run(), title, title_size, bold=True, color=header_color)

    tb = slide.shapes.add_textbox(Cm(x_cm + 0.26), Cm(y_cm + 0.12 + hdr_h + 0.08),
                                  Cm(w_cm - 0.52), Cm(h_cm - hdr_h - 0.24))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.TOP

    for idx, item in enumerate(items):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.LEFT
        p.line_spacing = line_spacing
        p.space_after = Pt(space_after_pt)
        if isinstance(item, tuple):
            lead, rest = item
            set_run(p.add_run(), lead, body_size, bold=True, color=C_NAVY)
            set_run(p.add_run(), rest, body_size, bold=False, color=C_INK)
        else:
            set_run(p.add_run(), item, body_size, bold=False, color=C_INK)
    return card


def build():
    prs = Presentation(str(TEMPLATE_PATH))
    slide = prs.slides[0]

    by_id = {sp.shape_id: sp for sp in slide.shapes}

    # 1. Update Top Header Shapes
    if 5 in by_id:
        sp = by_id[5]
        sp.left, sp.top, sp.width, sp.height = Cm(28.50), Cm(8.05), Cm(9.00), Cm(2.10)
        tf = sp.text_frame
        tf.clear()
        p = tf.paragraphs[0]
        p.alignment = PP_ALIGN.RIGHT
        set_run(p.add_run(), "NO. 03", 40, bold=True, color=C_INK)

    if 7 in by_id:
        sp = by_id[7]
        sp.left, sp.top, sp.width, sp.height = Cm(2.53), Cm(11.05), Cm(26.50), Cm(1.60)
        tf = sp.text_frame
        tf.clear()
        p = tf.paragraphs[0]
        set_run(p.add_run(), "赛道一：智慧树·大健康学习与实践智能体（方向A）", 23, bold=True, color=C_ORANGE_DARK)

    if 8 in by_id:
        sp = by_id[8]
        sp.left, sp.top, sp.width, sp.height = Cm(2.53), Cm(12.70), Cm(25.00), Cm(5.40)
        tf = sp.text_frame
        tf.word_wrap = True
        tf.clear()
        p1 = tf.paragraphs[0]
        p1.line_spacing = 1.02
        set_run(p1.add_run(), "内科学·传染病学", 54, bold=True, color=C_INK)
        p2 = tf.add_paragraph()
        p2.line_spacing = 1.02
        set_run(p2.add_run(), "数字伴学工作台", 54, bold=True, color=C_INK)

    if 39 in by_id:
        sp = by_id[39]
        sp.left, sp.top, sp.width, sp.height = Cm(2.53), Cm(18.55), Cm(26.50), Cm(1.60)
        tf = sp.text_frame
        tf.clear()
        p = tf.paragraphs[0]
        set_run(p.add_run(), "INFECTIOUS DISEASES DIGITAL COMPANION WORKBENCH", 21, bold=True, color=C_NAVY)

    if 2 in by_id:
        sp = by_id[2]
        sp.left, sp.top, sp.width, sp.height = Cm(2.53), Cm(20.40), Cm(17.10), Cm(2.60)
        tf = sp.text_frame
        tf.word_wrap = True
        tf.clear()
        p = tf.paragraphs[0]
        p.line_spacing = 1.15
        set_run(p.add_run(), "教材×指南双锚点驱动的病毒性肝炎动态沙盘与三步临床推演伴学系统", 21, bold=True, color=C_TEAL)

    if 13 in by_id:
        el = by_id[13]._element
        el.getparent().remove(el)

    if QR_STUDY3.exists():
        slide.shapes.add_picture(str(QR_STUDY3), Cm(3.02), Cm(25.89), Cm(3.63), Cm(3.63))

    if 14 in by_id:
        el = by_id[14]._element
        el.getparent().remove(el)

    if QR_VOTE.exists():
        slide.shapes.add_picture(str(QR_VOTE), Cm(9.55), Cm(25.89), Cm(3.63), Cm(3.63))

    # Info card placed cleanly below the orange horizontal bar (y=27.60cm, h=4.05cm)
    hdr_card = add_box(slide, 14.30, 27.60, 17.60, 4.05, fill_color=RGBColor(0xFF, 0xF9, 0xF2),
                       line_color=C_ORANGE, line_pt=1.5, rounded=True)
    tf_hc = hdr_card.text_frame
    tf_hc.word_wrap = True
    tf_hc.margin_left = Cm(0.40)
    tf_hc.margin_right = Cm(0.35)
    tf_hc.margin_top = tf_hc.margin_bottom = Cm(0.18)
    tf_hc.vertical_anchor = MSO_ANCHOR.MIDDLE
    hc_lines = [
        ("◆ 线上免登录体验：", "https://study3.zheoi.com（扫码即开，支持桌面/手机及导览）"),
        ("◆ 参赛团队与编号：", "赛道一（03）2的10次幂 ｜ 负责人：杨哲 ｜ 指导教师：许雪花"),
        ("◆ 权威双锚点底座：", "人卫版《传染病学》《内科学》《内科护理学》× 学会4部指南条款"),
    ]
    for idx, (k, v) in enumerate(hc_lines):
        p = tf_hc.paragraphs[0] if idx == 0 else tf_hc.add_paragraph()
        p.alignment = PP_ALIGN.LEFT
        p.line_spacing = 1.18
        p.space_after = Pt(2)
        set_run(p.add_run(), k, 12.8, bold=True, color=C_NAVY)
        set_run(p.add_run(), v, 12.4, bold=False, color=C_INK)

    # 2. Clean up template placeholders in Main & Bottom frames
    for rem_id in [17, 22, 18, 23]:
        if rem_id in by_id:
            el = by_id[rem_id]._element
            el.getparent().remove(el)

    for canvas_id in [21, 16, 20]:
        if canvas_id in by_id:
            by_id[canvas_id].fill.solid()
            by_id[canvas_id].fill.fore_color.rgb = C_CANVAS

    # =========================================================================
    # MAIN AREA: x = 2.53cm, y = 33.63cm, w = 34.97cm, h = 48.17cm (to 81.80cm)
    # =========================================================================
    X0 = 2.95
    W0 = 34.13

    # -------------------------------------------------------------------------
    # SECTION 01: 背景、目标用户与痛点 (y = 33.90 to 41.75cm, h = 7.85cm)
    # -------------------------------------------------------------------------
    Y1 = 33.90
    add_section_header(
        slide, X0, Y1, W0, 1.00, "01",
        "背景、目标用户与多维痛点｜聚焦医护核心课“病毒性肝炎血清学与鉴别”",
        "智慧树赛道方向A：大健康课程私人学习搭子"
    )

    add_card_with_paragraphs(
        slide, X0, Y1 + 1.12, 10.70, 6.72,
        "◆ 目标用户画像与核心场景",
        [
            ("• 临床医学学生：", "攻克病原分型、乙肝五项动态演变、窗口期双阴性与隐匿性感染（OBI）鉴别逻辑。"),
            ("• 护理学及大健康学生：", "掌握重型肝炎病情观察、肝性脑病诱因排查与饮食/灌肠禁忌，纠正过期口诀。"),
            ("• 专业课任课教师：", "需来源可核查、推演路径可复现的课堂动态演示与课后伴学工具。"),
            ("• 核心诉求：", "少等待 · 能动手 · 看懂错因 · 有据可查（单模块深耕闭环，不虚夸全科覆盖）。"),
        ],
        header_bg=C_TEAL_LIGHT, header_color=C_NAVY, accent_color=C_TEAL,
        title_size=13.0, body_size=11.3, line_spacing=1.11, space_after_pt=1.8
    )

    GX = 13.90
    GW = 11.44
    GH = 3.26
    add_card_with_paragraphs(
        slide, GX, Y1 + 1.12, GW, GH,
        "▸ 显性痛点：死记口诀难迁移至临床情境题",
        [
            ("• 口诀失灵：", "能背“大三阳/小三阳”，却难解释窗口期双阴性、孤立核心抗体或e抗原阴性复制。"),
            ("• 护理误区：", "易将旧口诀机械扩大为肝性脑病“长期绝对禁蛋白”，缺乏证据链与限定条件意识。"),
        ],
        header_bg=C_ORANGE_BG, header_color=C_ORANGE_DARK, accent_color=C_ORANGE,
        title_size=12.8, body_size=11.2, line_spacing=1.10, space_after_pt=1.5
    )
    add_card_with_paragraphs(
        slide, GX + GW + 0.30, Y1 + 1.12, GW, GH,
        "▸ 潜在需求：权威双源锚定，杜绝AI无据幻觉",
        [
            ("• 边界失焦：", "通用问答缺乏固定课程边界，解释易脱离教材体系；常规题库仅给对错，难溯源教材切片。"),
            ("• 双锚点刚需：", "医护学习要求每一步结论均可回溯至人卫版规划教材具体章节与最新临床指南条款。"),
        ],
        header_bg=C_TEAL_LIGHT, header_color=C_NAVY, accent_color=C_TEAL,
        title_size=12.8, body_size=11.2, line_spacing=1.10, space_after_pt=1.5
    )
    add_card_with_paragraphs(
        slide, GX, Y1 + 1.12 + GH + 0.20, GW, GH,
        "▸ 心理需求：低挫败感启发追问与零等待反馈",
        [
            ("• 畏难与盲猜：", "面对多指标合成化验单易产生认知过载；长文本说教或数十秒网络等待易打断推理心流。"),
            ("• 启发式陪伴：", "需要“先拨动开关看变化 → 二选一轻量反问 → 拆解机制时间轴”的渐进式正向激励。"),
        ],
        header_bg=C_TEAL_LIGHT, header_color=C_NAVY, accent_color=C_NAVY,
        title_size=12.8, body_size=11.2, line_spacing=1.10, space_after_pt=1.5
    )
    add_card_with_paragraphs(
        slide, GX + GW + 0.30, Y1 + 1.12 + GH + 0.20, GW, GH,
        "▸ 未来需求：构建可迁移的临床鉴别思维闭环",
        [
            ("• 防背答案：", "单次看懂解析不等于真正消化，换一组限制条件仍易拿不准（真实试用反馈核心痛点）。"),
            ("• 能力跃迁：", "从“背诵单一结论”走向“识别证据→保留鉴别→定位错因切片→独立变式检验”的综合应用。"),
        ],
        header_bg=C_ORANGE_BG, header_color=C_ORANGE_DARK, accent_color=C_ORANGE,
        title_size=12.8, body_size=11.2, line_spacing=1.10, space_after_pt=1.5
    )

    # -------------------------------------------------------------------------
    # SECTION 02: 解决方案、核心功能、技术路径与创新点 (y = 41.95 to 52.75cm, h = 10.80cm)
    # -------------------------------------------------------------------------
    Y2 = 41.95
    add_section_header(
        slide, X0, Y2, W0, 1.00, "02",
        "解决方案、五步伴学闭环、技术路径与三旋翼架构创新",
        "来源 · 交互 · 推演 · 作答 · 复盘同屏联动"
    )

    steps = [
        ("① 重点梳理·双锚点", [
            ("五大核心考点图谱：", "病原传播、五项动态、窗口与隐匿、肝衰竭分期、脑病与护理。"),
            ("双源可核查：", "锚定3部人卫教材与4部学会指南；按本机答题实时更新掌握状态。"),
        ]),
        ("② 动态沙盘·192状态", [
            ("多维指标拨动：", "乙肝五项阴阳开关 + 核心IgM/IgG分型 + 补充HBV DNA + 12典型组合。"),
            ("确定性全覆盖：", "全部192种布尔/分型状态本地即时判读或非典型兜底，零网络等待。"),
        ]),
        ("③ 启发推演·三步拆解", [
            ("渐进式三步卡：", "①病案线索&二选一反问 → ②免疫/病理机制时间轴 → ③考场避坑口诀。"),
            ("预置+在线双轨：", "内置6组典型推演秒开卡片；自定义问题与非预置报告支持在线追问。"),
        ]),
        ("④ 靶向自测·A2/A3题", [
            ("10道原创标准题：", "按执业医/护考A2/A3情境组织，逐题标注认知层级与教材章节映射。"),
            ("5处指南误区对照：", "显式纠偏小三阳复制、OBI定义、IgM解读、脑病蛋白与肝衰竭分期。"),
        ]),
        ("⑤ 错因透视·变式巩固", [
            ("逐选项错因透视：", "点出思维偏差环节，一键定位左栏薄弱教材切片并闪烁，保留作答状态。"),
            ("防背题双保险：", "每题配独立预置变式（共10道），并支持针对当前考点在线实时重命新题。"),
        ]),
    ]
    SW = 6.58
    SG = 0.307
    for idx, (st_title, st_items) in enumerate(steps):
        sx = X0 + idx * (SW + SG)
        add_card_with_paragraphs(
            slide, sx, Y2 + 1.12, SW, 4.70,
            st_title,
            st_items,
            header_bg=C_NAVY if idx % 2 == 0 else C_TEAL,
            header_color=C_WHITE,
            accent_color=C_ORANGE,
            title_size=12.5,
            body_size=10.8,
            line_spacing=1.10,
            space_after_pt=1.5,
            header_align=PP_ALIGN.CENTER
        )

    HW = (W0 - 0.33) / 2
    add_card_with_paragraphs(
        slide, X0, Y2 + 5.96, HW, 4.82,
        "◆ 技术路径与工程创新：预置确定性底座 + 主备在线网关容灾",
        [
            ("• 同源零依赖服务 + 本地前端组件：", "Node.js 22 同源后端搭配本地化 Tailwind / Alpine.js / Chart.js / Mermaid，无需加载外部CDN或安装Skill，打开浏览器即享完整交互。"),
            ("• 主备双通道网关与故障兜底：", "服务端隔离私密密钥（前端零暴露），主网关超时/失败自动切换备用网关，双通道异常明确返回课程兜底，绝不中断教学演示。"),
            ("• 并发安全与状态隔离：", "前端实现 requestSeq 递增校验，慢请求返回不覆盖新切换考点或新题；具备 Host/Origin 白名单、JSON 校验与独立测试沙箱。"),
        ],
        header_bg=C_TEAL_LIGHT, header_color=C_NAVY, accent_color=C_TEAL,
        title_size=12.8, body_size=11.0, line_spacing=1.11, space_after_pt=1.6
    )
    add_card_with_paragraphs(
        slide, X0 + HW + 0.33, Y2 + 5.96, HW, 4.82,
        "◆ 五处临床高频误区纠偏机制与“工程×设计×管理”三旋翼协同",
        [
            ("• 五处考场与临床误区显式对照：", "①小三阳≠停止复制；②孤立抗-HBc≠隐匿性乙肝（须核查HBV DNA）；③IgM阳性≠独立确定急性初感染；④肝性脑病护理≠长期绝对禁蛋白（参考1.2–1.5 g/(kg·d)按病情个体化）；⑤2018与2024肝衰竭分期标准不机械混用。"),
            ("• 三旋翼跨学科深度咬合：", "工程翼构建192状态判读引擎、主备AI网关与自动化测试；设计翼打造高密度三栏联动界面、动态沙盘与3分钟导览动线；管理翼结合护理学与健康管理背景开展课程对齐、伦理边界把关与用户试用评估。"),
        ],
        header_bg=C_ORANGE_BG, header_color=C_ORANGE_DARK, accent_color=C_ORANGE,
        title_size=12.8, body_size=11.0, line_spacing=1.11, space_after_pt=1.6
    )

    # -------------------------------------------------------------------------
    # SECTION 03: 成果展示：超大高清截图（去白边）、关键数据与真实反馈 (y = 52.95 to 70.45cm)
    # -------------------------------------------------------------------------
    Y3 = 52.95
    add_section_header(
        slide, X0, Y3, W0, 1.00, "03",
        "成果展示｜已上线Web系统高清实景、核心验证数据与5份实名试用反馈",
        "公开运行：https://study3.zheoi.com"
    )

    kpis = [
        ("5大考点 × 7部权威源", "人卫第10/7版3部教材 + 中华医学会4部指南条款双锚点"),
        ("192种沙盘状态全覆盖", "12组典型组合 + 6组预置三步推演本地毫秒级响应"),
        ("10道标准题 + 10道变式", "原创A2/A3合成临床情境题 + 5处高频指南误区显式纠偏"),
        ("5份实名反馈 均分3.8/5", "跨4个专业实测记录原文，自动化检查与集成测试全通过"),
    ]
    KW = (W0 - 0.30 * 3) / 4
    for idx, (k_big, k_sub) in enumerate(kpis):
        kx = X0 + idx * (KW + 0.30)
        kbox = add_box(slide, kx, Y3 + 1.12, KW, 1.68, fill_color=C_WHITE,
                       line_color=C_TEAL if idx % 2 == 0 else C_ORANGE, line_pt=1.5, rounded=True)
        ktf = kbox.text_frame
        ktf.word_wrap = True
        ktf.margin_left = ktf.margin_right = Cm(0.18)
        ktf.margin_top = ktf.margin_bottom = Cm(0.05)
        ktf.vertical_anchor = MSO_ANCHOR.MIDDLE
        kp1 = ktf.paragraphs[0]
        kp1.alignment = PP_ALIGN.CENTER
        set_run(kp1.add_run(), k_big, 14.8, bold=True, color=C_NAVY if idx % 2 == 0 else C_ORANGE_DARK)
        kp2 = ktf.add_paragraph()
        kp2.alignment = PP_ALIGN.CENTER
        set_run(kp2.add_run(), k_sub, 9.8, bold=False, color=C_SLATE)

    # FULL-WIDTH LARGE TIGHT-CROPPED SCREENSHOTS ROW (1870x1173 ratio -> 16.60cm x 10.41cm!)
    SY = Y3 + 2.94
    CARD_W = (W0 - 0.33) / 2   # 16.90 cm each
    IMG_W = CARD_W - 0.30      # 16.60 cm image width
    IMG_H = IMG_W * (1173.0 / 1870.0)  # 10.413 cm exact aspect ratio!
    SH = IMG_H + 0.72          # 11.13 cm card height

    add_box(slide, X0, SY, CARD_W, SH, fill_color=C_WHITE, line_color=C_BORDER, line_pt=1.2)
    if IMG_UI_1.exists():
        slide.shapes.add_picture(str(IMG_UI_1), Cm(X0 + 0.15), Cm(SY + 0.14), Cm(IMG_W), Cm(IMG_H))
    tb_s1 = slide.shapes.add_textbox(Cm(X0 + 0.15), Cm(SY + IMG_H + 0.18), Cm(IMG_W), Cm(0.48))
    tf_s1 = tb_s1.text_frame
    tf_s1.word_wrap = False
    tf_s1.margin_left = tf_s1.margin_right = tf_s1.margin_top = tf_s1.margin_bottom = 0
    p_s1 = tf_s1.paragraphs[0]
    p_s1.alignment = PP_ALIGN.CENTER
    set_run(p_s1.add_run(), "▲ 图1 工作台全景：五大核心考点全景图、课程卡片、启发式临床推演与五维掌握度雷达同屏联动", 10.0, bold=True, color=C_NAVY)

    X_S2 = X0 + CARD_W + 0.33
    add_box(slide, X_S2, SY, CARD_W, SH, fill_color=C_WHITE, line_color=C_BORDER, line_pt=1.2)
    if IMG_UI_2.exists():
        slide.shapes.add_picture(str(IMG_UI_2), Cm(X_S2 + 0.15), Cm(SY + 0.14), Cm(IMG_W), Cm(IMG_H))
    tb_s2 = slide.shapes.add_textbox(Cm(X_S2 + 0.15), Cm(SY + IMG_H + 0.18), Cm(IMG_W), Cm(0.48))
    tf_s2 = tb_s2.text_frame
    tf_s2.word_wrap = False
    tf_s2.margin_left = tf_s2.margin_right = tf_s2.margin_top = tf_s2.margin_bottom = 0
    p_s2 = tf_s2.paragraphs[0]
    p_s2.alignment = PP_ALIGN.CENTER
    set_run(p_s2.add_run(), "▲ 图2 错因复盘实景：A2/A3靶向训练、错因透视复盘单（错选思维还原）与一键定位薄弱教材切片", 10.0, bold=True, color=C_NAVY)

    # Below Screenshots: Full-width Real User Feedbacks & Verification Boundary Card (h = 3.20cm)
    add_card_with_paragraphs(
        slide, X0, SY + SH + 0.15, W0, 3.20,
        "◆ 校内5份实名试用反馈（均分3.8/5）与成果验证边界（实名保留原文，严格区分“已实现能力”与“待验证计划”）",
        [
            ("• 5份实名试用反馈：", "邱宇强（光学工程研三｜4/5）：“三步推演比直接甩答案顺畅，能理清指标间逻辑关系”；江媛（数媒研二｜4/5）：“调指标立马看到解析变化，比干巴巴文字强多了”；张新成（数媒研二｜3/5）：“跟着3分钟导览走顺理成章很多”；方子昊（数据计算大四｜4/5）：“选错直接点出哪个环节想偏了，变式题可接着练”；白璐（养老服务管理大三｜4/5）：“护理贴合度高，错因敲醒想当然误区，教材与题目打通方便”。"),
            ("• 改进闭环与客观边界：", "针对试用者提出的“扩充多限制条件病例、英文缩写即点解释弹窗、强化首次进入引导、错题间隔穿插复习、优化手机端翻页提示”5项建议已形成迭代清单；当前聚焦病毒性肝炎单模块，小样本用于验证易用性与可理解性，不夸大为医护专业大样本提分证明。"),
        ],
        header_bg=C_TEAL_LIGHT, header_color=C_NAVY, accent_color=C_TEAL,
        title_size=12.4, body_size=10.3, line_spacing=1.09, space_after_pt=1.5
    )

    # -------------------------------------------------------------------------
    # SECTION 04: 应用前景、商业化路径与落地计划 (y = 70.60 to 81.55cm, h = 10.95cm)
    # -------------------------------------------------------------------------
    Y4 = 70.60
    add_section_header(
        slide, X0, Y4, W0, 1.00, "04",
        "应用前景、商业化路径与科创营落地行动计划",
        "单模块标杆验证 → 核心课插件矩阵 → 智慧树平台生态协同"
    )

    CW3 = (W0 - 0.30 * 2) / 3
    CH3 = 7.35
    add_card_with_paragraphs(
        slide, X0, Y4 + 1.12, CW3, CH3,
        "◆ 应用前景与差异化产品定位",
        [
            ("• 填补医护伴学空白：", "教材重框架、通用AI易越界、常规题库缺推演；本系统将“双锚点溯源+动态沙盘+三步推演+错因回溯”合而为一。"),
            ("• 三大高频教学场景：", "①医护学生日常课后复盘；②执业医/护考A2/A3情境题避坑冲刺；③任课教师课堂动态演示化验单演变。"),
            ("• 低成本跨章节复制：", "知识库（knowledge_base.json）与前端推演引擎解耦，可快速扩展至内科学、传染病学、护理学其他高频难点。"),
        ],
        header_bg=C_TEAL_LIGHT, header_color=C_NAVY, accent_color=C_TEAL,
        title_size=12.8, body_size=11.1, line_spacing=1.12, space_after_pt=2.0
    )
    add_card_with_paragraphs(
        slide, X0 + CW3 + 0.30, Y4 + 1.12, CW3, CH3,
        "◆ 三阶段商业化与推广路径（B2B2C）",
        [
            ("• 阶段一｜校内小班试点（0→1）：", "以病毒性肝炎模块为样板，在医学院/护理学院任课教师审核下开展小班试用，验证迁移率与维护成本。"),
            ("• 阶段二｜高难章节伴学包（1→N）：", "横向扩展心衰、呼衰、酸碱失衡及重症护理等模块，形成标准化“动态沙盘+临床推演”交互课程包。"),
            ("• 阶段三｜智慧树平台与院校合作：", "作为智慧树慕课/新形态教材的章节互动插件或院校教研采购增值服务（注：当前尚未接入智慧树账号数据，属后续对接计划）。"),
        ],
        header_bg=C_ORANGE_BG, header_color=C_ORANGE_DARK, accent_color=C_ORANGE,
        title_size=12.8, body_size=11.1, line_spacing=1.12, space_after_pt=2.0
    )
    add_card_with_paragraphs(
        slide, X0 + (CW3 + 0.30) * 2, Y4 + 1.12, CW3, CH3,
        "◆ 科创营行动计划与专家智能体协同",
        [
            ("• 近期（体验与题库迭代）：", "落实5份试用反馈，上线英文缩写即点解释弹窗、错题间隔穿插复习与手机端进度提示；扩充多限制条件病例。"),
            ("• 中期（专家智能体+医学审核）：", "用好赛事设计、工程、管理专家智能体分身优化交互与商业验证；联合上海健康医学院、龙华医院顾问抽检题库。"),
            ("• 远期（企业课题对齐验收）：", "与智慧树赛道导师厘清正式场景、接口规范与运行条件，开展目标专业前后测对照验证。"),
        ],
        header_bg=C_TEAL_LIGHT, header_color=C_NAVY, accent_color=C_NAVY,
        title_size=12.8, body_size=11.1, line_spacing=1.12, space_after_pt=2.0
    )

    # Compliance & Ethics Banner at bottom of Main Area (y = 79.22cm, h = 2.22cm)
    comp_box = add_box(slide, X0, Y4 + 8.62, W0, 2.22, fill_color=C_AMBER_BG, line_color=C_AMBER_BD, line_pt=1.5, rounded=True)
    ctf = comp_box.text_frame
    ctf.word_wrap = True
    ctf.margin_left = ctf.margin_right = Cm(0.35)
    ctf.margin_top = ctf.margin_bottom = Cm(0.10)
    ctf.vertical_anchor = MSO_ANCHOR.MIDDLE
    cp1 = ctf.paragraphs[0]
    cp1.alignment = PP_ALIGN.LEFT
    cp1.line_spacing = 1.14
    set_run(cp1.add_run(), "【合规审核与医疗边界声明｜健康数据脱敏 & 非医疗建议提示】 ", 11.6, bold=True, color=RGBColor(0x92, 0x40, 0x0E))
    set_run(cp1.add_run(), "① 隐私与数据脱敏：本工作台全部病例与化验单均为原创合成教学情境，严禁输入或上传任何真实患者个人隐私信息；", 11.3, bold=False, color=C_INK)
    cp2 = ctf.add_paragraph()
    cp2.alignment = PP_ALIGN.LEFT
    cp2.line_spacing = 1.14
    set_run(cp2.add_run(), "② 严守医学教学边界：课程知识库严格溯源至人民卫生出版社规划教材及中华医学会公开指南（蛋白质1.2–1.5 g/(kg·d)等参数保留疾病与分级限定），仅供高校专业课程伴学与考前训练，不构成任何临床医疗诊断、处方或个人治疗建议。", 11.3, bold=False, color=C_INK)

    # =========================================================================
    # BOTTOM TEAM AREA:
    # Left box id=16: x=2.50, y=83.38, w=12.69, h=8.94cm
    # Right box id=20: x=15.74, y=83.38, w=21.76, h=8.94cm
    # =========================================================================
    add_card_with_paragraphs(
        slide, 2.75, 83.60, 12.20, 8.50,
        "◆ 三旋翼团队架构与指导教师/顾问团",
        [
            ("• 参赛团队：", "赛道一（03）2的10次幂"),
            ("• 指导教师：", "许雪花 讲师（上海工程技术大学 设计学院）"),
            ("• 校内顾问：", "张会彦、沈世勇（上海工程技术大学）"),
            ("• 医护顾问：", "孙鼎（上海中医药大学附属龙华医院）、刘婧（上海健康医学院）"),
            ("• 三旋翼跨院配置：", "数理与统计学院（工程翼×3）× 设计学院（设计翼×2）× 管理学院（管理翼×1）"),
            ("• 团队协作底座：", "依托多学科交叉优势与医工专家顾问指导，构建从医学知识溯源、前后端工程开发到交互视觉传达的完整闭环。"),
        ],
        header_bg=C_NAVY, header_color=C_WHITE, accent_color=C_ORANGE,
        title_size=13.0, body_size=11.1, line_spacing=1.13, space_after_pt=2.2
    )

    add_card_with_paragraphs(
        slide, 16.00, 83.60, 21.25, 8.50,
        "◆ 团队成员与分工 & 团队简介（168字）",
        [
            ("• 杨　哲（队长｜光学工程研三）：", "系统整体架构、前后端全栈开发、主备模型网关容灾与医学双锚点知识库工程整合。"),
            ("• 邱宇强（光学工程研三）：", "课程痛点调研、乙肝血清学192种状态判读核验与系统集成测试分析。"),
            ("• 方子昊（数据计算及应用大四）：", "A2/A3临床情境题库与变式数据结构构建、错因分类映射与试用数据统计。"),
            ("• 江　媛（数媒与影像数字化研二）：", "工作台三栏视觉规范、动态沙盘交互状态设计与易拉宝展示版面设计。"),
            ("• 张新成（数媒与影像数字化研二）：", "3分钟路演导览动线设计、知识图谱与时间轴可视化、演示视频编导制作。"),
            ("• 白　璐（养老服务管理大三）：", "护理学与大健康课程需求对齐、校内真实用户试用组织、合规复核与项目管理。"),
            ("【团队简介（168字）】", "“2的10次幂”是由数理、设计、管理三学院6名本硕学生组成的“三旋翼”协同团队。工程翼具备全栈Web开发、AI网关容灾与结构化知识工程能力；设计翼深耕数字媒体交互与高密度医学信息可视化；管理翼具备养老与护理管理背景，保障医护课程场景贴合度与伦理边界。团队围绕医护核心课程痛点，坚持“来源可核查、交互零等待、迭代有实据”，致力于打造真正懂医护学生的AI学习搭子。"),
        ],
        header_bg=C_TEAL, header_color=C_WHITE, accent_color=C_ORANGE,
        title_size=13.0, body_size=10.2, line_spacing=1.08, space_after_pt=1.5
    )

    prs.save(str(PPTX_MAIN))
    shutil.copy2(PPTX_MAIN, PPTX_ALT)
    shutil.copy2(PPTX_MAIN, PPTX_LONG)
    print("Saved PPTX files:", PPTX_MAIN, PPTX_ALT)


if __name__ == "__main__":
    build()
