import re
from pathlib import Path

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parent
VIDEO = 'https://vkvideo.ru/video-14475242_456239520'
PLAYLIST = 'ln-ZbwllHjpyLumqPQS4z'
ANCHOR = re.compile(r'\[(\d\d):(\d\d):(\d\d)\](?!\()')
INLINE = re.compile(r'\[([^\[\]]+)\]\((https://[^\s)]+)\)|\*\*(.+?)\*\*')


def timestamp_link(match):
    hours, minutes, seconds = map(int, match.groups())
    label = ':'.join(match.groups())
    return f'[{label}]({VIDEO}?t={hours * 60 + minutes}m{seconds}s&list={PLAYLIST})'


def hyperlink(paragraph, label, url):
    link = OxmlElement('w:hyperlink')
    link.set(qn('r:id'), paragraph.part.relate_to(url, RELATIONSHIP_TYPE.HYPERLINK, is_external=True))
    run = OxmlElement('w:r')
    props = OxmlElement('w:rPr')
    style = OxmlElement('w:rStyle')
    style.set(qn('w:val'), 'Hyperlink')
    props.append(style)
    run.append(props)
    text = OxmlElement('w:t')
    text.text = label
    run.append(text)
    link.append(run)
    paragraph._p.append(link)


def fill(paragraph, line):
    end = 0
    for token in INLINE.finditer(line):
        paragraph.add_run(line[end:token.start()])
        if token[2]:
            label = f'[{token[1]}]' if ANCHOR.fullmatch(f'[{token[1]}]') else token[1]
            hyperlink(paragraph, label, token[2])
        else:
            paragraph.add_run(token[3]).bold = True
        end = token.end()
    paragraph.add_run(line[end:])


def configure(document):
    section = document.sections[0]
    section.top_margin = Inches(.72)
    section.bottom_margin = Inches(.66)
    section.left_margin = Inches(.83)
    section.right_margin = Inches(.8)
    footer = section.footer.paragraphs[0]
    footer_run = footer.add_run('REDSTAR  /  ОБУЧЕНИЕ                                                ')
    footer_run.font.name = 'Arial'
    footer_run.font.color.rgb = RGBColor.from_string('083575')
    footer_run.font.size = Pt(8)
    number_field = OxmlElement('w:fldSimple')
    number_field.set(qn('w:instr'), 'PAGE')
    footer._p.append(number_field)
    for key, size, color, before, after in (
        ('Normal', 11, '242424', 0, 7),
        ('Title', 29, '1A1A1A', 0, 10),
        ('Subtitle', 11, '083575', 0, 14),
        ('Heading 1', 18, '1A1A1A', 15, 7),
        ('Heading 2', 13, 'A32408', 12, 4),
        ('List Bullet', 11, '242424', 0, 5),
    ):
        style = document.styles[key]
        style.font.name = 'Arial'
        style.font.size = Pt(size)
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.line_spacing = 1.15
        if key.startswith('Heading') or key in ('Title', 'Subtitle'):
            style.paragraph_format.keep_with_next = True
    link = document.styles.add_style('Hyperlink', WD_STYLE_TYPE.CHARACTER)
    link.font.color.rgb = RGBColor.from_string('083575')
    link.font.underline = True


def main():
    source = (ROOT / 'konspekt-source.md').read_text(encoding='utf-8')
    outline = [line for line in source.splitlines() if line.strip()]
    document = Document()
    configure(document)
    for index, line in enumerate(outline):
        for prefix, style in (('### ', 'Heading 2'), ('## ', 'Heading 1'), ('# ', 'Title'), ('- ', 'List Bullet')):
            if line.startswith(prefix):
                paragraph = document.add_paragraph(style=style)
                line = line[len(prefix):]
                break
        else:
            paragraph = document.add_paragraph(style='Subtitle' if index == 1 else 'Normal')
        fill(paragraph, ANCHOR.sub(timestamp_link, line))
    document.core_properties.title = outline[0][2:]
    document.core_properties.subject = 'Учебный конспект вебинара Ingate Group от 10 декабря 2026 года'
    document.core_properties.author = 'Redstar'
    document.save(ROOT / 'konspekt.docx')
    final = ROOT.parent / 'outputs' / 'Ingate GEO — 10.12.2026'
    final.mkdir(exist_ok=True, parents=True)
    markdown = ANCHOR.sub(timestamp_link, source)
    (final / 'Учебный конспект Redstar.md').write_text(markdown, encoding='utf-8')


if __name__ == '__main__':
    main()
