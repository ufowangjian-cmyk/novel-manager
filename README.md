# 摸鱼读物 · Docker 版

**一个不用打包的 EPUB，装在 NAS 上，一家人共用。**

EPUB 说到底是个 zip：HTML 正文、CSS、图片、字体全塞进去，压成一个文件。所以做一本 EPUB 绕不开「转换 → 打包 → 校验」，想改一个字，整本还得重新打一遍。

偶尔做几本还撑得住；可一旦攒到上百本、又多是短篇，同一套「转换 → 打包 → 校验」就得重复上百遍，耐心很快就见底了。这个项目把这层包装省掉：正文就是 TXT，图片、视频、音频放在同名文件夹里，字体和排版交给渲染层，阅读时由程序拼成一本书。EPUB 包里的每样东西，这里都有个更松散的对应物：

| EPUB 包内 | 这里 |
|---|---|
| XHTML 正文 + spine 阅读顺序 | 原始 TXT，一个字都不用改 |
| `toc.ncx` / `nav.xhtml` 目录 | 正则自动分章，卷 / 章 / 节 三级 |
| `content.opf` 元数据 | 文件头的书名、作者、来源、标签、简介 |
| `style.css` + 内嵌字体 | 9 个排版位分别指定字体、加粗、斜体 |
| `images/` `audio/` `video/` | 与书同名的 `_images` / `_配图` 目录 |
| 阅读位置（各阅读器各存各的） | 每个账号各自保存，互不干扰 |

这个版本额外做了 **多用户 + 登录鉴权**：局域网里家人各看各的，阅读进度和排版偏好互相独立。代码以 volume 挂载，改完 `docker restart` 即生效，不用重新构建镜像。

它也确实不是 EPUB：**发不给别人的 Kindle**，没有逐书自定义 CSS，也没有脚注弹注、注音、SVG 这类语义标记。要的是这些，还是老老实实做 EPUB。

> **给 AI 助手**：动手改之前先读 [AGENTS.md](AGENTS.md)（硬约束与易踩的坑），
> 改代码、查数据模型、找运维命令都看 [DEVELOPMENT.md](DEVELOPMENT.md)（末尾有命令速查）。
> 本文只讲「这是什么、怎么装、怎么用」。

