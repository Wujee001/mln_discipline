// ============================================================================
// 日志模块
//
// 提供分级日志，落盘到插件配置目录下的 logs/mln_discipline.log。
// 基于 Java 桥（java.io.File / FileOutputStream）实现；QuickJS 不提供 require('fs')。
// 被 state.js、shell.js、discipline.js、guard 调用。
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

/** 日志级别，数值越大越严重。 */
const LEVELS = { DEBUG: 10, INFO: 20, WARN: 30, ERROR: 40 };

/** 单个日志文件的大小上限（字节），超过后轮转为 .log.1。 */
const MAX_LOG_BYTES = 256 * 1024;

/** 默认级别。 */
const DEFAULT_LEVEL = 'INFO';

// ---------------------------------------------------------------------------
// 公开接口
// ---------------------------------------------------------------------------

/**
 * 创建 logger 实例。
 * TODO: 待确认（配置目录取 ToolPkg.getConfigDir()、级别从 state 还是环境变量读）。
 * @param {object} [options] - { dir, level, console }
 * @returns {object} 带 debug/info/warn/error 的实例
 */
function createLogger(options) {
  throw new Error('TODO: createLogger 未实现');
}

/**
 * 按级别格式化一行日志文本。
 * TODO: 待确认（时间格式、是否带调用上下文、正文脱敏规则）。
 * @param {string} level - LEVELS 的键
 * @param {string} message - 日志正文
 * @returns {string} 单行文本
 */
function format(level, message) {
  throw new Error('TODO: format 未实现');
}

/**
 * 超过上限时把 .log 轮转为 .log.1。
 * TODO: 待确认（轮转时机：每次写前检查还是启动时检查）。
 * @param {string} logPath - 日志文件绝对路径
 * @returns {boolean} 是否发生了轮转
 */
function rotateIfNeeded(logPath) {
  throw new Error('TODO: rotateIfNeeded 未实现');
}

/**
 * 追加一行到日志文件。
 * TODO: 待确认（追加方式：FileOutputStream append 还是缓冲批量写）。
 * @param {string} logPath - 日志文件绝对路径
 * @param {string} line - 单行文本
 * @returns {void}
 */
function appendLine(logPath, line) {
  throw new Error('TODO: appendLine 未实现');
}

/**
 * 读取日志尾部若干行，供面板展示。
 * TODO: 待确认（大文件只读尾部还是整体读入）。
 * @param {string} logPath - 日志文件绝对路径
 * @param {number} [maxLines] - 最多返回行数，默认 50
 * @returns {string[]} 行数组
 */
function readTail(logPath, maxLines) {
  throw new Error('TODO: readTail 未实现');
}

// ---------------------------------------------------------------------------
// 导出
// ---------------------------------------------------------------------------

exports.LEVELS = LEVELS;
exports.MAX_LOG_BYTES = MAX_LOG_BYTES;
exports.DEFAULT_LEVEL = DEFAULT_LEVEL;
exports.createLogger = createLogger;
exports.format = format;
exports.rotateIfNeeded = rotateIfNeeded;
exports.appendLine = appendLine;
exports.readTail = readTail;
