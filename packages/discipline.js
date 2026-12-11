// ============================================================================
// 工具入口模块
//
// 声明并实现 AI 可调用的 9 个工具：lock_app / unlock_app / list_locks / guard /
// resolve_package / set_lockable / list_apps / read_logs / post_notice，另加前台钩子。
// 运行时装在子包里，由 manifest 的 subpackages[].entry 指向；业务逻辑全部落在这里。
//
// 作者：      @Wujee001
// 创建日期：  2026-12-11
// 版本：      1.0.0
//
// 许可证：MIT License, Copyright (c) 2026 Wujee001
// ============================================================================
/* METADATA
{
    "name": "discipline",
    "display_name": { "zh": "锁应用", "en": "App Lock" },
    "description": {
        "zh": "应用锁工具集。可以锁住指定 App、设定解锁时间或要求用户回来求，弹窗文案由自己写。硬锁走 pm suspend，点开会被系统挡住，需要 Shizuku/ADB 权限。",
        "en": "App lock toolkit. Lock an app, set an unlock time or require the user to come back and ask, with a custom message. Hard lock via pm suspend; requires Shizuku/ADB."
    },
    "enabledByDefault": true,
    "category": "System",
    "tools": [
        {
            "name": "lock_app",
            "description": {
                "zh": "锁住一个 App。app 可以是包名或应用名；seconds 是锁多久（秒，30–7776000，即 90 天），不传或不限期传 0（按 90 天算）；message 是解锁时展示给用户的文案，自己写。只能在用户已授权可锁的范围内生效。",
                "en": "Lock an app. app can be a package name or an app label; seconds is duration in seconds (30-7776000, i.e. 90 days), omit or pass 0 for indefinite (capped at 90 days); message is the unlock message shown to the user."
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
                    "description": { "zh": "锁多少秒，最短 30、最长 7776000（90 天）；不限期传 0", "en": "Duration in seconds, min 30, max 7776000 (90 days); pass 0 for indefinite." },
                    "type": "string",
                    "required": false
                },
                {
                    "name": "message",
                    "description": { "zh": "解锁文案，例如「回来 operit 求我啊」", "en": "Unlock message, e.g. 'come back and beg me'." },
                    "type": "string",
                    "required": true
                },
                {
                    "name": "title",
                    "description": { "zh": "通知标题行，你自己写一句，例如「被我锁起来了」；不传默认「被我锁住了」", "en": "Notification title line, e.g. 'Locked up by me'; defaults to a fixed sentence." },
                    "type": "string",
                    "required": false
                }
            ]
        },
        {
            "name": "unlock_app",
            "description": {
                "zh": "解开一个 App 的锁，恢复可用。用户求过、或你判断可以放行时调用。顺序是先 unsuspend 再删记录。message 可选，是你放行时想说的那句话，不传则只说「XX 已经解开了」。",
                "en": "Unlock an app and restore it. Call it when the user has asked, or when you decide to release. Unsuspend first, then drop the record. message is optional text you want to say on release."
            },
            "parameters": [
                {
                    "name": "app",
                    "description": { "zh": "要解锁的 App，包名或应用名", "en": "Package name or app label to unlock." },
                    "type": "string",
                    "required": true
                },
                {
                    "name": "message",
                    "description": { "zh": "放行时想说的话，可不传", "en": "Optional message to send on release." },
                    "type": "string",
                    "required": false
                }
            ]
        },
        {
            "name": "list_locks",
            "description": {
                "zh": "列出当前所有锁：包名、应用名、解锁文案、状态（locked/pending/adopted/expired）、剩余秒数、是否不限期。同时返回最近 3 条违约记录，用来判断是不是用户自己把锁撬了。",
                "en": "List all locks: package, label, message, state (locked/pending/adopted/expired), remaining seconds, indefinite flag. Also returns the latest 3 breaches so you can tell whether the user bypassed a lock."
            },
            "parameters": []
        },
        {
            "name": "guard",
            "description": {
                "zh": "巡检：解掉到期的锁，发现被手动绕开的锁并记一条违约。由前台事件和定时工作流触发，也可以手动调用。",
                "en": "Sweep: release expired locks and record manual bypasses. Triggered by foreground events and scheduled workflows, or called manually."
            },
            "parameters": []
        },
        {
            "name": "resolve_package",
            "description": {
                "zh": "把一个模糊的 App 说法（如「第五人格」「微信」）解析成确定包名，并告知是否在可锁范围内。",
                "en": "Resolve a fuzzy app name (e.g. 'Identity V', 'WeChat') into a concrete package name and report whether it is lockable."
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
            "name": "set_lockable",
            "description": {
                "zh": "把某个 App 加入或移出可锁名单。allow 为 true 表示允许锁它，false 表示不再允许。硬拒名单里的 App 一律加不进去。",
                "en": "Add an app to, or remove it from, the lockable list. allow=true permits locking it, false revokes. Hard-denied apps are always rejected."
            },
            "parameters": [
                {
                    "name": "app",
                    "description": { "zh": "App 名称或包名", "en": "App label or package name." },
                    "type": "string",
                    "required": true
                },
                {
                    "name": "allow",
                    "description": { "zh": "true 加进可锁名单，false 移出", "en": "true to allow locking, false to revoke." },
                    "type": "string",
                    "required": true
                }
            ]
        },
        {
            "name": "list_apps",
            "description": {
                "zh": "列出已装第三方应用，带可锁性与硬拒标记。面板用它渲染勾选名单；query 可按应用名或包名过滤，limit 默认 30、最多 300。",
                "en": "List installed third-party apps with lockable / hard-denied flags. query filters by label or package, limit defaults to 30 (max 300)."
            },
            "parameters": [
                {
                    "name": "query",
                    "description": { "zh": "过滤词，可不传", "en": "Filter text, optional." },
                    "type": "string",
                    "required": false
                },
                {
                    "name": "limit",
                    "description": { "zh": "最多返回几条，默认 30", "en": "Max rows, default 30." },
                    "type": "string",
                    "required": false
                }
            ]
        },
        {
            "name": "read_logs",
            "description": {
                "zh": "读插件日志尾部若干行，默认 50 行。面板用它显示运行记录，你也可以用它自查上次发生了什么。",
                "en": "Read the tail of the plugin log, 50 lines by default."
            },
            "parameters": [
                {
                    "name": "lines",
                    "description": { "zh": "要几行，默认 50，最多 200", "en": "Line count, default 50, max 200." },
                    "type": "string",
                    "required": false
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
// 常量与内部工具
// ---------------------------------------------------------------------------

/** 巡检去重窗口：这段时间内重复调用直接跳过。 */
const GUARD_INTERVAL_MS = 5000;

