// ============================================================================
// 工具入口模块
//
// 声明并实现 AI 可调用的 6 个工具：锁、解、查、巡检、解析包名、发文案。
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
// 公开工具函数（导出名必须与 METADATA 里的 tools[].name 一致）
// ---------------------------------------------------------------------------

/**
 * 锁住一个 App。
 * TODO: 待确认（准入检查顺序、重复锁的处理、锁成功后发哪条文案）。
 * @param {object} params - { app, minutes, message }
 * @returns {Promise<object>} { ok, pkg, until, message }
 */
async function lock_app(params) {
  throw new Error('TODO: lock_app 未实现');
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
 * TODO: 待确认（是否包一层防刷屏节流）。
 * @param {object} params - { message, title }
 * @returns {Promise<object>} { ok }
 */
async function post_notice(params) {
  throw new Error('TODO: post_notice 未实现');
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
