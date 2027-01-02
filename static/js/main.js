// 横滑标签的右端渐隐只在内容真溢出时显示：标签都放得下时蒙板不该盖住胶囊。
// CSS 里 .tags-scroll 默认不带 mask，只有 .has-overflow 才加。
function updateTagsScrollMasks(root) {
    const scope = root || document;
    if (!scope.querySelectorAll) return;
    scope.querySelectorAll('.tags-scroll').forEach(function (el) {
        // 留 1px 容差，避免亚像素取整把「刚好放下」误判成溢出
        el.classList.toggle('has-overflow', el.scrollWidth - el.clientWidth > 1);
    });
}

// ===== 骨架屏加载 =====
function showSkeleton() {
    const tableWrapper = document.querySelector('.table-wrapper');
    const mobileCardList = document.querySelector('.mobile-card-list');

    if (!tableWrapper) return;

    const isMobile = window.innerWidth <= 768;

    if (isMobile) {
        const skeletonHTML = `
            <div class="skeleton-container">
                ${Array(8).fill(`
                    <div class="skeleton-card">
                        <div class="skeleton-card-title"></div>
                        <div class="skeleton-card-meta"></div>
                        <div class="skeleton-card-tags">
                            <div class="skeleton-tag"></div>
                            <div class="skeleton-tag"></div>
                            <div class="skeleton-tag"></div>
                        </div>
                        <div class="skeleton-card-footer"></div>
                    </div>
                `).join('')}
            </div>
        `;

        if (mobileCardList) {
            mobileCardList.style.display = 'block';
            mobileCardList.innerHTML = skeletonHTML;
        }
        const table = tableWrapper.querySelector('table');
        if (table) {
            table.style.display = 'none';
        }
    } else {
        // 非移动端：不直接覆盖 wrapper，而是隐藏原内容 + 插入骨架
        const table = tableWrapper.querySelector('table');
        if (table) {
            table.style.display = 'none';
        }
        const oldMobile = tableWrapper.querySelector('.mobile-card-list');
        if (oldMobile) {
            oldMobile.style.display = 'none';
        }

        // 移除旧骨架（如果重复调用）
        const oldSkeleton = tableWrapper.querySelector('.skeleton-table');
        if (oldSkeleton) oldSkeleton.remove();

        // 插入骨架表格（append，不覆盖）
        const skeletonHTML = `
            <table class="novel-table skeleton-table">
                <thead>
                    <tr>
                        <th>书名</th><th>作者</th><th>标签</th><th>字数</th>
                        <th>连载进度</th><th>发表网站</th><th>发表日期</th>
                    </tr>
                </thead>
                <tbody>
                    ${Array(15).fill(`
                        <tr class="skeleton-row">
                            <td><div class="skeleton-cell skeleton-cell-title"></div></td>
                            <td><div class="skeleton-cell skeleton-cell-author"></div></td>
                            <td>
                                <div class="skeleton-cell-tags">
                                    <div class="skeleton-cell-tag"></div>
                                    <div class="skeleton-cell-tag"></div>
                                </div>
                            </td>
                            <td><div class="skeleton-cell" style="width: 40px;"></div></td>
                            <td><div class="skeleton-cell" style="width: 50px;"></div></td>
                            <td><div class="skeleton-cell" style="width: 60px;"></div></td>
                            <td><div class="skeleton-cell" style="width: 70px;"></div></td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
        tableWrapper.insertAdjacentHTML('beforeend', skeletonHTML);
    }
}



function reloadWithSkeleton(url) {
    showSkeleton();
    window.location.href = url;
}