![Docker](https://img.shields.io/badge/Docker-Compose-blue)
![License](https://img.shields.io/badge/License-MIT-green)

<!-- 建议在这里插一张首页截图 -->

---

## 和桌面版的区别

| | Docker 版（本项目） | [桌面版](https://github.com/ufowangjian-cmyk/novel-manager-desktop) |
|---|---|---|
| 部署方式 | NAS / 服务器，容器常驻 | Windows 本机，双击启动 |
| 用户 | **多用户，独立账号与阅读进度** | 单人 |
| 登录鉴权 | **有** | 无 |
| 访问方式 | 局域网内任意设备（手机、平板、电视），可加到主屏幕当 App | 仅本机 |
| 系统托盘 | 无 | 有 |
| 适用场景 | 全家共用、手机看小说 | 自己电脑上用 |

两边代码是独立分支，配置格式不完全通用；只共享纯逻辑模块 `novel_core.py`（章节识别、行分类、
简介预览提取等），该文件两版必须逐字节相同。

---

## 特色

下面三块，就是上面对照表里最花力气的三行：正文怎么分、样式怎么给、素材怎么挂。

### 标点分区排版

中文小说里，不同类型的文字承担着不同的角色：对话、内心独白、系统提示、书名、章节标题。
普通阅读器只能给全部文字套一种字体，读起来是一整片。

这个工具把正文拆成 **9 个独立的排版位**，每一类可以单独指定字体、加粗、斜体：

| 排版位 | 对应内容 |
|---|---|
| 正文 | 普通叙述文字 |
| 标题 | 章节标题 |
| 双引号 | `「」` `“”` |
| 单引号 | `‘’` `『』` |
| 括号 | `（）` |
| 方头括号 | `【】` |
| 方括号 | `[]` `［］` |
| 空心括号 | `〖〗` |
| 书名号 | `《》` |

举个例子，可以这样配：

```
正文       霞鹜文楷
双引号「」  仓耳今楷 + 常规
方头括号【】汉仪文黑 + 加粗     ← 系统提示一眼可辨
书名号《》  方正大标宋
标题       方正大标宋 + 加粗
```

（上表是效果示意；仓库内置的是 9 套**开源**字体，见「关于素材」。）

**每个用户的排版偏好单独保存**，一家人用不同设置互不干扰。字号、行距、主题、段首缩进、
段间距、背景图也都是按人存的。

### 多媒体关联

小说旁边的配图、视频、音频会被自动识别，不用手工登记。

**目录约定**：在书库目录下建与书同名的文件夹，后缀 `_images` 或 `_配图`：

```
书库/
├── 某本书.txt
├── 某本书_images/          ← 认这个
│   ├── 01.jpg
│   └── 02.jpg
└── 另一本书_配图/          ← 或这个
    ├── 第1章/
    │   ├── 01.jpg          ← 按章节分子目录也支持
    │   └── 02.jpg
    └── 第2章/
        └── 01.jpg
```

**识别方式**：递归扫描目录内容，按扩展名判断是图片、视频还是音频，
然后自动给这本书打上 `配图` / `视频` / `音频` 标签。

这几个标签是**文件系统存在性标记**，不参与关键词匹配 —— 书里恰好写到"配图"两个字，
不会让这本书被错误打标。目录挪走或删掉，标签也会自动消失。

**阅读页会内嵌显示**：图片点开是自带胶囊工具栏的查看器（翻页、缩放、旋转、全屏、幻灯片）；
连续多张配图会折叠成网格，点一下展开。详情页另有配图画廊，按章节分组。视频、音频用原生播放器。

### 三级自动分章

不需要在 txt 里做任何标记，靠正则识别常见的中文章节标题格式，分三级：

| 级别 | 匹配示例 |
|---|---|
| 一级 | `第一卷` `第2册` `第三部` `上卷` |
| 二级 | `第一章` `第12篇` `楔子` `引子` `前言` `序言` `正文` `番外` `后记` `尾声` |
| 三级 | `第一节` `第5回` `第二幕` `第3目` |

数字同时支持阿拉伯数字和中文数字（`〇零一二三四五六七八九十百千万`）。
三级标题限制在 30 字以内，避免把正文句子误判成标题。

对 `楔子` `番外` 这类不带序号的裸词单独做了严格判定：整行只有这个词、或者后面接短标签才算标题，
像"正文第一行，这是小说开头的内容。"这种带句读的整句不会被误切。裸词表只有一份定义
（`novel_core._BARE_CHAPTER_WORDS`），加词只改那一处。

**空章节**（只有卷名/部名标题、没有正文）在目录、详情页、上一章/下一章里**都保留、都可点**，
只做视觉弱化，不跳过 —— 跳过去读者会以为章节丢了。

---

## 功能

**书库管理**

- 扫描挂载目录下的 `.txt` / `.TXT`，自动识别编码（UTF-8 / GBK / GB18030 / Big5 / UTF-16）
- 从文件头部解析书名、作者、站点、标签、简介、章节数、字数、封面
- 按书名、作者、标签、站点、字数、日期排序筛选；首页顶部胶囊快速搜索
- 书库列表里，有封面的书在书名前显示缩略图；没封面的整块空着，不铺占位图（占位只用于详情页与每日推荐）；WebP 头里长度字段写坏（写成 0）的图会被自动补好再输出，这类图原本在浏览器里是「接口 200 但不显示」；封面是动图（动画 WebP/GIF）时，列表里优先改用同目录的静态图，没有静态图就用 1.5MB 以内的动图，更大的不载入（详情页不受这个限制，仍可播动画）。解析结果缓存在 `data/cover_url_cache.json`，配图目录或 `covers/` 有改动时相关那几本自动失效重算
- 增量扫描（按 mtime + 内容哈希复用缓存），扫描进度实时可见
- 无封面时用竖版占位图兜底（`cover-placeholder.svg`），加载中显示骨架动画；图被删了还会回退渐变 + 书名首字
- 大书目录懒加载：首屏 200 章，其余点「展开」按批拉取

**阅读**

- 网页内分章阅读，每页字数可调（默认 8000 字），章内搜索定位
- 进度自动保存，换设备、换浏览器接着看；书名改了也不丢进度（按正文指纹 `work_id` 记）
- 首页「最近阅读」卡片：总阅读量、今日阅读、在读本数、已读完本数、平均进度
- 记住上次停留的书架页码，下次打开直接落在那儿
- 字号、字体、行距、主题（跟随系统深浅色）、段首缩进、段间距、标点字体分别可调
- 手机端适配，可「添加到主屏幕」（PWA；离线缓存需 HTTPS，见常见问题）

**标签**

- 关键词规则（`data/tag_rules.json`）、别名映射、派生规则，支持导入导出
- 标签管理页可增删改、批量重算、规则预览；管理员可设全库默认

**多用户**

- 每个账号独立密码（scrypt 哈希存储）、独立阅读进度、独立阅读偏好、独立头像
- 管理员可在网页里添加 / 删除用户、重置密码、查看各人阅读记录、清空记录

**运维**

- 缓存统计与「清理内存」（头部胶囊），扫描统计、最近一次扫描结果
- 文件被删 / 被改时详情页给明确提示页（`novel_missing.html`），而不是白屏
- 日志只走标准输出（`logging.StreamHandler`），没有日志文件——用 `docker logs novel-manager --tail 100`
  看，`docker compose logs -f` 跟踪实时输出

---

## 快速开始

### 1. 准备

- NAS 或服务器上已安装 Docker 与 Docker Compose
- 小说文件放在某个目录下（容器内是**只读**挂载，不会修改你的文件）

### 2. 获取代码

```bash
git clone https://github.com/ufowangjian-cmyk/novel-manager.git
cd novel-manager
```

### 3. 生成配置文件

```bash
cp docker-compose.example.yml docker-compose.yml
cp .env.example .env
```

编辑 `.env`，至少填两个路径和一个密码：

```bash
# 宿主机上的小说目录（绝对路径）
NOVEL_DIR=/volume1/books

# 本项目在宿主机上的绝对路径
APP_DIR=/volume1/docker/novel-manager

# 首次启动用，用来创建 admin 账号
DEFAULT_ADMIN_PASSWORD=你的强密码
```

> 容器内固定把书库挂到 `/novels`，想换目录改 `.env` 里的 `NOVEL_DIR`，
> **不是**改 `config.json`。

### 4. 启动

```bash
docker compose config    # 先确认变量解析正确
docker compose up -d --build
docker compose logs -f   # 看启动日志，Ctrl+C 退出查看
```

访问 `http://<你的NAS地址>:5000`，用 `admin` 和刚才设的密码登录。
首次启动会自动全量扫描一次书库（`auto_scan_on_start`），几千本书要跑一会儿，页面顶部有进度。

> 登录成功后建议把 `.env` 里的 `DEFAULT_ADMIN_PASSWORD` 清空——
> 它只在用户表为空时生效，留着只是明文密码停在文件里。

### 5. 字体（可选，但强烈建议）

`static/fonts/` **不在仓库里**（9 套字体共 72MB，`.gitignore` 已排除），克隆下来是空的。
站点照样能跑，只是内置字体全部不可用，阅读页退回系统字体。

**用 AI 助手部署时**：把 `DEVELOPMENT.md` 的「字体从哪来、怎么自己切」整节发给它，
照着执行即可——一次性下载约 50MB、切完 72MB，约 10 分钟，之后不用再碰。

自己动手也行，那节列了 9 套字体各自的上游地址、自切脚本、校验方法
（全齐时 `static/css/font.css` 约 914 条 `@font-face`；字体增删后这个数会变，
`grep -c '@font-face' static/css/font.css` 实测为准），以及 8 条常见坑
（Google CSS2 必须带 UA、GitHub release 直链不稳、朱雀没有 latest 等）。

---

## 首次登录

本程序**没有内置默认密码，也没有后门账号**。

当 `users` 为空时，程序只通过环境变量 `DEFAULT_ADMIN_PASSWORD` 初始化管理员
（账号名 `admin`，角色 `admin`）。没设这个变量，登录页会直接提示"系统未配置任何用户"
——也就是说，不设密码你就进不去。

初始化完成后该变量即失效，改它不会再创建账号。

---

## 环境变量

| 变量 | 作用 | 必需 |
|---|---|---|
| `DOCKER_ENV=true` | 告诉程序运行在容器里，强制 `novel_dir` 为 `/novels` | 是 |
| `DEFAULT_ADMIN_PASSWORD` | 用户表为空时初始化管理员密码 | 首次需要 |
| `SECRET_KEY` | 会话签名密钥，留空则自动生成到 `data/secret_key` | 可选 |
| `TZ` | 时区，影响日志时间与定时任务 | 建议 `Asia/Shanghai` |
| `PYTHONUNBUFFERED=1` | 日志实时输出 | 建议 |
| `PYTHONDONTWRITEBYTECODE=1` | 不在挂载目录里写 `.pyc` | 建议 |
| `MALLOC_ARENA_MAX=2` | 限住 glibc 的线程 arena，配额控制内存（见 DEVELOPMENT「内存」一节） | 建议 |
| `FLASK_DEBUG` | `1` 开 DEBUG 级日志，默认 `0` | 可选 |

> `DOCKER_ENV=true` 会**覆盖** `config.json` 里的 `novel_dir`。
> 想换书库位置，改的是 compose 的挂载，不是配置文件。

---

## 配置项

`data/config.json` 的主要配置项，绝大多数也能在网页「设置」里改
（`SENSITIVE_CONFIG_KEYS` 里的 `users` 例外，不会通过接口返回）：

| 键 | 默认值 | 说明 |
|---|---|---|
| `require_auth` | `true` | 是否要求登录（关掉就没有任何保护了） |
| `users` | `{}` | 用户表，含密码哈希与各人偏好 |
| `app_host` / `app_port` | `0.0.0.0` / `5000` | 容器内监听地址（gunicorn 实际由命令行的 `[::]:5000` 决定） |
| `per_page` | `100` | 列表每页条数 |
| `words_per_page` | `8000` | 阅读页每页字数 |
| `scan_interval_hours` | `0` | 定时扫描间隔，**默认关闭**；`0` = 不启用 |
| `max_file_size_mb` | `100` | 超过此大小的文件跳过（也用于在线阅读上限判断） |
| `auto_scan_on_start` | `true` | 启动时自动扫描一次 |
| `default_sort_by` / `default_sort_order` | `title` / `asc` | 书架默认排序 |
| `max_tags_display` | `3` | 卡片上最多显示几个标签 |
| `indent_paragraph` | `true` | 段落首行缩进 |
| `paragraph_spacing` | `0.8` | 段间距 |
| `gallery_min_images` | `3` | 连续配图折叠成网格的阈值，`0` = 关闭（用户可覆盖） |
| `title_highlight_words` | 见代码 | 主页书名里要淡色高亮的词（同人/续写/番外…） |
| `auto_save_progress` | `true` | 自动保存阅读进度 |
| `theme` | `auto` | 默认主题，`auto` 跟随系统 |

> 注意：**没有** `auto_backup_enabled` / `backup_interval_days` / `debug_mode` 这些键
> ——自动备份与 DEBUG 开关都不存在，别照旧文档去配。日志级别用环境变量 `FLASK_DEBUG`。

---

## 关于素材

仓库对三类素材的处理不同，别按旧印象理解：

| 目录 | 是否入库 | 说明 |
|---|---|---|
| `static/fonts/` | ❌ 不入库 | 9 套字体共 72MB，且是从上游分包/自切出来的**生成物**。字体本身都是 OFL 开源（2026-11-12 起商业字体已全部换掉），排除是为了仓库体积，不是版权。缺了只是排版回退到系统字体，按 `DEVELOPMENT.md` 生成一次即可 |
| `static/images/` | ⭕ 大部分入库 | 图标（`icon-192/512`、`novel-icon.svg`）、封面占位（`cover-placeholder.svg`、`cover-loading*.svg` SMIL 加载动画）、`title.svg` 都在库。**只有** `header-bg-*.webp` 头图（来源网络、体积大）被 `.gitignore` 排除，新克隆没有首页轮播背景，其余视觉正常 |
| `static/emojis/` | ✅ 入库 | 292 个表情图约 20MB，2026-10-23 起随仓库分发，新用户开箱就有表情。想瘦身可以自己删，缺了表情面板不显示但不影响阅读 |

`licenses/` 里是九成宫欧楷等字体的 OFL 协议原文与 NOTICE，随仓库分发。

---

## 常见问题

**容器起不来 / 一直重启？**

```bash
docker logs novel-manager --tail 100
```

常见原因：端口被占用（改 compose 的 `ports`）、挂载路径不存在（检查 `.env`）、
依赖装不上（检查能否访问 PyPI；Dockerfile 里走的是清华源）、
`storage/` 目录没挂上（主程序启动即 `from storage import cache_store`，缺了直接 ModuleNotFoundError）。

**登录页提示"系统未配置任何用户"？**
`users` 为空且没设 `DEFAULT_ADMIN_PASSWORD`。在环境变量里加上它然后重启，程序会自动创建 `admin` 账号。
这个初始化只在用户表为空时执行。

**忘记管理员密码？**
密码用 scrypt 哈希存储，无法反推。只能手工重置：备份 `data/config.json` → 删掉整个 `users` 字段 →
重新设置 `DEFAULT_ADMIN_PASSWORD` → 重启。注意这会丢失所有账号和偏好。
（也可以在库里找到自己那条记录，用另一个管理员账号在网页里重置密码。）

**扫描不出小说？**

```bash
docker exec novel-manager ls /novels | head
```

能看到文件才说明挂载正常。再确认文件是 `.txt`、大小没超过 `max_file_size_mb`。

**扫描很慢？**
首次全量扫描要读每个文件开头并计算指纹，与文件数量成正比（5000 本以小时计）。
之后靠 mtime + 哈希增量。`data/scan.lock` 存在说明已有扫描在进行，不会重复启动。

**定时扫描怎么开？**
默认是关的（`scan_interval_hours = 0`）。设置页把它改成小时数即可，`data/scheduler.lock` 保证单实例调度。

**数据怎么备份？**
打包整个 `data/` 目录即可，里面是全部状态：

```bash
tar czf backup.tar.gz \
  --exclude='data/novel_cache.db*' \
  --exclude='data/*.lock' \
  data/
```

必须带走的：`config.json`（账号 + 密码哈希）、`secret_key`（丢了所有人都要重新登录）、
`reading_records/`（每人的进度）、`tag_rules.json`、`image_mapping.json`、`emoji_mapping.json`、
`home_pages.json`（首页页码）。可重建的：`novel_cache.db`、`scan_stats.json`、`scan_progress.json`。

⚠️ 缓存是 SQLite 库（`novel_cache.db`，全库约 20–30MB）：如果要把库一起打包，
先 `docker stop novel-manager` 再 tar —— 运行中拷贝可能拿到未提交的事务。
按上面排除掉缓存的话，不需要停机。

**外网访问很慢、要卡几秒？**
容器同时监听 IPv4 和 IPv6。如果你的网络 IPv6 不通，客户端会在两条路线上竞争，
表现为"连上了但要等几秒"。这是客户端 Happy Eyeballs 行为，不是服务端故障。

**能「添加到主屏幕」当 App 用吗？**
可以，但 PWA 的 Service Worker 只在 **HTTPS 或 localhost** 下注册。局域网明文
`http://192.168.x.x:5000` 下页面照常能看，只是没有离线缓存与安装提示。
想要完整 PWA 就自己加一层反代（Caddy / Nginx + 自签或真实证书）。

**改了代码怎么生效？**

| 改了什么 | 做什么 |
|---|---|
| `static/css`、`static/js` | **不用重启**：模板里的 `?v={{ css_version }}` 取静态目录最新 mtime，刷新页面即生效（必要时 Ctrl+F5） |
| `*.py`、`templates/*.html` | `docker restart novel-manager`（gunicorn 没有 `--reload`） |
| `requirements.txt`、`Dockerfile` | `docker compose up -d --build` |
| `docker-compose.yml` | `docker compose up -d` |

代码是挂载进容器的，不在镜像里，所以绝大多数改动重启就够，不必重建。

---

## 目录结构

```
novel-manager/
├── novel_manager.py              # 主程序（注意是下划线，gunicorn 要 novel_manager:app）
├── novel_core.py                 # 两版共用的纯逻辑（章节识别、行分类、简介提取），必须与桌面版逐字节一致
├── storage/
│   └── cache_store.py            # SQLite 存储层，全项目唯一允许写 SQL 的地方
├── Dockerfile                    # 只装依赖 + 建目录骨架，不 COPY 源码
├── docker-compose.example.yml    # 配置模板，复制为 docker-compose.yml 后修改
├── .env.example                  # 环境变量模板
├── requirements.txt              # 5 个依赖，全是硬依赖
├── run-container.sh              # 一键重建脚本（先构建成功再停旧容器）
├── licenses/                     # 字体协议原文与 NOTICE
├── templates/                    # 网页模板
├── static/                       # CSS / JS / 素材（字体与头图不入库，见「关于素材」）
└── data/                         # 运行时数据（自动创建，不进版本库）
    ├── config.json               # 配置 + 用户表
    ├── secret_key                # 会话签名密钥（权限 600）
    ├── novel_cache.db            # 书籍缓存（SQLite）
    ├── reading_records/          # 每人一个 records_<hash>.json
    ├── tag_rules.json            # 标签规则
    ├── image_mapping.json        # 配图映射
    ├── emoji_mapping.json        # 表情映射（唯一入库的 data 文件）
    ├── cover_url_cache.json      # 列表封面解析缓存（按目录 mtime 自动失效）
    ├── webp_fixed/               # 头字段写坏的 WebP 修正副本（可随时删，会重建）
    └── home_pages.json           # 每人上次停留的书架页码
```

部署细节、容器内部结构、数据模型、二次开发注意事项见 **[DEVELOPMENT.md](DEVELOPMENT.md)**；
给 AI 助手的硬约束见 **[AGENTS.md](AGENTS.md)**。

---

## 已知限制

- 只吃 `.txt`（含 `.TXT`），不支持 epub / mobi
- 单个 worker（`-w 1`）+ 4 线程：应用状态在进程内存里，多 worker 会不一致，别为提高并发改它
- 定时扫描默认关闭，需要自己去设置里开
- 局域网明文 HTTP 下没有 PWA 离线能力

---

## 相关项目

- **[novel-manager-desktop](https://github.com/ufowangjian-cmyk/novel-manager-desktop)** ——
  同一套功能的 Windows 桌面版，单人使用、带系统托盘、无需 Docker

---

## 许可

[MIT](LICENSE)
