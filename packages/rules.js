// ============================================================================
// 可锁范围规则模块
//
// 决定一个包名能不能被锁：先过硬拒名单，再过用户勾选的可锁名单。
// 反向白名单设计：默认谁都不能锁，只有用户在面板里勾过的才放行。
// 被 discipline.js 调用，是所有锁定动作的唯一准入闸口。
//
// 作者：      @Wujee001
// 创建日期：  2026-12-11
// 版本：      1.1.1
//
// 许可证：MIT License, Copyright (c) 2026 Wujee001
// ============================================================================

'use strict';

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/**
 * 硬拒名单：连在面板里勾都不允许。锁了会变砖、进不去宿舍、付不了钱或漏掉学校签到。
 * 微信、QQ 不在名单里，用户明确要求可以锁。
 * 名单按用户 nova13 真机 `pm list packages -3` 的实测包名填。
 */
const HARD_DENY = [
  // 系统本身：锁了就是砖
  'android',
  'com.android.systemui',
  'com.android.settings',
  'com.android.launcher3',
  'com.huawei.android.launcher',
  'com.huawei.android.inputmethod',
  'com.huawei.ucdlockscreen',
  'com.android.phone',
  'com.android.mms',
  'com.android.packageinstaller',
  'com.google.android.packageinstaller',
  'com.android.permissioncontroller',
  // 宿主与提权工具：锁了连解都解不开
  'com.ai.assistance.operit',
  'moe.shizuku.privileged.api',
  // 钱与身份
  'com.eg.android.AlipayGphone',
  'com.unionpay',
  'com.icbc',
  'com.android.bankabc',
  'com.chinamworld.bocmbci',
  'com.qishu.okauth',
  // 校园与政务：门禁、食堂、签到、办事
  'com.supwisdom.jmuapp',
  'com.yiban.app',
  'com.tmri.app.main',
  'com.zzw.october',
  // 学习平台：用户点名不能锁
  'com.chaoxing.mobile',
  'com.able.wisdomtree',
  // 运营商
  'com.greenpoint.android.mc10086.activity',
  // 出行
  'com.luqiao.xmmetro'
];

/** 银行类兜底前缀：当前机子没装、换机后可能出现的同类应用。 */
const HARD_DENY_PREFIXES = [
  'com.icbc',
  'com.chinamworld',
  'com.android.bank',
  'com.unionpay',
  'cmb.pb',
  'com.ecitic',
  'com.spdbccc',
  'com.bankcomm'
];

/** 单次锁定最长时长（秒），90 天硬顶。 */
const MAX_LOCK_SECONDS = 90 * 24 * 60 * 60;

/** 单次锁定最短时长（秒）。 */
const MIN_LOCK_SECONDS = 30;

/** 90 天的毫秒数，供调用方直接用。 */
const MAX_LOCK_MS = MAX_LOCK_SECONDS * 1000;

// ---------------------------------------------------------------------------
// 内部工具
// ---------------------------------------------------------------------------

/**
 * 包名归一化：去空白、转小写；非字符串一律当空串。
 * @param {*} value - 任意输入
 * @returns {string} 归一化后的包名
 */
function normalizePkg(value) {
  if (value === undefined || value === null) {
    return '';
  }
  return String(value).trim().toLowerCase();
}

// ---------------------------------------------------------------------------
// 公开接口
// ---------------------------------------------------------------------------

/**
 * 判断包名是否命中硬拒名单或硬拒前缀。
 * 空包名按硬拒处理，避免「没解析出包名」被当成放行。
 * @param {string} pkg - 目标包名
 * @returns {boolean} 是否硬拒
 */
function isHardDenied(pkg) {
  const target = normalizePkg(pkg);
  if (!target) {
    return true;
  }
  for (let i = 0; i < HARD_DENY.length; i += 1) {
    if (normalizePkg(HARD_DENY[i]) === target) {
      return true;
    }
  }
  for (let j = 0; j < HARD_DENY_PREFIXES.length; j += 1) {
    if (target.indexOf(normalizePkg(HARD_DENY_PREFIXES[j])) === 0) {
      return true;
    }
  }
  return false;
}

