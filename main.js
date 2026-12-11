// ============================================================================
// 插件主入口
//
// 只做注册：把前台巡检钩子与「戒断锁」面板挂到 Operit 上。
// 由 manifest 的 main 指向；业务逻辑一律在 packages/ 里，本文件不写判断。
//
// 作者：      @Wujee001
// 创建日期：  2026-12-11
// 版本：      1.0.0
//
// 许可证：MIT License, Copyright (c) 2026 Wujee001
// ============================================================================

'use strict';

const discipline = require('./packages/discipline');
const panel = require('./ui/lock_panel/index.ui.js');

// ---------------------------------------------------------------------------
// 生命周期钩子
// ---------------------------------------------------------------------------

/**
 * Operit 回到前台时跑一次巡检，兜住没有定时任务的场景。
 * TODO: 待确认（是否加节流，避免频繁切前台反复跑 shell）。
 * @param {object} params - { event, eventPayload, pluginId }
 * @returns {Promise<object>} 巡检结果
 */
async function onApplicationForeground(params) {
  throw new Error('TODO: onApplicationForeground 未实现');
}

// ---------------------------------------------------------------------------
// 注册
// ---------------------------------------------------------------------------

/**
 * 注册生命周期钩子与面板入口。
 * TODO: 待确认（重复注册时宿主是否自动去重）。
 * @returns {void}
 */
function register() {
  throw new Error('TODO: register 未实现');
}

// ---------------------------------------------------------------------------
// 导出与执行
// ---------------------------------------------------------------------------

exports.onApplicationForeground = onApplicationForeground;
exports.register = register;

register();
