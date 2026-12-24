(function () {
  'use strict';

  const api = window.wbPinApi || null;
  const bar = document.getElementById('wbpBar');
  const titleEl = document.getElementById('wbpTitle');
  const countEl = document.getElementById('wbpCount');
  const table = document.getElementById('wbpTable');
  const emptyEl = document.getElementById('wbpEmpty');
  const pinBtn = document.getElementById('wbpPinBtn');
  const closeBtn = document.getElementById('wbpCloseBtn');
  const copyStack = document.getElementById('wbpCopyStack');
  const hintEl = document.getElementById('wbpHint');
  const actionBar = document.getElementById('wbpActionBar');
  const summaryEl = document.getElementById('wbpSummary');
  const clearBtn = document.getElementById('wbpClearBtn');
  const generateBtn = document.getElementById('wbpGenerateBtn');
  const modal = document.getElementById('wbpModal');
  const modalTitle = document.getElementById('wbpModalTitle');
  const modalBody = document.getElementById('wbpModalBody');
  const modalClose = document.getElementById('wbpModalClose');
  const modalDone = document.getElementById('wbpModalDone');

  const COPY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';

  let colWidths = {}; // pinId -> [width...]，拖动列宽后记住
  const COL_MIN = 56;
  const COL_MAX = 1100;
  function colWidthKey(id) { return 'wbpin:colwidths:' + (id || 'default'); }
  function loadColWidths(id) {
    if (!id || Object.prototype.hasOwnProperty.call(colWidths, id)) return;
    try {
      var raw = window.localStorage.getItem(colWidthKey(id));
      var parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed)) colWidths[id] = parsed;
    } catch (error) { /* noop */ }
  }
  function saveColWidths(id) {
    if (!id) return;
    try { window.localStorage.setItem(colWidthKey(id), JSON.stringify(colWidths[id] || [])); } catch (error) { /* noop */ }
  }
  function applyColWidths() {
    if (!table) return;
    var cols = table.querySelectorAll('colgroup col');
    var widths = pinId ? colWidths[pinId] : null;
    var valid = Array.isArray(widths) && widths.length === cols.length && cols.length > 0 &&
      widths.every(function (w) { return typeof w === 'number' && w > 0; });
    if (!valid) {
      table.classList.remove('cols-fixed');
      table.style.width = '';
      for (var k = 0; k < cols.length; k++) cols[k].style.width = '';
      return;
    }
    table.classList.add('cols-fixed');
    var total = 0;
    for (var i = 0; i < cols.length; i++) {
      var w = Math.max(COL_MIN, Math.min(COL_MAX, Math.round(widths[i])));
      cols[i].style.width = w + 'px';
      total += w;
    }
    table.style.width = total + 'px';
  }
  function startColResize(index, event) {
    if (!table || !pinId) return;
    var ths = table.querySelectorAll('thead th');
    if (!ths.length || index < 0 || index >= ths.length) return;
    event.preventDefault();
    event.stopPropagation();
    var widths = (colWidths[pinId] || []).slice();
    // 第一次拖动先按当前实际渲染宽度快照所有列，切到固定布局后宽度不会跳
    var needSnapshot = widths.length !== ths.length || widths.some(function (w) { return !(w > 0); });
    if (needSnapshot) {
      widths = [];
      for (var i = 0; i < ths.length; i++) {
        widths.push(Math.max(COL_MIN, Math.round(ths[i].getBoundingClientRect().width)));
      }
    }
    colWidths[pinId] = widths;
    applyColWidths();
    var startW = widths[index];
    var startX = event.clientX;
    document.body.classList.add('wbp-col-resizing');
    function onMove(e) {
      var w = Math.max(COL_MIN, Math.min(COL_MAX, Math.round(startW + (e.clientX - startX))));
      if (widths[index] === w) return;
      widths[index] = w;
      applyColWidths();
    }
    function onUp() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.classList.remove('wbp-col-resizing');
      colWidths[pinId] = widths;
      applyColWidths();
      saveColWidths(pinId);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  let pinId = null;
  let isPinned = true;
  let columns = [];
  let rows = [];
  let role = 'target'; // 'target' = StockX/GOAT 目标窗；'notes' = 备注窗
  let scene = null;    // 'stockx' / 'goat'
  let session = { targets: [], cn: null, reason: null, ready: false };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function cellValue(row, col) {
    return row && row.cells && row.cells[col.id] != null ? row.cells[col.id] : '';
  }
  function isNotesRole(cols, title) {
    if (cols.some(function (c) { return /中文备注/.test(c.title || ''); })) return true;
    return /备注/.test(title || '') && !/StockX|GOAT/i.test(title || '');
  }

  function applyPinState() {
    document.body.classList.toggle('pinned', !!isPinned);
    pinBtn.classList.toggle('active', !!isPinned);
  }

  /* 复制文本：优先走主进程剪贴板（可靠），无 API 时退回浏览器方式 */
  function copyText(text) {
    if (api && typeof api.copyText === 'function') {
      api.copyText(text);
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () { execCopy(text); });
    } else {
      execCopy(text);
    }
  }
  function execCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (error) { /* noop */ }
    document.body.removeChild(ta);
  }

  /* 复制成功提示：右上角堆叠方框 + 描边倒计时，和主表格同款 */
  function showCopyIndicator(label) {
    if (!copyStack) return;
    var text = label || '已复制';
    var width = text.length >= 4 ? 132 : 108;
    var box = document.createElement('div');
    box.className = 'wbp-copy-indicator';
    box.innerHTML =
      '<svg viewBox="0 0 ' + width + ' 34" preserveAspectRatio="none">' +
      '<rect class="wbp-copy-frame" x="1" y="1" width="' + (width - 2) + '" height="32" rx="8"/>' +
      '<rect class="wbp-copy-progress" x="1" y="1" width="' + (width - 2) + '" height="32" rx="8" pathLength="100"/>' +
      '</svg>' +
      '<span class="wbp-copy-indicator-text">' + esc(text) + '</span>';
    copyStack.insertBefore(box, copyStack.firstChild);
    void box.offsetWidth;
    box.classList.add('running');
    while (copyStack.children.length > 5) copyStack.removeChild(copyStack.lastChild);
    setTimeout(function () {
      box.classList.remove('running');
      box.classList.add('leaving');
      setTimeout(function () {
        if (box.parentNode) box.parentNode.removeChild(box);
      }, 300);
    }, 1200);
  }

  function render(data) {
    pinId = data.id || null;
    const title = data.title || '工作簿钉选';
    titleEl.textContent = title;
    isPinned = data.pinned !== false;
    applyPinState();

    columns = Array.isArray(data.columns) ? data.columns : [];
    rows = Array.isArray(data.rows) ? data.rows : [];
    role = isNotesRole(columns, title) ? 'notes' : 'target';
    scene = /stockx/i.test(title) ? 'stockx' : (/goat/i.test(title) ? 'goat' : null);
    countEl.textContent = rows.length ? '（' + rows.length + ' 行）' : '';

    document.body.classList.toggle('notes-role', role === 'notes');
    document.body.classList.toggle('target-role', role === 'target');
    if (actionBar) actionBar.hidden = role !== 'notes';
    if (hintEl) {
      hintEl.textContent = role === 'notes'
        ? '点「中文备注」/「原因」格选中，可只选一个 · 底部生成回填 · 悬停可复制 · 拖表头边缘调列宽'
        : '点单元格选回填位置（再点取消）· 有括号填中文备注、有 Reason 行填原因 · 拖表头边缘调列宽';
    }

    if (!columns.length || !rows.length) {
      table.innerHTML = '';
      table.hidden = true;
      emptyEl.hidden = false;
      return;
    }
    table.hidden = false;
    emptyEl.hidden = true;

    loadColWidths(pinId);
    let html = '<colgroup>';
    columns.forEach(function () { html += '<col>'; });
    html += '</colgroup><thead><tr>';
    columns.forEach(function (col, ci) {
      html += '<th data-col="' + ci + '"><span class="wbp-th-text">' + esc(col.title) + '</span>' +
        '<span class="wbp-col-resizer" data-col="' + ci + '" title="左右拖动调整本列宽度"></span></th>';
    });
    html += '</tr></thead><tbody>';
    rows.forEach(function (row, ri) {
      html += '<tr data-row="' + ri + '">';
      columns.forEach(function (col, ci) {
        const value = cellValue(row, col);
        html += '<td data-row="' + ri + '" data-col="' + ci + '" title="' + esc(value) + '">' +
          '<span class="wbp-cell-text">' + esc(value) + '</span>' +
          '<button type="button" class="wbp-cell-copy" title="复制这个值" data-copy="' + esc(value) + '">' + COPY_ICON + '</button>' +
          '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody>';
    table.innerHTML = html;
    applyColWidths();
    applySessionHighlight();
  }

  function applySessionHighlight() {
    // 必须把所有选中态类都清掉：备注格用的是 selected-cn / selected-reason，
    // 只清 selected 会让旧高亮残留，表现为「再点一次取消不掉」。
    if (table) table.querySelectorAll('tr, td').forEach(function (el) {
      el.classList.remove('selected', 'selected-cn', 'selected-reason');
    });
    if (!session) return;
    if (role === 'target') {
      (session.targets || []).forEach(function (sel) {
        if (sel.pinId !== pinId) return;
        const td = table.querySelector('td[data-row="' + sel.rowIndex + '"][data-col="' + sel.colIndex + '"]');
        if (td) td.classList.add('selected');
      });
    } else {
      [['cn', session.cn], ['reason', session.reason]].forEach(function (pair) {
        const sel = pair[1];
        if (sel && sel.pinId === pinId) {
          const td = table.querySelector('td[data-row="' + sel.rowIndex + '"][data-col="' + sel.colIndex + '"]');
          if (td) td.classList.add('selected', 'selected-' + pair[0]);
        }
      });
    }
    renderSummary();
  }

  function renderSummary() {
    if (role !== 'notes') return;
    const parts = [];
    const targets = (session && session.targets) || [];
    parts.push('① 回填位置：' + (targets.length
      ? '已选 ' + targets.length + ' 格 ✓'
      : '请先在 StockX / GOAT 钉窗点选单元格'));
    if (session && session.cn) {
      const v = String(session.cn.value || '').trim();
      parts.push('② 中文备注→括号：' + (v.length > 14 ? esc(v.slice(0, 14)) + '…' : esc(v)) + ' ✓');
    } else {
      parts.push('② 中文备注：未选（选了才回填括号）');
    }
    if (session && session.reason) {
      const v = String(session.reason.value || '').trim();
      parts.push('③ 原因→Reason：' + (v.length > 14 ? esc(v.slice(0, 14)) + '…' : esc(v)) + ' ✓');
    } else {
      parts.push('③ 原因：未选（选了才回填 Reason）');
    }
    parts.push('<span class="wbp-summary-tip">② ③ 选一个或都选均可生成</span>');
    summaryEl.innerHTML = parts.join('<br>');
    generateBtn.disabled = !(session && session.ready);
  }

  function openModal(result) {
    modalTitle.textContent = '回填预览（只读 · 可复制）';
    let html = '<div class="wbp-modal-note">已按你的选择回填：' +
      (result.note ? '中文备注→括号 ' : '') +
      (result.reason ? '原因→Reason ' : '') +
      '（Reason 原有内容将被覆盖）。原始数据未改动。</div>';
    (result.segments || []).forEach(function (seg) {
      const val = seg.value == null ? '' : String(seg.value);
      const filled = Array.isArray(seg.filled) && seg.filled.length ? ' · 已填：' + esc(seg.filled.join('、')) : '';
      html += '<div class="wbp-result-item">' +
        '<div class="wbp-result-label">' + esc(seg.label) + filled + '</div>' +
        '<pre class="wbp-result-text">' + esc(val) + '</pre>' +
        '<button type="button" class="wbp-result-copy" data-copy="' + esc(val) + '">复制这段</button>' +
        '</div>';
    });
    modalBody.innerHTML = html;
    modal.hidden = false;
  }
  function closeModal() { modal.hidden = true; }

  // 事件委托：复制按钮优先，其次单元格/行选择
  if (table) {
    table.addEventListener('mousedown', function (event) {
      var handle = event.target.closest ? event.target.closest('.wbp-col-resizer') : null;
      if (!handle) return;
      startColResize(Number(handle.getAttribute('data-col')), event);
    });
    table.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('.wbp-cell-copy') : null;
      if (btn) {
        event.stopPropagation();
        copyText(btn.getAttribute('data-copy') || '');
        showCopyIndicator();
        return;
      }
      if (!api) return;
      const td = event.target.closest ? event.target.closest('td[data-row]') : null;
      if (!td) return;
      const ri = Number(td.getAttribute('data-row'));
      const ci = Number(td.getAttribute('data-col'));
      const col = columns[ci];
      if (!col) return;
      if (role === 'target') {
        // 目标窗：点单元格选/取消回填位置，落点由该格内容决定（括号 / Reason 行）
        api.toggleTarget({
          pinId: pinId, rowIndex: ri, colIndex: ci,
          title: col.title, sceneTitle: titleEl.textContent,
          value: cellValue(rows[ri], col)
        });
      } else {
        // 备注窗：中文备注列 = cn；其余列一律视为原因列（goat备注 / stockx鉴定失败原因 等）
        const kind = /中文备注/.test(col.title || '') ? 'cn' : 'reason';
        api.selectCell({
          pinId: pinId, rowIndex: ri, colIndex: ci,
          kind: kind, value: cellValue(rows[ri], col)
        });
      }
    });
  }

  if (api) {
    api.onData(function (data) { render(data || {}); });
    api.onPinState(function (data) {
      isPinned = !!(data && data.pinned);
      applyPinState();
    });
    api.onSession(function (data) {
      session = data || {};
      applySessionHighlight();
    });
  }

  pinBtn.addEventListener('click', function () {
    if (api && pinId) api.togglePin(pinId);
  });
  closeBtn.addEventListener('click', function () {
    if (api && pinId) api.close(pinId);
  });
  if (clearBtn) clearBtn.addEventListener('click', function () {
    if (api) api.clearSession();
  });
  function showNotice(text) {
    var el = document.createElement('div');
    el.className = 'wbp-notice';
    el.textContent = text;
    var host = document.querySelector('.wbp-window') || document.body;
    host.appendChild(el);
    setTimeout(function () {
      el.classList.add('leaving');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 300);
    }, 2200);
  }

  if (generateBtn) generateBtn.addEventListener('click', function () {
    if (!api || generateBtn.disabled) return;
    const p = api.generate();
    if (p && typeof p.then === 'function') {
      p.then(function (result) {
        if (result && result.ok) {
          // 弹窗用的是生成时的结果快照，先展示，再把会话整体清空：
          // 主进程广播后，本窗与 StockX/GOAT 目标窗的选中高亮会一起清掉，
          // 省得用户生成后还要逐个手动取消。
          openModal(result);
          if (typeof api.clearSession === 'function') api.clearSession();
        } else if (result && result.message) showNotice(result.message);
      }).catch(function () { showNotice('生成失败，请重试'); });
    }
  });
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalDone) modalDone.addEventListener('click', closeModal);
  if (modal) {
    modal.querySelector('.wbp-modal-backdrop').addEventListener('click', closeModal);
    modal.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('.wbp-result-copy') : null;
      if (!btn) return;
      copyText(btn.getAttribute('data-copy') || '');
      showCopyIndicator();
    });
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && modal && !modal.hidden) closeModal();
  });

  applyPinState();
})();
