<!--
  变更日志
  记录每个版本的变更内容，遵循语义化版本。
  作者：@Wujee001  创建日期：2026-12-11  版本：1.0.0  MIT License
-->

# Changelog

## 1.0.0 (未发布)

### 新增

- 插件骨架：manifest、main、packages（discipline / logger / state / shell / rules）、面板
- 架构、函数清单、状态机三份文档
- 决策落定：反向白名单、90 天硬顶、原子写状态、256KB 日志轮转
- 硬锁改用 `pm suspend --dialogMessage`：图标保留、点开被系统挡在「不能打开应用」+ 自带正文；正文截 200 字，单引号安全转义

### 变更

- 放弃 `pm disable-user`：禁用会让图标消失，看不到「快来求我」那句话
- 巡检改为逐包 `dumpsys package` 读 `suspended=true`，读不到就跳过，不当绕过
- 不限期硬顶从 24 小时放宽到 90 天
- 面板剩余时间改按秒直显，不再用 `h:mm:ss`
- 清理死代码：`state.listActiveLocks`、`state.addBreach`、`shell.currentForegroundPackage`、`shell.clearAppCache` 及对应导出
- 修 `lock_app` 重复锁被误判成「接管外来挂起」，现在按续期处理并重发 suspend 刷正文
- 全部文件版本注释统一回 1.0.0，与 manifest 对齐
- 修面板取数报 `Tool not found: list_apps`：宿主按「子包:工具名」寻址，面板统一补 `discipline:` 前缀
- 修 `writeState` 的 `.bak` 备份分支永不触发：`Tools.Files.exists` 的 `exists` 字段没被认
- 修 `logger` 的 256KB 轮转永不触发：文件体积该读 `info().size`，原来在等一个不存在的字段
- 清理无引用导出（`logger` / `state` / `rules`）与 `main.js` 的死别名 `register`；`list_locks` 的 `expired` 抽成具名常量
- 修面板名单一直是 0/0：`ctx.callTool` 回的是 `{ success, data }` 信封（`data` 还可能是 JSON 文本），面板直读 `.locks` / `.apps` 全是 `undefined` 且不报错，加 `unwrap` 逐层拆包
- `list_apps` 拿到 0 个应用时补探一次 `pm list packages -3`，把 `ok` / 退出码 / 输出字节 / 错误写进日志，空名单不再静默

### 已验证

- 首次真机装载通过（Operit 1.12.2）：容器启用、子包 `discipline` 启用、`loadAvailablePackages` errors=0
- 宿主加载 `main.js`，状态目录与 `state.json` 在 `ToolPkg.getConfigDir` 下自动落盘
- 面板取数打通：`list_locks` / `list_apps` / `read_logs` 均正常返回，73 个三方包可列
- 主链路真机跑通：`set_lockable` 勾选两个包 → `lock_app` 锁抖音 30 秒 → `guard` 到期自动解锁 → 前台巡检「解 1」

### 待做

- 剩余工具逐项点验（`unlock_app` 弹窗确认、`resolve_package`、`post_notice`）
- `lock_app` 真实拦截验证：点开被锁 App 看「不能打开应用」+ 自定义正文
- 人为解锁后的 `manual_bypass` 违约记录实测