/**
 * 判断包名当前是否可锁：非硬拒，且在用户的可锁名单里。
 * 没有第二条通路，任何绕过名单的「智能判断」都不在这里。
 * @param {object} state - 状态对象
 * @param {string} pkg - 目标包名
 * @returns {boolean} 是否可锁
 */
function isLockable(state, pkg) {
  const target = normalizePkg(pkg);
  if (!target || isHardDenied(target)) {
    return false;
  }
  const list = state && Array.isArray(state.lockable) ? state.lockable : [];
  for (let i = 0; i < list.length; i += 1) {
    if (normalizePkg(list[i]) === target) {
      return true;
    }
  }
  return false;
}

/**
 * 把 AI 或面板给的锁定时长收敛到合法区间，单位秒。
 * 不传 / 0 / 非数字 → 90 天（不限期也顶在硬顶）；小于 30 秒按 30 秒；超过 90 天按 90 天。
 * @param {number} seconds - 期望时长（秒），不限期传 0
 * @returns {number} 生效毫秒数
 */
function clampDuration(seconds) {
  if (seconds === undefined || seconds === null || seconds === '') {
    return MAX_LOCK_MS;
  }
  const parsed = Number(seconds);
  if (!isFinite(parsed) || parsed <= 0) {
    return MAX_LOCK_MS;
  }
  if (parsed < MIN_LOCK_SECONDS) {
    return MIN_LOCK_SECONDS * 1000;
  }
  if (parsed > MAX_LOCK_SECONDS) {
    return MAX_LOCK_MS;
  }
  return Math.floor(parsed) * 1000;
}

/**
 * 从用户输入或应用列表里解析出一个确定的包名。
 * 逐级放宽：包名精确 → 包名末段 → 显示名精确 → 显示名包含；
 * 任一级命中多个就视为歧义，返回空串（不猜），后续级别不再尝试。
 * @param {object[]} apps - 已安装应用列表 [{ pkg, label }]
 * @param {string} keyword - 用户/模型给的线索
 * @returns {string} 包名，无法唯一确定时返回空串
 */
function resolvePackage(apps, keyword) {
  const target = normalizePkg(keyword);
  if (!target) {
    return '';
  }
  const list = Array.isArray(apps) ? apps : [];

  const pick = (matcher) => {
    const hits = [];
    for (let i = 0; i < list.length; i += 1) {
      const app = list[i] || {};
      if (matcher(normalizePkg(app.pkg), String(app.label === undefined || app.label === null ? '' : app.label).toLowerCase())) {
        hits.push(String(app.pkg || '').trim());
      }
    }
    return hits;
  };

  const stages = [
    (pkg) => pkg === target,
    (pkg) => {
      const parts = pkg.split('.');
      return parts[parts.length - 1] === target;
    },
    (pkg, label) => label === target,
    (pkg, label) => label.indexOf(target) >= 0
  ];

  for (let s = 0; s < stages.length; s += 1) {
    const hits = pick(stages[s]);
    if (hits.length === 1) {
      return hits[0];
    }
    if (hits.length > 1) {
      return '';
    }
  }
  return '';
}

// ---------------------------------------------------------------------------
// 导出
// ---------------------------------------------------------------------------

exports.HARD_DENY = HARD_DENY;
exports.HARD_DENY_PREFIXES = HARD_DENY_PREFIXES;
exports.MAX_LOCK_SECONDS = MAX_LOCK_SECONDS;
exports.MIN_LOCK_SECONDS = MIN_LOCK_SECONDS;
exports.MAX_LOCK_MS = MAX_LOCK_MS;
exports.isHardDenied = isHardDenied;
exports.isLockable = isLockable;
exports.clampDuration = clampDuration;
exports.resolvePackage = resolvePackage;
