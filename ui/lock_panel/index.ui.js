// ============================================================================
// 锁应用面板
//
// compose_dsl 界面：看当前锁、勾选可锁名单（带搜索）、手动解、看日志尾部。
// 全部配色走 MaterialTheme token，跟随 Operit 的明暗主题；不自绘背景。
// 数据一律通过 ctx.callTool 调本插件工具拿，不直接读文件；
// 宿主返回值可能套了一层 { success, data } 或 JSON 文本，统一走 unwrap 拆开再用。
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

/** 名单一次最多拉多少条（覆盖 73 个三方包绰绰有余）。 */
const APP_LIMIT = 300;

/** 日志区显示条数。 */
const LOG_LINES = 50;

/** 状态对应的中文标签。 */
const STATE_LABEL = {
  locked: '已暂停',
  pending: '待暂停',
  expired: '已到期'
};

// ---------------------------------------------------------------------------
// 内部工具
// ---------------------------------------------------------------------------

/**
 * 把剩余秒数直接按秒显示，不做 h:mm:ss 换算（90 天那种会变成 2160:00:00，太难读）。
 * @param {number} seconds - 剩余秒数
 * @param {boolean} indefinite - 是否不限期
 * @returns {string} 形如「1234 秒」或「不限期」
 */
function remainText(seconds, indefinite) {
  if (indefinite) {
    return '不限期';
  }
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  return total + ' 秒';
}

/**
 * 从调色板取色，取不到退回 onSurface，避免 undefined 传进渲染层。
 * @param {object} colors - MaterialTheme.colorScheme
 * @param {string} name - token 名
 * @returns {*} 颜色值
 */
function colorOf(colors, name) {
  const fallback = colors.onSurface;
  const value = colors[name];
  return value === undefined || value === null ? fallback : value;
}

// ---------------------------------------------------------------------------
// 界面入口
// ---------------------------------------------------------------------------

/**
 * 渲染面板。首屏由根 Column 的 onLoad 触发一次数据加载。
 * @param {object} ctx - ComposeDslContext
 * @returns {object} Compose DSL 节点树
 */
