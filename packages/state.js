// ============================================================================
// 状态持久化模块
//
// 读写插件配置目录下的 state.json，是「当前锁了哪些 App」的唯一真相源。
// 原子写（.tmp 写好 → 旧文件转 .bak → 改名覆盖）、保留 .bak 回退、带 schema 版本用于迁移。
// 文件读写走 Tools.Files（宿主 read_file_full / write_file），不依赖 Java 桥。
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

/** 状态文件 schema 版本，改动结构时必须 +1 并在 migrate 里补迁移。 */
const SCHEMA_VERSION = 1;

/** 文件名约定。 */
const FILE_STATE = 'state.json';
const FILE_BACKUP = 'state.json.bak';
const FILE_TMP = 'state.json.tmp';

/** breaches 数组最多保留条数。 */
const MAX_BREACHES = 50;

/** 锁记录状态：pending=已写盘待锁，locked=已锁，adopted=接管的外来挂起。 */
const LOCK_STATUS = {
  PENDING: 'pending',
  LOCKED: 'locked',
  ADOPTED: 'adopted'
};

// ---------------------------------------------------------------------------
// 内部工具
// ---------------------------------------------------------------------------

/**
 * 拼出配置目录下的文件路径。
 * @param {string} dir - 插件配置目录
 * @param {string} name - 文件名
 * @returns {string} 绝对路径
 */
function filePath(dir, name) {
  const base = dir === undefined || dir === null ? '' : String(dir).trim();
  if (!base) {
    throw new Error('配置目录为空，无法读写状态');
  }
  return base.replace(/\/+$/, '') + '/' + name;
}

/**
 * 从宿主返回里取文本内容，兼容字符串与 { output/content } 两种形态。
 * @param {*} result - Tools.Files 返回值
 * @returns {string} 文本内容，取不到返回空串
 */
function pickText(result) {
  if (typeof result === 'string') {
    return result;
  }
  if (result && typeof result.content === 'string') {
    return result.content;
  }
  if (result && typeof result.output === 'string') {
    return result.output;
  }
  return '';
}

/**
 * 判断宿主 exists 返回的真假。
 * @param {*} result - Tools.Files.exists 返回值
 * @returns {boolean} 是否存在
 */
function pickBool(result) {
  if (typeof result === 'boolean') {
    return result;
  }
  if (typeof result === 'string') {
    return result.trim().toLowerCase() === 'true';
  }
  if (result && typeof result.success === 'boolean') {
    return result.success;
  }
  return false;
}

/**
 * 读文件；不存在或读失败返回 null。
 * @param {string} path - 绝对路径
 * @returns {Promise<string|null>} 文本内容
 */
async function readText(path) {
  try {
    const result = await Tools.Files.read(path);
    const text = pickText(result);
    return text === '' ? null : text;
  } catch (error) {
    return null;
  }
}

/**
 * 写文件，失败抛出。
 * @param {string} path - 绝对路径
 * @param {string} text - 内容
 * @returns {Promise<void>}
 */
async function writeText(path, text) {
  await Tools.Files.write(path, text, false);
}

/**
 * 删除文件；不存在视为成功。
 * @param {string} path - 绝对路径
 * @returns {Promise<void>}
 */
async function removeFile(path) {
  try {
    await Tools.Files.deleteFile(path, false);
  } catch (error) {
    // 不存在即可，不视为失败
  }
}

/**
 * 文件是否存在。
 * @param {string} path - 绝对路径
 * @returns {Promise<boolean>} 是否存在
 */
