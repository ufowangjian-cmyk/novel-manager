import os, tempfile
import novel_manager as nm
td = tempfile.mkdtemp()
for f in ['占巢.webp', '心路难平.webp', '换妻.webp', '出借妻子.jpg']:
    open(os.path.join(td, f), 'w').close()
nm._novel_covers_dir = lambda: td
tests = [
    ('占巢【1-9完】.txt', '占巢.webp'),
    ('心路难平1：换妻之心路【1-116完】.txt', '心路难平.webp'),
    ('心路难平2【1-119完】.txt', '心路难平.webp'),
    ('心路难平之俱乐部的乐章.txt', '心路难平.webp'),
    ('换妻日记.txt', ''),
    ('出借妻子.txt', '出借妻子.jpg'),
    ('完全无关的书.txt', ''),
]
ok = True
for fn, want in tests:
    got = nm._find_manual_cover(fn)
    if got != want:
        ok = False
    print(('PASS' if got == want else 'FAIL'), fn[:26], '->', repr(got))
print('RESULT:', 'ALL PASS' if ok else 'HAS FAIL')