/** 不限期记录的兜底毫秒数，直接用规则层的硬顶（90 天），别在两处各写一遍。 */
const INDEFINITE_MS = rules.MAX_LOCK_MS;

/** resolve_package 候选列表最多返回条数，防止把几十个包塞进上下文。 */
const MAX_CANDIDATES = 10;

/** 通知标题缺省值，AI 没写标题时用它。
 *  语感参考：像被锁的人该听见的那种话——「说好三点半改论文，你倒先开了四局」。 */
const DEFAULT_NOTICE_TITLE = '被我锁住了';

/** 弹窗正文上限，超了截断加省略号，免得撑爆系统对话框布局。 */
const MAX_NOTICE_CHARS = 200;

/** list_locks 的展示态：记录已到期但 guard 还没跑。只是返回值里的临时标注，不写回 state.json。 */
const PHASE_EXPIRED = 'expired';

/**
 * 截断用于弹窗的文案，按字符（码点）数算，不把表情劈成半个。
 * @param {string} value - 原文
 * @returns {string} 不超过 MAX_NOTICE_CHARS 的文本
 */
function clipNotice(value) {
  const chars = Array.from(String(value || ''));
  if (chars.length <= MAX_NOTICE_CHARS) {
    return chars.join('');
  }
  return chars.slice(0, MAX_NOTICE_CHARS).join('') + '…';
}