// ===== 选项卡切换功能 =====
// 首页抽屉状态 2026-12-09 起存服务端（按用户），localStorage 仅作未登录兜底。
function saveUiPref(key, value) {
    const payload = {};
    payload[key] = value;
    return fetch('/api/save_preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    }).catch(err => console.error(`保存 ${key} 失败:`, err));
}

function initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    const headerWrapper = document.getElementById('tabsHeaderWrapper');
    const hideBtn = document.getElementById('blockHideBtn');

    if (!tabBtns.length) return;

    // 服务端注入（app-data）为权威；未登录/极旧页面才回退 localStorage
    const appData = document.getElementById('app-data')?.dataset || {};
    let activeTabId = appData.activeTab || localStorage.getItem('activeTab') || 'filter';

    // 隐藏 = 整个区块（区块头 + 内容面板）一起收起，首页回到干净的书架。
    // 想再打开：点头部右上角「菜单」里的任一区块项（见下方 tabBtns 的 onclick）。
    function setHidden(hidden, skipSave) {
        if (headerWrapper) headerWrapper.classList.toggle('hidden', hidden);
        try {
            localStorage.setItem('tabsHidden', hidden ? 'true' : 'false');
        } catch (err) { /* 隐私模式等场景写不了，忽略 */ }
        if (!skipSave) saveUiPref('tabs_hidden', hidden);
    }

    function switchTab(tabId, skipSave) {
        tabBtns.forEach(btn => {
            if (btn.getAttribute('data-tab') === tabId) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        tabContents.forEach(content => {
            if (content.id === 'tab-' + tabId) {
                content.classList.add('active');
            } else {
                content.classList.remove('active');
            }
        });

        activeTabId = tabId;
        try { localStorage.setItem('activeTab', tabId); } catch (err) {}
        if (!skipSave) saveUiPref('active_tab', tabId);
    }

    // 初始：服务端偏好为准；未注入（未登录/极旧页面）才回退 localStorage，
    // 默认值与模板里 .tabs-header-wrapper.hidden 一致，防首屏闪烁。
    // 首次初始化不回写服务端（读到的就是服务端值，写了徒增请求）。
    const hasServerPrefs = Object.prototype.hasOwnProperty.call(appData, 'activeTab');
    const initialHidden = hasServerPrefs
        ? appData.tabsHidden !== 'false'
        : localStorage.getItem('tabsHidden') !== 'false';
    setHidden(initialHidden, true);
    switchTab(activeTabId, true);

    // 点菜单里的区块项 = 显示该区块 + 切到它（不再有"点同一项收起"的旧行为）
    tabBtns.forEach(function (btn) {
        btn.onclick = function (e) {
            e.preventDefault();
            switchTab(this.getAttribute('data-tab'));
            setHidden(false);
        };
    });

    // 区块头右上角的一键隐藏
    if (hideBtn) {
        hideBtn.onclick = function (e) {
            e.preventDefault();
            setHidden(true);
        };
    }
}

// ===== 触摸反馈（仅移动端）=====
function initTouchFeedback() {
    if (window.innerWidth > 768) return;

    const selectors = [
        '.tab-btn', '.filter-tag', '.search-btn', '.reset-btn',
        '.scan-btn', '.recent-item-tab', '.pagination-btn',
        '.filter-title', '.open-btn', '.clear-records-btn'
    ].join(',');

    const addFeedback = (target) => {
        if (!target) return;
        target.classList.add('touch-active');

        const removeClass = () => {
            target.classList.remove('touch-active');
            target.removeEventListener('touchend', removeClass);
            target.removeEventListener('touchcancel', removeClass);
            target.removeEventListener('touchmove', removeClass);
        };

        target.addEventListener('touchend', removeClass, { once: true });
        target.addEventListener('touchcancel', removeClass, { once: true });
        target.addEventListener('touchmove', removeClass, { once: true });
    };

    document.body.addEventListener('touchstart', (e) => {
        addFeedback(e.target.closest(selectors));
    });

    document.body.addEventListener('mousedown', (e) => {
        const target = e.target.closest(selectors);
        if (!target) return;

        target.classList.add('touch-active');
        const removeClass = () => target.classList.remove('touch-active');
        target.addEventListener('mouseup', removeClass, { once: true });
    });
}

// ===== 折叠/展开功能 =====
function toggleSection(titleElement) {
    titleElement.closest('.filter-section')?.classList.toggle('collapsed');
}

// ===== 屏幕适配 =====
function checkScreenSizeAndDisplay() {
    const isMobile = window.innerWidth <= 768;
    const tableElem = document.querySelector('.table-wrapper table');
    const mobileCardList = document.querySelector('.mobile-card-list');

    if (tableElem && mobileCardList) {
        tableElem.style.display = isMobile ? 'none' : 'table';
        mobileCardList.style.display = isMobile ? 'block' : 'none';
    }
}

// ===== 扫描进度 =====
let scanning = false;
let progressInterval = null;
let displayedProgress = 0;   // 进度条已显示的百分比，只增不减

// 扫描期间联动所有扫描入口的按钮态：
// - 首页胶囊右侧的「增量扫描」快捷按钮：disabled + .is-scanning（CSS 里让图标转圈）
// - 「扫描管理」里的增量/全量按钮：disabled 由各自调用处负责，这里只补快捷按钮
// 关掉转圈的时机只有一个 —— scanning 变回 false（完成/出错/启动失败），
// 保证「按钮在转 ⇔ 后端真的在工作」，不会转圈停了但扫描还在跑。
function syncScanButtons() {
    const statsScanBtn = document.getElementById('statsScanBtn');
    if (!statsScanBtn) return;
    statsScanBtn.disabled = scanning;
    statsScanBtn.classList.toggle('is-scanning', scanning);
    // 读屏友好：转圈时告诉辅助技术"正在扫描"
    if (scanning) {
        statsScanBtn.setAttribute('aria-busy', 'true');
    } else {
        statsScanBtn.removeAttribute('aria-busy');
    }
}

function startScan(fullScan = false) {

    if (scanning) {
        showNotification('扫描任务已在运行中', 'warning');
        return;
    }

    scanning = true;
    const scanBtn = document.getElementById('scanBtn');
    const scanFullBtn = document.getElementById('scanFullBtn');
    if (scanBtn) scanBtn.disabled = true;
    if (scanFullBtn) scanFullBtn.disabled = true;
    syncScanButtons();

    const progressContainer = document.getElementById('progressContainer');
    if (progressContainer) progressContainer.style.display = 'block';

    const progressFill = document.getElementById('progressFill');
    const progressMessage = document.getElementById('progressMessage');
    displayedProgress = 0;
    if (progressFill) progressFill.style.width = '0%';
    if (progressMessage) progressMessage.textContent = '正在启动扫描...';

    const url = fullScan ? '/api/start_scan?full=true' : '/api/start_scan';

    fetch(url, {
        method: 'GET',
        headers: { 'Cache-Control': 'no-cache' }
    })
        .then(res => res.json())
        .then(data => {
            if (data.status === 'started' || data.status === 'already_scanning') {
                if (progressInterval) clearInterval(progressInterval);
                progressInterval = setInterval(checkProgress, 400);
            } else {
                scanning = false;
                if (scanBtn) scanBtn.disabled = false;
                if (scanFullBtn) scanFullBtn.disabled = false;
                syncScanButtons();
                showNotification('启动扫描失败: ' + (data.message || '未知错误'), 'error');
                if (progressMessage) progressMessage.textContent = '启动失败';
            }
        })
        .catch(err => {
            console.error('扫描启动失败:', err);
            scanning = false;
            if (scanBtn) scanBtn.disabled = false;
            if (scanFullBtn) scanFullBtn.disabled = false;
            syncScanButtons();
            showNotification('网络错误，无法启动扫描', 'error');
        });
}

// ===== 扫描完成后只换书架区，不整页刷新 =====
// 保留滚动位置、工具面板展开状态、头像与背景图，避免整页重载的白屏和跳顶。
// 拿当前 URL 重新请求首页（带分页/排序/筛选参数），只取其中的 .table-wrapper 换上去。
// 任何一步不顺利都返回 false，由调用方回退到整页刷新，保证数据不会停在半新半旧的状态。
async function refreshNovelList() {
    const oldWrap = document.querySelector('.table-wrapper');
    if (!oldWrap) return false;

    const prevScroll = window.scrollY;
    const oldMeta = document.getElementById('app-data');

    try {
        const resp = await fetch(window.location.href, {
            cache: 'no-store',
            headers: { 'Cache-Control': 'no-cache' }
        });
        if (!resp.ok) return false;

        const doc = new DOMParser().parseFromString(await resp.text(), 'text/html');
        const newWrap = doc.querySelector('.table-wrapper');
        if (!newWrap) return false;

        // 总页数可能变了（新增/删除书）：meta 和全局变量一起更新，跳页才不会越界。
        // 后端 index() 有页码 clamp，所以即使当前页超出新页数也会返回最后一页。
        const newMeta = doc.getElementById('app-data');
        if (newMeta && oldMeta) {
            const pages = newMeta.dataset.paginationPages || '1';
            oldMeta.dataset.paginationPages = pages;
            window.paginationPages = parseInt(pages, 10) || 1;
        }

        oldWrap.replaceWith(newWrap);

        // 头部胶囊里的「共 N 本小说」
        const newCount = doc.querySelector('.count-info');
        const curCount = document.querySelector('.count-info');
        if (newCount && curCount) curCount.innerHTML = newCount.innerHTML;

        // 筛选提示条上的「共 N 本」（只在有筛选时存在）
        const newNotice = doc.querySelector('.filter-notice');
        const curNotice = document.querySelector('.filter-notice');
        if (newNotice && curNotice) curNotice.replaceWith(newNotice);

        // 新 DOM 需要重新跑一遍：书名格式化/高亮、分页跳转、列表区那几处直接绑定的事件
        if (typeof formatNovelTitlesAndHighlight === 'function') formatNovelTitlesAndHighlight();
        if (typeof initPagination === 'function') initPagination(window.paginationPages);
        if (typeof window.bindListInteractions === 'function') window.bindListInteractions();

        // 回到原来的滚动位置（新列表更短时浏览器会自动夹到底部）
        window.scrollTo(0, prevScroll);
        return true;
    } catch (err) {
        console.error('局部刷新书架失败，将回退整页刷新:', err);
        return false;
    }
}

function checkProgress() {
    fetch('/api/scan_progress', {
        headers: { 'Cache-Control': 'no-cache' }
    })
        .then(res => res.json())
        .then(data => {
            updateProgressUI(data);

            if (data.status === 'completed') {
                clearInterval(progressInterval);
                progressInterval = null;
                scanning = false;
                const scanBtn = document.getElementById('scanBtn');
                const scanFullBtn = document.getElementById('scanFullBtn');
                if (scanBtn) scanBtn.disabled = false;
                if (scanFullBtn) scanFullBtn.disabled = false;
                syncScanButtons();
                // 后端 message 里已经写好了「更新 3 本, 保留 5105 本, 删除 2 本」这类明细，
                // 直接拿来当提示，比只说"扫描完成"有用
                showNotification(data.message || '扫描完成', 'success');
                // 只换书架区，不整页刷新；失败才回退（延迟一点让提示先出来）
                refreshNovelList().then(function (ok) {
                    if (!ok) setTimeout(() => window.location.reload(), 600);
                });
                // 进度条挂在「扫描管理」面板里，容器默认 display:none。
                // 以前扫完是整页 reload，靠重新渲染复位；改成局部刷新书架后
                // 没人替它复位，就会一直卡在面板里。这里自己收。
                hideProgress(1000);
            } else if (data.status === 'error') {
                clearInterval(progressInterval);
                progressInterval = null;
                scanning = false;
                const scanBtn = document.getElementById('scanBtn');
                const scanFullBtn = document.getElementById('scanFullBtn');
                if (scanBtn) scanBtn.disabled = false;
                if (scanFullBtn) scanFullBtn.disabled = false;
                syncScanButtons();
                showNotification('扫描出错: ' + data.message, 'error');
                // 出错信息让人多看一眼再收
                hideProgress(3000);
            }
        })
        .catch(err => {
            console.error('获取进度失败:', err);
        });
}

// 接管"打开页面时已有扫描在跑"的情况：比如启动时的自动增量扫描、或扫描中途刷新页面。
// 先看一次后端真实状态，扫描中就直接接上轮询并让快捷按钮转圈。
function attachToRunningScan() {
    fetch('/api/scan_progress', {
        headers: { 'Cache-Control': 'no-cache' }
    })
        .then(res => res.json())
        .then(data => {
            if (data.status !== 'scanning' || scanning) return;
            scanning = true;
            const scanBtn = document.getElementById('scanBtn');
            const scanFullBtn = document.getElementById('scanFullBtn');
            if (scanBtn) scanBtn.disabled = true;
            if (scanFullBtn) scanFullBtn.disabled = true;
            syncScanButtons();
            if (progressInterval) clearInterval(progressInterval);
            progressInterval = setInterval(checkProgress, 400);
            updateProgressUI(data);
        })
        .catch(err => {
            console.error('获取初始扫描状态失败:', err);
        });
}

// 收起进度条（扫描结束/出错后调用）
// delay 用来让「100% / 扫描完成！」多停留一会儿再收
function hideProgress(delay) {
    setTimeout(function () {
        // 这期间用户又点了扫描：别把刚弹出来的新进度条藏掉
        if (scanning) return;
        const progressContainer = document.getElementById('progressContainer');
        if (progressContainer) progressContainer.style.display = 'none';
        const progressFill = document.getElementById('progressFill');
        if (progressFill) progressFill.style.width = '0%';
        displayedProgress = 0;
    }, delay || 1000);
}

function updateProgressUI(data) {
    const progressFill = document.getElementById('progressFill');
    const progressMessage = document.getElementById('progressMessage');
    const progressTime = document.getElementById('progressTime');

    if (!progressFill) return;

    if (data.status === 'scanning') {
        // 只增不减：不同阶段 total 会变化，避免百分比倒退造成视觉抖动
        displayedProgress = Math.max(displayedProgress, data.percentage || 0);
        progressFill.style.width = displayedProgress + '%';
        if (progressMessage) progressMessage.textContent = data.message || '正在扫描...';
        if (progressTime && data.elapsed !== undefined) {
            progressTime.textContent = `已用: ${formatTime(data.elapsed || 0)} | 剩余: ${formatTime(data.remaining || 0)}`;
        }
    } else if (data.status === 'completed') {
        progressFill.style.width = '100%';
        if (progressMessage) progressMessage.innerHTML = '' + icon('check', 'sm') + '扫描完成！';
        if (progressTime) progressTime.textContent = `共处理 ${data.total || 0} 个文件`;
    } else if (data.status === 'error') {
        progressFill.style.width = '0%';
        if (progressMessage) progressMessage.innerHTML = '' + icon('circle-x', 'sm') + ' ' + (data.message || '扫描出错');
        if (progressTime) progressTime.textContent = '';
    }
}

// ===== 分页功能 =====
function gotoPage(maxPage) {
    const pageInput = document.getElementById('gotoPage');
    if (!pageInput) return;

    let page = parseInt(pageInput.value);
    if (isNaN(page)) page = 1;
    if (page < 1) page = 1;
    if (page > maxPage) page = maxPage;

    const urlParams = new URLSearchParams(window.location.search);
    urlParams.set('page', page);
    urlParams.set('_pager', '1');

    if (!urlParams.has('sort')) {
        urlParams.set('sort', 'title');
    }
    if (!urlParams.has('order')) {
        urlParams.set('order', 'asc');
    }

    reloadWithSkeleton(`?${urlParams.toString()}`);
}

function initPagination(maxPage) {
    const gotoPageInput = document.getElementById('gotoPage');
    if (gotoPageInput) {
        gotoPageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                let page = parseInt(gotoPageInput.value);
                if (isNaN(page)) page = 1;
                if (page < 1) page = 1;
                if (page > maxPage) page = maxPage;

                const urlParams = new URLSearchParams(window.location.search);
                urlParams.set('page', page);
                urlParams.set('_pager', '1');

                if (!urlParams.has('sort')) {
                    urlParams.set('sort', 'title');
                }
                if (!urlParams.has('order')) {
                    urlParams.set('order', 'asc');
                }

                reloadWithSkeleton(`?${urlParams.toString()}`);
            }
        });
    }
}


