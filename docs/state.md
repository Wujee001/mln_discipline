<!--
  状态机与数据结构说明
  描述 state.json 的字段、锁记录生命周期与各触发源如何改写状态。
  作者：@Wujee001  创建日期：2026-12-11  版本：1.0.0  MIT License
-->

# 状态文件

路径：`ToolPkg.getConfigDir('mln_discipline')/state.json`

```
{
  "schema": 1,
  "updated_at": 1796995800000,
  "guard_at": 1796993940000,
  "lockable": ["com.tencent.mm", "com.tencent.mobileqq", "com.netease.dwrg"],
  "locks": [
    {
      "pkg": "com.netease.dwrg",
      "label": "第五人格",
      "title": "被我锁住了",
      "message": "说好三点半改论文，你四局都打完了还问哥哥怎么收——那我现在收。",
      "created_at": 1796994000000,
      "until": 1796995800000,
      "status": "locked",
      "adopted": false
    }
  ],
  "breaches": [
    { "pkg": "com.netease.dwrg", "at": 1796993700000, "type": "manual_bypass" }
  ]
}
```

（示例时间：2026-12-11 21:00 锁上，21:30 到期，都是 UTC+8 的毫秒时间戳。）

字段说明：

- `schema`：结构版本，改结构必须 +1，并在 `state.migrate` 里补一条迁移
- `guard_at`：上次巡检毫秒时间戳，5 秒内的重复触发直接跳过
- `lockable`：用户在面板里勾过的「可锁名单」，空数组 = 一个都锁不了
- `locks[].until`：**到期时间**，到这一刻 `guard` 才解；`null` 表示不限期（仍受 90 天硬顶约束，实际按 `created_at + 90 天` 算）
- `locks[].message`：解锁文案，由 AI 现写，**不入日志**；`title` 只用于通知标题
- `locks[].status`：`pending` / `locked` / `adopted`（接管的外来挂起）
- `breaches`：人为绕过记录，只留最近 50 条

`list_locks` 返回里还会出现 `expired`：那只是「已过期但 `guard` 还没跑」的展示态，按 `until` 现算，不写进文件。

# 锁记录生命周期

```
待锁 → 已锁（pm suspend --dialogMessage）
        ├─ 到期：until 已过且已授权 → pm unsuspend → 移除记录
        ├─ 求饶：用户说「求你了」→ AI 调 unlock_app → pm unsuspend → 移除记录
        ├─ 硬顶：不限期到 90 天 → 强制解除
        └─ 手动：面板点解 → unlock_app → pm unsuspend → 移除记录
```

# 巡检触发源

1. **前台钩子**：`application_on_foreground` → `guard()`
2. **工作流定时**：Operit 周期任务，源码下限 15 分钟（`WorkflowScheduler` clamp）
3. **手动**：AI 也可以直接调 `guard` 工具，面板不调

没有常驻进程，所以「到期自动解」只在这两种自动触发发生时才兑现；锁期间 Operit 一直没被打开、也没配定时任务，就只有到期后第一次回前台才补解。

`guard()` 必须可重入去重：多条触发源可能几乎同时进来，用状态文件里的 `guard_at` 避免重复 `pm unsuspend`。

# 时长语义

- `seconds >= 900`（15 分钟）：定时任务能兜住，语义近似「到点自动解」
- `seconds < 900`（如锁 5 分钟）：定时兜不住，只能靠前台钩子补解；文案里要写「到点回来说句话就解」
- `seconds = 0` 或不传：不限期，等用户求，最长 90 天

# 损坏与回退

读 `state.json` 失败 → 读 `state.json.bak` → 仍失败 → 返回 `emptyState()`（state 层不打日志，坏没坏由调用方的返回体现）。
写状态时先写 `state.json.tmp`，成功后把旧文件更名为 `state.json.bak`，再把 tmp 改名为 `state.json`。
