// ============================================================================
// 工具入口模块
//
// 声明并实现 AI 可调用的 6 个工具：锁、解、查、巡检、解析包名、发文案。
// 运行时装在子包里，由 manifest 的 subpackages[].entry 指向；业务逻辑全部落在这里。
//
// 作者：      @Wujee001
// 创建日期：  2026-12-11
// 版本：      1.1.0
//
// 许可证：MIT License, Copyright (c) 2026 Wujee001
// ============================================================================
/* METADATA
{
    "name": "discipline",
    "display_name": { "zh": "戒断锁", "en": "Discipline Lock" },
    "description": {
        "zh": "应用锁工具集。可以锁住指定 App、设定解锁时间或要求用户回来求，弹窗文案由自己写。硬锁走 pm disable-user，需要 Shizuku/ADB 权限。",
        "en": "App lock toolkit. Lock an app, set an unlock time or require the user to come back and ask, with a custom message. Hard lock via pm disable-user; requires Shizuku/ADB."
    },
    "enabledByDefault": true,
    "category": "System",
    "tools": [
        {
            "name": "lock_app",
            "description": {
                "zh": "锁住一个 App。app 可以是包名或应用名；seconds 是锁多久（秒，30–86400），不传或不限期传 0；message 是解锁时展示给用户的文案，自己写。只能在用户已授权可锁的范围内生效。",
                "en": "Lock an app. app can be a package name or an app label; seconds is duration in seconds (30-86400), omit or pass 0 for indefinite; message is the unlock message shown to the user."
            },
            "parameters": [
                {
                    "name": "app",
                    "description": { "zh": "要锁的 App，包名或应用名", "en": "Package name or app label to lock." },
                    "type": "string",
                    "required": true
                },
                {
                    "name": "seconds",
                    "description": { "zh": "锁多少秒，最短 30、最长 86400；不限期传 0", "en": "Duration in seconds, min 30, max 86400; pass 0 for indefinite." },
                    "type": "string",
                    "required": false
                },
                {
                    "name": "message",
                    "description": { "zh": "解锁文案，例如「回来 operit 求我啊」", "en": "Unlock message, e.g. 'come back and beg me'." },
                    "type": "string",
                    "required": true
                }
            ]
        },
        {
            "name": "unlock_app",
            "description": {
                "zh": "解开一个 App 的锁，恢复可用。用户求过、或你判断可以放行时调用。",
                "en": "Unlock an app and restore it. Call it when the user has asked, or when you decide to release."
            },
            "parameters": [
                {
                    "name": "app",
                    "description": { "zh": "要解锁的 App，包名或应用名", "en": "Package name or app label to unlock." },
                    "type": "string",
                    "required": true
                }
            ]
        },
        {
            "name": "list_locks",
            "description": {
                "zh": "列出当前所有锁：包名、解锁文案、剩余时间、是否不限期。",
                "en": "List all active locks: package, message, remaining time, indefinite flag."
            },
            "parameters": []
        },
        {
            "name": "guard",
            "description": {
                "zh": "巡检：检查是否有到期的锁需要自动解，是否有用户的求饶请求待处理。由前台事件和定时工作流触发，也可以手动调用。",
                "en": "Sweep: auto-unlock expired locks and process pending unlock requests. Triggered by foreground events and scheduled workflows, or called manually."
            },
            "parameters": []
        },
        {
            "name": "resolve_package",
            "description": {
                "zh": "把一个模糊的 App 说法（如「原神」「微信」）解析成确定包名，并告知是否在可锁范围内。",
                "en": "Resolve a fuzzy app name into a concrete package name and report whether it is lockable."
            },
            "parameters": [
                {
                    "name": "keyword",
                    "description": { "zh": "App 的说法或包名片段", "en": "App name or package fragment." },
                    "type": "string",
                    "required": true
                }
            ]
        },
        {
            "name": "post_notice",
            "description": {
                "zh": "发一条通知到通知栏，用于在不锁屏时传达文案。锁定/解锁的主要提示走这里。",
                "en": "Post a notification, used to deliver messages when not locking. Main channel for lock/unlock notices."
            },
            "parameters": [
                {
                    "name": "message",
                    "description": { "zh": "通知正文", "en": "Notification body." },
                    "type": "string",
                    "required": true
                },
                {
                    "name": "title",
                    "description": { "zh": "通知标题，可不传", "en": "Notification title, optional." },
                    "type": "string",
                    "required": false
                }
            ]
        }
    ]
}*/