async function loadAllItems(url, containerId, type, createLink) {
    const container = document.querySelector(containerId);
    if (!container || container.getAttribute('data-loaded') === 'all') return;

    const showAllBtn = container.querySelector('.show-all');
    if (showAllBtn) {
        showAllBtn.textContent = '加载中...';
        showAllBtn.style.pointerEvents = 'none';
    }

    try {
        const response = await fetch(url);
        const data = await response.json();
        const items = data[type];
        const params = getCurrentParams();

        container.innerHTML = '';

        const allLink = document.createElement('a');
        allLink.href = `?${params}`;
        allLink.className = 'filter-tag';
        allLink.textContent = '全部';
        if (!window.location.search.includes('author=') &&
            !window.location.search.includes('tag=') &&
            !window.location.search.includes('site=')) {
            allLink.classList.add('active');
        }
        container.appendChild(allLink);

        items.forEach(item => {
            if (item !== '全部') {
                container.appendChild(createLink(item, params));
            }
        });

        container.setAttribute('data-loaded', 'all');

        const collapseBtn = document.createElement('a');
        collapseBtn.href = '#';
        collapseBtn.className = 'show-all';
        collapseBtn.innerHTML = '收起 ' + icon('arrow-up', 'sm') + '';
        collapseBtn.onclick = (e) => {
            e.preventDefault();
            collapseItems(containerId, type);
        };
        container.appendChild(collapseBtn);

    } catch (error) {
        console.error(`加载${type}失败:`, error);
        const btn = container.querySelector('.show-all');
        if (btn) {
            btn.innerHTML = `显示全部 ${icon('arrow-right', 'sm')}`;
            btn.style.pointerEvents = 'auto';
        }
    } finally {
        if (showAllBtn) showAllBtn.style.pointerEvents = 'auto';
    }
}

function showAllAuthors(event) {
    event.preventDefault();
    loadAllItems('/get_all_authors', '#authorSection .filter-tags', 'authors', (author, params) => {
        const link = document.createElement('a');
        link.href = `?author=${encodeURIComponent(author)}${params ? '&' + params : ''}`;
        link.className = 'filter-tag';
        link.textContent = author;
        return link;
    });
}

function showAllTags(event) {
    event.preventDefault();
    loadAllItems('/get_all_tags', '#tagSection .filter-tags', 'tags', (tag, params) => {
        const link = document.createElement('a');
        link.href = `?tag=${encodeURIComponent(tag)}${params ? '&' + params : ''}`;
        link.className = 'filter-tag';
        link.textContent = tag;
        return link;
    });
}

function showAllSites(event) {
    event.preventDefault();
    loadAllItems('/get_all_sites', '#siteSection .filter-tags', 'sites', (site, params) => {
        const link = document.createElement('a');
        link.href = `?site=${encodeURIComponent(site)}${params ? '&' + params : ''}`;
        link.className = 'filter-tag';
        link.textContent = site;
        return link;
    });
}

async function collapseItems(containerId, type) {
    const container = document.querySelector(containerId);
    if (!container) return;

    container.innerHTML = '';
    container.removeAttribute('data-loaded');

    const url = type === 'authors' ? '/get_first_authors' :
        type === 'tags' ? '/get_first_tags' : '/get_first_sites';
    const itemKey = type === 'authors' ? 'authors' : type === 'tags' ? 'tags' : 'sites';

    try {
        const response = await fetch(url);
        const data = await response.json();

        const params = getCurrentParams();

        const allLink = document.createElement('a');
        allLink.href = `?${params}`;
        allLink.className = 'filter-tag';
        allLink.textContent = '全部';
        container.appendChild(allLink);

        data[itemKey].forEach(item => {
            const link = document.createElement('a');
            const queryParam = type === 'authors' ? 'author' : type === 'tags' ? 'tag' : 'site';
            link.href = `?${queryParam}=${encodeURIComponent(item)}${params ? '&' + params : ''}`;
            link.className = 'filter-tag';
            link.textContent = item;
            container.appendChild(link);
        });

        const showAllBtn = document.createElement('a');
        showAllBtn.href = '#';
        showAllBtn.className = 'show-all';
        const totalKey = type === 'authors' ? 'total' : type === 'tags' ? 'total' : 'total';
        showAllBtn.innerHTML = `显示全部 ${data[totalKey]} 个${type === 'authors' ? '作者' : type === 'tags' ? '标签' : '网站'} ${icon('arrow-right', 'sm')}`;
        showAllBtn.onclick = type === 'authors' ? showAllAuthors : type === 'tags' ? showAllTags : showAllSites;
        container.appendChild(showAllBtn);

    } catch (error) {
        console.error(`收起${type}失败:`, error);
    }
}

// ===== 书名处理 =====
// 默认词表只作兜底：优先用配置页维护的词表（index.html 注入 window.titleHighlightWords）。
// 注意 Array.isArray 判定：配置页把词表清空时后端注入 []，此时应「一个都不高亮」，
// 不能因为长度为 0 就退回默认表。
const DEFAULT_SPECIAL_WORDS = [
    '同人续写', '同人续', '同人',
    '续写', '续写版', '增容', '增容版',
    '番外篇', '番外', '特别篇', '独立篇',
    '外传', '前传', '后传',
    '修改', '加料版', '修改版',
    '改编版', '改编', '新编', '新编版',
    '扩编', '扩编版', '扩写', '扩写版', '狼增版',
    '改写版', '改写',
    '修订版', '无绿版', '非绿版', '精修版'
];

function getTitleHighlightWords() {
    return Array.isArray(window.titleHighlightWords) ? window.titleHighlightWords : DEFAULT_SPECIAL_WORDS;
}

// 需要格式化的书名容器：书架页的 .novel-title、卡片标题，以及「最近阅读」的标题。
// 统一维护在这里，避免以后新增一种书名容器时又漏掉一处。
const TITLE_SELECTORS = ['.novel-title', '.novel-card-title a', '.recent-card-title'];

// 书名通用格式化：拆出主标题与下划线副标题两段，括号副标题沿用原规则，敏感/版本词淡化高亮。
// 只有下划线副标题（主名_副名）单独成段：同人/番外/续写…这类后缀才是区分
// 「同一主名不同版本」的关键信息，移动端卡片让它优先占位（见 style.css）。
// 括号副标题（（…）/【…】）保持原结构、留在主名这一段里尾部省略：括号里多是
// 卷号/番号/别名，实测真机上若也让它抢空间，超长书名会被挤到只剩一两个字。
// 所有内容包在 span.title-main 里：桌面端（.novel-title / .recent-card-title）span
// 默认 inline、<br> 原样保留，排版不变；纯字符串进、纯字符串出（不碰 DOM）。
function formatNovelTitleText(text) {
    var originalText = String(text == null ? '' : text);
    var mainTitle = originalText;
    var bracketContent = '';
    var bracketAtStart = false;

    if (/[（【]/.test(originalText)) {
        var firstBracketIndex = -1;
        for (var i = 0; i < originalText.length; i++) {
            if (originalText[i] === '（' || originalText[i] === '【') {
                firstBracketIndex = i;
                break;
            }
        }

        if (firstBracketIndex > 0) {
            mainTitle = originalText.substring(0, firstBracketIndex);
            bracketContent = originalText.substring(firstBracketIndex);
        } else if (firstBracketIndex === 0) {
            bracketAtStart = true;
        }
    }

    // 下划线副标题：主名_副名。带 _ 的书名都是这个结构（同人/番外/续写/外传…）
    var underscoreSub = '';
    if (!bracketAtStart) {
        var underscoreIndex = mainTitle.indexOf('_');
        if (underscoreIndex > 0 && underscoreIndex < mainTitle.length - 1) {
            underscoreSub = mainTitle.substring(underscoreIndex + 1);
            mainTitle = mainTitle.substring(0, underscoreIndex);
        }
    }

    var result;
    if (bracketAtStart) {
        result = '<span class="bracket-content">' + originalText + '</span>';
    } else if (!underscoreSub) {
        var mainHtml = mainTitle;
        if (bracketContent) {
            mainHtml += '<br><span class="bracket-content">' + bracketContent + '</span>';
        }
        result = '<span class="title-main">' + mainHtml + '</span>';
    } else {
        result = '<span class="title-main">' + mainTitle + '</span>'
            + '<span class="title-sub">_' + underscoreSub;
        if (bracketContent) {
            result += '<br><span class="bracket-content">' + bracketContent + '</span>';
        }
        result += '</span>';
    }

    var specialWords = getTitleHighlightWords();
    for (var j = 0; j < specialWords.length; j++) {
        var word = specialWords[j];
        var regex = new RegExp('(' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'g');
        result = result.replace(regex, '<span class="faint-highlight">$1</span>');
    }

    return result;
}

