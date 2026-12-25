# AGENTS.md

给在这个仓库里工作的 AI 助手。动手前先把这一页读完。

---

## 这是什么项目

**Docker / NAS 版**的本地小说管理器：Flask + **单文件主程序** `novel_manager.py` + SQLite + gunicorn，
多用户、有登录鉴权、带 PWA / 移动端适配。

它有一个同源的**桌面版**（仓库 `novel-manager-desktop`，主程序 `novel-manager.py` 连字符、
单人、pystray 托盘、无鉴权）。两版共享 `novel_core.py`。

**两套代码独立演进，绝不互相整文件覆盖。** 本文只讲本版。

---

## 先读哪份文档

| 你要做的事 | 去读 |
|---|---|
| 部署 / 配置 / 备份 / 迁移 / 环境变量 | `README.md` |
| 运维命令（进容器、重建、起不来怎么查） | `DEVELOPMENT.md` 末节「附录：运维命令速查」 |
| 改代码、理解数据与缓存 | `DEVELOPMENT.md`（存储层表结构、缓存失效、阅读页渲染、内置字体、标签提取都在里面） |
| 写 / 校对书目的元数据 | `DEVELOPMENT.md` →「TXT 元数据书写规范」 |
| 推送代码 | `推送指南.md`（含内网信息，**被 `.git/info/exclude` 排除，不入库**，只在本机存在） |

**不要在本文件里重复上面已经讲过的内容。** 这里只记「读了文档仍然容易踩错」的部分。

---

## 三条硬约束

### 1. 代码是 volume 挂载的，不要 build 镜像

| 改了什么 | 该做什么 |
|---|---|
| `*.py` | `docker restart novel-manager`（gunicorn 没有 `--reload`） |
| `templates/*.html` | `docker restart novel-manager` |
| `static/css`、`static/js` | 不用重启：模板里的 `?v={{ css_version }}` 取 `static/css`、`static/js` 最新 mtime，改完刷新即生效 |
| `requirements.txt` | 才需要 `docker compose build && docker compose up -d` |

容器名固定 `novel-manager`，端口 5000，`gunicorn -w 1 --threads 4`，绑定 `[::]:5000`。
**不要加 `--max-requests`**：扫描是后台线程，worker 回收会把扫描线程一起杀掉，
表现为全量扫描中途消失且不留痕迹（前端 0.4s 轮询进度，几分钟就够撞上阈值）。

### 2. 不要删 `data/`

`data/` 是唯一存活数据的落点，容器重启不丢，删了不可恢复：

- `config.json`：真实账号 + scrypt 密码哈希
- `secret_key`：删了所有人被登出（600 权限）
- `reading_records/`：每个人的阅读进度
- `novel_cache.db`：全库书目与章节索引

要删先移到 `_to_delete/` 并说明原因，等使用者确认。

### 3. SQL 只能写在 `storage/cache_store.py`

主程序一行裸 SQL 都不要加。存储层对外只有
`init_db / ensure_ready / list_books / load_all / get_book / upsert_book / delete_book / sync_all / get_revision / stats`。

- 每线程独立连接（`threading.local`），**绝不跨线程共享连接对象**
- `foreign_keys=ON` 必须开，否则 `chapters` 的 `ON DELETE CASCADE` 静默失效
- `journal_mode=DELETE`、`mmap_size=0`、不用 WAL —— **这是刻意决策，别再当优化候选提**

---

## 与桌面版的关系（维护重点）

- **`novel_core.py` 两版必须逐字节相同。** 改一处就要同步另一处，并用同一批 TXT 跑一遍
  简介 / 预览 / 标签 / work_id 比对，确认输出一致才提交。
- 合理的平台差异，不要去「统一」：
  - 本版独有：多用户与登录、PWA / `service-worker.js`、移动端、内置字体图标、`/api/novel_chapters` 懒加载目录
    （章节列表片段 `templates/_chapter_items.html` 首屏与接口共用，改它等于同时改两处）
  - 桌面版独有：EmEditor 跳行、TXT 体检、重复书检测、`/logs`、`/checkup`、托盘
- **两版 CSS 已分叉**（本版用 `--reader-*` 变量，桌面版是 `--color-*`，体积也不同）。
  打补丁要按规则块等价修改，**禁止用桌面版文件整文件覆盖**。
- 章节关键词只有一处定义：`novel_core._BARE_CHAPTER_WORDS`（前传/外传/楔子/番外…）。
  派生常量都在 core 里，加词只改这一处。前端**不再手抄词表**：后端经 `bare_chapter_alt=`
  注入 `window.NM_BARE_CHAPTER_ALT`，`reader-ui.js` 用 `new RegExp()` 拼接。
  （2026-12-23 之前这里有一份手抄副本、还漏了「后传」，已删除——别再加回来。）
- **空章节（无正文的卷名/部名）三处口径必须一致**：目录、详情页、上一章/下一章**都保留可点**，
  只做视觉弱化，不做跳过。跳过会让读者看不到一级标题（出现过「后记读完又变成第一章」的困惑）。
  别重新引入 `skipped_empty` / `skipTipText` 那套机制。
- 双版差异的完整清单（同名文件分叉、单侧独有功能、空章节规则的来龙去脉）见桌面版仓库的
  `双版对照与改动指南.md`；只改本版时不必看它，但要动 `novel_core.py` 就先看。

