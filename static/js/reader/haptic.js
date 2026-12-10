// ============================================
// haptic.js - 震动反馈（Android 优先）
// 依赖：无
// iOS 不支持，调用会静默忽略
// 2026-12-09：删掉无可UI入口的开关（setHapticEnabled/initHaptic/localStorage），
//             震动在支持的设备上直接生效，不再需要初始化。
// ============================================

(function () {
    'use strict';

    // 震动模式配置
    const PATTERNS = {
        light: 10,              // 轻触
        medium: 20,             // 中等
        heavy: 50,              // 重
        success: [10, 40, 10],  // 成功
        error: [50, 30, 50],    // 错误
    };

    // ===== 检查是否可用 =====
    function isSupported() {
        return 'vibrate' in navigator && typeof navigator.vibrate === 'function';
    }

    // ===== 触发震动 =====
    function vibrate(type = 'light') {
        if (!isSupported()) return;

        const pattern = PATTERNS[type] || PATTERNS.light;

        try {
            navigator.vibrate(pattern);
        } catch (e) {
            // 静默失败
        }
    }

    // ===== 暴露全局 =====
    window.vibrate = vibrate;
    window.isHapticSupported = isSupported;

})();