'use strict';

const logger = require('./logger');
const state = require('./state');
const shell = require('./shell');
const rules = require('./rules');

// ---------------------------------------------------------------------------
// 内部工具
// ---------------------------------------------------------------------------

/**
 * 取本插件的配置目录，取不到返回空串。
 * @returns {string} 目录绝对路径
 */
function configDir() {
  try {
    const dir = ToolPkg.getConfigDir('mln_discipline');
    return typeof dir === 'string' ? dir : '';
  } catch (error) {
    return '';
  }
}

/**
 * 安全写日志：logger 还没落地时静默，绝不让日志把业务搞崩。
 * @param {string} level - debug/info/warn/error
 * @param {string} message - 日志正文（不含解锁文案原文）
 * @returns {void}
 */
function logEvent(level, message) {
  try {
    const fn = logger[level] || logger.info;
    if (typeof fn === 'function') {
      fn(message);
    }
  } catch (error) {
    // logger 未实现或写盘失败，忽略
  }
}

/**
 * 归一化字符串入参。
 * @param {*} value - 任意输入
 * @returns {string} 去空白后的字符串
 */
function text(value) {
  return value === undefined || value === null ? '' : String(value).trim();
}

// ---------------------------------------------------------------------------
// 公开工具函数（导出名必须与 METADATA 里的 tools[].name 一致）
// ---------------------------------------------------------------------------

/**
 * 锁住一个 App。
 * 顺序固定：解析包名 → 准入 → 收敛时长 → 先写盘（pending/adopted）→ 执行 pm disable → 推进状态。
 * 同包重复锁按覆盖处理；已禁用但无记录的外来锁按接管处理，不重复执行命令。
 * @param {object} params - { app, seconds, message }
 * @returns {Promise<object>} { ok, pkg, covered, adopted, until, remaining_seconds, code }
 */
async function lock_app(params) {
  const input = params || {};
  const appText = text(input.app);
  const message = text(input.message);

  if (!appText) {
    return { ok: false, code: 'EMPTY_APP', message: '没给 app' };
  }
  if (!message) {
    return { ok: false, code: 'EMPTY_MESSAGE', message: '解锁文案不能为空，先把要说的那句话写出来' };
  }

  const dir = configDir();
  if (!dir) {
    return { ok: false, code: 'NO_CONFIG_DIR', message: '取不到插件配置目录' };
  }

  const current = await state.readState(dir);

  // 看起来就是包名时先过硬拒，避免「锁设置」被当成解析失败而不是硬拒
  if (appText.indexOf('.') > 0 && rules.isHardDenied(appText)) {
    logEvent('warn', 'lock_app 被硬拒: ' + appText);
    return { ok: false, code: 'HARD_DENIED', pkg: appText, message: '这个 App 在硬拒名单里，锁了会出事' };
  }

  const apps = await shell.listInstalledApps();
  const pkg = rules.resolvePackage(apps, appText);
  if (!pkg) {
    return {
      ok: false,
      code: 'AMBIGUOUS',
      message: '没能在已装应用里唯一确定这个 App，请给出包名',
      candidates: apps.filter((item) => item.pkg.toLowerCase().indexOf(appText.toLowerCase()) >= 0).slice(0, 10)
    };
  }

  if (rules.isHardDenied(pkg)) {
    logEvent('warn', 'lock_app 被硬拒: ' + pkg);
    return { ok: false, code: 'HARD_DENIED', pkg, message: '这个 App 在硬拒名单里，锁了会出事' };
  }
  if (!rules.isLockable(current, pkg)) {
    logEvent('warn', 'lock_app 不在可锁名单: ' + pkg);
    return { ok: false, code: 'NOT_IN_WHITELIST', pkg, message: '用户还没把它勾进可锁名单' };
  }

  const durationMs = rules.clampDuration(input.seconds);
  const now = Date.now();
  const until = now + durationMs;
  const covered = current.locks.some((lock) => lock.pkg === pkg);
  const alreadyDisabled = await shell.isPackageDisabled(pkg);

  if (alreadyDisabled) {
    const adopted = await state.addLock(dir, {
      pkg,
      label: appText,
      message,
      created_at: now,
      until,
      status: state.LOCK_STATUS.ADOPTED,
      adopted: true
    });
    logEvent('warn', 'lock_app 接管外来禁用: ' + pkg);
    await post_notice({ message, title: '已经锁着了' });
    return {
      ok: true,
      pkg,
      covered,
      adopted: true,
      until,
      remaining_seconds: Math.floor(durationMs / 1000),
      message: '它之前就被禁用了，没有本插件的记录，现已纳入管理'
    };
  }

  await state.addLock(dir, {
    pkg,
    label: appText,
    message,
    created_at: now,
    until,
    status: state.LOCK_STATUS.PENDING,
    adopted: false
  });

  const disabled = await shell.disablePackage(pkg);
  if (!disabled.ok) {
    await state.removeLock(dir, pkg);
    logEvent('error', 'lock_app 执行失败并回滚: ' + pkg + ' | ' + disabled.error);
    return { ok: false, code: 'SHELL_FAILED', pkg, message: disabled.error };
  }

  await state.patchLock(dir, pkg, { status: state.LOCK_STATUS.LOCKED });
  logEvent('info', 'lock_app 成功: ' + pkg + ' | ' + Math.floor(durationMs / 1000) + 's');
  await post_notice({ message, title: '锁住了' });

  return {
    ok: true,
    pkg,
    covered,
    adopted: false,
    until,
    remaining_seconds: Math.floor(durationMs / 1000),
    message: covered ? '之前就锁着，已按新的续上' : '锁住了'
  };
}

