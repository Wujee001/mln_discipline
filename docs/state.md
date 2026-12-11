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
  "updated_at": 1765000000000,
  "lockable": ["com.tencent.mm", "com.tencent.mobileqq", "com.netease.dwrg"],
  "locks": [
    {
      "id": "l_1765000000000",
      "pkg": "com.netease.dwrg",
      "label": "第五人格",
      "message": "说好三点半改论文，你四局都打完了还问哥哥怎么收——那我现在收。",
      "created_at": 1765000000000,
      "until": 1765001800000
    }
  ]
}
```

字段说明：

- `schema`：结构版本，改结构必须 +1，并在 `state.migrate` 里补一条迁移
- `lockable`：用户在面板里勾过的「可锁名单」，空数组 = 一个都锁不了
- `locks[].until`：**最早可解时间**；`null` 表示不限期（仍受 90 天硬顶约束，实际按 `created_at + 90 天` 算）
- `locks[].message`：解锁文案，由 AI 现写，**不入日志**

# 锁记录生命周期

```
待锁 → 已锁（pm suspend --dialogMessage）
        ├─ 到期：until 已过且已授权 → pm unsuspend → 移除记录
        ├─ 求饶：用户说「求你了」→ AI 调 unlock_app → pm unsuspend → 移除记录
        ├─ 硬顶：不限期到 90 天 → 强制解除
        └─ 手动：面板点解 → pm unsuspend → 移除记录
```

# 三个巡检触发源

1. **前台钩子**：`application_on_foreground` → `guard()`
2. **工作流定时**：Operit 周期任务，源码下限 15 分钟（`WorkflowScheduler` clamp）
3. **惰性巡检**：AI 每次调用本插件工具时顺带跑一次

`guard()` 必须可重入去重：三条触发源可能几乎同时进来，用状态文件里的短暂标记避免重复 `pm unsuspend`。

# 时长语义

- `seconds >= 900`（15 分钟）：定时任务能兜住，语义近似「到点自动解」
- `seconds < 900`（如锁 5 分钟）：定时兜不住，只能靠前台钩子或惰性巡检；文案里要写「到点回来说句话就解」
- `seconds = 0` 或不传：不限期，等用户求，最长 90 天

# 损坏与回退

读 `state.json` 失败 → 读 `state.json.bak` → 仍失败 → 返回 `emptyState()` 并记 `ERROR`。
写状态时先写 `state.json.tmp`，成功后把旧文件更名为 `state.json.bak`，再把 tmp 改名为 `state.json`。