function formatNovelTitlesAndHighlight() {
    TITLE_SELECTORS.forEach(function (selector) {
        document.querySelectorAll(selector).forEach(function (el) {
            // 幂等：MutationObserver 会反复触发，已处理过的直接跳过
            if (el.hasAttribute('data-processed')) return;

            // 书名可能被历史逻辑改写过（例如卡片带「已读完」徽标），
            // 用 title 属性里的原始文本重建，避免二次转义或叠加标记。
            var source = el.getAttribute('title');
            el.innerHTML = formatNovelTitleText(source != null ? source : el.textContent);
            el.setAttribute('data-processed', 'true');
        });
    });

    document.querySelectorAll('.author-link').forEach(function (el) {
        if (el.hasAttribute('data-processed')) return;

        var originalText = el.textContent.trim();
        var hasBracket = /[（【[]/.test(originalText);

        if (hasBracket) {
            var firstBracketIndex = -1;
            for (var i = 0; i < originalText.length; i++) {
                if (originalText[i] === '（' || originalText[i] === '【' || originalText[i] === '[') {
                    firstBracketIndex = i;
                    break;
                }
            }

            if (firstBracketIndex > 0) {
                var mainAuthor = originalText.substring(0, firstBracketIndex);
                var bracketContent = originalText.substring(firstBracketIndex);

                if (/(\[(不详|未知|多人|网友|匿名|佚名)\]|（(不详|未知|多人|网友|匿名|佚名)）|【(不详|未知|多人|网友|匿名|佚名)】)/i.test(bracketContent)) {
                    el.innerHTML = mainAuthor + '<br><span class="faint-highlight">' + bracketContent + '</span>';
                } else {
                    el.innerHTML = mainAuthor + '<br><span class="bracket-content">' + bracketContent + '</span>';
                }
            } else if (firstBracketIndex === 0) {
                var bracketContent = originalText;
                if (/(\[(不详|未知|多人|网友|匿名|佚名)\]|（(不详|未知|多人|网友|匿名|佚名)）|【(不详|未知|多人|网友|匿名|佚名)】)/i.test(bracketContent)) {
                    el.innerHTML = '<span class="faint-highlight">' + bracketContent + '</span>';
                } else {
                    el.innerHTML = '<span class="bracket-content">' + bracketContent + '</span>';
                }
            }

            el.setAttribute('data-processed', 'true');
        }
    });

    measureMobileCardTitles();
}

// 移动端卡片标题：短的下划线副名并排（一行），长的才整段换到第二行。
// 纯 CSS 做不到这个切换：flex 换行顺序由固定 order 决定，「并排」时副名要在
// 作者胶囊之前、「换行」时副名要在胶囊之后，两种位置互相矛盾，所以实测宽度后给
// 标题行加/去 .title-single（样式见 style.css）。
function measureMobileCardTitles() {
    document.querySelectorAll('.novel-card-title').forEach(function (row) {
        var main = row.querySelector('.title-main');
        var sub = row.querySelector('.title-sub');
        if (!main || !sub) {
            row.classList.remove('title-single');
            return;
        }
        var rowW = row.clientWidth;
        if (!rowW) {
            // 隐藏状态（桌面宽屏下 .mobile-card-list 不显示）量不了，切回窄屏会再量
            row.classList.remove('title-single');
            return;
        }
        // Range 量的是文本自然宽度，不受当前省略/换行影响
        var range = document.createRange();
        range.selectNodeContents(main);
        var mainW = range.getBoundingClientRect().width;
        range.selectNodeContents(sub);
        var subW = range.getBoundingClientRect().width;
        // 其余同排元素：作者胶囊、徽章（书名链接 a 是 display:contents，宽度为 0 不计）
        var othersW = 0;
        var othersCount = 0;
        Array.prototype.forEach.call(row.children, function (child) {
            var w = child.getBoundingClientRect().width;
            if (w > 0) { othersW += w; othersCount++; }
        });
        var gap = parseFloat(getComputedStyle(row).columnGap) || 0;
        // 一行里主名、副名 + 其他元素之间共 othersCount + 1 个列间距
        var needed = mainW + subW + othersW + gap * (othersCount + 1);
        // 留 4px 余量，字体取整误差不至于把胶囊挤到下一行
        row.classList.toggle('title-single', needed + 4 <= rowW);
    });
}

var _novelTitleResizeTimer = null;
window.addEventListener('resize', function () {
    clearTimeout(_novelTitleResizeTimer);
    _novelTitleResizeTimer = setTimeout(measureMobileCardTitles, 150);
});
if (document.fonts && document.fonts.ready) {
    // 内置字体是异步加载的，换字体后宽度会变，加载完再量一次
    document.fonts.ready.then(function () { measureMobileCardTitles(); });
}

// ===== 每日推荐：换一本 =====
const RandomNovel = (function () {
    let currentWorkId = '';
    let loading = false;

    const el = (id) => document.getElementById(id);

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatWordCount(count) {
        const n = parseInt(count, 10) || 0;
        if (!n) return '';
        return n >= 10000 ? (n / 10000).toFixed(1) + '万字' : n + '字';
    }

    // 与服务端 templates/_random_card.html 保持一致
    // 占位封面正文：规则与 templates/_cover_excerpt.html 等价——先按主副标题分隔符截断
    // （分隔符落在第 4 字之后才用），再取开头最多 16 字；书名以数字开头时保留那段数字。
    // 卡片封面约 108×144，字多了靠 CSS 的 data-chars 档位缩字号 + 折行放下。
    function coverExcerpt(title, limit = 16) {
        const text = (title || '').trim();
        if (!text) return '书';
        const head = text.replace(/^[《〈<「『(（\[【\s]+/, '');
        if (/^[A-Za-z]/.test(head)) {
            const words = head.replace(/[》〉]/g, ' ').split(/\s+/).filter(Boolean);
            if (words.length) return words.slice(0, 2).join(' ').slice(0, 16);
        }
        const seps = '：:—–－｜|_＿【〔［(（「';
        let sepPos = -1;
        for (let i = 0; i < text.length; i++) {
            if (seps.includes(text[i])) { sepPos = i; break; }
        }
        const stop = sepPos >= 4 ? sepPos : 99999;
        const leadMatch = text.match(/^\d+/);
        const lead = leadMatch ? leadMatch[0] : '';
        let out = lead;
        let count = lead ? 1 : 0;
        for (let i = lead.length; i < text.length && i < stop; i++) {
            if (count >= limit) break;
            const ch = text[i];
            if (/\d/.test(ch)) continue;
            if (/[\p{L}\p{N}]/u.test(ch)) {
                out += ch;
                count += 1;
            }
        }
        return out || text.replace(/\s+/g, '').slice(0, limit);
    }

    function buildRandomCardHTML(n) {
        const aliases = (n.author_aliases && n.author_aliases.length)
            ? ` <span class="random-alias">（${escapeHtml(n.author_aliases.join('、'))}）</span>`
            : '';

        const meta = [];
        // 作者 + 马甲可能很长，包一层 .random-meta-text 让 CSS 做省略号；title 保留全名
        const authorPlain = (n.author || '未知作者')
            + ((n.author_aliases && n.author_aliases.length) ? `（${n.author_aliases.join('、')}）` : '');
        meta.push(
            `<span class="random-meta-item" title="${escapeHtml(authorPlain)}">${icon('user', 'sm')}`
            + `<span class="random-meta-text">${escapeHtml(n.author || '未知作者')}${aliases}</span></span>`
        );
        if (n.site && n.site !== '未知网站') {
            meta.push(`<span class="random-meta-item">${icon('globe', 'sm')} ${escapeHtml(n.site)}</span>`);
        }
        const wc = formatWordCount(n.word_count);
        if (wc) meta.push(`<span class="random-meta-item">${icon('pencil', 'sm')} ${wc}</span>`);
        if (n.progress) meta.push(`<span class="random-meta-item">${icon('library', 'sm')} ${escapeHtml(n.progress)}</span>`);
        if (n.publish_date && n.publish_date !== '未知') {
            meta.push(`<span class="random-meta-item">${icon('calendar', 'sm')} ${escapeHtml(n.publish_date)}</span>`);
        }

        const tagList = n.tags || [];
        const tags = tagList.slice(0, 8).map(t =>
            `<a href="?tag=${encodeURIComponent(t)}" class="tag-badge">${escapeHtml(t)}</a>`
        ).join('');
        // 桌面：超 8 个显示计数徽章；移动端：超 5 个显示「+N」气泡按钮
        // （结构与服务端 _random_card.html 保持一致：tags-scroll 单行横滑 + popover 气泡）
        const moreTags =
            (tagList.length > 8 ? `<span class="tag-badge tag-more tag-more-desktop">+${tagList.length - 8}</span>` : '') +
            (tagList.length > 5
                ? `<button type="button" class="tag-badge tag-more tag-more-mobile" popovertarget="rtagpop-${escapeHtml(n.work_id)}">+${tagList.length - 5}</button>`
                  + `<div popover id="rtagpop-${escapeHtml(n.work_id)}" class="tags-popover">`
                  + tagList.map(t => `<a href="?tag=${encodeURIComponent(t)}" class="tag-badge">${escapeHtml(t)}</a>`).join('')
                  + `</div>`
                : '');

        const intro = n.intro
            ? `<div class="random-intro-label">${icon('book-open', 'sm')} 简介 / 试读</div>
               <div class="random-intro">${escapeHtml(n.intro)}</div>`
            : `<div class="random-intro random-intro-empty">这本书没有可显示的简介，点开看看正文吧。</div>`;

        // 封面：有图显示图，没有则用书名开头 4~16 字占位。元素必须始终存在，
        // 否则 grid 会把右栏内容挤进 108px 的封面列。
        // 2026-12-19 正文由「首字」改成开头最多 16 字，data-chars 驱动 CSS 字号档位。
        const initialText = coverExcerpt(n.title);
        const initial = escapeHtml(initialText);
        const initialChars = [...initialText].length;
        const coverFallback = escapeHtml(n.cover_fallback || '');
        const cover = n.cover_url
            ? `<div class="random-cover" data-initial="${initial}" data-chars="${initialChars}">
                   <a class="random-cover-link" href="${escapeHtml(n.detail_url)}" aria-label="打开详情：${escapeHtml(n.title)}"><img src="${escapeHtml(n.cover_url)}" alt="${escapeHtml(n.title)} 封面" loading="lazy" referrerpolicy="no-referrer" data-fallback="${coverFallback}"
                        onload="var p=this.closest('.random-cover');if(this.naturalWidth&&this.naturalHeight){var r=this.naturalWidth/this.naturalHeight;p.style.setProperty('--cover-aspect',Math.min(Math.max(r,0.62),1.35).toFixed(3));if(r>1){var c=p.closest('.random-card');if(c)c.classList.add('cover-wide');}}"
                        onerror="if(this.dataset.fallback&&!this.dataset.fb2){this.dataset.fb2=1;this.src=this.dataset.fallback;return;}this.closest('a').remove();this.parentElement.classList.add('random-cover-empty');this.parentElement.textContent=this.parentElement.dataset.initial;"></a>
               </div>`
            : `<a class="random-cover random-cover-empty" href="${escapeHtml(n.detail_url)}" aria-label="打开详情：${escapeHtml(n.title)}" data-initial="${initial}" data-chars="${initialChars}">
                   <span class="random-cover-initial">${initial}</span>
               </a>`;

        return `
        <div class="random-card" data-work-id="${escapeHtml(n.work_id)}">
            ${cover}
            <div class="random-card-main">
                <h4 class="random-title">
                    <a href="${escapeHtml(n.detail_url)}">${escapeHtml(n.title)}</a>
                </h4>
                <div class="random-meta">${meta.join('')}</div>
            </div>
            ${tags ? `<div class="random-tags"><div class="tags-scroll">${tags}</div>${moreTags}</div>` : ''}
            <div class="random-intro-wrap">${intro}</div>
            <div class="random-card-actions">
                <a href="${escapeHtml(n.detail_url)}" class="btn btn-secondary">${icon('file', 'sm')} 查看详情</a>
                <a href="${escapeHtml(n.read_url)}" class="btn btn-success">${icon('book-open', 'sm')} 开始阅读</a>
            </div>
        </div>`;
    }

    function render(novel) {
        const body = el('randomCardBody');
        if (!body || !novel) return;
        body.innerHTML = buildRandomCardHTML(novel);
        updateTagsScrollMasks(body);
        currentWorkId = novel.work_id || '';
        freezeAnimatedCover(body.querySelector('.random-cover'));
    }

    /* 封面动图冻结（2026-11-29）：GIF/动图 WEBP 封面会持续逐帧解码渲染，手机上卡顿。
       规范规定 drawImage 画动图时只画第一帧——加载完后把 <img> 重绘到 canvas 上
       并替换掉，动图就停在首帧，后续解码开销全部消失（下载量不变，但那是一次性的）。
       静态图重绘结果完全一样，所以不区分动图/静图统一处理；失败则保留原 img 不影响显示。
       只在手机视口（≤768px，与 CSS 移动端断点一致）冻结，电脑照常播放动图。 */
    var MOBILE_FREEZE_QUERY = window.matchMedia('(max-width: 768px)');

    function freezeAnimatedCover(coverBox) {
        if (!MOBILE_FREEZE_QUERY.matches) return;
        const img = coverBox && coverBox.querySelector('img');
        if (!img || img.dataset.frozen) return;
        img.dataset.frozen = '1';
        const paint = function () {
            try {
                if (!img.naturalWidth || !img.naturalHeight) return;
                const canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
                canvas.getContext('2d').drawImage(img, 0, 0);
                canvas.alt = img.alt;
                canvas.setAttribute('role', 'img');
                /* .random-cover img 的样式选择器只命中 img，canvas 需要自带同款外观 */
                canvas.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
                img.replaceWith(canvas);
            } catch (e) { /* 绘制失败（如图片还没解码完）就保留原 img */ }
        };
        if (img.complete && img.naturalWidth) {
            paint();
        } else {
            img.addEventListener('load', paint, { once: true });
            img.addEventListener('error', function () { img.dataset.frozen = ''; }, { once: true });
        }
    }

    function swap() {
        if (loading) return;
        const btn = el('randomRefreshBtn');
        const body = el('randomCardBody');
        if (!body) return;

        loading = true;
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = icon('loader', 'sm') + ' 抽书中...';
        }
        body.classList.add('swapping');

        const params = new URLSearchParams();
        if (currentWorkId) params.set('exclude', currentWorkId);
        // 把首页当前的列表状态一起发过去：接口据此生成带 page/sort 的链接，
        // 这样从「换一本」得到的卡片点进去，返回列表仍能回到当前这一页
        const pageState = new URLSearchParams(window.location.search);
        ['page', 'search', 'author', 'tag', 'site', 'sort', 'order'].forEach(function (key) {
            const value = pageState.get(key);
            if (value) params.set(key, value);
        });

        fetch('/api/random_novel?' + params.toString(), {
            headers: { 'Accept': 'application/json' }
        })
            .then(r => r.json())
            .then(data => {
                if (!data.success) throw new Error(data.message || '获取失败');
                render(data.novel);
            })
            .catch(err => {
                console.error('换一本失败:', err);
                if (typeof showNotification === 'function') {
                    showNotification('换一本失败，请重试', 'error');
                }
            })
            .finally(() => {
                loading = false;
                body.classList.remove('swapping');
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = '' + icon('refresh-cw', 'sm') + '换一本';
                }
            });
    }

    function init() {
        const section = el('randomSection');
        if (!section) return;

        // 记住首屏那本的 work_id，这样第一次「换一本」就不会重复抽到它
        const card = section.querySelector('.random-card');
        if (card) currentWorkId = card.getAttribute('data-work-id') || '';

        // 首屏是服务端渲染的，这里同样冻结封面动图（换一本走 render() 已覆盖）
        if (card) freezeAnimatedCover(card.querySelector('.random-cover'));

        const btn = el('randomRefreshBtn');
        if (btn) btn.addEventListener('click', swap);
    }

    return { init, swap, render, buildRandomCardHTML };
})();

// ===== 最近阅读：局部渲染 / 搜索 / 排序 / 加载更多 / 删除 =====
const RecentReads = (function () {
    // 分组标题的图标在渲染时才取，避免依赖脚本加载顺序
    // （曾因 main.js 早于 common.js 加载，顶层调用 icon() 抛错导致图标丢失）
    const GROUP_META = {
        today: { icon: 'calendar', text: '今天', order: 0 },
        yesterday: { icon: 'moon', text: '昨天', order: 1 },
        earlier: { icon: 'library', text: '更早', order: 2 }
    };
    const PAGE_SIZE = 12;

    let state = {
        records: [],      // 当前已加载的记录（已按服务端时间倒序）
        shown: 0,         // 已渲染条数
        total: 0,
        hasMore: false,
        initialShown: 12, // 收起时折回的条数（来自 recentReadsTab 的 data-initial-shown）
        keyword: '',
        sort: 'time',
        loading: false
    };

    const el = (id) => document.getElementById(id);

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // 与服务端 templates/_recent_card.html 保持一致
    const PLACEHOLDER_AUTHORS = ['[不详]', '不详', '未知', '未知作者', '无', 'None', 'none'];

    function buildRecentCardHTML(rec) {
        const percent = (rec.progress_percent === null || rec.progress_percent === undefined)
            ? 0 : rec.progress_percent;
        const finished = rec.finished === true;
        // 进度文字里的「已读完」图标是 HTML（SVG），不能整体 escapeHtml，否则会显示成源码。
        // 图标走 HTML 原样插入，进度文字单独转义，与服务端 _recent_card.html 行为保持一致。
        const progressIcon = finished ? '' + icon('circle-check', 'sm') + ' ' : '';
        const progressText = rec.progress_text || '进度未知';
        const authorName = String(rec.author == null ? '' : rec.author).trim();
        const author = (authorName && PLACEHOLDER_AUTHORS.indexOf(authorName) === -1)
            ? `<span class="recent-author" title="${escapeHtml(authorName)}">${icon('user', 'sm')} ${escapeHtml(authorName)}</span>`
            : '';
        const missing = rec.missing_file
            ? '<span class="recent-missing-badge" title="文件已不在，可能被移动或删除">' + icon('circle-x', 'sm') + '文件丢失</span>'
            : '';
        const progressAttr = (rec.progress_percent === null || rec.progress_percent === undefined)
            ? '' : rec.progress_percent;
        // 与服务端 _recent_card.html 的 data-progress-known 保持一致：
        // 只有明确进度已知才写 '1'，否则老卡片会被当成真实的 0% 进度条。
        const progressKnownAttr = rec.progress_known ? '1' : '0';
        // 书名在这里就格式好（括号副标题分行 + 关键词淡化），
        // 与首屏服务端渲染的结果一致，不必等 MutationObserver 补处理。
        // title 属性用于「已读完」切换等回写场景，这里保持原始书名不变。
        const titleHtml = formatNovelTitleText(rec.title);

        return `
        <div class="recent-card-wrapper" data-work-id="${escapeHtml(rec.work_id)}" data-file-path="${escapeHtml(rec.file_path)}" data-title="${escapeHtml(rec.title)}" data-author="${escapeHtml(rec.author)}" data-chapter="${escapeHtml(rec.chapter)}" data-progress="${progressAttr}" data-progress-known="${progressKnownAttr}" data-finished="${finished ? '1' : '0'}">
            <a href="${escapeHtml(rec.url)}" class="recent-card">
                <div class="recent-card-head">
                    <div class="recent-card-title" title="${escapeHtml(rec.title)}" data-processed="true">${titleHtml}</div>
                </div>
                <div class="recent-card-info">
                    ${author}
                    <span class="recent-chapter" title="${escapeHtml(rec.chapter)}">${icon('book-open', 'sm')} ${escapeHtml(rec.chapter)}</span>
                </div>
                <div class="recent-progress${rec.progress_known ? '' : ' progress-unknown'}${finished ? ' progress-finished' : ''}">
                    <div class="recent-progress-track">
                        <div class="recent-progress-fill" style="width: ${percent}%"></div>
                    </div>
                    <span class="recent-progress-text">${progressIcon}${escapeHtml(progressText)}</span>
                </div>
                <div class="recent-card-foot">
                    <span class="recent-card-time">${icon('clock', 'xs')} ${escapeHtml(rec.time)}</span>
                    ${missing}
                </div>
            </a>
            <div class="recent-card-actions">
                <button type="button" class="recent-delete-btn" onclick="deleteSingleRecord(this)" data-work-id="${escapeHtml(rec.work_id)}" data-file-path="${escapeHtml(rec.file_path)}" title="删除这条记录" aria-label="删除这条记录">${icon('x', 'sm')}</button>
            </div>
        </div>`;
    }

    // 依据当前排序规则对「已加载」的记录重排，保证首屏和加载更多顺序一致
    function applySort(records) {
        const list = records.slice();
        if (state.sort === 'progress') {
            list.sort((a, b) => {
                const pa = (a.progress_percent === null || a.progress_percent === undefined) ? -1 : a.progress_percent;
                const pb = (b.progress_percent === null || b.progress_percent === undefined) ? -1 : b.progress_percent;
                return pb - pa;
            });
        } else if (state.sort === 'title') {
            list.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'zh-Hans-CN'));
        }
        // sort === 'time'时保持服务端返回的时间倒序
        return list;
    }

    function renderGroups(records, { reset }) {
        const container = el('recentGroups');
        if (!container) return;

        const list = applySort(records);
        const byGroup = { today: [], yesterday: [], earlier: [] };
        list.forEach((rec) => {
            (byGroup[rec.group] || byGroup.earlier).push(rec);
        });

        let html = '';
        Object.keys(GROUP_META)
            .sort((a, b) => GROUP_META[a].order - GROUP_META[b].order)
            .forEach((key) => {
                const items = byGroup[key];
                if (!items || !items.length) return;
                html += `
                <section class="recent-group" data-group="${key}">
                    <h4 class="recent-group-title">
                        ${icon(GROUP_META[key].icon, 'sm')} ${GROUP_META[key].text}
                        <span class="recent-group-count">${items.length}</span>
                    </h4>
                    <div class="recent-grid">${items.map(buildRecentCardHTML).join('')}</div>
                </section>`;
            });

        container.innerHTML = html;
        container.hidden = records.length === 0;
        if (reset) container.dataset.rendered = '1';
    }

    function refreshChrome() {
        const stats = el('recentStatsBar');
        const toolbar = el('recentToolbar');
        const empty = el('recentEmptyState');
        const noMatch = el('recentNoMatch');
        const loadWrap = el('recentLoadMoreWrap');

        if (state.total === 0) {
            if (stats) stats.hidden = true;
            if (toolbar) toolbar.hidden = true;
            if (loadWrap) loadWrap.hidden = true;
            if (noMatch) noMatch.hidden = true;
            if (empty) empty.hidden = false;
            return;
        }

        if (stats) stats.hidden = false;
        if (toolbar) toolbar.hidden = false;
        if (empty) empty.hidden = true;
        if (noMatch) noMatch.hidden = state.records.length !== 0;

        // 计数与概览由服务端返回的 stats 计算
        const countLabel = el('recentCountLabel');
        if (countLabel) countLabel.textContent = `共 ${state.total} 条`;

        // 展开态（已加载超过初始条数）时出现「收起记录」按钮，与「加载更多」并存：
        // 收起随时折回初始条数；加载更多继续翻页，两者不互斥。
        if (loadWrap) loadWrap.hidden = !(state.hasMore || state.records.length > state.initialShown);
        updateLoadMoreBtn();
    }

    // 管理两个按钮的显隐与文案：
    //   加载更多：有下一页才显示
    //   收起记录：已加载超过初始条数（initialShown）才显示
    function updateLoadMoreBtn() {
        const more = el('recentLoadMoreBtn');
        if (more) more.hidden = !state.hasMore;
        const collapse = el('recentCollapseBtn');
        if (collapse) collapse.hidden = state.records.length <= state.initialShown;
    }

    function updateStats(stats) {
        if (!stats) return;
        const map = { statTotal: stats.total, statToday: stats.today,
                      statInProgress: stats.in_progress };
        Object.keys(map).forEach((id) => {
            const node = el(id);
            if (node) node.textContent = map[id];
        });
        const avg = el('statAvg');
        if (avg) avg.textContent = `${stats.avg_progress}%`;
    }

    function fetchRecords({ append }) {
        if (state.loading) return Promise.resolve();
        state.loading = true;

        const btn = el('recentLoadMoreBtn');
        if (btn && append) {
            btn.disabled = true;
            btn.textContent = '加载中...';
        }

        const params = new URLSearchParams({
            offset: append ? state.records.length : 0,
            limit: PAGE_SIZE
        });
        if (state.keyword) params.set('q', state.keyword);

        return fetch(`/api/recent_records?${params.toString()}`, {
            headers: { 'Accept': 'application/json' }
        })
            .then((r) => r.json())
            .then((data) => {
                if (!data || !data.success) throw new Error((data && data.message) || '加载失败');

                state.total = data.total;
                state.hasMore = data.has_more;
                state.records = append ? state.records.concat(data.records) : data.records;

                updateStats(data.stats);
                renderGroups(state.records, { reset: true });
                refreshChrome();
            })
            .catch((err) => {
                console.error('最近阅读加载失败:', err);
                if (typeof showNotification === 'function') {
                    showNotification('加载阅读记录失败', 'error');
                }
            })
            .finally(() => {
                state.loading = false;
                if (btn) {
                    btn.disabled = false;
                    // 加载中把文案换掉了，这里恢复（显隐交给 refreshChrome）
                    btn.innerHTML = icon('arrow-down', 'sm') + '加载更多记录';
                }
                refreshChrome();
            });
    }

    // 就地移除卡片：不动整页、不丢当前滚动位置和选项卡状态
    function removeCard(workId, filePath) {
        const wrapper = document.querySelector(
            `.recent-card-wrapper[data-work-id="${workId}"]`
        ) || (filePath ? document.querySelector(
            `.recent-card-wrapper[data-file-path="${CSS.escape(filePath)}"]`
        ) : null);

        if (wrapper) {
            wrapper.classList.add('removing');
            setTimeout(() => {
                const grid = wrapper.parentElement;
                wrapper.remove();
                if (grid && grid.classList.contains('recent-grid')) {
                    const section = grid.closest('.recent-group');
                    if (section) {
                        // 就地删除不打整个列表重渲染，组标题的计数徽章要手动刷新；
                        // 组内清空后整组移除，避免留下空标题
                        const left = grid.querySelectorAll('.recent-card-wrapper').length;
                        const badge = section.querySelector('.recent-group-count');
                        if (badge) badge.textContent = left;
                        if (!left) section.remove();
                    }
                }
            }, 180);
        }

        state.records = state.records.filter((r) => r.work_id !== workId);
    }

    // 删除一条记录后的就地更新：卡片动画移除 + 计数/统计刷新。
    // 不整列表重建 —— 之前用 setRecordsFromServer 拿服务端回传的「前 12 条」
    // 整列表重渲染，会把展开态（加载更多出来的部分）打回折叠（2026-11-25）。
    // 分页语义：服务端 has_more 按「库里剩余 > 12」算；客户端是否还有
    // 未加载的页要结合当前窗口判断 —— 已加载条数追平总数就没有下一页了。
    function updateAfterDelete(data, workId, filePath) {
        removeCard(workId, filePath);
        if (data.recent_total !== undefined) state.total = data.recent_total;
        if (data.stats) updateStats(data.stats);
        state.hasMore = !!data.has_more && state.records.length < state.total;
        refreshChrome();
    }

    function bind() {
        const input = el('recentSearchInput');
        const clear = el('recentSearchClear');
        const sort = el('recentSortSelect');
        const more = el('recentLoadMoreBtn');

        if (input) {
            let timer = null;
            input.addEventListener('input', function () {
                const value = this.value.trim();
                if (clear) clear.hidden = !value;
                clearTimeout(timer);
                timer = setTimeout(() => {
                    state.keyword = value;
                    fetchRecords({ append: false });
                }, 250);
            });
        }

        if (clear) {
            clear.addEventListener('click', () => {
                if (input) input.value = '';
                clear.hidden = true;
                state.keyword = '';
                fetchRecords({ append: false });
            });
        }

        if (sort) {
            sort.addEventListener('change', function () {
                state.sort = this.value;
                renderGroups(state.records, { reset: false });
            });
        }

        if (more) {
            more.addEventListener('click', () => fetchRecords({ append: true }));
        }

        const collapse = el('recentCollapseBtn');
        if (collapse) {
            collapse.addEventListener('click', () => {
                // 折回初始条数（服务端按时间倒序，前 N 条就是首屏那批）
                state.records = state.records.slice(0, state.initialShown);
                renderGroups(state.records, { reset: true });
                refreshChrome();
            });
        }
    }

    function init() {
        const root = el('recentReadsTab');
        if (!root) return;
        bind();
        state.initialShown = parseInt(root.dataset.initialShown || '12', 10) || 12;
        // hasMore 以服务端渲染时给的数据属性为准（不要从加载区的 hidden 反推——
        // 那是渲染时的静态状态，收起/展开操作会把它改掉）
        state.hasMore = root.dataset.hasMore === '1';
        // 首屏由服务端渲染，这里只把状态对齐，避免多余请求
        const cards = root.querySelectorAll('.recent-card-wrapper');
        state.shown = cards.length;
        state.total = parseInt(el('recentCountLabel')?.textContent?.replace(/\D/g, '') || '0', 10) || cards.length;
        state.records = Array.prototype.map.call(cards, (node) => ({
            work_id: node.dataset.workId || '',
            file_path: node.dataset.filePath || '',
            title: node.dataset.title || '',
            author: node.dataset.author || '',
            chapter: node.dataset.chapter || '',
            // 首屏由服务端渲染，这里把「已读完」标记一并读回，否则点「加载更多」
            // 全量重渲染时（buildRecentCardHTML）会丢失该标记，已读完卡片退回成普通进度条
            finished: node.dataset.finished === '1',
            progress_percent: node.dataset.progress === '' ? null : parseInt(node.dataset.progress, 10),
            // 只有明确标记为 '1'才算进度已知；属性缺失按「未知」处理，
            // 否则老卡片会被当成真实的 0% 进度条
            progress_known: node.dataset.progressKnown === '1',
            progress_text: node.querySelector('.recent-progress-text')?.textContent.trim() || '',
            group: node.closest('.recent-group')?.dataset.group || 'earlier',
            time: node.querySelector('.recent-card-time')?.textContent.replace(/\s+/g, ' ').trim() || '',
            url: node.querySelector('.recent-card')?.getAttribute('href') || '',
            restart_url: node.querySelector('.recent-restart-btn')?.getAttribute('href') || '',
            missing_file: !!node.querySelector('.recent-missing-badge')
        }));
        state.hasMore = !!el('recentLoadMoreWrap') && !el('recentLoadMoreWrap').hidden;
        refreshChrome();
    }

    return { init, removeCard, updateAfterDelete, state };
})();

