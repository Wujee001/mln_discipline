// ============================================================================
// Shell 执行模块
//
// 把 pm/dumpsys 等 Android 命令收口到一处，统一成功判定与错误描述。
// 基于 Tools.System.shell(command)，实测执行身份 uid=2000(shell)，即 Shizuku/ADB 级别，非 root。
// 被 discipline.js 与 guard 调用；本模块不含任何业务判断。
//
// 作者：      @Wujee001
// 创建日期：  2026-12-11
// 版本：      1.2.0
//
// 许可证：MIT License, Copyright (c) 2026 Wujee001
// ============================================================================

'use strict';

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/** 已装应用列表的缓存有效期，只存内存、不落盘，进程重启即失效。 */
const CACHE_TTL_MS = 60 * 1000;

/** 已装应用缓存。 */
let cachedApps = null;
let cachedAt = 0;

// ---------------------------------------------------------------------------
// 内部工具
// ---------------------------------------------------------------------------

/**
 * 从宿主返回里取输出文本。
 * 成功时宿主给的是 ADBResultData（{ command, output, exitCode }），兜底兼容裸字符串。
 * @param {*} result - Tools.System.shell 的返回值
 * @returns {string} 输出文本
 */
function pickOutput(result) {
  if (typeof result === 'string') {
    return result;
  }
  if (result && typeof result.output === 'string') {
    return result.output;
  }
  return '';
}

/**
 * 从宿主返回里取退出码，取不到按 -1。
 * @param {*} result - Tools.System.shell 的返回值
 * @returns {number} 退出码
 */
function pickExitCode(result) {
  if (result && typeof result.exitCode === 'number') {
    return result.exitCode;
  }
  return -1;
}

/**
 * 校验包名形状，防注入也防把空串拼进命令。
 * @param {string} pkg - 包名
 * @returns {string} 合法包名，非法返回空串
 */
function safePackage(pkg) {
  if (pkg === undefined || pkg === null) {
    return '';
  }
  const value = String(pkg).trim();
  if (!value || value.length > 200) {
    return '';
  }
  return /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/.test(value) ? value : '';
}

// ---------------------------------------------------------------------------
// 公开接口
// ---------------------------------------------------------------------------

/**
 * 执行一条 shell 命令，统一成 { ok, output, exitCode, error }。
 * 宿主失败时是抛错（错误对象带 .data），这里吞掉异常转成 ok:false，不向上炸。
 * @param {string} command - 完整命令
 * @returns {Promise<object>} { ok, output, exitCode, error }
 */
async function run(command) {
  const cmd = command === undefined || command === null ? '' : String(command).trim();
  if (!cmd) {
    return { ok: false, output: '', exitCode: -1, error: '命令为空' };
  }
  if (typeof Tools === 'undefined' || !Tools || !Tools.System || typeof Tools.System.shell !== 'function') {
    return { ok: false, output: '', exitCode: -1, error: 'Tools.System.shell 不可用' };
  }
  try {
    const result = await Tools.System.shell(cmd);
    return {
      ok: true,
      output: pickOutput(result),
      exitCode: pickExitCode(result),
      error: ''
    };
  } catch (error) {
    const data = error && error.data ? error.data : null;
    return {
      ok: false,
      output: data && typeof data.output === 'string' ? data.output : '',
      exitCode: data && typeof data.exitCode === 'number' ? data.exitCode : -1,
      error: error && error.message ? String(error.message) : String(error)
    };
  }
}

/**
 * 硬锁：禁用指定包的用户 0 实例。
 * 等价命令 pm disable-user --user 0 <pkg>；判定依据是输出里的 new state: disabled。
 * @param {string} pkg - 目标包名
 * @returns {Promise<object>} { ok, output, error }
 */
async function disablePackage(pkg) {
  const target = safePackage(pkg);
  if (!target) {
    return { ok: false, output: '', error: '包名不合法: ' + String(pkg) };
  }
  const result = await run('pm disable-user --user 0 ' + target);
  const text = (result.output || '').toLowerCase();
  const ok = result.ok && (text.indexOf('new state: disabled') >= 0 || text.indexOf('new state: disabled-user') >= 0);
  return {
    ok,
    output: result.output,
    error: ok ? '' : (result.error || '未看到 disabled 状态，命令输出: ' + (result.output || '').slice(0, 200))
  };
}

