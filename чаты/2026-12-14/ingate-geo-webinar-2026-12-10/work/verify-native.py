import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from pypdf import PdfReader


def shape_runs(element):
    elements = element.get('shape', {}).get('text', {}).get('textElements', [])
    return [e['textRun'] for e in elements if 'textRun' in e]


def normalize(text):
    return re.sub(r'[\s\u00AD\u200B]+', '', text).casefold()


def links(page):
    for annotation in page.get('/Annots', []):
        uri = str(annotation.get_object().get('/A', {}).get('/URI', ''))
        parsed = urlsplit(uri)
        if parsed.hostname == 'www.google.com' and parsed.path == '/url':
            uri = parse_qs(parsed.query).get('q', [''])[0]
        if uri:
            yield unquote(uri)


root = Path(__file__).resolve().parent
spec = json.loads((root / 'deck.json').read_text('utf-8'))
view = json.loads((root / 'google-slides.json').read_text('utf-8'))
deck = PdfReader(root / 'google-slides.pdf')
assert len(spec['slides']) == len(view['slides']) == len(deck.pages) == 18
used_fonts = Counter()
render_issues = []
for index, (expected, actual, page) in enumerate(zip(spec['slides'], view['slides'], deck.pages), 1):
    notes_page = actual['slideProperties']['notesPage']
    note_id = notes_page['notesProperties']['speakerNotesObjectId']
    note_shape = next(e for e in notes_page['pageElements'] if e['objectId'] == note_id)
    note = ''.join(r['content'] for r in shape_runs(note_shape))
    assert normalize(expected['note']) in normalize(note), (index, 'missing note')
    runs = [r for e in actual['pageElements'] for r in shape_runs(e)]
    editor_text = normalize(' '.join(r['content'] for r in runs))
    used_fonts.update(r.get('style', {}).get('fontFamily') for r in runs if r['content'].strip())
    to_check = [expected[k] for k in ('title', 'callout', 'subtitle') if k in expected]
    to_check += [text for kind in ('metrics', 'cards') for pair in expected.get(kind, []) for text in pair]
    page_text = normalize(page.extract_text() or '')
    for text in to_check:
        assert normalize(text) in editor_text, (index, text, 'missing editable shape')
        if normalize(text) not in page_text:
            render_issues.append((index, text))

assert spec['source']['url'] in list(links(deck.pages[-1]))
notes = PdfReader(root / 'google-notes.pdf')
notes_text = normalize(' '.join(page.extract_text() or '' for page in notes.pages))
for phrase in ['0,06%', '28,9%', '451', 'Идеи для продукта Redstar', '01:40:33', 'Четыре искажения', 'ГигаЧат']:
    assert normalize(phrase) in notes_text, phrase
document_links = set(link for page in notes.pages for link in links(page))
markdown_path = next((root.parent / 'outputs').rglob('Учебный конспект Redstar.md'))
expected_links = set(re.findall(r'\]\((https://[^\s)]+)\)', markdown_path.read_text('utf-8')))
assert expected_links <= document_links, sorted(expected_links - document_links)
print('Native Slides pages and matching speaker notes:', len(deck.pages))
print('Visible-editable font families:', dict(used_fonts))
print('Google Docs pages:', len(notes.pages))
print('Unique expected and retained Docs links:', len(expected_links))
print('Rendered phrases to check:', render_issues)
