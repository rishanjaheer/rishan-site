"""Adds ?v=<stamp> to local CSS/JS links in every page, so browsers fetch
fresh files after each publish. Run before pushing: python3 scripts/stamp.py"""
import pathlib, re, time
ROOT = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime('%Y%m%d%H%M%S')
for page in ROOT.glob('**/index.html'):
    if 'node_modules' in page.parts or '.taste-skill' in page.parts: continue
    s = page.read_text()
    s2 = re.sub(r'((?:src|href)="(?:\.\./)*assets/[^"?]+\.(?:js|css|svg))(?:\?v=\d+)?"', rf'\1?v={v}"', s)
    if s2 != s: page.write_text(s2)
print('stamped', v)
