/* Workbench · 物流单号查询 Dock
 * 拖入 / 选择 xlsx → 识别 trackingCode 列 → 点「运行查询」打开 USPS 批量查询窗口 →
 * 结果回传后自动在原表基础上加一列「回填文本」生成新 xlsx。
 * 数据存放在 state.tracking，由 renderer.js 统一持久化。
 */
(function () {
  'use strict';

  var state = null;
  var ctx = null;
  var parser = window.TrackingParser;
  var PAGE_SIZE = 60;
  // 粘贴解析流程的本地状态：文本框内容与提示（不落盘）
  var paste = { text: '', msg: '', kind: '' };
  // UPS 自动查询面板状态（不落盘）
  var ups = { busy: false, msg: '', kind: '', done: 0, total: 0, okCount: 0, failCount: 0 };
  // 重建视图时保留整页滚动位置与表格自身滚动位置（上下 + 左右）
  var scrollMem = { pageTop: 0, tableTop: 0, tableLeft: 0, tablePage: -1, renderedPage: 0, resetAll: false, resetTable: null };
  // 切回窗口后的一小段时间内不记录滚动事件（避免程序性复位把记忆值覆盖成 0）
  var scrollGuardUntil = 0;

  function todayMMDDYY() {
    var d = new Date();
    return String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getFullYear()).slice(-2);
  }

  function ensureState(appState) {
    if (!appState.tracking || typeof appState.tracking !== 'object') appState.tracking = {};
    if (!appState.ups || typeof appState.ups !== 'object') appState.ups = {};
    if (typeof appState.ups.clientId !== 'string') appState.ups.clientId = '';
    if (typeof appState.ups.clientSecret !== 'string') appState.ups.clientSecret = '';
    var t = appState.tracking;
    if (typeof t.fileName !== 'string') t.fileName = '';
    if (typeof t.filePath !== 'string') t.filePath = '';
    if (!Array.isArray(t.headers)) t.headers = [];
    if (!Array.isArray(t.rows)) t.rows = [];
    if (typeof t.codeColumn !== 'string') t.codeColumn = '';
    if (!t.results || typeof t.results !== 'object') t.results = {};
    if (!t.date) t.date = todayMMDDYY();
    if (typeof t.page !== 'number' || t.page < 0) t.page = 0;
    if (typeof t.running !== 'boolean') t.running = false;
    if (typeof t.outputFile !== 'string') t.outputFile = '';
    if (!t.progress || typeof t.progress !== 'object') t.progress = null;
  }

  /* ---------------- 数据访问 ---------------- */

  function codeIdx() {
    var t = state.tracking;
    if (!t.codeColumn) return -1;
    return t.headers.indexOf(t.codeColumn);
  }

  function getCode(row) {
    var i = codeIdx();
    if (i < 0) return '';
    return String((row && row[i]) == null ? '' : row[i]).replace(/[\s\-]/g, '').trim();
  }

  function resultsMap() {
    var t = state.tracking;
    if (!t.results || typeof t.results !== 'object') t.results = {};
    return t.results;
  }

  // 展示列顺序：把单号列（trackingCode）挪到「KNET订单编号」前面一列，方便左右对照；
  // 找不到 KNET 列时退而求其次找含「订单编号」的列；都找不到就保持原顺序。
  function displayColumnOrder(headers, codeColumn) {
    var order = [];
    var i;
    for (i = 0; i < headers.length; i++) order.push(i);
    var codeIdx = codeColumn ? headers.indexOf(codeColumn) : -1;
    if (codeIdx < 0) return order;
    var target = -1;
    for (i = 0; i < headers.length && target < 0; i++) {
      if (i === codeIdx) continue;
      var s = String(headers[i] == null ? '' : headers[i]);
      if (/knet/i.test(s) && /订单编号/.test(s)) target = i;
    }
    for (i = 0; i < headers.length && target < 0; i++) {
      if (i === codeIdx) continue;
      if (/订单编号/.test(String(headers[i] == null ? '' : headers[i]))) target = i;
    }
    if (target < 0) return order;
    order = order.filter(function (idx) { return idx !== codeIdx; });
    var pos = order.indexOf(target);
    if (pos < 0) return order;
    order.splice(pos, 0, codeIdx);
    return order;
  }

  // 在表头里找物流单号列：优先精确 trackingCode，其次模糊 tracking / 单号 / 运单
  function detectCodeColumn(headers) {
    var i;
    for (i = 0; i < headers.length; i++) {
      if (String(headers[i]).trim().toLowerCase() === 'trackingcode') return String(headers[i]);
    }
    var keys = ['tracking', 'track', '单号', '运单', '物流'];
    for (i = 0; i < headers.length; i++) {
      var h = String(headers[i]).toLowerCase();
      for (var k = 0; k < keys.length; k++) {
        if (h.indexOf(keys[k]) >= 0) return String(headers[i]);
      }
    }
    return '';
  }

  // 全部行去重后的单号
  function codeList() {
    var seen = {};
    var out = [];
    state.tracking.rows.forEach(function (row) {
      var c = getCode(row);
      if (c && !seen[c]) { seen[c] = 1; out.push(c); }
    });
    return out;
  }

  function nonUspsCount() {
    var n = 0;
    codeList().forEach(function (c) {
      if (!/^\d{20,22}$/.test(c)) n++;
    });
    return n;
  }

  // 单号按承运商拆分：UPS（1Z 开头 18 位）自动查询（后台模拟浏览器，免账号），USPS（20-22 位纯数字）走复制粘贴
  function upsCodes() {
    return codeList().filter(function (c) { return parser.isUpsTracking(c); });
  }
  function uspsCodes() {
    return codeList().filter(function (c) { return parser.isUspsTracking(c); });
  }
  function otherCodes() {
    return codeList().filter(function (c) { return !parser.isUpsTracking(c) && !parser.isUspsTracking(c); });
  }
  function upsResultCount() {
    var m = resultsMap();
    return upsCodes().filter(function (c) { return !!(m[c] && m[c].output); }).length;
  }

  /* ---------------- 刷新 ---------------- */

  // 重建整个 Dock 视图（由 renderer 的 render 负责重新挂载）
  function refresh() {
    if (!ctx || typeof ctx.render !== 'function') return;
    var active = document.activeElement;
    if (active && active.classList && active.classList.contains('tk-out')) {
      window.setTimeout(function () { captureScroll(); ctx.render(); }, 400);
      return;
    }
    // 正在往粘贴框里贴/打字时不要重建界面，避免打断输入
    if (active && active.classList && active.classList.contains('tk-paste')) return;
    captureScroll();
    ctx.render();
  }

  // 重绘前记下当前滚动位置，避免点一下按钮页面/表格跳回顶部
  function captureScroll() {
    if (!state || !state.tracking) return;
    var root = document.querySelector('.tracking-view');
    var wrap = document.querySelector('.tk-table-wrap');
    if (root) scrollMem.pageTop = root.scrollTop;
    if (wrap) {
      scrollMem.tableTop = wrap.scrollTop;
      scrollMem.tableLeft = wrap.scrollLeft;
      // 用「上一次真正渲染出来的页码」而不是 state.tracking.page：
      // 翻页时页码先改、旧 DOM 还在，若取 state 会把旧表格的滚动位置错记到新页上
      scrollMem.tablePage = scrollMem.renderedPage;
    }
    if (scrollMem.resetAll) {
      scrollMem.pageTop = 0;
      scrollMem.tableTop = 0;
      scrollMem.tableLeft = 0;
      scrollMem.resetAll = false;
    }
    if (scrollMem.resetTable !== null) {
      scrollMem.tableTop = scrollMem.resetTable;
      scrollMem.tableLeft = 0;
      scrollMem.resetTable = null;
    }
  }

  // 挂载完成后恢复滚动位置（整页上下 + 表格上下/左右）
  function restoreScroll(root) {
    window.requestAnimationFrame(function () {
      if (!root || !root.isConnected) return;
      root.scrollTop = scrollMem.pageTop;
      root.addEventListener('scroll', function () {
        if (!document.hasFocus() || Date.now() < scrollGuardUntil) return;
        scrollMem.pageTop = root.scrollTop;
      }, { passive: true });
      var wrap = root.querySelector('.tk-table-wrap');
      if (wrap) {
        // 翻页时旧页的滚动位置不带到新页，重新记为新页的 0
        var samePage = state.tracking.page === scrollMem.tablePage;
        wrap.scrollTop = samePage ? scrollMem.tableTop : 0;
        wrap.scrollLeft = samePage ? scrollMem.tableLeft : 0;
        scrollMem.tablePage = scrollMem.renderedPage;
        if (!samePage) {
          scrollMem.tableTop = 0;
          scrollMem.tableLeft = 0;
        }
        wrap.addEventListener('scroll', function () {
          if (document.hidden || !document.hasFocus() || Date.now() < scrollGuardUntil) return;
          if (state.tracking.page !== scrollMem.tablePage) return;
          scrollMem.tableTop = wrap.scrollTop;
          scrollMem.tableLeft = wrap.scrollLeft;
        }, { passive: true });
      }
    });
  }

  // 把记住的滚动位置重新套回当前 DOM（不重建视图）
  function reapplyScroll() {
    if (!state || !state.tracking) return;
    var root = document.querySelector('.tracking-view');
    if (!root) return;
    if (root.scrollTop !== scrollMem.pageTop) root.scrollTop = scrollMem.pageTop;
    var wrap = root.querySelector('.tk-table-wrap');
    if (!wrap) return;
    if (state.tracking.page !== scrollMem.tablePage) return;
    if (wrap.scrollTop !== scrollMem.tableTop) wrap.scrollTop = scrollMem.tableTop;
    if (wrap.scrollLeft !== scrollMem.tableLeft) wrap.scrollLeft = scrollMem.tableLeft;
  }

  // 从其他应用切回窗口 / 最小化还原后，把表格滚动位置恢复回来
  function reapplyAfterActivate() {
    scrollGuardUntil = Date.now() + 600;
    [0, 120, 300, 520].forEach(function (delay) {
      window.setTimeout(reapplyScroll, delay);
    });
  }

  /* ---------------- 渲染 ---------------- */

  function render() {
    var t = state.tracking;
    var root = document.createElement('div');
    root.className = 'tracking-view';

    var head = document.createElement('div');
    head.className = 'tk-head';
    head.innerHTML =
      '<span class="tk-head-title">物流单号批量查询</span>' +
      '<span class="tk-head-sub">导入含 trackingCode 列的 xlsx · USPS 每批 35 个复制粘贴查 · UPS（1Z 开头）免账号自动查 · 查完点「导出表格」把结果写进「回填文本」列</span>';
    root.appendChild(head);

    root.appendChild(importBlock());

    if (!t.fileName) {
      var empty = document.createElement('div');
      empty.className = 'tk-empty';
      empty.innerHTML =
        '<div class="tk-empty-title">还没有导入数据</div>' +
        '<div class="tk-empty-step"><b>1.</b> 把 .xlsx 拖到上面的框里，或点「选择文件」</div>' +
        '<div class="tk-empty-step"><b>2.</b> 会自动认出 trackingCode 列和单号数量</div>' +
        '<div class="tk-empty-step"><b>3.</b> 点 <b class="tk-empty-run">▶ 开始查询</b>，会复制第 1 批单号，查完把结果粘回来解析</div>';
      root.appendChild(empty);
      return root;
    }

    root.appendChild(toolbar());
    if (upsCodes().length) root.appendChild(upsBlock());
    if (t.running && t.progress) root.appendChild(sessionBlock());
    root.appendChild(tableBlock());
    scrollMem.renderedPage = t.page;
    root.appendChild(pagerBlock());
    if (t.outputFile) root.appendChild(outputBlock());
    restoreScroll(root);

    return root;
  }

  function importBlock() {
    var t = state.tracking;
    var box = document.createElement('div');
    box.className = 'tk-import' + (t.fileName ? ' has-file' : '');

    if (!t.fileName) {
      box.innerHTML =
        '<div class="tk-import-main">' +
          '<div class="tk-import-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M12 4l-4 4M12 4l4 4"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg></div>' +
          '<div class="tk-import-text"><b>把 xlsx 拖到这里</b><span>或点右侧「选择文件」· 自动识别 trackingCode 列</span></div>' +
          '<button class="tk-pick" type="button">选择文件</button>' +
        '</div>';
    } else {
      var codes = codeList().length;
      box.innerHTML =
        '<div class="tk-import-main">' +
          '<div class="tk-import-icon file"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg></div>' +
          '<div class="tk-import-text">' +
            '<b>' + escapeHtml(t.fileName) + '</b>' +
            '<span>' + t.rows.length + ' 行 · ' + t.headers.length + ' 列 · 单号 <b class="tk-em">' + codes + '</b> 个' +
              ' · 单号列 <b class="tk-em">' + escapeHtml(t.codeColumn || '—') + '</b></span>' +
          '</div>' +
          '<button class="tk-pick ghost" type="button" id="tkRepick">重新选择</button>' +
        '</div>';
    }

    var fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.xlsx';
    fileInput.hidden = true;
    box.appendChild(fileInput);

    box.addEventListener('click', function (e) {
      if (e.target.closest('#tkRepick') || e.target.closest('.tk-pick')) fileInput.click();
      else if (!t.fileName && e.target.closest('.tk-import-main')) fileInput.click();
    });
    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      var p = ctx.getPathForFile ? ctx.getPathForFile(file) : '';
      if (p) loadFromPath(p, file.name);
      else ctx.toast('无法读取文件路径，请在桌面应用中使用');
      fileInput.value = '';
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      box.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); box.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      box.addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); box.classList.remove('dragover'); });
    });
    box.addEventListener('drop', function (e) {
      var file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file) return;
      var p = ctx.getPathForFile ? ctx.getPathForFile(file) : '';
      if (p) loadFromPath(p, file.name);
      else ctx.toast('无法读取文件路径，请在桌面应用中使用');
    });

    return box;
  }

  function toolbar() {
    var t = state.tracking;
    var bar = document.createElement('div');
    bar.className = 'tk-bar';

    var colOptions = t.headers.map(function (h, i) {
      return '<option value="' + escapeAttr(h) + '"' + (h === t.codeColumn ? ' selected' : '') + '>' + escapeHtml(h) + '</option>';
    }).join('');
    var other = otherCodes().length;
    var upsN = upsCodes().length;
    var uspsN = uspsCodes().length;
    var countHtml = '单号 ' + codeList().length + ' 个';
    if (uspsN || upsN) {
      countHtml += ' · ' + (uspsN ? 'USPS ' + uspsN : '') + (uspsN && upsN ? ' · ' : '') + (upsN ? 'UPS ' + upsN : '');
    }
    if (other) countHtml += ' · <span class="tk-warn" title="支持 USPS 20-22 位纯数字单号和 UPS 1Z 开头的 18 位单号，其他格式查不了">' + other + ' 个其他单号识别不了</span>';

    bar.innerHTML =
      '<label class="tk-field">单号列 <select class="tk-col">' + colOptions + '</select></label>' +
      '<label class="tk-field">回填日期 <input type="date" class="tk-date" value="' + escapeAttr(toDateInput(t.date)) + '"></label>' +
      '<span class="tk-count">' + countHtml + '</span>' +
      '<div class="tk-bar-right">' +
        '<button class="tk-run" type="button" id="tkRun">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4.5v15l13-7.5z"/></svg>' +
          (t.running ? '重新开始' : '开始查询') +
        '</button>' +
        '<button class="tk-action" type="button" id="tkExport">导出表格</button>' +
        '<button class="tk-action ghost" type="button" id="tkClear">清空</button>' +
      '</div>';
    bar.querySelector('.tk-col').addEventListener('change', function (e) {
      t.codeColumn = e.target.value;
      ctx.save();
      refresh();
    });
    bar.querySelector('.tk-date').addEventListener('change', function (e) {
      t.date = parser.toPrefixDate(e.target.value) || todayMMDDYY();
      ctx.save();
    });
    bar.querySelector('#tkRun').addEventListener('click', startQuery);
    bar.querySelector('#tkExport').addEventListener('click', function () { writeOutput(); });
    bar.querySelector('#tkClear').addEventListener('click', askClear);
    return bar;
  }

  /* ---------------- UPS 单号自动查询（UPS 官方 OAuth Track API） ---------------- */

  function upsBlock() {
    var codes = upsCodes();
    var has = upsResultCount();
    var pending = codes.length - has;
    var runLabel = ups.busy ? '查询中…'
      : (pending > 0 && has > 0 ? '补齐 UPS 剩余（' + pending + '）'
        : (has >= codes.length && codes.length ? '重新查询 UPS（' + codes.length + '）' : '自动查询 UPS（' + codes.length + '）'));

    var box = document.createElement('div');
    box.className = 'tk-ups' + (ups.busy ? ' is-busy' : '');
    var html =
      '<div class="tk-ups-main">' +
        '<span class="tk-ups-tag">UPS</span>' +
        '<span class="tk-ups-info">UPS 单号 <b>' + codes.length + '</b> 个' +
          (has ? ' · 已查出 <b>' + has + '</b> 个' : '') +
          ' · 免账号自动查询（后台模拟浏览器，首次启动约 10 秒）' +
        '</span>' +
        '<div class="tk-ups-actions">' +
          '<button class="tk-ups-run" type="button" id="tkUpsRun"' + (ups.busy ? ' disabled' : '') + '>' + escapeHtml(runLabel) + '</button>' +
        '</div>' +
      '</div>';

    if (ups.busy) {
      var percent = ups.total ? Math.max(0, Math.min(100, Math.round((ups.done / ups.total) * 100))) : 0;
      html +=
        '<div class="tk-ups-progress">' +
          '<div class="tk-progress-bar"><i style="width:' + percent + '%"></i></div>' +
          '<span class="tk-ups-progress-text">' +
            (ups.done === 0
              ? '正在后台打开 UPS 查询页（首次启动约 10 秒）…'
              : ('正在查询 UPS：' + ups.done + ' / ' + ups.total + ' · 成功 ' + ups.okCount + (ups.failCount ? ' · 未查到 ' + ups.failCount : ''))) +
          '</span>' +
        '</div>';
    }

    if (ups.msg) {
      html += '<div class="tk-ups-msg-row"><span class="tk-ups-msg' + (ups.kind ? ' ' + ups.kind : '') + '">' + escapeHtml(ups.msg) + '</span></div>';
    }

    box.innerHTML = html;
    var runBtn = box.querySelector('#tkUpsRun');
    if (runBtn) runBtn.addEventListener('click', upsRun);
    return box;
  }

  function upsRun() {
    if (ups.busy) return;
    var t = state.tracking;
    var saved = (state && state.ups) || {};
    var codes = upsCodes();
    var m = resultsMap();
    var pending = codes.filter(function (c) { return !(m[c] && m[c].output); });
    var numbers = pending.length ? pending : codes;
    if (!numbers.length) return;
    if (!ctx.trackingUpsQuery) { ctx.toast('需要在桌面应用中运行'); return; }
    ups.busy = true;
    ups.done = 0;
    ups.total = numbers.length;
    ups.okCount = 0;
    ups.failCount = 0;
    ups.kind = '';
    ups.msg = '';
    refresh();
    ctx.trackingUpsQuery({
      numbers: numbers, date: t.date,
      clientId: saved.clientId || '', clientSecret: saved.clientSecret || ''
    }).then(function (res) {
      ups.busy = false;
      if (!res || !res.ok) {
        ups.kind = 'err';
        ups.msg = (res && res.message) || 'UPS 查询失败';
        refresh();
        ctx.toast(ups.msg);
        return;
      }
      var map = resultsMap();
      (res.results || []).forEach(function (r) {
        if (!r || !r.tracking) return;
        map[r.tracking] = { tracking: r.tracking, kind: r.kind, status: r.status, output: r.output };
      });
      ups.done = res.total || numbers.length;
      ups.total = res.total || numbers.length;
      ups.okCount = res.okCount || 0;
      ups.failCount = res.failCount || 0;
      ups.kind = res.failCount ? 'warn' : 'ok';
      ups.msg = 'UPS 查询完成：成功 ' + ups.okCount + ' 个' +
        (ups.failCount ? '，未查到 ' + ups.failCount + ' 个（已留空，可手动填或稍后重查）' : '，已填入表格（点「导出表格」生成文件）');
      ctx.save();
      refresh();
      ctx.toast('UPS 查询完成 · 成功 ' + ups.okCount + (ups.failCount ? ' · 未查到 ' + ups.failCount : ''));
    }).catch(function () {
      ups.busy = false;
      ups.kind = 'err';
      ups.msg = 'UPS 查询失败，请稍后重试';
      refresh();
      ctx.toast('UPS 查询失败');
    });
  }

  function upsProgress(p) {
    if (!p || typeof p !== 'object' || !ups.busy) return;
    if (typeof p.done === 'number') ups.done = p.done;
    if (typeof p.total === 'number') ups.total = p.total;
    if (typeof p.okCount === 'number') ups.okCount = p.okCount;
    if (typeof p.failCount === 'number') ups.failCount = p.failCount;
    var m = resultsMap();
    function put(r) {
      if (!r || !r.tracking) return;
      m[r.tracking] = { tracking: r.tracking, kind: r.kind, status: r.status, output: r.output };
    }
    if (Array.isArray(p.results)) p.results.forEach(put);
    put(p.result);
    refresh();
  }

  /* ---------------- 粘贴解析流程：复制本批 → 去 USPS 查 → 粘回来解析 ---------------- */

  function sessionBlock() {
    var t = state.tracking;
    var p = t.progress || {};
    var total = p.total || 1;
    var index = typeof p.index === 'number' ? p.index : 0;
    // 进度按 USPS 单号算（UPS 单号单独自动查，不占 USPS 批次）
    var uspsList = uspsCodes();
    var m0 = resultsMap();
    var done = uspsList.filter(function (c) { return !!(m0[c] && m0[c].output); }).length;
    var totalCodes = uspsList.length || 1;
    var percent = Math.max(0, Math.min(100, Math.round((done / totalCodes) * 100)));
    var isLast = index + 1 >= total;

    var box = document.createElement('div');
    box.className = 'tk-session';
    box.innerHTML =
      '<div class="tk-session-top">' +
        '<b class="tk-session-batch">第 ' + (index + 1) + ' / ' + total + ' 批</b>' +
        '<span class="tk-session-stat">本批 ' + (p.batchSize || 0) + ' 个单号 · 已拿到 ' + done + ' / ' + totalCodes + ' 个结果</span>' +
        '<div class="tk-session-actions">' +
          '<button class="tk-action primary" type="button" id="tkCopyBatch">复制本批单号</button>' +
          '<button class="tk-action" type="button" id="tkOpenPage">打开 USPS 查询页</button>' +
        '</div>' +
      '</div>' +
      '<div class="tk-progress-bar"><i style="width:' + percent + '%"></i></div>' +
      '<ol class="tk-steps">' +
        '<li>点 <b>复制本批单号</b>（已自动复制好，可直接去粘贴）</li>' +
        '<li>点 <b>打开 USPS 查询页</b>，把单号粘进输入框 → 点 Track → 等结果出来</li>' +
        '<li>在结果页按 <b>Ctrl+A</b> 再 <b>Ctrl+C</b> 复制整页，回来粘到下面 → 点「解析并回填」</li>' +
      '</ol>' +
      '<textarea class="tk-paste" placeholder="把 USPS 结果页的整页文字粘贴到这里（含 Tracking Number 的那一段）"></textarea>' +
      '<div class="tk-paste-foot">' +
        '<button class="tk-parse" type="button" id="tkParse">解析并回填</button>' +
        '<span class="tk-paste-msg' + (paste.kind ? ' ' + paste.kind : '') + '">' + escapeHtml(paste.msg || (isLast ? '这是最后一批' : '')) + '</span>' +
        '<button class="tk-action ghost tk-session-end" type="button" id="tkEndSession">结束查询</button>' +
      '</div>';

    var ta = box.querySelector('.tk-paste');
    ta.value = paste.text || '';
    ta.addEventListener('input', function () { paste.text = ta.value; });

    box.querySelector('#tkCopyBatch').addEventListener('click', function () { copyCurrentBatch(false); });
    box.querySelector('#tkOpenPage').addEventListener('click', function () {
      if (ctx.trackingOpenPage) ctx.trackingOpenPage();
    });
    box.querySelector('#tkParse').addEventListener('click', function () { parsePaste(ta); });
    box.querySelector('#tkEndSession').addEventListener('click', function () {
      state.tracking.running = false;
      state.tracking.progress = null;
      ctx.save();
      refresh();
    });
    return box;
  }

  // 把当前批次单号写进剪贴板
  function copyCurrentBatch(silent) {
    if (!ctx.trackingCopyBatch) { if (!silent) ctx.toast('需要在桌面应用中运行'); return; }
    ctx.trackingCopyBatch().then(function (res) {
      if (!res || !res.ok) {
        if (!silent) ctx.toast((res && res.message) || '复制失败');
        return;
      }
      paste.kind = 'ok';
      paste.msg = '已复制第 ' + (res.index + 1) + ' / ' + res.total + ' 批 · ' + res.count + ' 个单号';
      refresh();
      if (!silent) ctx.toast('已复制 ' + res.count + ' 个单号，去 USPS 查询页粘进输入框');
    }).catch(function () { if (!silent) ctx.toast('复制失败'); });
  }

  // 解析粘贴的整页文本 → 回填 → 自动切下一批并复制好单号
  function parsePaste(ta) {
    var t = state.tracking;
    var text = ta ? ta.value : paste.text;
    if (!text || String(text).trim().length < 10) {
      paste.kind = 'err';
      paste.msg = '先把 USPS 结果页的整页文字粘到上面的框里';
      refresh();
      return;
    }
    if (!ctx.trackingParse) { ctx.toast('需要在桌面应用中运行'); return; }
    ctx.trackingParse(text).then(function (res) {
      if (!res || !res.ok) {
        paste.kind = 'err';
        paste.msg = (res && res.message) || '没解析出结果';
        refresh();
        return;
      }
      var p = t.progress || { index: 0, total: 1, resultCount: 0 };
      var total = p.total || 1;
      paste.text = '';
      paste.kind = 'ok';
      if (p.index + 1 >= total) {
        paste.msg = '已解析 ' + res.count + ' 条 · 全部 ' + total + ' 批都解析完了，表格已生成到桌面';
        t.running = false;
        t.progress = null;
        ctx.save();
        refresh();
        ctx.toast('全部批次解析完 · 共 ' + res.total + ' 条结果');
        return;
      }
      paste.msg = '已解析 ' + res.count + ' 条，正在切下一批…';
      refresh();
      ctx.trackingNextBatch().then(function (nr) {
        if (nr && nr.view) {
          t.progress = {
            index: nr.view.index,
            total: nr.view.total,
            batchSize: nr.view.batchSize,
            resultCount: nr.view.resultCount
          };
        }
        ctx.save();
        refresh();
        return ctx.trackingCopyBatch();
      }).then(function (cr) {
        if (cr && cr.ok) {
          paste.kind = 'ok';
          paste.msg = '已解析 ' + res.count + ' 条 · 已复制下一批 ' + cr.count + ' 个单号，重新打开查询页粘贴即可';
        }
        ctx.save();
        refresh();
      }).catch(function () { refresh(); });
    }).catch(function () {
      paste.kind = 'err';
      paste.msg = '解析失败';
      refresh();
    });
  }

  function statusBadge(kind, status) {
    var map = {
      delivered: ['ok', '已送达'],
      ontheway: ['way', '在途/提醒'],
      expected: ['exp', '预计送达'],
      awaiting: ['wait', '待取件'],
      manual: ['idle', '手动']
    };
    var m = map[kind] || ['idle', '未识别'];
    return '<span class="tk-badge ' + m[0] + '" title="' + escapeAttr(status || '') + '">' + m[1] + '</span>';
  }

  function tableBlock() {
    var t = state.tracking;
    var total = t.rows.length;
    var pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (t.page >= pages) t.page = pages - 1;
    if (t.page < 0) t.page = 0;
    var start = t.page * PAGE_SIZE;
    var end = Math.min(total, start + PAGE_SIZE);
    var m = resultsMap();

    var wrap = document.createElement('div');
    wrap.className = 'tk-table-wrap';
    var table = document.createElement('table');
    table.className = 'tk-table';
    var colOrder = displayColumnOrder(t.headers, t.codeColumn);
    var thead = '<thead><tr><th class="tk-idx">#</th><th class="tk-out-col">回填文本</th><th class="tk-status-col">查询状态</th>';
    colOrder.forEach(function (c) { thead += '<th>' + escapeHtml(t.headers[c]) + '</th>'; });
    thead += '</tr></thead>';
    var tbody = '<tbody>';
    for (var i = start; i < end; i++) {
      var row = t.rows[i] || [];
      var code = getCode(row);
      var res = code ? m[code] : null;
      tbody += '<tr' + (res && res.output ? ' class="has-result"' : '') + '><td class="tk-idx">' + (i + 1) + '</td>';
      tbody += '<td class="tk-out-col"><input class="tk-out" data-code="' + escapeAttr(code) + '" value="' + escapeAttr(res ? res.output : '') + '" placeholder="—"></td>';
      tbody += '<td class="tk-status-col">' + (res ? statusBadge(res.kind, res.status) : '<span class="tk-badge idle">未查询</span>') + '</td>';
      for (var k = 0; k < colOrder.length; k++) {
        var c = colOrder[k];
        tbody += '<td>' + escapeHtml(row[c] == null ? '' : row[c]) + '</td>';
      }
      tbody += '</tr>';
    }
    tbody += '</tbody>';
    table.innerHTML = thead + tbody;
    wrap.appendChild(table);

    table.querySelectorAll('.tk-out').forEach(function (input) {
      input.addEventListener('change', function () {
        var code = input.dataset.code;
        if (!code) return;
        var map = resultsMap();
        if (!map[code]) map[code] = { tracking: code, kind: 'manual', status: '手动填写', output: '' };
        map[code].output = input.value;
        map[code].kind = map[code].kind || 'manual';
        ctx.save();
      });
    });

    return wrap;
  }

  function pagerBlock() {
    var t = state.tracking;
    var total = t.rows.length;
    var pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    var bar = document.createElement('div');
    bar.className = 'tk-pager';
    bar.innerHTML =
      '<button class="tk-page-btn" type="button" id="tkPrev"' + (t.page <= 0 ? ' disabled' : '') + '>上一页</button>' +
      '<span>第 ' + (t.page + 1) + ' / ' + pages + ' 页 · 共 ' + total + ' 行</span>' +
      '<button class="tk-page-btn" type="button" id="tkNext"' + (t.page >= pages - 1 ? ' disabled' : '') + '>下一页</button>';
    bar.querySelector('#tkPrev').addEventListener('click', function () { t.page = Math.max(0, t.page - 1); ctx.save(); refresh(); });
    bar.querySelector('#tkNext').addEventListener('click', function () { t.page = t.page + 1; ctx.save(); refresh(); });
    return bar;
  }

  function outputBlock() {
    var t = state.tracking;
    var box = document.createElement('div');
    box.className = 'tk-output';
    box.innerHTML =
      '<div class="tk-output-text"><b>已生成表格</b><span>' + escapeHtml(t.outputFile) + '</span></div>' +
      '<button class="tk-action" type="button" id="tkOpen">打开表格</button>' +
      '<button class="tk-action ghost" type="button" id="tkReveal">在文件夹中显示</button>';
    box.querySelector('#tkOpen').addEventListener('click', function () {
      if (ctx.openPath) ctx.openPath(t.outputFile);
    });
    box.querySelector('#tkReveal').addEventListener('click', function () {
      if (ctx.showItemInFolder) ctx.showItemInFolder(t.outputFile);
    });
    return box;
  }

  /* ---------------- 交互 ---------------- */

  function loadFromPath(filePath, fileName) {
    ctx.readXlsx(filePath).then(function (res) {
      if (!res || !res.ok) { ctx.toast((res && res.message) || '导入失败'); return; }
      if (!res.headers.length) { ctx.toast('文件没有表头'); return; }
      var t = state.tracking;
      t.fileName = fileName || '';
      t.filePath = filePath || '';
      t.headers = res.headers;
      t.rows = res.rows;
      t.codeColumn = detectCodeColumn(res.headers) || res.headers[0];
      t.results = {};
      t.page = 0;
      t.running = false;
      t.progress = null;
      t.outputFile = '';
      paste.text = '';
      paste.msg = '';
      paste.kind = '';
      if (!t.date) t.date = todayMMDDYY();
      scrollMem.resetAll = true;
      ctx.save();
      refresh();
      var codes = codeList().length;
      ctx.toast('已导入 ' + res.rows.length + ' 行 · 识别到 ' + codes + ' 个单号（列：' + t.codeColumn + '）');
    }).catch(function () { ctx.toast('导入失败'); });
  }

  function startQuery() {
    var t = state.tracking;
    var numbers = uspsCodes();
    if (!numbers.length) {
      ctx.toast(upsCodes().length ? '没有 USPS 单号；1Z 开头的 UPS 单号请用上面的「自动查询 UPS」' : '没有识别到 USPS 物流单号，请换一个「单号列」');
      return;
    }
    if (!ctx.trackingStart) { ctx.toast('查询需要在桌面应用中运行'); return; }

    paste.text = '';
    paste.kind = '';
    paste.msg = '';
    t.running = true;
    t.progress = { index: 0, total: Math.ceil(numbers.length / 35), batchSize: 0, resultCount: Object.keys(resultsMap()).length };
    scrollMem.resetAll = true;
    ctx.save();
    refresh();

    ctx.trackingStart({ numbers: numbers, date: t.date }).then(function (res) {
      if (!res || !res.ok) {
        t.running = false;
        t.progress = null;
        ctx.save();
        refresh();
        ctx.toast((res && res.message) || '启动查询失败');
        return null;
      }
      t.progress = {
        index: 0,
        total: res.batches,
        batchSize: res.count,
        resultCount: Object.keys(resultsMap()).length
      };
      ctx.save();
      refresh();
      return ctx.trackingCopyBatch();
    }).then(function (cr) {
      if (cr && cr.ok) {
        paste.kind = 'ok';
        paste.msg = '已复制第 1 批 · ' + cr.count + ' 个单号';
        refresh();
        ctx.toast('已复制第 1 批 ' + cr.count + ' 个单号 · 去 USPS 查完把结果粘回来');
      }
    }).catch(function () {
      state.tracking.running = false;
      state.tracking.progress = null;
      ctx.save();
      refresh();
      ctx.toast('启动查询失败');
    });
  }

  function outputBaseName() {
    var name = String(state.tracking.fileName || '').replace(/\.(xlsx|xls)$/i, '');
    return (name || '物流查询结果') + '-物流结果';
  }

  // 把「原表所有列 + 回填文本」写成新 xlsx；已有输出则覆盖同一个文件
  // 只有点「导出表格」时才调用；若导入的表本身已带「回填文本」列，就覆盖那一列而不是加第二列
  function writeOutput() {
    var t = state.tracking;
    if (!t.fileName || !t.rows.length) { ctx.toast('没有可导出的数据'); return; }
    var m = resultsMap();
    var existing = t.headers.indexOf('回填文本');
    var baseHeaders = existing >= 0 ? t.headers.filter(function (h) { return h !== '回填文本'; }) : t.headers;
    var headers = baseHeaders.concat(['回填文本']);
    var rows = t.rows.map(function (row) {
      var code = getCode(row);
      var res = code ? m[code] : null;
      var values = [];
      t.headers.forEach(function (h, c) {
        if (existing >= 0 && c === existing) return;
        values.push(row[c] == null ? '' : row[c]);
      });
      return values.concat([res ? (res.output || '') : '']);
    });
    var payload = { headers: headers, rows: rows, name: outputBaseName() };
    if (t.outputFile) payload.filePath = t.outputFile;

    ctx.exportXlsx(payload).then(function (res) {
      if (!res || !res.ok) {
        ctx.toast((res && res.message) || '生成表格失败');
        return;
      }
      t.outputFile = res.filePath;
      ctx.save();
      refresh();
      ctx.toast('已生成表格：' + baseName(res.filePath));
      if (ctx.showItemInFolder) ctx.showItemInFolder(res.filePath);
    }).catch(function () { ctx.toast('生成表格失败'); });
  }

  function clearAll() {
    state.tracking = {
      fileName: '', filePath: '', headers: [], rows: [], codeColumn: '',
      date: todayMMDDYY(), results: {}, page: 0, running: false, progress: null, outputFile: ''
    };
    paste.text = '';
    paste.msg = '';
    paste.kind = '';
    scrollMem.resetAll = true;
    ctx.save();
    refresh();
  }

  function askClear() {
    var hasResult = Object.keys(resultsMap()).length > 0;
    var message = hasResult
      ? '已导入的表格和查询结果都会移除（已经生成的 xlsx 会保留在桌面）。'
      : '已导入的表格会从工作台移除（原文件不受影响）。';
    if (ctx.confirm) {
      ctx.confirm('清空物流导入的数据？', message, clearAll, '清空', {
        iconHtml: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/><path d="M10 11v5M14 11v5"/></svg>'
      });
      return;
    }
    clearAll();
  }

  function toDateInput(mmddyy) {
    var m = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(String(mmddyy || ''));
    if (!m) return '';
    return '20' + m[3] + '-' + m[1] + '-' + m[2];
  }

  function baseName(p) {
    return String(p || '').split(/[\\/]/).pop();
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, '&quot;');
  }

  /* ---------------- 接收主进程推送 ---------------- */

  function applyResults(payload) {
    if (!state || !state.tracking) return;
    var m = resultsMap();
    (payload && Array.isArray(payload.results) ? payload.results : []).forEach(function (r) {
      if (!r || !r.tracking) return;
      m[r.tracking] = { tracking: r.tracking, kind: r.kind, status: r.status, output: r.output };
    });
    if (payload && typeof payload.index === 'number') {
      var total = typeof payload.total === 'number' ? payload.total : 1;
      var prevP = state.tracking.progress || {};
      state.tracking.progress = {
        index: payload.index,
        total: total,
        batchSize: prevP.batchSize || 0,
        resultCount: Object.keys(m).length
      };
      state.tracking.running = payload.index + 1 < total;
    }
    ctx.save();
    refresh();
  }

  function applyState(view) {
    if (!state || !state.tracking || !view || !view.active) return;
    var p = state.tracking.progress || { index: view.index, total: view.total, batchSize: view.batchSize, resultCount: view.resultCount };
    state.tracking.progress = {
      index: view.index,
      total: view.total,
      batchSize: view.batchSize,
      resultCount: view.resultCount
    };
    ctx.save();
    refresh();
  }

  function init(_state, context) {
    state = _state;
    ctx = context;
    ensureState(state);
    // 切到其他应用再切回来 / 最小化还原后，把表格上下左右滚动位置恢复回来
    window.addEventListener('focus', reapplyAfterActivate);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) reapplyAfterActivate();
    });
    if (ctx.onTrackingResults) ctx.onTrackingResults(applyResults);
    if (ctx.onTrackingState) ctx.onTrackingState(applyState);
    if (ctx.onTrackingUpsProgress) ctx.onTrackingUpsProgress(upsProgress);
    // 上次退出时如果还停在查询中，主进程里的会话已经没了，这里把界面复位
    if (state.tracking.running) {
      if (ctx.trackingState) {
        ctx.trackingState().then(function (view) {
          if (!view || !view.active) {
            state.tracking.running = false;
            state.tracking.progress = null;
            ctx.save();
            refresh();
          }
        }).catch(function () {});
      }
    }
  }

  window.TrackingDock = {
    ensureState: ensureState,
    init: init,
    render: render
  };
})();