// ===== 主页书名栏：标记「已读完」/ 取消 =====
function toggleFinished(btn) {
    const workId = btn.getAttribute('data-work-id') || '';
    const filePath = btn.getAttribute('data-file-path') || '';
    const title = btn.getAttribute('data-title') || '';
    const author = btn.getAttribute('data-author') || '';
    const wasFinished = btn.getAttribute('data-finished') === '1';
    const nextFinished = !wasFinished;

    if (!workId && !filePath) return;

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.innerHTML = icon('loader', 'sm');

    fetch('/api/mark_read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            work_id: workId,
            file_path: filePath,
            title: title,
            author: author,
            finished: nextFinished
        })
    })
        .then(r => r.json())
        .then(data => {
            if (!data.success) {
                showNotification(data.message || '标记失败', 'error');
                btn.disabled = false;
                btn.textContent = originalText;
                return;
            }

            // 就地切换按钮状态，不整页刷新
            btn.disabled = false;
            btn.setAttribute('data-finished', nextFinished ? '1' : '0');
            btn.classList.toggle('is-finished', nextFinished);
            btn.classList.toggle('is-none', !nextFinished);
            btn.innerHTML = nextFinished ? '' + icon('circle-check', 'sm') + '已读完' : '' + icon('square-check', 'sm') + '标记已读';
            btn.title = nextFinished ? '已标记为已读完，点击取消' : '标记这本书为已读完';

            // PC 表格和移动端卡片是两套 DOM，同步另一处的同 work_id 按钮
            syncFinishedButton(btn, workId, nextFinished);

            showNotification(nextFinished ? '已标记为已读完' : '已取消已读标记', 'success');
        })
        .catch(err => {
            console.error('标记已读失败:', err);
            showNotification('标记失败，请重试', 'error');
            btn.disabled = false;
            btn.textContent = originalText;
        });
}