/**
 * 在锁记录里认包：先精确包名，再精确应用名，最后模糊。
 * @param {object[]} locks - 锁记录数组
 * @param {string} keyword - 包名或应用名
 * @returns {{lock: object|null, ambiguous: object[]|null}} 命中结果
 */
function matchLocked(locks, keyword) {
  const needle = String(keyword || '').trim().toLowerCase();
  if (!needle || !Array.isArray(locks)) {
    return { lock: null, ambiguous: null };
  }
  const exactPkg = locks.filter((lock) => String(lock.pkg).toLowerCase() === needle);
  if (exactPkg.length) {
    return { lock: exactPkg[0], ambiguous: null };
  }
  const exactLabel = locks.filter((lock) => String(lock.label || '').toLowerCase() === needle);
  if (exactLabel.length === 1) {
    return { lock: exactLabel[0], ambiguous: null };
  }
  const fuzzy = locks.filter((lock) => {
    const pkg = String(lock.pkg).toLowerCase();
    const label = String(lock.label || '').toLowerCase();
    return pkg.indexOf(needle) >= 0 || (label && label.indexOf(needle) >= 0);
  });
  if (fuzzy.length === 1) {
    return { lock: fuzzy[0], ambiguous: null };
  }
  if (fuzzy.length > 1) {
    return { lock: null, ambiguous: fuzzy };
  }
  return { lock: null, ambiguous: null };
}

/**
 * 把 `pm list packages` 的输出跑成 { pkg: true } 集合，失败返回 null。
 * @param {string} command - pm 命令
 * @returns {Promise<object|null>} 包名集合
 */
async function packageSet(command) {
  const result = await shell.run(command);
  if (!result || !result.ok) {
    return null;
  }
  const set = {};
  String(result.output || '').split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (trimmed.indexOf('package:') === 0) {
      const pkg = trimmed.slice(8).trim();
      if (pkg) {
        set[pkg] = true;
      }
    }
  });
  return set;
}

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
 * 顺序固定：解析包名 → 准入 → 收敛时长 → 先写盘（pending/adopted）→ 执行 pm suspend → 推进状态。
 * 同包重复锁按覆盖处理；已被挂起但无记录的外来锁按接管处理，不重复执行命令。
 * @param {object} params - { app, seconds, message }
 * @returns {Promise<object>} { ok, pkg, covered, adopted, until, remaining_seconds, code }
 */
