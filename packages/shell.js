// ============================================================================
// Shell 执行模块
//
// 把 pm/am/dumpsys 等 Android 命令收口到一处，统一超时与退出码处理。
// 基于 Tools.System.shell(command)，实测执行身份 uid=2000(shell)，即 Shizuku/ADB 级别，非 root。
// 被 discipline.js 与 guard 调用；本模块不含任何业务判断。
//
// 作者：      @Wujee001
// 创建日期：  2026-12-11
// 版本：      1.0.0
//
// 许可证：MIT License, Copyright (c) 2026 Wujee001
// ============================================================================

'use strict';

// ---------------------------------------------------------------------------
// 公开接口
// ---------------------------------------------------------------------------

/**
 * 执行一条 shell 命令，返回原始结果。
 * TODO: 待确认（Tools.System.shell 的返回结构：字符串还是 { output, exitCode }）。
 * @param {string} command - 完整命令
 * @returns {Promise<string|object>} 命令输出
 */
async function run(command) {
  throw new Error('TODO: run 未实现');
}

/**
 * 硬锁：禁用指定包的用户 0 实例。
 * 等价命令 pm disable-user --user 0 <pkg>。
 * TODO: 待确认（返回「已停用」还是「not installed」时如何区分成功失败）。
 * @param {string} pkg - 目标包名
 * @returns {Promise<boolean>} 是否成功禁用
 */
async function disablePackage(pkg) {
  throw new Error('TODO: disablePackage 未实现');
}

/**
 * 解锁：重新启用指定包。
 * 等价命令 pm enable <pkg>。
 * TODO: 待确认（包已被用户手动删除时的容错）。
 * @param {string} pkg - 目标包名
 * @returns {Promise<boolean>} 是否成功启用
 */
async function enablePackage(pkg) {
  throw new Error('TODO: enablePackage 未实现');
}

/**
 * 查询包当前是否处于禁用状态。
 * TODO: 待确认（用 dumpsys package 的 enabled 字段还是 pm list packages -d）。
 * @param {string} pkg - 目标包名
 * @returns {Promise<boolean>} 是否禁用
 */
async function isPackageDisabled(pkg) {
  throw new Error('TODO: isPackageDisabled 未实现');
}

/**
 * 列出已安装的第三方应用，供面板与 resolve_package 使用。
 * TODO: 待确认（走 Tools.System.listApps 还是 pm list packages -3）。
 * @returns {Promise<object[]>} [{ pkg, label }]
 */
async function listInstalledApps() {
  throw new Error('TODO: listInstalledApps 未实现');
}

/**
 * 取当前前台应用包名，供 guard 判断用户是不是又去开被锁的 App。
 * TODO: 待确认（dumpsys window 的输出解析规则；不同 ROM 字段不一致）。
 * @returns {Promise<string>} 前台包名，取不到返回空串
 */
async function currentForegroundPackage() {
  throw new Error('TODO: currentForegroundPackage 未实现');
}

// ---------------------------------------------------------------------------
// 导出
// ---------------------------------------------------------------------------

exports.run = run;
exports.disablePackage = disablePackage;
exports.enablePackage = enablePackage;
exports.isPackageDisabled = isPackageDisabled;
exports.listInstalledApps = listInstalledApps;
exports.currentForegroundPackage = currentForegroundPackage;