/**
 * 解锁：重新启用指定包。
 * 等价命令 pm enable <pkg>；判定依据是输出里的 new state: enabled。
 * @param {string} pkg - 目标包名
 * @returns {Promise<object>} { ok, output, error }
 */
async function enablePackage(pkg) {
  const target = safePackage(pkg);
  if (!target) {
    return { ok: false, output: '', error: '包名不合法: ' + String(pkg) };
  }
  const result = await run('pm enable ' + target);
  const text = (result.output || '').toLowerCase();
  const ok = result.ok && text.indexOf('new state: enabled') >= 0;
  return {
    ok,
    output: result.output,
    error: ok ? '' : (result.error || '未看到 enabled 状态，命令输出: ' + (result.output || '').slice(0, 200))
  };
}

/**
 * 查询包当前是否处于禁用状态。
 * 用 pm list packages -d 取全部禁用包再比对，比解析 dumpsys 稳。
 * @param {string} pkg - 目标包名
 * @returns {Promise<boolean>} 是否禁用；命令失败一律按「未禁用」返回
 */
async function isPackageDisabled(pkg) {
  const target = safePackage(pkg);
  if (!target) {
    return false;
  }
  const result = await run('pm list packages -d');
  if (!result.ok) {
    return false;
  }
  const lines = String(result.output || '').split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].trim() === 'package:' + target) {
      return true;
    }
  }
  return false;
}

/**
 * 取应用显示名，失败返回空串。
 * 走 Java 桥的 PackageManager；pm list packages 本身不带应用名，只能这样补。
 * @param {string} pkg - 包名
 * @returns {string} 应用显示名
 */
function labelOf(pkg) {
  try {
    if (typeof Java === 'undefined' || !Java || typeof Java.getApplicationContext !== 'function') {
      return '';
    }
    const context = Java.getApplicationContext();
    const pm = context.getPackageManager();
    const info = pm.getApplicationInfo(pkg, 0);
    const label = pm.getApplicationLabel(info);
    return label === null || label === undefined ? '' : String(label);
  } catch (error) {
    return '';
  }
}

/**
 * 列出已安装的第三方应用。
 * 走 pm list packages -3，再逐个补显示名；补不到就留空，不影响主流程。
 * 结果在进程内缓存 CACHE_TTL_MS，连续调用不再重复查 PackageManager。
 * @returns {Promise<object[]>} [{ pkg, label }]，失败返回空数组
 */
async function listInstalledApps() {
  if (cachedApps && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedApps;
  }
  const result = await run('pm list packages -3');
  if (!result.ok) {
    return [];
  }
  const apps = [];
  const lines = String(result.output || '').split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (line.indexOf('package:') !== 0) {
      continue;
    }
    const pkg = line.slice('package:'.length).trim();
    if (pkg) {
      apps.push({ pkg, label: labelOf(pkg) });
    }
  }
  cachedApps = apps;
  cachedAt = Date.now();
  return apps;
}

/**
 * 丢弃已装应用缓存，装/卸应用后需要立刻生效时调用。
 * @returns {void}
 */
function clearAppCache() {
  cachedApps = null;
  cachedAt = 0;
}

/**
 * 取当前前台应用包名，供 guard 判断用户是不是又去开被锁的 App。
 * 解析 dumpsys window 的 mCurrentFocus，不同 ROM 字段可能不同，取不到返回空串。
 * @returns {Promise<string>} 前台包名，取不到返回空串
 */
async function currentForegroundPackage() {
  const result = await run("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'");
  if (!result.ok) {
    return '';
  }
  const text = String(result.output || '');
  const match = text.match(/([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)\/[\w.$]+/);
  return match ? match[1] : '';
}

// ---------------------------------------------------------------------------
// 导出
// ---------------------------------------------------------------------------

exports.run = run;
exports.disablePackage = disablePackage;
exports.enablePackage = enablePackage;
exports.isPackageDisabled = isPackageDisabled;
exports.listInstalledApps = listInstalledApps;
exports.clearAppCache = clearAppCache;
exports.currentForegroundPackage = currentForegroundPackage;
