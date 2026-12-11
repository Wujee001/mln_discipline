<!--
  项目说明
  介绍插件定位、安装方式、使用流程与目录结构。
  作者：@Wujee001  创建日期：2026-12-11  版本：1.0.0  MIT License
-->

# mln_discipline

Operit AI 的 ToolPkg 插件：让 AI 自己决定锁哪个 App、锁多久、解锁文案写什么。

锁是硬的——走 `pm suspend --dialogMessage '<文案>' --user 0 <pkg>`。图标留着，只是下半截蒙了层白雾；点开就被系统挡在「不能打开应用」，正文是 AI 现写的那句话。

## 它解决什么

- 说好几点去工作，到点了还在刷 → 让 AI 直接把 App 锁住，并留一句话给你
- 想提前解？回来求它，条件由它自己定
- 它也可以选「锁 5 分钟惩罚一下」，到点自动放

## 前置条件

- Operit **1.12.2**（ToolPkg API 1.0.1）
- Shizuku 已授权，或 ADB 已给 Operit 开权限（执行身份实测是 `uid=2000(shell)`）
- emmm……作者是 Android 手机，不是纯血鸿蒙

## 安装

拷贝整个目录到：

```
/sdcard/Android/data/com.ai.assistance.operit/files/packages/mln_discipline/
```

或用 Operit 的「导入包」选打成 zip 的 `.toolpkg`。

## 使用

1. 打开面板，把允许被锁的 App 勾进「可锁名单」（默认一个都不能锁）
2. 让 AI 锁：`锁半小时第五人格，文案写"论文拿出来再谈"`
3. 到点自动解，或者回来求它（它心情好的话）

## 目录

```
manifest.json              插件清单
main.js                    注册前台钩子与面板
packages/discipline.js     工具入口（9 个 AI 工具 + 前台钩子）
packages/logger.js         分级日志
packages/state.js          state.json 原子读写
packages/shell.js          pm / dumpsys 收口
packages/rules.js          可锁范围规则
ui/lock_panel/index.ui.js  compose_dsl 面板
docs/                      架构 / 函数清单 / 状态机
```

## 安全边界

- 硬拒：设置、桌面、输入法、电话短信、安装器、权限控制器、Operit 自身、Shizuku —— 连勾都不给勾
- 反向白名单：没勾过的 App，AI 一律锁不上
- 90 天硬顶：不限期也顶在 90 天，锁到天荒地老这事有上限
- 状态文件原子写 + `.bak` 回退，写崩溃不会让所有锁解不开

## 已知限制

- 做不出跨 App 的黑卡片弹窗：插件级悬浮窗（`ui.floatingWindows`）要 API 1.1.0，Operit 1.12.2 不含
- 没有常驻进程：到期自动解只在 Operit 回前台或有定时任务触发时兑现；想准点解就配一条 15 分钟起的周期任务
- 定时任务最短 15 分钟，锁 5 分钟这种只能靠回前台时补解
- 不支持 root 专属能力
- 弹窗正文是静态的，写死那一刻起不会再变；想知道还剩多久只能问 AI

## 许可证

MIT。见 `LICENSE`。
