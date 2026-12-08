# 临时验证：小说目录 covers/ 手动封面（只读，跑完即删）
import os
from novel_manager import app, find_cover_url, novel_data, NOVEL_DIR

client = app.test_client()
with client.session_transaction() as s:
    s['authenticated'] = True
    s['user_key'] = 'u_8eba2e21a3984f3b'
    s['user_role'] = 'admin'

covers_dir = os.path.join(NOVEL_DIR, 'covers')
print('covers 目录存在:', os.path.isdir(covers_dir))
print('目录内容:', os.listdir(covers_dir) if os.path.isdir(covers_dir) else 'N/A')

target = (novel_data or [None])[0]
fname = os.path.basename(target['file_path'])
stem = os.path.splitext(fname)[0]

# 找 covers/ 里与第一本书同名的图（应由宿主机预先放置）
url = find_cover_url(target)
print('find_cover_url →', url[:80])
if url.startswith('/api/novel_cover/'):
    from urllib.parse import unquote
    r = client.get(url)
    print('访问:', r.status_code, r.content_type, len(r.data), 'bytes')
print('DONE')
