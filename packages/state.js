// ============================================================================
// 状态持久化模块
//
// 读写插件配置目录下的 state.json，是「当前锁了哪些 App」的唯一真相源。
// 原子写（.tmp 写完后原子改名）、保留 .bak 回退、带 schema 版本用于迁移。
// 被 discipline.js 与 guard 调用；不直接执行任何 shell。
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

/** 状态文件 schema 版本，改动结构时必须 +1 并在 migrate 里补迁移。 */
const SCHEMA_VERSION = 1;

/** 文件名约定。 */
const FILE_STATE = 'state.json';
const FILE_BACKUP = 'state.json.bak';
const FILE_TMP = 'state.json.tmp';

// ---------------------------------------------------------------------------
// 公开接口
// ---------------------------------------------------------------------------

/**
 * 构造一份空状态。
 * TODO: 待确认（是否内置默认「可锁名单」为空数组，即默认谁都不能锁）。
 * @returns {object} { schema, locks: [], lockable: [], updated_at }
 */
function emptyState() {
  throw new Error('TODO: emptyState 未实现');
}

/**
 * 读取状态；主文件损坏时回退 .bak，仍失败则返回空状态。
 * TODO: 待确认（损坏时的上报方式：仅日志还是同时通知用户）。
 * @param {string} dir - 插件配置目录
 * @returns {object} 状态对象
 */
function readState(dir) {
  throw new Error('TODO: readState 未实现');
}

/**
 * 原子写入状态：写 .tmp → 备份旧文件为 .bak → 改名覆盖。
 * TODO: 待确认（改名用 File.renameTo，失败时如何处理跨分区情况）。
 * @param {string} dir - 插件配置目录
 * @param {object} state - 状态对象
 * @returns {void}
 */
function writeState(dir, state) {
  throw new Error('TODO: writeState 未实现');
}

/**
 * 把旧 schema 状态迁移到当前版本。
 * TODO: 待确认（迁移策略：逐版本递进，还是只支持 v1）。
 * @param {object} state - 读到的原始状态
 * @returns {object} 迁移后的状态
 */
function migrate(state) {
  throw new Error('TODO: migrate 未实现');
}

/**
 * 列出所有未到期的锁记录。
 * TODO: 待确认（「到期」判定看 until 字段，还是看 duration 推算）。
 * @param {object} state - 状态对象
 * @param {number} [now] - 当前毫秒时间戳
 * @returns {object[]} 锁记录数组
 */
function listActiveLocks(state, now) {
  throw new Error('TODO: listActiveLocks 未实现');
}

/**
 * 新增一条锁记录并持久化。
 * TODO: 待确认（同包重复锁时是覆盖还是续期）。
 * @param {string} dir - 插件配置目录
 * @param {object} record - { pkg, label, message, until, created_at }
 * @returns {object} 写入后的完整状态
 */
function addLock(dir, record) {
  throw new Error('TODO: addLock 未实现');
}

/**
 * 移除一条锁记录并持久化。
 * TODO: 待确认（按 pkg 还是按记录 id 移除）。
 * @param {string} dir - 插件配置目录
 * @param {string} pkg - 目标包名
 * @returns {object} 写入后的完整状态
 */
function removeLock(dir, pkg) {
  throw new Error('TODO: removeLock 未实现');
}

// ---------------------------------------------------------------------------
// 导出
// ---------------------------------------------------------------------------

exports.SCHEMA_VERSION = SCHEMA_VERSION;
exports.FILE_STATE = FILE_STATE;
exports.FILE_BACKUP = FILE_BACKUP;
exports.FILE_TMP = FILE_TMP;
exports.emptyState = emptyState;
exports.readState = readState;
exports.writeState = writeState;
exports.migrate = migrate;
exports.listActiveLocks = listActiveLocks;
exports.addLock = addLock;
exports.removeLock = removeLock;