// 同步同一本书在两套列表（表格 / 移动卡片）里的按钮显示
function syncFinishedButton(sourceBtn, workId, finished) {
    if (!workId) return;
    document.querySelectorAll(`.reading-status-btn[data-work-id="${CSS.escape(workId)}"]`)
        .forEach(other => {
            if (other === sourceBtn) return;
            other.setAttribute('data-finished', finished ? '1' : '0');
            other.classList.toggle('is-finished', finished);
            other.classList.toggle('is-none', !finished);
            other.innerHTML = finished ? '' + icon('circle-check', 'sm') + '已读完' : '' + icon('square-check', 'sm') + '标记已读';
        });
}

// ===== 删除单条阅读记录 =====
function deleteSingleRecord(btn) {
    const workId = btn.getAttribute('data-work-id');
    const filePath = btn.getAttribute('data-file-path');
    if (!workId && !filePath) return;

    const wrapper = btn.closest('.recent-card-wrapper');

    // 2026-12-01 单条删除不再弹窗确认（点错成本极低，全量清空才需要确认）

    const originalText = btn.textContent;
    btn.innerHTML = icon('loader', 'sm');
    btn.disabled = true;

    fetch('/api/delete_record', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ work_id: workId || '', file_path: filePath || '' })
    })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showNotification('已删除阅读记录', 'success');
                // 就地更新：卡片动画移除 + 计数刷新，保留已加载的展开窗口
                if (typeof RecentReads !== 'undefined' && data.recent_total !== undefined) {
                    RecentReads.updateAfterDelete(data, workId, filePath);
                } else if (typeof RecentReads !== 'undefined') {
                    RecentReads.removeCard(workId);
                } else {
                    window.location.reload();
                }
            } else {
                showNotification(data.message || '删除失败', 'error');
                btn.textContent = originalText;
                btn.disabled = false;
            }
        })
        .catch(error => {
            console.error('删除失败:', error);
            showNotification('删除失败，请重试', 'error');
            btn.textContent = originalText;
            btn.disabled = false;
        });
}

