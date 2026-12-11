// ============================================================================
// 可锁范围规则模块
//
// 决定一个包名能不能被锁：先过硬拒名单，再过用户勾选的可锁名单。
// 反向白名单设计：默认谁都不能锁，只有用户在面板里勾过的才放行。
// 被 discipline.js 调用，是所有锁定动作的唯一准入闸口。
//
// 作者：      @Wujee001
// 创建日期：  2026-12-11
// 版本：      1.0.0
//
// 许可证：MIT License, Copyright (c) 2026 Wujee001
// ============================================================================

'use strict';

// ---------------------------------------------------------------------------
// 常量
// ---------------------------------------------------------------------------

/**
 * 硬拒名单：连在面板里勾都不允许，锁了会变砖或解不开。
 * 注意：微信、QQ 不在名单里，用户明确要求可以锁。
 */
const HARD_DENY = [
  'android',
  'com.android.systemui',
  'com.android.settings',
  'com.android.launcher3',
  'com.huawei.android.launcher',
  'com.huawei.android.inputmethod',
  'com.android.inputmethod.latin',
  'com.android.phone',
  'com.android.mms',
  'com.android.packageinstaller',
  'com.google.android.packageinstaller',
  'com.android.permissioncontroller',
  'com.ai.assistance.operit',
  'moe.shizuku.privileged.api'
];

/** 银行与身份类应用的兜底前缀，命中即视为不可锁。 */
const HARD_DENY_PREFIXES = [
  'com.icbc',
  'com.chinamworld',
  'com.android.bank',
  'com.unionpay',
  'cmb.pb',
  'com.ecitic',
  'com.spdbccc'
];

/** 单次锁定最长时长（毫秒），24 小时硬顶。 */
const MAX_LOCK_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// 公开接口
// ---------------------------------------------------------------------------

/**
 * 判断包名是否命中硬拒名单或硬拒前缀。
 * TODO: 待确认（前缀表是否要覆盖更多银行、政务、运营商包名）。
 * @param {string} pkg - 目标包名
 * @returns {boolean} 是否硬拒
 */
function isHardDenied(pkg) {
  throw new Error('TODO: isHardDenied 未实现');
}

/**
 * 判断包名当前是否可锁：非硬拒，且在用户的可锁名单里。
 * TODO: 待确认（可锁名单按包名精确匹配，还是也允许前缀）。
 * @param {object} state - 状态对象
 * @param {string} pkg - 目标包名
 * @returns {boolean} 是否可锁
 */
function isLockable(state, pkg) {
  throw new Error('TODO: isLockable 未实现');
}

/**
 * 把 AI 或面板给的锁定时长收敛到合法区间。
 * TODO: 待确认（不限期传 0 还是 null；小于 1 分钟是否直接拒绝）。
 * @param {number} minutes - 期望时长（分钟），不限期传 0
 * @returns {number} 生效毫秒数，未限期返回 MAX_LOCK_MS
 */
function clampDuration(minutes) {
  throw new Error('TODO: clampDuration 未实现');
}

/**
 * 从用户输入或应用列表里解析出一个确定的包名。
 * TODO: 待确认（匹配策略：包名精确 → 包名后缀 → 应用显示名模糊）。
 * @param {object[]} apps - 已安装应用列表
 * @param {string} keyword - 用户/模型给的线索
 * @returns {string} 包名，无法确定时返回空串
 */
function resolvePackage(apps, keyword) {
  throw new Error('TODO: resolvePackage 未实现');
}

// ---------------------------------------------------------------------------
// 导出
// ---------------------------------------------------------------------------

exports.HARD_DENY = HARD_DENY;
exports.HARD_DENY_PREFIXES = HARD_DENY_PREFIXES;
exports.MAX_LOCK_MS = MAX_LOCK_MS;
exports.isHardDenied = isHardDenied;
exports.isLockable = isLockable;
exports.clampDuration = clampDuration;
exports.resolvePackage = resolvePackage;