---

## 数据与缓存（最容易踩）

- `books` 表：`path/title/author/tags/mtime/size/cached_at/extra`。**没有 `file_path` 列**，
  书的路径就是 `books.path`（相对书库根）。
- `books.extra` 是 13 个字段的 JSON（`filename/progress/file_hash/work_id/site/word_count/
  chapter_count/publish_date/link/intro/preview/has_images/image_folder`，可含 `cover_url`）。
  **字段顺序和取值序列化结果参与「有没有变化」的判定**，新字段别随手插中间：
  `storage/cache_store.py` 的 `_EXTRA_FIELDS` 是唯一口径。
- **行切分统一 `re.split(r'\r?\n|\r', text)`**：解析、分章、阅读页三处必须同口径。
  历史上解析用 `splitlines()`、阅读页用 `re.split`，遇到 U+2028 之类字符行号整体错位。
- `file_hash = "<字节数>_<纳秒 mtime>"`，两版同一格式。**改格式等于全库 5000+ 本全部失配重解析**，
  必须写就地迁移（按磁盘 `stat` 重算，不要重新解析正文）。
- 改动了某本书的章节索引或元数据后，**必须 `chapter_cache.clear()`**，否则详情页一直读旧数据
  （只有 `file_hash` 变化才会自然失效）。
- 加列先 `PRAGMA table_info` 查，再 `ALTER`（SQLite 没有 `ADD COLUMN IF NOT EXISTS`）。
- `chapters` 表通常为空是**正常状态**：章节索引按需构建，别当成 bug。
- 定时扫描**默认关闭**（`scan_interval_hours = 0`），要开在设置里改；`scheduler.lock` 保单实例，
  **不要并发起全量扫描**，60GB 全扫以小时计。
- 启动时会自动扫一次（`auto_scan_on_start` 默认 `true`），所以「重启服务」等于「触发一次扫描」，
  这不是 bug。

### ⚠️ `sync_all(books)` 是「全量期望集合」

传进去的 `books` 被当作**完整清单**，不在里面的行会被 `DELETE`。

只想动一本就用 `upsert_book(book)`，或 `get_book(path)` 改完再 `upsert_book`。
2026-12-23 有过一次事故：脚本为修一本的章节索引调了 `sync_all([那一本])`，
其余 5361 行被级联删除，靠桌面版缓存 + 磁盘 `stat` 重建才恢复。
写这类脚本前先 `shutil.copy2` 备份 `novel_cache.db`。

---

## 代码约定

- **主程序是单文件、38 万字节**，不要整体重写。先 `grep` 定位函数，读上下文再改。
- 本版**没有 CSRF 校验**（那是桌面版的东西），不要照抄过来给表单加 `X-CSRF-Token`。
- 写接口一律要登录态；多用户相关逻辑别绕过 `admin` 判定。
- 隐私与版权的东西不进库：`data/`（例外仅 `data/emoji_mapping.json`）、
  `static/fonts/`（商业授权字体）、`static/images/`、`static/emojis/`、`docker-compose.yml`（用 `.example.yml`）、`.env`。
- 元数据解析规则见 `DEVELOPMENT.md`；改解析器要同步改那份文档。
- **文档三层各管一段，改动功能后要对齐**：`README.md` 给使用者看（功能列表、配置项表、常见问题）、
  `DEVELOPMENT.md` 给改代码的人看（数据模型、缓存、渲染、字体）、本文件只放「读了上面两份仍会踩错」
  的硬约束。改默认值 / 加配置键 / 增删内置字体，都要回头改 README 的配置表与功能列表——
  这几份文档历史上就是靠「几个版本不更新」慢慢失真的。
- 作者手写的颜文字、表情符号保持原样，不要补图、不要替换。

---

## 验证手法

- 容器内跑一次性脚本，走管道、别落地：
  `Get-Content x.py -Raw | ssh <nas> "docker exec -i novel-manager python3 -"`
  （本版无 CSRF，但页面鉴权仍在，curl 测接口要带 session）
- **不要在容器里起后台常驻进程**：`docker restart` 会把它杀掉。
- 查库注意：表名 `books` / `chapters` / `meta`；`books` 没有 `file_path`；
  `extra` 是 JSON，用 `json_extract(extra,'$.xxx')`。
- 改了 `*.py` 或 `templates/` 之后，先 `docker restart novel-manager`，
  再看 `docker logs --since 1m novel-manager` 里有没有 `从缓存加载了 N 本小说`、Traceback。

---

## 提交与推送

- 提交信息用中文，格式 `type(scope): 说明`，例：`fix(intro): 冒号式裸词标题太长被判成正文`
- 推送流程见 `推送指南.md`（deploy key + `ssh.github-novel` 443，一条 `git push`）。
  SSH 抖动时的兜底：在桌面机建临时仓 `git fetch` 本地仓库，再用 `https` + 代理推。
- **不要删 `core.fileMode false`**：NAS/SMB 权限位飘动会让上百文件假显示「已修改」。
- 提交前自查：
  `git diff --cached --name-only | grep -E "^(data/|static/(fonts|images|emojis)/|_local_backup/|\.env$|docker-compose\.yml$)"`

---

## 一句话总结

改得动就改；改完说清「改了哪些文件、要不要 restart」，然后**停下来等使用者验证**。
