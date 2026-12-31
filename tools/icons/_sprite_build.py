# -*- coding: utf-8 -*-
"""重建 static/icons.svg（合并本目录下的 *.svg）。
用法（在项目根目录执行）: python tools/icons/_sprite_build.py
"""
import io, os, re, sys, glob

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

SRC = os.path.dirname(os.path.abspath(__file__))          # tools/icons
ROOT = os.path.dirname(os.path.dirname(SRC))              # 项目根
OUT = os.path.join(ROOT, 'static', 'icons.svg')

files = sorted(glob.glob(os.path.join(SRC, '*.svg')))
symbols, names = [], []
for path in files:
    name = os.path.splitext(os.path.basename(path))[0]
    raw = open(path, encoding='utf-8').read()
    m = re.search(r'<svg[^>]*>(.*?)</svg>', raw, re.S)
    if not m:
        print('  [skip] %s' % name); continue
    inner = re.sub(r'<!--.*?-->', '', m.group(1), flags=re.S)
    inner = re.sub(r'\s+', ' ', inner).strip()
    vb = re.search(r'viewBox="([^"]+)"', raw)
    symbols.append('  <symbol id="ic-%s" viewBox="%s">%s</symbol>' % (
        name, vb.group(1) if vb else '0 0 24 24', inner))
    names.append(name)

header = '''<!--
  Lucide icon sprite - generated from tools/icons/*.svg, do not edit by hand.
  Rebuild: python tools/icons/_sprite_build.py
  Source: https://lucide.dev  (ISC License)
  Usage: <svg class="ic" aria-hidden="true"><use href="/static/icons.svg#ic-search"></use></svg>
-->
'''
# newline='\n'：显式写 LF。Windows 上默认会把 '\n' 转成 CRLF，
# 生成的 sprite 就会和仓库里（Linux 生成）的版本整文件不一致。
open(OUT, 'w', encoding='utf-8', newline='\n').write(
    header + '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">\n'
    + '\n'.join(symbols) + '\n</svg>\n')

print('rebuilt %s' % OUT)
print('  icons: %d' % len(names))
print('  size : %.1f KB' % (os.path.getsize(OUT) / 1024))