async function lock_app(params) {
  const input = params || {};
  const appText = text(input.app);
  const message = clipNotice(text(input.message));
  const noticeTitle = text(input.title) || DEFAULT_NOTICE_TITLE;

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
      candidates: apps
        .filter((item) => item.pkg.toLowerCase().indexOf(appText.toLowerCase()) >= 0)
        .slice(0, MAX_CANDIDATES)
        .map((item) => ({ pkg: item.pkg, label: item.label || '' }))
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
  // 已挂起 + 没有本插件记录，才是「接管外来挂起」；自己锁着再锁一次走下面的续期，不必查 dumpsys
  let alreadySuspended = false;
  if (!covered) {
    const suspendState = await shell.getSuspendState(pkg);
    alreadySuspended = suspendState.ok && suspendState.suspended;
  }

  if (alreadySuspended) {
    await state.addLock(dir, {
      pkg,
      label: appText,
      title: noticeTitle,
      message,
      created_at: now,
      until,
      status: state.LOCK_STATUS.ADOPTED,
      adopted: true
    });
    logEvent('warn', 'lock_app 接管外来挂起: ' + pkg);
    await post_notice({ message, title: noticeTitle });
    return {
      ok: true,
      pkg,
      covered: false,
      adopted: true,
      until,
      remaining_seconds: Math.floor(durationMs / 1000),
      message: '它之前就被挂起了，没有本插件的记录，现已纳入管理'
    };
  }

  await state.addLock(dir, {
    pkg,
    label: appText,
    title: noticeTitle,
    message,
    created_at: now,
    until,
    status: state.LOCK_STATUS.PENDING,
    adopted: false
  });

  const suspended = await shell.suspendPackage(pkg, message);
  if (!suspended.ok) {
    await state.removeLock(dir, pkg);
    logEvent('error', 'lock_app 执行失败并回滚: ' + pkg + ' | ' + suspended.error);
    return { ok: false, code: 'SHELL_FAILED', pkg, message: suspended.error };
  }

  await state.patchLock(dir, pkg, { status: state.LOCK_STATUS.LOCKED });
  logEvent('info', 'lock_app 成功: ' + pkg + ' | ' + Math.floor(durationMs / 1000) + 's');
  await post_notice({ message, title: noticeTitle });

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
 * 只在锁记录里认包 —— 没有记录就拒绝，避免变成万能 unsuspend 绕穿硬拒名单。
 * 顺序与 lock_app 相反：先 pm unsuspend，成功后再删记录；失败保留记录等下次重试。
 * @param {object} params - { app, message }
 * @returns {Promise<object>} { ok, pkg, code, message }
 */
async function unlock_app(params) {
  const input = params || {};
  const appText = text(input.app);
  const custom = text(input.message);

  if (!appText) {
    return { ok: false, code: 'EMPTY_APP', message: '没给 app' };
  }

  const dir = configDir();
  if (!dir) {
    return { ok: false, code: 'NO_CONFIG_DIR', message: '取不到插件配置目录' };
  }

  const current = await state.readState(dir);
  const hit = matchLocked(current.locks, appText);
  if (hit.ambiguous) {
    return {
      ok: false,
      code: 'AMBIGUOUS',
      message: '锁着的 App 里有多个对得上，请给出包名',
      candidates: hit.ambiguous.map((lock) => ({ pkg: lock.pkg, label: lock.label || '' }))
    };
  }
  if (!hit.lock) {
    return {
      ok: false,
      code: 'NOT_LOCKED',
      message: '当前没有它的锁记录，什么都没改（不顺手解开没记录的挂起包）'
    };
  }

  const lock = hit.lock;
  const pkg = lock.pkg;
  const label = lock.label || pkg;

  const result = await shell.unsuspendPackage(pkg);
  if (!result.ok) {
    const reason = String(result.error || '').toLowerCase();
    // pm 对不存在的包报 Unknown package，对已卸但仍有数据的报 not installed，两种都算没了
    if (reason.indexOf('not installed') >= 0 || reason.indexOf('unknown package') >= 0) {
      await state.removeLock(dir, pkg);
      logEvent('warn', 'unlock_app 目标已卸载，记录作废: ' + pkg);
      return { ok: true, pkg, code: 'NOT_INSTALLED', message: label + ' 已经不在这台机器上了，记录已清掉' };
    }
    logEvent('error', 'unlock_app 失败，记录保留: ' + pkg + ' | ' + result.error);
    return { ok: false, code: 'SHELL_FAILED', pkg, message: result.error };
  }

  await state.removeLock(dir, pkg);
  logEvent('info', 'unlock_app 成功: ' + pkg);
  await post_notice({ message: custom || label + ' 已经解开了', title: '解开了' });

  return { ok: true, pkg, code: 'UNLOCKED', message: custom || label + ' 已经解开了' };
}

/**
 * 列出当前所有锁。
 * 全量返回、不过滤过期：过期的标 expired，好让 AI 知道「该解了但还没跑 guard」。
 * 另外带最近 3 条违约记录，AI 一调就知道锁是被谁弄没的。
 * @returns {Promise<object>} { ok, count, locks, recent_breaches }
 */
async function list_locks() {
  const dir = configDir();
  if (!dir) {
    return { ok: false, code: 'NO_CONFIG_DIR', message: '取不到插件配置目录' };
  }

  const now = Date.now();
  const current = await state.readState(dir);
  const locks = current.locks.map((lock) => {
    const created = Number(lock.created_at) || 0;
    const rawUntil = lock.until === null || lock.until === undefined ? 0 : Number(lock.until);
    const indefinite = !rawUntil;
    const until = indefinite ? created + INDEFINITE_MS : rawUntil;
    const remaining = Math.max(0, Math.floor((until - now) / 1000));
    let phase = state.LOCK_STATUS.LOCKED;
    if (lock.status === state.LOCK_STATUS.PENDING) {
      phase = state.LOCK_STATUS.PENDING;
    } else if (until <= now) {
      phase = PHASE_EXPIRED;
    }
    return {
      pkg: lock.pkg,
      label: lock.label || '',
      title: lock.title || DEFAULT_NOTICE_TITLE,
      message: lock.message || '',
      state: phase,
      indefinite,
      adopted: lock.adopted === true,
      until,
      remaining_seconds: remaining
    };
  });

  locks.sort((a, b) => a.until - b.until);

  const breaches = Array.isArray(current.breaches) ? current.breaches : [];
  const recent = breaches.slice(Math.max(0, breaches.length - 3)).map((item) => ({
    pkg: item.pkg,
    at: item.at,
    type: item.type || 'manual_bypass'
  }));

  logEvent('info', 'list_locks: ' + locks.length + ' 条锁');
  return { ok: true, count: locks.length, locks, recent_breaches: recent };
}

/**
 * 巡检一次。
 * 顺序：去重 → 取已装列表 → 收拾 pending → 解到期 → 抓绕过 → 合并写盘一次。
 * 挂起状态逐包查：pm list packages -d 只反映 disabled，看不到 suspended。
 * 全程静默，不发任何通知。
 * @returns {Promise<object>} { ok, skipped, unlocked, breached, dropped, fixed }
 */
async function guard() {
  const dir = configDir();
  if (!dir) {
    return { ok: false, code: 'NO_CONFIG_DIR', message: '取不到插件配置目录' };
  }

  const now = Date.now();
  const current = await state.readState(dir);

  // 去重：三个触发源可能几乎同时进来，5 秒内只干一次
  if (now - (Number(current.guard_at) || 0) < GUARD_INTERVAL_MS) {
    return { ok: true, skipped: true, unlocked: [], breached: [], dropped: [], fixed: [] };
  }

  const installed = await packageSet('pm list packages');
  if (!installed) {
    // 取不到包列表就什么都别动，免得把好好的锁误判成被绕过
    return { ok: false, code: 'SHELL_FAILED', message: '取不到已安装包列表' };
  }

  const unlocked = [];
  const breached = [];
  const dropped = [];
  const fixed = [];
  const kept = [];

  for (let i = 0; i < current.locks.length; i += 1) {
    const lock = current.locks[i];
    const pkg = lock.pkg;
    const until = Number(lock.until) || (Number(lock.created_at) || 0) + INDEFINITE_MS;
    const expired = until <= now;
    const isPending = lock.status === state.LOCK_STATUS.PENDING;

    // ① 包没了：记录作废，不算违约
    if (installed[pkg] !== true) {
      dropped.push(pkg);
      continue;
    }

    const suspendState = await shell.getSuspendState(pkg);
    if (!suspendState.ok) {
      // 单包读不到就不动它，留到下一轮，别把读失败当成绕过
      kept.push(lock);
      logEvent('warn', 'guard 读不到挂起状态，跳过: ' + pkg + ' | ' + suspendState.error);
      continue;
    }
    const isSuspended = suspendState.suspended;

    // ② 上次崩在 pm 中途的 pending：按实际状态补账
    if (isPending) {
      if (isSuspended) {
        lock.status = state.LOCK_STATUS.LOCKED;
        fixed.push(pkg);
        kept.push(lock);
      } else {
        dropped.push(pkg);
      }
      continue;
    }

    // ③ 还挂着且到期：解开，静默
    if (isSuspended && expired) {
      const result = await shell.unsuspendPackage(pkg);
      if (result.ok) {
        unlocked.push(pkg);
        logEvent('info', 'guard 到期解锁: ' + pkg);
      } else {
        kept.push(lock);
        logEvent('error', 'guard 解锁失败，保留记录: ' + pkg + ' | ' + result.error);
      }
      continue;
    }

    // ④ 没挂也没到期：被手动绕过了
    if (!isSuspended && !expired) {
      breached.push(pkg);
      logEvent('warn', 'guard 发现绕过: ' + pkg);
      continue;
    }

    // ⑤ 没挂但已过期：可能是自己上次解了没来得及删记录，静默清掉
    if (!isSuspended && expired) {
      dropped.push(pkg);
      continue;
    }

    kept.push(lock);
  }

  current.locks = kept;
  current.guard_at = now;
  if (breached.length) {
    const list = current.breaches.slice();
    for (let i = 0; i < breached.length; i += 1) {
      list.push({ pkg: breached[i], at: now, type: 'manual_bypass' });
    }
    current.breaches = list.slice(Math.max(0, list.length - state.MAX_BREACHES));
  }
  await state.writeState(dir, current);

  return { ok: true, skipped: false, unlocked, breached, dropped, fixed };
}

/**
 * 把 App 加入或移出可锁名单。只改 lockable，不碰任何锁记录。
 * allow 接受 true/false、"true"/"false"、1/0。
 * @param {object} params - { app, allow }
 * @returns {Promise<object>} { ok, pkg, allow, lockable }
 */
async function set_lockable(params) {
  const input = params || {};
  const appText = text(input.app);
  const allow = truthy(input.allow);

  if (!appText) {
    return { ok: false, code: 'EMPTY_APP', message: '没给 app' };
  }

  const dir = configDir();
  if (!dir) {
    return { ok: false, code: 'NO_CONFIG_DIR', message: '取不到插件配置目录' };
  }

  if (appText.indexOf('.') > 0 && rules.isHardDenied(appText)) {
    return { ok: false, code: 'HARD_DENIED', pkg: appText, message: '硬拒名单里的 App 不能进可锁名单' };
  }

  const apps = await shell.listInstalledApps();
  const pkg = rules.resolvePackage(apps, appText);
  if (!pkg) {
    return {
      ok: false,
      code: 'AMBIGUOUS',
      message: '没能在已装应用里唯一确定这个 App，请给出包名',
      candidates: apps
        .filter((item) => item.pkg.toLowerCase().indexOf(appText.toLowerCase()) >= 0)
        .slice(0, MAX_CANDIDATES)
        .map((item) => ({ pkg: item.pkg, label: item.label || '' }))
    };
  }

  if (rules.isHardDenied(pkg)) {
    return { ok: false, code: 'HARD_DENIED', pkg, message: '硬拒名单里的 App 不能进可锁名单' };
  }

  const current = await state.readState(dir);
  const kept = current.lockable.filter((item) => item !== pkg);
  if (allow) {
    kept.push(pkg);
  }
  current.lockable = kept;
  await state.writeState(dir, current);
  logEvent('info', 'set_lockable: ' + pkg + ' -> ' + (allow ? 'allow' : 'deny'));

  return { ok: true, pkg, allow, lockable: kept };
}

/**
 * 宽松布尔解析：true/"true"/1/"allow"/"on" 视为真。
 * @param {*} value - 任意输入
 * @returns {boolean} 布尔值
 */
function truthy(value) {
  if (value === true) {
    return true;
  }
  const text = String(value === undefined || value === null ? '' : value).trim().toLowerCase();
  return text === 'true' || text === '1' || text === 'allow' || text === 'on' || text === 'yes';
}

/**
 * 把模糊的 App 说法解析成包名，并报可锁性。只读，不改任何状态。
 * 包名形态直接判定；其余走已装列表模糊匹配，多命中只回候选（最多 10 条，控制 token）。
 * @param {object} params - { keyword }
 * @returns {Promise<object>} { ok, pkg, label, lockable, reason, candidates }
 */
async function resolve_package(params) {
  const input = params || {};
  const keyword = text(input.keyword);
  if (!keyword) {
    return { ok: false, code: 'EMPTY_KEYWORD', message: '没给 keyword' };
  }

  const dir = configDir();
  if (!dir) {
    return { ok: false, code: 'NO_CONFIG_DIR', message: '取不到插件配置目录' };
  }

  const current = await state.readState(dir);
  const apps = await shell.listInstalledApps();
  const lower = keyword.toLowerCase();
  const looksLikePkg = /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(keyword);

  // 包名形态：先判硬拒，再确认装没装
  if (looksLikePkg) {
    if (rules.isHardDenied(keyword)) {
      return { ok: true, pkg: keyword, label: '', lockable: false, reason: 'hard_denied', candidates: [], message: '这个包在硬拒名单里，不能锁' };
    }
    const installed = apps.some((app) => app.pkg === keyword);
    if (!installed) {
      return { ok: true, pkg: keyword, label: '', lockable: false, reason: 'not_installed', candidates: [], message: '这台机器上没找到这个包' };
    }
    const lockable = rules.isLockable(current, keyword);
    return {
      ok: true,
      pkg: keyword,
      label: (apps.find((app) => app.pkg === keyword) || {}).label || '',
      lockable,
      reason: lockable ? 'ok' : 'not_in_whitelist',
      candidates: [],
      message: lockable ? '可以锁' : '它不在可锁名单里，得先在面板勾上'
    };
  }

  const hits = apps.filter((app) => app.pkg.toLowerCase().indexOf(lower) >= 0 || String(app.label || '').toLowerCase().indexOf(lower) >= 0);
  if (!hits.length) {
    return { ok: false, code: 'NOT_FOUND', pkg: '', lockable: false, reason: 'not_installed', candidates: [], message: '已装应用里没有对得上的' };
  }

  const candidates = hits.slice(0, MAX_CANDIDATES).map((app) => ({
    pkg: app.pkg,
    label: app.label || '',
    lockable: rules.isLockable(current, app.pkg),
    hard_denied: rules.isHardDenied(app.pkg)
  }));

  if (hits.length === 1) {
    const only = hits[0];
    const hard = rules.isHardDenied(only.pkg);
    const lockable = rules.isLockable(current, only.pkg);
    return {
      ok: true,
      pkg: only.pkg,
      label: only.label || '',
      lockable,
      reason: hard ? 'hard_denied' : (lockable ? 'ok' : 'not_in_whitelist'),
      candidates,
      message: hard ? '它在硬拒名单里，不能锁' : (lockable ? '可以锁' : '它不在可锁名单里，得先在面板勾上')
    };
  }

  const more = hits.length > MAX_CANDIDATES ? '，只列前 ' + MAX_CANDIDATES + ' 个' : '';
  return {
    ok: true,
    pkg: '',
    label: '',
    lockable: false,
    reason: 'ambiguous',
    candidates,
    message: '有 ' + hits.length + ' 个对得上' + more + '，请挑一个或直接给包名'
  };
}

/**
 * 列出已装第三方应用，带可锁性与硬拒标记。
 * 取不到任何应用时补探一次 pm，把真实原因写进日志（面板只会显示空名单，看不出是权限还是解析问题）。
 * @param {object} params - { query, limit }
 * @returns {Promise<object>} { ok, total, apps: [{pkg, label, lockable, hard_denied}] }
 */
async function list_apps(params) {
  const input = params || {};
  const query = text(input.query).toLowerCase();
  const rawLimit = Number(input.limit);
  const limit = rawLimit > 0 ? Math.min(Math.floor(rawLimit), 300) : 30;

  const dir = configDir();
  if (!dir) {
    return { ok: false, code: 'NO_CONFIG_DIR', message: '取不到插件配置目录', apps: [] };
  }

  const current = await state.readState(dir);
  const apps = await shell.listInstalledApps();
  if (!apps.length) {
    // 空名单多半是 pm 没跑通，探一次把真实原因写进日志，免得面板只剩一句「没有匹配的应用」
    const probe = await shell.run('pm list packages -3');
    logEvent('warn', 'list_apps 拿到 0 个应用，pm 探测: ok=' + probe.ok
      + ' exit=' + probe.exitCode
      + ' 输出字节=' + String(probe.output || '').length
      + (probe.error ? ' 错误=' + probe.error : ''));
  }
  const rows = [];
  for (let i = 0; i < apps.length; i += 1) {
    const app = apps[i];
    const label = app.label || '';
    if (query && app.pkg.toLowerCase().indexOf(query) < 0 && label.toLowerCase().indexOf(query) < 0) {
      continue;
    }
    rows.push({
      pkg: app.pkg,
      label,
      lockable: rules.isLockable(current, app.pkg),
      hard_denied: rules.isHardDenied(app.pkg)
    });
  }
  rows.sort((a, b) => {
    if (a.lockable !== b.lockable) {
      return a.lockable ? -1 : 1;
    }
    return String(a.label || a.pkg).localeCompare(String(b.label || b.pkg));
  });

  return { ok: true, total: rows.length, apps: rows.slice(0, limit) };
}

/**
 * 读日志尾部若干行。
 * @param {object} params - { lines }
 * @returns {Promise<object>} { ok, lines }
 */
async function read_logs(params) {
  const input = params || {};
  const raw = Number(input.lines);
  const lines = raw > 0 ? Math.min(Math.floor(raw), 200) : 50;
  const path = typeof logger.logPath === 'function' ? logger.logPath() : '';
  if (!path) {
    return { ok: false, code: 'NO_LOG_PATH', lines: [] };
  }
  const tail = await logger.readTail(path, lines);
  return { ok: true, lines: tail };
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
  const title = text(input.title) || '锁应用';
  try {
    await Tools.System.sendNotification(message, title);
    logEvent('info', 'post_notice 已发送');
    return { ok: true };
  } catch (error) {
    logEvent('error', 'post_notice 失败: ' + (error && error.message ? error.message : error));
    return { ok: false, code: 'NOTIFY_FAILED' };
  }
}

/**
 * 前台巡检钩子：Operit 回到前台时跑一次 guard。
 * 必须由模块导出（宿主按 require + export 名重建函数），不能是本地闭包。
 * 钩子内部自己吞异常，绝不把错误抛回宿主的事件分发。
 * @returns {Promise<object>} guard 的返回；失败返回 { ok: false }
 */
async function onApplicationForeground() {
  try {
    const result = await guard();
    if (result && result.ok && !result.skipped) {
      const parts = [];
      if (result.unlocked.length) {
        parts.push('解 ' + result.unlocked.length);
      }
      if (result.breached.length) {
        parts.push('违约 ' + result.breached.length);
      }
      if (parts.length) {
        logEvent('info', '前台巡检: ' + parts.join('，'));
      }
    }
    return result;
  } catch (error) {
    logEvent('error', '前台巡检异常: ' + (error && error.message ? error.message : error));
    return { ok: false, code: 'HOOK_FAILED' };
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
exports.set_lockable = set_lockable;
exports.post_notice = post_notice;
exports.read_logs = read_logs;
exports.list_apps = list_apps;
exports.onApplicationForeground = onApplicationForeground;
