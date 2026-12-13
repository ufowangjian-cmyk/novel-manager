// ============================================
// service-worker.js - PWA 离线缓存
// 注意：通过 /service-worker.js 路由暴露到根路径
// ============================================

// 缓存版本：改动后必须递增，否则浏览器会一直用旧的缓存
const CACHE_VERSION = 'novel-v67';
const PAGES_CACHE = `${CACHE_VERSION}-pages`;

// ===== 安装 =====
// v11 起不再预缓存、也不再拦截 /static/*：
// 静态资源交给浏览器 HTTP 缓存（响应头 Cache-Control: max-age=30天 +
// ETag + Vary: Accept-Encoding），比 SW 缓存更可靠。
// 原实现是「缓存优先 + 后台重验证」：手机 Firefox 实测每次翻页都把全部
// 静态资源重新下一遍（后台重验证绕过 HTTP 缓存）；且 8.6MB 字体等大文件
// 会把 CacheStorage 配额撑爆，导致 cache.put 静默失败、缓存形同虚设。
// 小说正文走 /api/ 本来就不缓存，离线本就读不了书，SW 静态缓存没有实际收益。
self.addEventListener('install', (event) => {
    self.skipWaiting();
});

// ===== 激活：清旧缓存 =====
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((names) => {
            return Promise.all(
                names
                    .filter((name) => !name.startsWith(CACHE_VERSION))
                    .map((name) => {
                        console.log('🗑️ 清除旧缓存:', name);
                        return caches.delete(name);
                    })
            );
        }).then(() => self.clients.claim())
    );
});

// ===== 拦截请求 =====
// ===== 不再拦截任何请求（2026-12-13 修）=====
// 此前的「页面请求网络优先 + 离线回退」用 respondWith 拦截了导航请求，
// 会让浏览器放弃 bfcache（前进后退缓存）——移动端按返回键回到主页时
// 被迫整页重新加载（图片全部重拉），内存紧张的手机上几乎必现。
// 局域网自用场景下离线回退没有意义（NAS 都连不上时页面也无用）。
// SW 现在只保留 PWA 安装能力与版本清理；页面、API、静态资源全部
// 原样放行，bfcache 正常工作，返回秒开不刷新。「记住主页页数及
// 推荐栏状态」由服务端偏好 + URL 参数承担，不受影响。

// ===== 收到新版本 SW 时立即接管 =====
self.addEventListener('message', (event) => {
    if (event.data === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});