// ===== 用户抽屉菜单（主页头部右上角：用户名/类型/配置/登出）=====
function initUserMenu() {
    const menu = document.getElementById('userMenu');
    const btn = document.getElementById('userMenuBtn');
    const dropdown = document.getElementById('userMenuDropdown');
    if (!menu || !btn || !dropdown) return;

    function setOpen(open) {
        dropdown.classList.toggle('active', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setOpen(!dropdown.classList.contains('active'));
    });

    // 点到菜单外：关闭
    document.addEventListener('click', function (e) {
        if (!menu.contains(e.target)) setOpen(false);
    });

    // Esc：关闭
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && dropdown.classList.contains('active')) setOpen(false);
    });

    // 点菜单项后关闭（配置直接跳转；登出有 confirm，点「取消」时菜单也已收起）
    dropdown.addEventListener('click', function (e) {
        if (e.target.closest('.user-menu-item')) setOpen(false);
    });
}

// ===== 「菜单」里的排序二级菜单 =====
/* 抽屉里点排序：先把这个选择写进「我的阅读偏好」，再照常跳转。
   用 keepalive 保证页面跳走时请求不会被中断。
   失败静默——排序本身靠 URL 参数已经生效，存偏好只是让下次进来能记住。 */
function saveSortPref(sortBy, order) {
    if (!sortBy) return;
    try {
        fetch('/api/save_preferences', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                default_sort_by: sortBy,
                default_sort_order: order || 'asc'
            }),
            keepalive: true
        }).catch(function () { /* 忽略：跳转中的网络中断 */ });
    } catch (e) { /* 老浏览器无 keepalive 也不影响跳转 */ }
}

