"""Generates the projects index and one page per project from a shared
template. Edit PROJECTS below, then run: python3 scripts/pages.py"""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent

PROJECTS = [
    dict(slug='drivequest', name='DriveQwest', year='2024', stack='Flutter, Dart',
         line='Safer driving for teens, from idea to the App Store.',
         url='https://drivequest-six.vercel.app'),
    dict(slug='schemapilot', name='SchemaPilot', year='2026', stack='Python, Ollama, SQLite',
         line='Ask your own data questions in plain English, all on your own computer.',
         lead='Ask your own spreadsheets and databases questions in plain English. A small model on your computer writes the SQL, and nothing it writes can change your data.',
         demo='schemapilot'),
    dict(slug='cascade', name='Cascade', year='2026', stack='Python, PyTorch',
         line='Knowing when a small language model is about to be wrong.',
         lead='A probe that reads a small language model’s internal state and flags the answers it is likely to get wrong, so only those go to a bigger model.',
         demo='cascade'),
    dict(slug='gt-rmp', name='GT RMP', year='2026', stack='JavaScript',
         line='Professor ratings, right inside course registration.',
         lead='A browser extension that puts Rate My Professors ratings right inside Georgia Tech’s OSCAR registration, so choosing a section no longer means juggling tabs.',
         demo='gt-rmp', source='https://github.com/rishanjaheer/GeorgiaTech_RMP'),
]

OUT = 'target="_blank" rel="noopener noreferrer"'


def head(title, desc, r):
    return f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <meta name="theme-color" content="rgb(245 243 233)">
  <script src="{r}assets/sky.js"></script>
  <link rel="preconnect" href="https://api.fontshare.com">
  <link rel="preconnect" href="https://cdn.fontshare.com" crossorigin>
  <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=melodrama@400,500&display=swap">
  <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=synonym@400,500&display=swap">
  <link rel="stylesheet" href="{r}assets/site.css">
  <link rel="icon" href="{r}assets/favicon-hook.svg" type="image/svg+xml">
  <script type="importmap">{{"imports": {{"three": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js", "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/"}}}}</script>
</head>
<body>
  <div class="curtain" aria-hidden="true"><svg class="splash-mark" viewBox="0 0 32 32" focusable="false"><circle class="orbit" cx="16" cy="16" r="11.5" pathLength="1" transform="rotate(-90 16 16)"/><g class="sun-arm"><circle class="sun" cx="16" cy="4.5" r="3.6"/></g></svg></div>
  <a class="skip" href="#main">Skip to content</a>

  <header class="site-head frame">
    <a class="logo" href="{r}" aria-label="Rishan Jaheer, home">
      <svg class="mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><circle class="orbit" cx="16" cy="16" r="11.5"/><g class="sun-arm"><circle class="sun" cx="16" cy="4.5" r="3.6"/></g></svg>
    </a>
    <nav aria-label="Main">
      <ul>
        <li class="clock" title="The time in Atlanta, which sets this page’s colour"><span class="flip" aria-hidden="true"></span><span class="clock-text" data-clock>12:00 pm</span><span class="wide muted"> in Atlanta</span></li>
        <li><a href="{r}projects/" aria-current="page">Projects</a></li>
      </ul>
    </nav>
  </header>
'''


def foot(r, extra=''):
    return f'''
  <div class="globe" aria-hidden="true"><span class="thread"></span><canvas></canvas></div>

  <footer class="site-foot frame">
    <p>© 2026</p>
    <p><a href="mailto:rjaheer3@gatech.edu">rjaheer3@gatech.edu</a></p>
  </footer>

  <script src="https://unpkg.com/lenis@1.3.29/dist/lenis.min.js" defer></script>
  <script src="{r}assets/site.js" defer></script>
  <script type="module" src="{r}assets/earth.js"></script>{extra}
</body>
</html>
'''


def entry(p, r):
    if p.get('url'):
        href, attrs, go = p['url'], ' ' + OUT, 'Visit'
    else:
        href, attrs, go = f"{r}{p['slug']}/", '', 'Live demo'
    return f'''        <li data-rise>
          <a class="entry" href="{href}"{attrs}>
            <span class="entry-name">{p['name']}</span>
            <span class="entry-line">{p['line']}</span>
            <span class="entry-meta"><span class="num">{p['year']}</span> · {p['stack']}</span>
            <span class="entry-go">{go}<span class="entry-arrow" aria-hidden="true">{'↗' if p.get('url') else '→'}</span></span>
          </a>
        </li>
'''


index = head('Projects · Rishan Jaheer', 'Things Rishan Jaheer has built, with live demos.', '../') + '''
  <main id="main" class="frame">
    <section class="page-title" aria-labelledby="title">
      <h1 id="title" class="display" data-rise>Projects</h1>
    </section>

    <ol class="entries">
''' + ''.join(entry(p, '') for p in PROJECTS) + '''    </ol>
  </main>
''' + foot('../')
(ROOT / 'projects/index.html').write_text(index)

demos = [p for p in PROJECTS if p.get('demo')]
for i, p in enumerate(demos):
    r = '../../'
    nxt = demos[(i + 1) % len(demos)]
    src = f' · <a class="out" href="{p["source"]}" {OUT}>Source</a>' if p.get('source') else ''
    page = head(f"{p['name']} · Rishan Jaheer", p['line'], r) + f'''
  <main id="main" class="frame">
    <section class="page-title" aria-labelledby="title">
      <h1 id="title" class="display" data-rise>{p['name']}</h1>
      <p class="lead" data-rise>{p['lead']}</p>
      <p class="facts" data-rise><span class="num">{p['year']}</span> · {p['stack']}{src}</p>
    </section>

    <section class="stage-wrap" aria-label="Live demo" data-rise>
      <div class="stage" data-ui data-demo="{p['demo']}"></div>
    </section>

    <nav class="next" aria-label="Next project" data-rise>
      <a href="../{nxt['slug']}/"><span class="muted">Next</span> <span class="next-name">{nxt['name']}</span></a>
    </nav>
  </main>
''' + foot(r, f'\n  <script src="{r}assets/demos/{p["demo"]}.js" defer></script>')
    d = ROOT / 'projects' / p['slug']
    d.mkdir(exist_ok=True)
    (d / 'index.html').write_text(page)
print('wrote', 1 + len(demos), 'pages')

import subprocess, sys
subprocess.run([sys.executable, str(ROOT / 'scripts/stamp.py')])
