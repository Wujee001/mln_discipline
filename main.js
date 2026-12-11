// ============================================================================
// 插件主入口
//
// 只做注册：把前台巡检钩子与「锁应用」面板挂到 Operit 上。
// 宿主加载本文件后调用 registerToolPkg；业务逻辑一律在 packages/ 里，本文件不写判断。
//
// 作者：      @Wujee001
// 创建日期：  2026-12-11
// 版本：      1.0.0
//
// 许可证：MIT License, Copyright (c) 2026 Wujee001
// ============================================================================

'use strict';

const discipline = require('./packages/discipline');
const logger = require('./packages/logger');

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 前台巡检钩子 id。 */
const HOOK_ID = 'mln_discipline_foreground';

/** 面板模块 id 与入口路径。 */
const PANEL_ID = 'mln_discipline_panel';
const PANEL_SCREEN = 'ui/lock_panel/index.ui.js';

// ---------------------------------------------------------------------------
// 注册
// ---------------------------------------------------------------------------

/**
 * 宿主加载主脚本后调用的入口：注册前台钩子与面板模块。
 * 两处独立 try/catch —— 一个失败不影响另一个，失败原因进日志。
 * 注意钩子函数必须是可持久化的模块导出（discipline.onApplicationForeground），不能是本地闭包。
 * @param {object} params - 宿主传入的注册参数，本插件不用
 * @returns {{hook: boolean, panel: boolean}} 两处注册是否成功
 */
function registerToolPkg(params) {
  const report = { hook: false, panel: false };

  try {
    ToolPkg.registerAppLifecycleHook({
      id: HOOK_ID,
      event: 'application_on_foreground',
      function: discipline.onApplicationForeground
    });
    report.hook = true;
    logger.info('已注册前台巡检钩子');
  } catch (error) {
    logger.error('注册前台钩子失败: ' + (error && error.message ? error.message : error));
  }

  try {
    ToolPkg.registerToolboxUiModule({
      id: PANEL_ID,
      runtime: 'compose_dsl',
      screen: PANEL_SCREEN,
      title: { zh: '锁应用', en: 'App Lock' }
    });
    report.panel = true;
    logger.info('已注册面板模块');
  } catch (error) {
    logger.error('注册面板失败: ' + (error && error.message ? error.message : error));
  }

  return report;
}

// ---------------------------------------------------------------------------
// 导出
//
// 宿主只按字符串 "registerToolPkg" 找注册函数（ToolPkgMainRegistrationScriptParser），
// 所以非默认导出名一律不认，不要在这里加别名。
// ---------------------------------------------------------------------------

exports.registerToolPkg = registerToolPkg;
