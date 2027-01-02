#!/usr/bin/env python3
"""MondQuest: join the game's scripts into one file, app.js (build 66).
The sources stay in js/ and are edited there; run this after every change:  python3 tools/bundle.py
The script list and its order live in tools/scripts.txt (the order of the old <script> tags).
config.js (the owner's file) and js/00-i18n.js stay separate and load before app.js."""
import os, subprocess, sys, json, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
files = [l.strip() for l in open('tools/scripts.txt') if l.strip() and not l.startswith('#')]
parts = []
for f in files:
    src = open(f, encoding='utf-8').read()
    parts.append('\n;/* ===== %s ===== */\n%s\n' % (f, src))
body = ''.join(parts)
open('/tmp/mq-app.src.js', 'w', encoding='utf-8').write(body)
esb = os.environ.get('ESBUILD', 'esbuild')
r = subprocess.run([esb, '/tmp/mq-app.src.js', '--minify-whitespace', '--minify-syntax', '--target=es2019', '--charset=utf8',
                    '--legal-comments=none', '--log-level=warning', '--outfile=app.js'], capture_output=True, text=True)
if r.returncode != 0:
    print(r.stderr); sys.exit(1)
if r.stderr.strip(): print(r.stderr)
print('app.js', os.path.getsize('app.js'), 'bytes from', len(files), 'files,', len(body), 'bytes of source')