async function existsFile(path) {
  try {
    return pickBool(await Tools.Files.exists(path));
  } catch (error) {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 公开接口
// ---------------------------------------------------------------------------

/**
 * 构造一份空状态：没有锁、可锁名单为空（默认谁都不能锁）、没有违约记录。
 * @returns {object} 状态对象
 */
function emptyState() {
  return {
    schema: SCHEMA_VERSION,
    updated_at: Date.now(),
    guard_at: 0,
    lockable: [],
    locks: [],
    breaches: []
  };
}

/**
 * 把旧 schema 状态迁移到当前版本，并补齐缺失字段。
 * 目前只有 v1，遇到更高的 schema 一律按空状态处理，避免拿未知结构乱写。
 * @param {object} state - 读到的原始状态
 * @returns {object} 迁移后的状态
 */
function migrate(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return emptyState();
  }
  const schema = Number(state.schema);
  if (!isFinite(schema) || schema > SCHEMA_VERSION) {
    return emptyState();
  }
  const next = {
    schema: SCHEMA_VERSION,
    updated_at: Number(state.updated_at) || Date.now(),
    guard_at: Number(state.guard_at) || 0,
    lockable: Array.isArray(state.lockable) ? state.lockable.filter((p) => typeof p === 'string' && p.trim()) : [],
    locks: Array.isArray(state.locks) ? state.locks.filter((l) => l && typeof l.pkg === 'string' && l.pkg.trim()) : [],
    breaches: Array.isArray(state.breaches) ? state.breaches.filter((b) => b && typeof b.pkg === 'string') : []
  };
  return next;
}

/**
 * 读取状态：主文件坏 → 回退 .bak → 仍坏返回空状态。
 * @param {string} dir - 插件配置目录
 * @returns {Promise<object>} 状态对象
 */
async function readState(dir) {
  const primary = filePath(dir, FILE_STATE);
  const backup = filePath(dir, FILE_BACKUP);

  const text = await readText(primary);
  if (text !== null) {
    try {
      return migrate(JSON.parse(text));
    } catch (error) {
      // 主文件坏了，走备份
    }
  }

  const backupText = await readText(backup);
  if (backupText !== null) {
    try {
      return migrate(JSON.parse(backupText));
    } catch (error) {
      // 备份也坏，落到空状态
    }
  }
  return emptyState();
}

/**
 * 原子写入：写 .tmp → 旧 state 转 .bak → .tmp 转正。
 * 任何一步失败都不动原有 state.json，最坏结果是留下一个 .tmp。
 * @param {string} dir - 插件配置目录
 * @param {object} state - 状态对象
 * @returns {Promise<object>} 实际落盘的状态
 */
async function writeState(dir, state) {
  const primary = filePath(dir, FILE_STATE);
  const backup = filePath(dir, FILE_BACKUP);
  const tmp = filePath(dir, FILE_TMP);

  const snapshot = migrate(state);
  snapshot.updated_at = Date.now();
  const text = JSON.stringify(snapshot);

  await writeText(tmp, text);

  if (await existsFile(primary)) {
    await removeFile(backup);
    await Tools.Files.move(primary, backup);
  }
  await Tools.Files.move(tmp, primary);

  return snapshot;
}

/**
 * 列出所有未到期的锁记录。
 * until 为空表示不限期，按 created_at + 24 小时算；pending 也算在列表里（还没锁完）。
 * @param {object} state - 状态对象
 * @param {number} [now] - 当前毫秒时间戳
 * @returns {object[]} 锁记录数组
 */
function listActiveLocks(state, now) {
  const current = Number(now) || Date.now();
  const locks = state && Array.isArray(state.locks) ? state.locks : [];
  const result = [];
  for (let i = 0; i < locks.length; i += 1) {
    const lock = locks[i];
    if (!lock || typeof lock.pkg !== 'string') {
      continue;
    }
    const created = Number(lock.created_at) || 0;
    const until = Number(lock.until) || (created + 24 * 60 * 60 * 1000);
    if (until > current) {
      result.push(lock);
    }
  }
  return result;
}

/**
 * 新增或覆盖一条锁记录（同包名的旧记录被顶掉），不负责执行任何命令。
 * @param {string} dir - 插件配置目录
 * @param {object} record - { pkg, label, message, until, status, adopted }
 * @returns {Promise<object>} 写入后的完整状态
 */
async function addLock(dir, record) {
  const state = await readState(dir);
  if (!record || typeof record.pkg !== 'string' || !record.pkg.trim()) {
    throw new Error('锁记录缺少 pkg');
  }
  const pkg = record.pkg.trim();
  const kept = state.locks.filter((lock) => lock.pkg !== pkg);
  kept.push({
    pkg,
    label: record.label ? String(record.label) : '',
    title: record.title ? String(record.title) : '',
    message: record.message ? String(record.message) : '',
    created_at: Number(record.created_at) || Date.now(),
    until: record.until === undefined || record.until === null ? null : Number(record.until),
    status: record.status ? String(record.status) : LOCK_STATUS.LOCKED,
    adopted: record.adopted === true
  });
  state.locks = kept;
  return writeState(dir, state);
}

/**
 * 改一条锁记录的字段（状态推进 / 续期都走这里），不改 pkg。
 * @param {string} dir - 插件配置目录
 * @param {string} pkg - 目标包名
 * @param {object} patch - 要覆盖的字段
 * @returns {Promise<object>} 写入后的完整状态
 */
async function patchLock(dir, pkg, patch) {
  const state = await readState(dir);
  const target = String(pkg || '').trim();
  let hit = false;
  state.locks = state.locks.map((lock) => {
    if (lock.pkg !== target) {
      return lock;
    }
    hit = true;
    const merged = Object.assign({}, lock, patch || {});
    merged.pkg = lock.pkg;
    return merged;
  });
  if (!hit) {
    return state;
  }
  return writeState(dir, state);
}

/**
 * 移除一条锁记录。
 * @param {string} dir - 插件配置目录
 * @param {string} pkg - 目标包名
 * @returns {Promise<object>} 写入后的完整状态
 */
async function removeLock(dir, pkg) {
  const state = await readState(dir);
  const target = String(pkg || '').trim();
  const before = state.locks.length;
  state.locks = state.locks.filter((lock) => lock.pkg !== target);
  if (state.locks.length === before) {
    return state;
  }
  return writeState(dir, state);
}

/**
 * 追加一条违约记录（锁被绕过的事件），只留最近 MAX_BREACHES 条。
 * @param {string} dir - 插件配置目录
 * @param {object} entry - { pkg, at, type }
 * @returns {Promise<object>} 写入后的完整状态
 */
async function addBreach(dir, entry) {
  const state = await readState(dir);
  const record = {
    pkg: entry && entry.pkg ? String(entry.pkg).trim() : '',
    at: entry && entry.at ? Number(entry.at) : Date.now(),
    type: entry && entry.type ? String(entry.type) : 'manual_bypass'
  };
  if (!record.pkg) {
    throw new Error('违约记录缺少 pkg');
  }
  const list = Array.isArray(state.breaches) ? state.breaches.slice() : [];
  list.push(record);
  state.breaches = list.slice(Math.max(0, list.length - MAX_BREACHES));
  return writeState(dir, state);
}

// ---------------------------------------------------------------------------
// 导出
// ---------------------------------------------------------------------------

exports.SCHEMA_VERSION = SCHEMA_VERSION;
exports.FILE_STATE = FILE_STATE;
exports.FILE_BACKUP = FILE_BACKUP;
exports.FILE_TMP = FILE_TMP;
exports.MAX_BREACHES = MAX_BREACHES;
exports.LOCK_STATUS = LOCK_STATUS;
exports.emptyState = emptyState;
exports.readState = readState;
exports.writeState = writeState;
exports.migrate = migrate;
exports.listActiveLocks = listActiveLocks;
exports.addLock = addLock;
exports.patchLock = patchLock;
exports.removeLock = removeLock;
exports.addBreach = addBreach;