function initUserMenuSort() {
    const toggle = document.getElementById('userMenuSortToggle');
    const panel = document.getElementById('userMenuSortPanel');
    if (!toggle || !panel) return;

    toggle.addEventListener('click', function (e) {
        // 必须阻止冒泡：initUserMenu 里有一条『点 .user-menu-item 就收起菜单』的委托，
        // 而父项为了复用样式也带着 .user-menu-item，不拦的话展开二级菜单的同时整个菜单被关掉。
        e.preventDefault();
        e.stopPropagation();
        const open = panel.classList.toggle('active');
        toggle.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    // 选排序项 = 普通链接跳转 + 服务端重排，这里不再做任何事。
    // 曾经在跳转前顺手把区块打开并切到「筛选与搜索」，结果变成"改个排序就把区块弹出来"，
    // 剑哥反馈多余 —— 排序只是改书架顺序，区块该藏着就藏着（想看得自己从菜单打开）。
}

// ===== 头部快速搜索 =====
// 宽屏搜索框常驻，这里只处理三件事：窄屏折叠开关、Esc 收起、"/" 聚焦。
// 表单本身是普通 GET 提交（只带 search + sort/order），不拦截、不走 fetch。
function initHeaderSearch() {
    const header = document.querySelector('.header');
    const form = document.getElementById('headerSearch');
    if (!header || !form) return;

    const toggle = document.getElementById('headerSearchToggle');
    const closeBtn = document.getElementById('headerSearchClose');
    const input = document.getElementById('headerSearchInput');

    function isOpen() {
        return header.classList.contains('is-search-open');
    }

    function setOpen(open) {
        header.classList.toggle('is-search-open', open);
        if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        // 刚从 display:none 变回 flex 时同一帧 focus 不生效，等下一帧
        if (open && input) requestAnimationFrame(() => input.focus());
    }

    if (toggle) {
        toggle.addEventListener('click', function (e) {
            // 别让这次的点击冒泡到下面的"点外部收起"
            e.stopPropagation();
            setOpen(!isOpen());
        });
    }

    if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));

    // 窄屏展开后，点到搜索框以外就收起（和「菜单」下拉同一套习惯）
    document.addEventListener('click', function (e) {
        if (!isOpen() || form.contains(e.target)) return;
        setOpen(false);
    });

    // Esc 收起。关键字保留在输入框里，下次展开还在，方便改一改再搜。
    form.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && isOpen()) {
            e.stopPropagation();
            setOpen(false);
        }
    });

    // "/" 快速聚焦（宽屏直接聚焦，窄屏先展开）。
    // 正在别的输入框里打字时不抢键，避免把字打丢。
    document.addEventListener('keydown', function (e) {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        e.preventDefault();
        if (isOpen()) {
            if (input) input.focus();
        } else {
            setOpen(true);
        }
    });
}

// ===== 初始化 =====
document.addEventListener('DOMContentLoaded', () => {
    // common.js 已经处理了主题和背景轮播
    // 这里只初始化主页特有的功能
    initTabs();
    initUserMenu();
    initUserMenuSort();
    initHeaderSearch();
    initTouchFeedback();
    checkScreenSizeAndDisplay();
    setTimeout(formatNovelTitlesAndHighlight, 200);
    if (typeof RecentReads !== 'undefined') RecentReads.init();
    if (typeof RandomNovel !== 'undefined') RandomNovel.init();
    updateTagsScrollMasks();
    // 字体/图片加载完宽度可能变，再校一次
    window.addEventListener('load', updateTagsScrollMasks);

    // 优化 resize 事件
    window.addEventListener('resize', debounce(() => {
        checkScreenSizeAndDisplay();
        updateTagsScrollMasks();
        const isMobile = window.innerWidth <= 768;
        if (window._isMobile !== undefined && window._isMobile !== isMobile) {
            reloadWithSkeleton(window.location.href);
        }
        window._isMobile = isMobile;
    }, 300));

    window._isMobile = window.innerWidth <= 768;
});

// 监听动态加载的内容（「加载更多」、搜索/排序重渲染、删除卡片等都会重建 DOM）
let observer = null;

function initMutationObserver() {
    if (observer) {
        observer.disconnect();
    }

    observer = new MutationObserver(function () {
        formatNovelTitlesAndHighlight();
    });

    // 实际会被重建的容器是「最近阅读」的记录区（原来找的 .bookshelf-wrapper 并不存在）。
    // 仍然保留轮询：容器要等首屏渲染才出现，且每次重渲染只影响内容、容器本身不换。
    const container =
        document.getElementById('recentReadsTab') ||
        document.getElementById('recentGroups');

    if (container) {
        observer.observe(container, { childList: true, subtree: true });
        // 挂载后立刻先跑一次，处理已存在的元素
        formatNovelTitlesAndHighlight();
    }
}

// DOM 就绪后再初始化（而不是模块加载时）
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMutationObserver);
} else {
    initMutationObserver();
}

window.formatNovelTitles = formatNovelTitlesAndHighlight;

// ===== 扫描按钮绑定 =====
function bindScanButtons() {
    const scanBtn = document.getElementById('scanBtn');
    const scanFullBtn = document.getElementById('scanFullBtn');

    if (scanBtn) {
        const newScanBtn = scanBtn.cloneNode(true);
        scanBtn.parentNode.replaceChild(newScanBtn, scanBtn);

        newScanBtn.addEventListener('click', function (e) {
            e.preventDefault();
            startScan(false);
        });
    }

    if (scanFullBtn) {
        const newScanFullBtn = scanFullBtn.cloneNode(true);
        scanFullBtn.parentNode.replaceChild(newScanFullBtn, scanFullBtn);

        newScanFullBtn.addEventListener('click', function (e) {
            e.preventDefault();
            startScan(true);
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        bindScanButtons();
        attachToRunningScan();
    });
} else {
    bindScanButtons();
    attachToRunningScan();
}

// ===== 搜索联想补全（两个入口共用一套逻辑）=====
// NAS 版首页有两个搜索框：头部快速搜索（桌面常驻 / 窄屏点图标展开）和
// 菜单「筛选搜索」标签页里的高级表单。两者接同一套交互：
// 防抖 → 拉取 → 高亮 → 键盘 / 点击选中 → 自动提交。
// 额外处理两点：
//   1. Esc 只关联想，不冒泡给头部搜索的「Esc 收起」监听
//   2. 快速输入时旧请求可能后到，用序号丢弃过期响应
(function () {
    function attachSuggestions(input, box, form) {
        if (!input || !box || !form) return;

        let suggestions = [];
        let currentHighlight = -1;
        let requestSeq = 0;

        function debounce(fn, delay) {
            let timer = null;
            return function (...args) {
                clearTimeout(timer);
                timer = setTimeout(() => fn.apply(this, args), delay);
            };
        }

        function escapeHtml(text) {
            return String(text ?? '')
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }

        function render(items, query) {
            const safeQuery = String(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(safeQuery, 'gi');
            box.innerHTML = items.map(item => {
                const raw = String(item ?? '');
                let html = '';
                let lastIndex = 0;
                raw.replace(regex, (match, offset) => {
                    html += escapeHtml(raw.slice(lastIndex, offset));
                    html += `<span class="highlight">${escapeHtml(match)}</span>`;
                    lastIndex = offset + match.length;
                    return match;
                });
                html += escapeHtml(raw.slice(lastIndex));
                return `<div class="suggestion-item" data-value="${escapeHtml(raw)}">${html}</div>`;
            }).join('');
        }

        async function fetchSuggestions(prefix) {
            if (!prefix) {
                box.classList.remove('active');
                return;
            }
            const seq = ++requestSeq;
            try {
                const response = await fetch(`/api/search/suggest?q=${encodeURIComponent(prefix)}&limit=10`);
                if (!response.ok) throw new Error('HTTP ' + response.status);
                const data = await response.json();
                if (seq !== requestSeq) return;   // 已有更新的请求，丢掉旧结果
                if (data.suggestions && data.suggestions.length > 0) {
                    suggestions = data.suggestions;
                    render(suggestions, prefix);
                    box.classList.add('active');
                    currentHighlight = -1;
                } else {
                    box.classList.remove('active');
                }
            } catch (e) {
                // 未登录时接口会重定向到登录页，response.json() 会失败；静默隐藏即可
                if (seq === requestSeq) box.classList.remove('active');
            }
        }

        function selectSuggestion(value) {
            input.value = value;
            box.classList.remove('active');
            form.submit();
        }

        function handleKeydown(e) {
            const items = box.querySelectorAll('.suggestion-item');
            switch (e.key) {
                case 'ArrowDown':
                    if (!items.length) return;
                    e.preventDefault();
                    currentHighlight = (currentHighlight + 1) % items.length;
                    items.forEach((el, i) => el.classList.toggle('active', i === currentHighlight));
                    break;
                case 'ArrowUp':
                    if (!items.length) return;
                    e.preventDefault();
                    currentHighlight = (currentHighlight - 1 + items.length) % items.length;
                    items.forEach((el, i) => el.classList.toggle('active', i === currentHighlight));
                    break;
                case 'Enter':
                    if (currentHighlight >= 0 && items[currentHighlight]) {
                        e.preventDefault();
                        selectSuggestion(items[currentHighlight].dataset.value);
                    }
                    break;
                case 'Escape':
                    if (box.classList.contains('active')) {
                        e.preventDefault();
                        e.stopPropagation();
                        box.classList.remove('active');
                        currentHighlight = -1;
                    }
                    break;
            }
        }

        input.addEventListener('input', debounce(function (e) {
            const value = e.target.value.trim();
            if (value.length >= 1) fetchSuggestions(value);
            else box.classList.remove('active');
        }, 300));

        input.addEventListener('keydown', handleKeydown);

        document.addEventListener('click', function (e) {
            if (!input.contains(e.target) && !box.contains(e.target)) box.classList.remove('active');
        });

        box.addEventListener('click', function (e) {
            const item = e.target.closest('.suggestion-item');
            if (item) selectSuggestion(item.dataset.value);
        });
    }

    function initAll() {
        // 头部快速搜索：用户日常真正用的入口
        attachSuggestions(
            document.getElementById('headerSearchInput'),
            document.getElementById('headerSearchSuggestions'),
            document.getElementById('headerSearch'));
        // 菜单「筛选搜索」标签页里的高级表单，展开后同样给联想
        attachSuggestions(
            document.getElementById('searchInput'),
            document.getElementById('searchSuggestions'),
            document.getElementById('searchForm'));
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
})();