/**
 * 解开一个 App 的锁。
 * TODO: 待确认（是否要求先匹配 message 里的解锁条件）。
 * @param {object} params - { app }
 * @returns {Promise<object>} { ok, pkg }
 */
async function unlock_app(params) {
  throw new Error('TODO: unlock_app 未实现');
}

/**
 * 列出当前所有锁。
 * TODO: 待确认（剩余时间用毫秒还是可读文本）。
 * @returns {Promise<object>} { locks: object[] }
 */
async function list_locks(params) {
  throw new Error('TODO: list_locks 未实现');
}

/**
 * 巡检一次：解到期锁，处理待处理的求饶请求。
 * TODO: 待确认（被任一触发源调用时的并发去重方式）。
 * @returns {Promise<object>} { unlocked: string[], pending: string[] }
 */
async function guard(params) {
  throw new Error('TODO: guard 未实现');
}

/**
 * 解析包名并返回可锁性。
 * TODO: 待确认（多候选时的返回形态：只返回首个还是列全部）。
 * @param {object} params - { keyword }
 * @returns {Promise<object>} { pkg, lockable, candidates }
 */
async function resolve_package(params) {
  throw new Error('TODO: resolve_package 未实现');
}

/**
 * 发通知。
 * 走 Tools.System.sendNotification；失败只返回 ok:false，不抛。
 * @param {object} params - { message, title }
 * @returns {Promise<object>} { ok, code }
 */
async function post_notice(params) {
  const input = params || {};
  const message = text(input.message);
  if (!message) {
    return { ok: false, code: 'EMPTY_MESSAGE' };
  }
  const title = text(input.title) || '戒断锁';
  try {
    await Tools.System.sendNotification(message, title);
    logEvent('info', 'post_notice 已发送');
    return { ok: true };
  } catch (error) {
    logEvent('error', 'post_notice 失败: ' + (error && error.message ? error.message : error));
    return { ok: false, code: 'NOTIFY_FAILED' };
  }
}

// ---------------------------------------------------------------------------
// 导出
// ---------------------------------------------------------------------------

exports.lock_app = lock_app;
exports.unlock_app = unlock_app;
exports.list_locks = list_locks;
exports.guard = guard;
exports.resolve_package = resolve_package;
exports.post_notice = post_notice;
