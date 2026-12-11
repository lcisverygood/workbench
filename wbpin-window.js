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

  const COPY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';

  let pinId = null;
  let isPinned = true;

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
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
  function showCopyIndicator() {
    if (!copyStack) return;
    var box = document.createElement('div');
    box.className = 'wbp-copy-indicator';
    box.innerHTML =
      '<svg viewBox="0 0 132 34" preserveAspectRatio="none">' +
      '<rect class="wbp-copy-frame" x="1" y="1" width="130" height="32" rx="8"/>' +
      '<rect class="wbp-copy-progress" x="1" y="1" width="130" height="32" rx="8" pathLength="100"/>' +
      '</svg>' +
      '<span class="wbp-copy-indicator-text">已复制</span>';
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
    titleEl.textContent = data.title || '工作簿钉选';
    isPinned = data.pinned !== false;
    applyPinState();

    const columns = Array.isArray(data.columns) ? data.columns : [];
    const rows = Array.isArray(data.rows) ? data.rows : [];
    countEl.textContent = rows.length ? '（' + rows.length + ' 行）' : '';

    if (!columns.length || !rows.length) {
      table.innerHTML = '';
      table.hidden = true;
      emptyEl.hidden = false;
      return;
    }
    table.hidden = false;
    emptyEl.hidden = true;

    let html = '<thead><tr>';
    columns.forEach(function (col) {
      html += '<th>' + esc(col.title) + '</th>';
    });
    html += '</tr></thead><tbody>';
    rows.forEach(function (row) {
      html += '<tr>';
      columns.forEach(function (col) {
        const value = row.cells && row.cells[col.id] != null ? row.cells[col.id] : '';
        html += '<td title="' + esc(value) + '">' +
          '<span class="wbp-cell-text">' + esc(value) + '</span>' +
          '<button type="button" class="wbp-cell-copy" title="复制这个值" data-copy="' + esc(value) + '">' + COPY_ICON + '</button>' +
          '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody>';
    table.innerHTML = html;
  }

  // 事件委托：点击单元格复制按钮
  if (table) {
    table.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('.wbp-cell-copy') : null;
      if (!btn) return;
      event.stopPropagation();
      var text = btn.getAttribute('data-copy') || '';
      copyText(text);
      showCopyIndicator();
    });
  }

  if (api) {
    api.onData(function (data) { render(data || {}); });
    api.onPinState(function (data) {
      isPinned = !!(data && data.pinned);
      applyPinState();
    });
  }

  pinBtn.addEventListener('click', function () {
    if (api && pinId) api.togglePin(pinId);
  });
  closeBtn.addEventListener('click', function () {
    if (api && pinId) api.close(pinId);
  });

  applyPinState();
})();