function Screen(ctx) {
  const UI = ctx.UI;
  const colors = ctx.MaterialTheme.colorScheme;

  /**
   * 本插件的子包名。宿主按「包名:工具名」寻址 ToolPkg 工具，传裸名会报 Tool not found。
   * 面板运行时拿到的 packageName 是容器名 mln_discipline，不是子包名，所以这里只能自己写。
   */
  const SUBPACKAGE = 'discipline';

  /**
   * 拆掉宿主可能加的一层包装：JSON 文本、{ success, data } 信封都还原成普通对象。
   * 工具若本来就返回对象，这里原样放行。
   * @param {*} raw - ctx.callTool 的返回值
   * @returns {*} 还原后的值
   */
  function unwrap(raw) {
    let value = raw;
    for (let i = 0; i < 3; i += 1) {
      if (typeof value === 'string') {
        const body = value.trim();
        if (!body || (body.charAt(0) !== '{' && body.charAt(0) !== '[')) {
          return value;
        }
        try {
          value = JSON.parse(body);
        } catch (error) {
          return value;
        }
        continue;
      }
      if (value && typeof value === 'object' && !('ok' in value) && typeof value.data !== 'undefined') {
        value = value.data;
        continue;
      }
      break;
    }
    return value;
  }

  /**
   * 调本插件工具，自动补子包前缀。
   * @param {string} name - 工具名，不带前缀
   * @param {object} [params] - 工具入参
   * @returns {Promise<*>} 拆包后的工具返回值
   */
  async function call(name, params) {
    return unwrap(await ctx.callTool(SUBPACKAGE + ':' + name, params || {}));
  }

  const [locks, setLocks] = ctx.useState('locks', []);
  const [apps, setApps] = ctx.useState('apps', []);
  const [logs, setLogs] = ctx.useState('logs', []);
  const [query, setQuery] = ctx.useState('query', '');
  const [detail, setDetail] = ctx.useState('detail', null);
  const [showLogs, setShowLogs] = ctx.useState('showLogs', false);
  const [busy, setBusy] = ctx.useState('busy', true);

  /**
   * 拉一次全量数据：锁列表、已装应用、日志尾部。
   * @returns {Promise<void>}
   */
  async function refresh() {
    setBusy(true);
    try {
      const lockResult = await call('list_locks', {});
      setLocks(lockResult && Array.isArray(lockResult.locks) ? lockResult.locks : []);
    } catch (error) {
      ctx.showToast('读锁列表失败: ' + String(error && error.message ? error.message : error));
    }
    try {
      const appResult = await call('list_apps', { limit: APP_LIMIT });
      setApps(appResult && Array.isArray(appResult.apps) ? appResult.apps : []);
    } catch (error) {
      ctx.showToast('读应用列表失败: ' + String(error && error.message ? error.message : error));
    }
    await loadLogs();
    setBusy(false);
  }

  /**
   * 只刷日志区。
   * @returns {Promise<void>}
   */
  async function loadLogs() {
    try {
      const logResult = await call('read_logs', { lines: LOG_LINES });
      setLogs(logResult && Array.isArray(logResult.lines) ? logResult.lines : []);
    } catch (error) {
      setLogs([]);
    }
  }

  /**
   * 勾选或取消勾选一个 App 的可锁性。
   * @param {object} app - { pkg, lockable }
   * @returns {Promise<void>}
   */
  async function toggle(app) {
    const next = !app.lockable;
    try {
      const result = await call('set_lockable', { app: app.pkg, allow: next ? 'true' : 'false' });
      if (!result || !result.ok) {
        ctx.showToast((result && result.message) || '没改成');
        return;
      }
      setApps(apps.map((item) => (item.pkg === app.pkg ? Object.assign({}, item, { lockable: next }) : item)));
    } catch (error) {
      ctx.showToast('操作失败: ' + String(error && error.message ? error.message : error));
    }
  }

  /**
   * 真正执行解锁。
   * @param {object} lock - 锁记录
   * @returns {Promise<void>}
   */
  async function doUnlock(lock) {
    setDetail(null);
    try {
      const result = await call('unlock_app', { app: lock.pkg });
      ctx.showToast((result && result.message) || (result && result.ok ? '解开了' : '没解开'));
      await refresh();
    } catch (error) {
      ctx.showToast('解锁失败: ' + String(error && error.message ? error.message : error));
    }
  }

  // ---- 分区：标题行 -------------------------------------------------------
  const header = UI.Row(
    { fillMaxWidth: true, verticalAlignment: 'centerVertically', paddingBottom: 4 },
    [
      UI.Text({ text: '锁应用', fontSize: 20, fontWeight: 'bold' }),
      UI.Text({
        text: '  ' + locks.length + ' 条锁',
        fontSize: 13,
        color: colorOf(colors, 'onSurfaceVariant')
      }),
      UI.Box({ weight: 1 }),
      UI.Button({
        text: '刷新',
        enabled: !busy,
        onClick: () => refresh()
      })
    ]
  );

  // ---- 分区：锁列表 -------------------------------------------------------
  const lockCards = locks.length
    ? locks.map((lock) =>
        UI.Card(
          { key: 'lock_' + lock.pkg, fillMaxWidth: true, paddingVertical: 4 },
          UI.Column({ padding: 12 }, [
            UI.Row({ fillMaxWidth: true, verticalAlignment: 'centerVertically' }, [
              UI.Text({
                text: lock.label || lock.pkg,
                fontSize: 16,
                fontWeight: 'bold',
                weight: 1
              }),
              UI.Text({
                text: STATE_LABEL[lock.state] || lock.state || '',
                fontSize: 12,
                color: lock.state === 'expired'
                  ? colorOf(colors, 'error')
                  : (lock.state === 'pending' ? colorOf(colors, 'tertiary') : colorOf(colors, 'primary'))
              })
            ]),
            UI.Text({
              text: lock.pkg,
              fontSize: 11,
              color: colorOf(colors, 'onSurfaceVariant')
            }),
            UI.Row({ fillMaxWidth: true, verticalAlignment: 'centerVertically', paddingTop: 6 }, [
              UI.Text({
                text: remainText(lock.remaining_seconds, lock.indefinite),
                fontSize: 15,
                fontFamily: 'monospace',
                weight: 1
              }),
              UI.Button({
                text: '解开',
                onClick: () => setDetail(lock)
              })
            ])
          ])
        )
      )
    : [
        UI.Text({
          text: '现在没有锁。',
          fontSize: 14,
          color: colorOf(colors, 'onSurfaceVariant'),
          paddingVertical: 8
        })
      ];

  // ---- 分区：可锁名单 -----------------------------------------------------
  const keyword = String(query || '').trim().toLowerCase();
  const filtered = apps.filter(
    (app) =>
      !keyword ||
      app.pkg.toLowerCase().indexOf(keyword) >= 0 ||
      String(app.label || '').toLowerCase().indexOf(keyword) >= 0
  );
  const checkedCount = apps.filter((app) => app.lockable).length;

  const appRows = filtered.map((app) =>
    UI.Row(
      { key: 'app_' + app.pkg, fillMaxWidth: true, verticalAlignment: 'centerVertically' },
      [
        UI.Checkbox({
          checked: app.lockable === true,
          enabled: app.hard_denied !== true,
          onCheckedChange: () => toggle(app)
        }),
        UI.Column({ weight: 1, paddingStart: 4 }, [
          UI.Text({
            text: (app.label || app.pkg) + (app.hard_denied ? '（硬拒）' : ''),
            fontSize: 14,
            color: app.hard_denied ? colorOf(colors, 'onSurfaceVariant') : colorOf(colors, 'onSurface')
          }),
          UI.Text({
            text: app.pkg,
            fontSize: 10,
            color: colorOf(colors, 'onSurfaceVariant')
          })
        ])
      ]
    )
  );

  const whitelistSection = UI.Column({ fillMaxWidth: true, paddingTop: 8 }, [
    UI.Row({ fillMaxWidth: true, verticalAlignment: 'centerVertically' }, [
      UI.Text({ text: '可锁名单', fontSize: 16, fontWeight: 'bold', weight: 1 }),
      UI.Text({
        text: '已勾 ' + checkedCount + ' / ' + apps.length,
        fontSize: 12,
        color: colorOf(colors, 'onSurfaceVariant')
      })
    ]),
    UI.TextField({
      value: query,
      onValueChange: (value) => setQuery(value),
      placeholder: '搜索应用名或包名',
      singleLine: true,
      paddingVertical: 6
    }),
    UI.LazyColumn({ height: 320, spacing: 2 }, appRows.length ? appRows : [
      UI.Text({
        text: '没有匹配的应用。',
        fontSize: 13,
        color: colorOf(colors, 'onSurfaceVariant')
      })
    ])
  ]);

  // ---- 分区：日志 ---------------------------------------------------------
  const logSection = UI.Column({ fillMaxWidth: true, paddingTop: 8 }, [
    UI.Row({ fillMaxWidth: true, verticalAlignment: 'centerVertically' }, [
      UI.Text({ text: '日志', fontSize: 16, fontWeight: 'bold', weight: 1 }),
      UI.Button({
        text: showLogs ? '收起' : '展开',
        onClick: async () => {
          const next = !showLogs;
          setShowLogs(next);
          if (next) {
            await loadLogs();
          }
        }
      })
    ]),
    showLogs
      ? UI.Column({ fillMaxWidth: true, paddingTop: 4 }, [
          UI.Text({
            text: logs.length ? logs.join('\n') : '还没有日志。',
            fontSize: 10,
            fontFamily: 'monospace',
            color: colorOf(colors, 'onSurfaceVariant')
          })
        ])
      : UI.Text({
          text: '默认收起，点「展开」看最近 ' + LOG_LINES + ' 行。',
          fontSize: 12,
          color: colorOf(colors, 'onSurfaceVariant')
        })
  ]);

  // ---- 解锁确认弹窗 -------------------------------------------------------
  const dialog = detail
    ? UI.AlertDialog({
        title: detail.title || '被我锁住了',
        text: detail.message || (detail.label || detail.pkg) + ' 现在锁着。',
        confirmText: '解开',
        dismissText: '算了',
        onConfirm: () => doUnlock(detail),
        onDismiss: () => setDetail(null),
        onDismissRequest: () => setDetail(null)
      })
    : null;

  return UI.Column(
    {
      fillMaxSize: true,
      padding: 12,
      spacing: 4,
      onLoad: () => refresh()
    },
    [header, ...lockCards, whitelistSection, logSection, dialog]
  );
}

// ---------------------------------------------------------------------------
// 导出
//
// 宿主渲染前按 default → Screen 的顺序取入口函数（JsComposeDslRuntimeScript），
// 两个都导出，换版本也不会因为改名找不到入口。
// ---------------------------------------------------------------------------

exports.Screen = Screen;
exports.default = Screen;
