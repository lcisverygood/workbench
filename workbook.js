/* Workbench · 工作簿 Dock
 * 无分区的数据表：顶部可拖拽标签页 + 当前标签内搜索 + 自定义纵列/行 + 行勾选排序 + 单元格复制。
 * 数据存放在 state.workbook，由 renderer.js 统一持久化。
 */
(function () {
  'use strict';

  // 新安装的工作簿完全空白：不读取任何种子数据。
  // workbook-seed.js 保留为历史备份（原 Excel「常用格式」），但不再注入 state。
  var state = null;
  var ctx = null;
  var searchQuery = '';
  var dragTabId = null;
  var dragColId = null;  // 拖拽中的列 id（表头拖拽排序）
  var dragRowId = null;
  var dragRowIds = null; // 本次拖拽涉及的行 id 集合（支持批量跨标签移动）
  var dragClientY = 0;   // 拖拽过程中鼠标的 Y 坐标（用于边缘自动滚动）
  var autoScrollRaf = null;
  var selectedRowIds = new Set();
  var copyTimer = null;
  var gapPopover = null;

  var ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l4.5 4.5L19 7"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.4" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="2.4" fill="currentColor" stroke="none"/></svg>',
    expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L2.5 20h19z"/><path d="M12 9v5M12 17.2v.1"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6l-1 6 4 3v2H6v-2l4-3z"/><path d="M12 14v7"/></svg>',
    import: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 11l4 4 4-4"/><path d="M4 17v3h16v-3"/></svg>',
    export: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M8 8l4-4 4 4"/><path d="M4 17v3h16v-3"/></svg>'
  };

  function newId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function escapeText(value) {
    return String(value == null ? '' : value);
  }

  /* 行高 → 单元格可显示行数：基准 96px 显示 3 行，每多约 19px 多显示一行 */
  function linesForHeight(extra) {
    var e = (typeof extra === 'number') ? extra : 0;
    return Math.max(1, Math.min(60, 3 + Math.round(e / 19)));
  }

  /* 中国北京时间 mm/dd/yy */
  function todayCN() {
    try {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Shanghai',
        month: '2-digit', day: '2-digit', year: '2-digit'
      }).format(new Date());
    } catch (error) {
      return '01/01/26';
    }
  }

  function buildSeed() {
    // 全新安装只创建一个空标签页：无列、无行。
    // 使用者点「添加纵列」后开始录入；不再预置任何历史数据。
    var tab = {
      id: newId('wb-tab'),
      name: '工作表1',
      columns: [],
      rows: []
    };
    return {
      tabs: [tab],
      activeTabId: tab.id,
      ui: { rowGap: 8, colGap: 10 }
    };
  }

  function ensureState(appState) {
    if (!appState.workbook || !Array.isArray(appState.workbook.tabs) || !appState.workbook.tabs.length) {
      appState.workbook = buildSeed();
    }
    appState.workbook.tabs.forEach(function (tab) {
      if (!Array.isArray(tab.columns)) tab.columns = [];
      if (!Array.isArray(tab.rows)) tab.rows = [];
      tab.rows.forEach(function (row) {
        if (!row.cells || typeof row.cells !== 'object') row.cells = {};
      });
    });
    if (!appState.workbook.ui || typeof appState.workbook.ui !== 'object') {
      appState.workbook.ui = { rowGap: 8, colGap: 10 };
    }
    if (typeof appState.workbook.ui.rowGap !== 'number') appState.workbook.ui.rowGap = 8;
    if (typeof appState.workbook.ui.colGap !== 'number') appState.workbook.ui.colGap = 10;
    if (!getTab(appState.workbook, appState.workbook.activeTabId)) {
      appState.workbook.activeTabId = appState.workbook.tabs[0].id;
    }
  }

  function getTab(wb, id) {
    if (!wb || !Array.isArray(wb.tabs)) return null;
    for (var i = 0; i < wb.tabs.length; i++) {
      if (wb.tabs[i].id === id) return wb.tabs[i];
    }
    return null;
  }

  function activeTab() {
    return getTab(state.workbook, state.workbook.activeTabId) || state.workbook.tabs[0];
  }

  /* 自动识别日期列：内容命中 mm/dd/yy Echo 优先；否则按列标题兜底（方便空的新标签页） */
  function detectDateColumn(tab) {
    var best = null;
    var bestScore = 0;
    tab.columns.forEach(function (col) {
      var score = 0;
      tab.rows.forEach(function (row) {
        var value = escapeText(row.cells[col.id]);
        if (/^\s*\d{1,2}\/\d{1,2}\/\d{2,4}\s+Echo/i.test(value)) score++;
        else if (/^\s*\d{1,2}\/\d{1,2}\/\d{2,4}/.test(value)) score += 0.4;
      });
      if (score > bestScore) { bestScore = score; best = col; }
    });
    if (bestScore >= 1) return best;
    // 兜底：标题含「日期 / Echo / date」的列（新标签页尚无数据时也能识别）
    var byTitle = tab.columns.find(function (col) {
      return /日期|echo|date/i.test(String(col.title || ''));
    });
    return byTitle || null;
  }

  function replaceDate(value, today) {
    var text = escapeText(value);
    var match = text.match(/^\s*\d{1,2}\/\d{1,2}\/\d{2,4}/);
    if (match) return text.replace(/^\s*\d{1,2}\/\d{1,2}\/\d{2,4}/, today);
    return text ? (today + ' ' + text) : today;
  }

  /* 每天首次渲染时，把识别出的日期列自动更新为今天 */
  function autoUpdateDates() {
    var today = todayCN();
    var changed = false;
    state.workbook.tabs.forEach(function (tab) {
      if (tab.lastAutoDate === today) return;
      var col = detectDateColumn(tab);
      if (col) {
        tab.rows.forEach(function (row) {
          var value = escapeText(row.cells[col.id]);
          if (value) row.cells[col.id] = replaceDate(value, today);
        });
        changed = true;
      }
      tab.lastAutoDate = today;
    });
    if (changed) persist();
  }

  function rowText(row) {
    var tab = activeTab();
    return tab.columns.map(function (col) {
      return escapeText(row.cells[col.id]).replace(/\s+/g, ' ').trim();
    }).join(' ');
  }

  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (error) { /* noop */ }
      document.body.removeChild(ta);
      done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  function iconButton(className, svg, title, handler) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wb-icon-btn ' + className;
    btn.title = title;
    btn.innerHTML = svg;
    btn.addEventListener('click', function (event) {
      event.stopPropagation();
      handler(event);
    });
    return btn;
  }

  /* 自定义确认弹窗（替代原生 confirm） */
  function confirmAction(title, message, onYes, okLabel) {
    var backdrop = document.createElement('div');
    backdrop.className = 'wb-prompt-backdrop';
    var box = document.createElement('div');
    box.className = 'wb-confirm';
    box.innerHTML =
      '<div class="wb-confirm-icon">' + ICON.alert + '</div>' +
      '<div class="wb-confirm-title"></div>' +
      '<div class="wb-confirm-message"></div>' +
      '<div class="wb-prompt-actions">' +
      '<button type="button" class="wb-btn wb-btn-ghost wb-confirm-cancel">取消</button>' +
      '<button type="button" class="wb-btn wb-btn-danger wb-confirm-ok"></button>' +
      '</div>';
    backdrop.appendChild(box);
    document.body.appendChild(backdrop);
    box.querySelector('.wb-confirm-title').textContent = title;
    box.querySelector('.wb-confirm-message').textContent = message;
    box.querySelector('.wb-confirm-ok').textContent = okLabel || '确定删除';
    var finished = false;
    function close() {
      if (finished) return;
      finished = true;
      document.removeEventListener('keydown', onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    }
    function onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
    }
    document.addEventListener('keydown', onKey, true);
    box.querySelector('.wb-confirm-cancel').addEventListener('click', close);
    box.querySelector('.wb-confirm-ok').addEventListener('click', function () {
      close();
      onYes();
    });
    backdrop.addEventListener('mousedown', function (event) {
      if (event.target === backdrop) close();
    });
    setTimeout(function () { box.querySelector('.wb-confirm-ok').focus(); }, 0);
  }

  function promptInput(title, defaultValue, onOk, multiline) {
    var backdrop = document.createElement('div');
    backdrop.className = 'wb-prompt-backdrop';
    var box = document.createElement('div');
    box.className = 'wb-prompt';
    var field = multiline
      ? '<textarea class="wb-prompt-input wb-prompt-textarea" spellcheck="false"></textarea>'
      : '<input class="wb-prompt-input" type="text" autocomplete="off" spellcheck="false">';
    box.innerHTML =
      '<div class="wb-prompt-title"></div>' + field +
      '<div class="wb-prompt-actions">' +
      '<button type="button" class="wb-btn wb-btn-ghost wb-prompt-cancel">取消</button>' +
      '<button type="button" class="wb-btn wb-btn-primary wb-prompt-ok">保存</button>' +
      '</div>';
    backdrop.appendChild(box);
    document.body.appendChild(backdrop);
    box.querySelector('.wb-prompt-title').textContent = title;
    var input = box.querySelector('.wb-prompt-input');
    input.value = defaultValue || '';
    var finished = false;
    function close() {
      if (finished) return;
      finished = true;
      document.removeEventListener('keydown', onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    }
    function submit() {
      var value = input.value.trim();
      if (!value) { input.focus(); return; }
      close();
      onOk(value);
    }
    function onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      else if (!multiline && event.key === 'Enter') { event.preventDefault(); submit(); }
      else if (multiline && (event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); submit(); }
    }
    document.addEventListener('keydown', onKey, true);
    box.querySelector('.wb-prompt-cancel').addEventListener('click', close);
    box.querySelector('.wb-prompt-ok').addEventListener('click', submit);
    backdrop.addEventListener('mousedown', function (event) {
      if (event.target === backdrop) close();
    });
    setTimeout(function () { input.focus(); input.select(); }, 0);
  }

  /* 选择要钉到桌面的列：默认全选，可只勾选部分列（不同标签页可钉不同的列） */
  function pickColumnsForPin(columns, onOk) {
    var backdrop = document.createElement('div');
    backdrop.className = 'wb-prompt-backdrop';
    var box = document.createElement('div');
    box.className = 'wb-colpick';
    box.innerHTML =
      '<div class="wb-colpick-title">选择要钉的列</div>' +
      '<div class="wb-colpick-hint">勾选需要钉到桌面的列（不同标签页可钉不同的列）</div>' +
      '<div class="wb-colpick-tools">' +
      '<button type="button" class="wb-colpick-all">全选</button>' +
      '<button type="button" class="wb-colpick-none">全不选</button>' +
      '</div>' +
      '<div class="wb-colpick-list"></div>' +
      '<div class="wb-prompt-actions">' +
      '<button type="button" class="wb-btn wb-btn-ghost wb-colpick-cancel">取消</button>' +
      '<button type="button" class="wb-btn wb-btn-primary wb-colpick-ok">钉选</button>' +
      '</div>';
    backdrop.appendChild(box);
    document.body.appendChild(backdrop);

    var list = box.querySelector('.wb-colpick-list');
    var checked = new Set();
    columns.forEach(function (col, index) {
      checked.add(col.id); // 默认全选
      var item = document.createElement('label');
      item.className = 'wb-colpick-item';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = true;
      cb.dataset.colId = col.id;
      cb.addEventListener('change', function () {
        if (cb.checked) checked.add(col.id); else checked.delete(col.id);
        updateOk();
      });
      var span = document.createElement('span');
      span.className = 'wb-colpick-name';
      span.textContent = col.title || ('第 ' + (index + 1) + ' 列');
      item.appendChild(cb);
      item.appendChild(span);
      list.appendChild(item);
    });

    var okBtn = box.querySelector('.wb-colpick-ok');
    var finished = false;
    function updateOk() {
      okBtn.disabled = checked.size === 0;
      okBtn.textContent = '钉选 (' + checked.size + ' 列)';
    }
    updateOk();

    function close() {
      if (finished) return;
      finished = true;
      document.removeEventListener('keydown', onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    }
    function submit() {
      if (!checked.size) { toast('至少勾选一列'); return; }
      var chosen = columns.filter(function (col) { return checked.has(col.id); });
      close();
      onOk(chosen);
    }
    function onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      else if (event.key === 'Enter') { event.preventDefault(); submit(); }
    }

    box.querySelector('.wb-colpick-all').addEventListener('click', function () {
      checked.clear();
      list.querySelectorAll('input[type=checkbox]').forEach(function (cb) { cb.checked = true; checked.add(cb.dataset.colId); });
      updateOk();
    });
    box.querySelector('.wb-colpick-none').addEventListener('click', function () {
      checked.clear();
      list.querySelectorAll('input[type=checkbox]').forEach(function (cb) { cb.checked = false; });
      updateOk();
    });
    box.querySelector('.wb-colpick-cancel').addEventListener('click', close);
    okBtn.addEventListener('click', submit);
    backdrop.addEventListener('mousedown', function (event) {
      if (event.target === backdrop) close();
    });
    document.addEventListener('keydown', onKey, true);
    setTimeout(function () { var first = list.querySelector('input'); if (first) first.focus(); }, 0);
  }

  /* 把一批行从当前标签页移动到目标标签页（按列标题匹配单元格） */
  function moveRowsToTab(rowIds, targetTab) {
    var sourceTab = activeTab();
    if (!sourceTab || sourceTab.id === targetTab.id) return;
    var idSet = new Set(rowIds);
    var movedRows = sourceTab.rows.filter(function (r) { return idSet.has(r.id); });
    if (!movedRows.length) return;
    // 从源标签移除
    sourceTab.rows = sourceTab.rows.filter(function (r) { return !idSet.has(r.id); });
    // 逐行按标题映射到目标列
    movedRows.forEach(function (moved) {
      var valueByTitle = {};
      sourceTab.columns.forEach(function (col) {
        valueByTitle[col.title] = escapeText(moved.cells[col.id]);
      });
      var cells = {};
      targetTab.columns.forEach(function (col) {
        cells[col.id] = (valueByTitle[col.title] != null ? valueByTitle[col.title] : '');
      });
      targetTab.rows.push({ id: moved.id, cells: cells });
    });
    state.workbook.activeTabId = targetTab.id;
    searchQuery = '';
    selectedRowIds.clear();
    persist();
    rerender();
    toast('已移动 ' + movedRows.length + ' 行到「' + targetTab.name + '」');
  }

  function rerender() {
    if (!ctx || typeof ctx.render !== 'function') return;
    // 重绘会重建整个 DOM，先记住表格滚动位置，渲染后恢复，避免拖完行跳回顶部
    var oldWrap = document.querySelector('.wb-view .wb-table-wrap');
    var scrollTop = oldWrap ? oldWrap.scrollTop : 0;
    var scrollLeft = oldWrap ? oldWrap.scrollLeft : 0;
    ctx.render();
    var newWrap = document.querySelector('.wb-view .wb-table-wrap');
    if (newWrap) {
      newWrap.scrollTop = scrollTop;
      newWrap.scrollLeft = scrollLeft;
    }
  }

  /* 拖拽时靠近表格上下边缘自动滚动（HTML5 DnD 期间滚轮事件被浏览器吞掉，必须手动滚） */
  function stopAutoScroll() {
    if (autoScrollRaf) {
      cancelAnimationFrame(autoScrollRaf);
      autoScrollRaf = null;
    }
  }
  function startAutoScroll(wrap) {
    if (autoScrollRaf) return;
    var edge = 70;
    var maxSpeed = 22;
    function step() {
      if (!dragRowId || !wrap || !wrap.isConnected) { stopAutoScroll(); return; }
      var rect = wrap.getBoundingClientRect();
      var speed = 0;
      if (dragClientY < rect.top + edge) {
        speed = -Math.min(maxSpeed, Math.max(2, (rect.top + edge - dragClientY) / 3));
      } else if (dragClientY > rect.bottom - edge) {
        speed = Math.min(maxSpeed, Math.max(2, (dragClientY - (rect.bottom - edge)) / 3));
      }
      if (speed !== 0) wrap.scrollTop += speed;
      autoScrollRaf = requestAnimationFrame(step);
    }
    autoScrollRaf = requestAnimationFrame(step);
  }

  function persist() {
    if (ctx && typeof ctx.save === 'function') ctx.save();
  }

  function toast(message) {
    if (ctx && typeof ctx.toast === 'function') ctx.toast(message);
  }

  /* 复制成功提示：右上角堆叠的方框 + 描边倒计时；新的在最上，旧的被往下顶 */
  function showCopyIndicator() {
    var stack = document.querySelector('.wb-copy-stack');
    if (!stack) return;
    var box = document.createElement('div');
    box.className = 'wb-copy-indicator';
    box.innerHTML =
      '<svg viewBox="0 0 132 34" preserveAspectRatio="none">' +
      '<rect class="wb-copy-frame" x="1" y="1" width="130" height="32" rx="8"/>' +
      '<rect class="wb-copy-progress" x="1" y="1" width="130" height="32" rx="8" pathLength="100"/>' +
      '</svg>' +
      '<span class="wb-copy-indicator-text">已复制</span>';
    // 新的插到最前（顶部），旧的自然被往下顶
    stack.insertBefore(box, stack.firstChild);
    void box.offsetWidth; // 触发进场动画
    box.classList.add('running');
    // 最多同时保留 5 个，超出的立即清掉最旧的
    while (stack.children.length > 5) stack.removeChild(stack.lastChild);

    // 倒计时结束后播放退场动画，动画结束再移除节点
    copyTimer = setTimeout(function () {
      box.classList.remove('running');
      box.classList.add('leaving');
      setTimeout(function () {
        if (box.parentNode) box.parentNode.removeChild(box);
      }, 300);
    }, 1200);
  }

  /* ---------- 标签页 ---------- */

  function renderTabs(wrapper) {
    var tabsBar = document.createElement('div');
    tabsBar.className = 'wb-tabs';
    state.workbook.tabs.forEach(function (tab) {
      var el = document.createElement('div');
      el.className = 'wb-tab' + (tab.id === state.workbook.activeTabId ? ' active' : '');
      el.draggable = true;
      el.dataset.tabId = tab.id;
      var label = document.createElement('span');
      label.className = 'wb-tab-label';
      label.textContent = tab.name;
      var count = document.createElement('span');
      count.className = 'wb-tab-count';
      count.textContent = '(' + tab.rows.length + ')';
      el.appendChild(label);
      el.appendChild(count);
      el.appendChild(iconButton('wb-tab-close', ICON.close, '删除标签页', function () {
        confirmAction('删除标签页', '确定删除「' + tab.name + '」吗？其中数据也会一并删除。', function () {
          if (state.workbook.tabs.length <= 1) { toast('至少保留一个标签页'); return; }
          var idx = state.workbook.tabs.indexOf(tab);
          state.workbook.tabs.splice(idx, 1);
          if (state.workbook.activeTabId === tab.id) {
            state.workbook.activeTabId = state.workbook.tabs[Math.max(0, idx - 1)].id;
          }
          searchQuery = '';
          selectedRowIds.clear();
          persist();
          rerender();
        });
      }));
      label.addEventListener('dblclick', function (event) {
        event.stopPropagation();
        promptInput('重命名标签页', tab.name, function (value) {
          tab.name = value;
          persist();
          rerender();
        });
      });
      el.addEventListener('click', function () {
        if (state.workbook.activeTabId === tab.id) return;
        state.workbook.activeTabId = tab.id;
        searchQuery = '';
        selectedRowIds.clear();
        persist();
        rerender();
      });
      el.addEventListener('dragstart', function (event) {
        dragTabId = tab.id;
        el.classList.add('dragging');
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          try { event.dataTransfer.setData('text/plain', tab.id); } catch (error) { /* noop */ }
        }
      });
      el.addEventListener('dragend', function () {
        dragTabId = null;
        el.classList.remove('dragging');
        document.querySelectorAll('.wb-tab').forEach(function (node) { node.classList.remove('drag-over'); });
      });
      el.addEventListener('dragover', function (event) {
        // 标签排序 或 行跨标签移动（含批量），都允许 drop
        if (dragTabId === tab.id) return;
        if (!dragTabId && !dragRowId) return;
        event.preventDefault();
        el.classList.add('drag-over');
      });
      el.addEventListener('dragleave', function () { el.classList.remove('drag-over'); });
      el.addEventListener('drop', function (event) {
        event.preventDefault();
        el.classList.remove('drag-over');
        // 情况一：拖的是「行」（单选或批量勾选）→ 移动到本标签页
        if (dragRowId) {
          var ids = (dragRowIds && dragRowIds.length) ? dragRowIds : [dragRowId];
          moveRowsToTab(ids, tab);
          dragRowId = null;
          dragRowIds = null;
          return;
        }
        // 情况二：拖的是「标签页」→ 排序
        if (!dragTabId || dragTabId === tab.id) return;
        var from = state.workbook.tabs.findIndex(function (t) { return t.id === dragTabId; });
        var to = state.workbook.tabs.indexOf(tab);
        if (from < 0 || to < 0) return;
        var moved = state.workbook.tabs.splice(from, 1)[0];
        state.workbook.tabs.splice(to, 0, moved);
        persist();
        rerender();
      });
      tabsBar.appendChild(el);
    });
    var addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'wb-tab-add';
    addBtn.title = '新建标签页';
    addBtn.innerHTML = ICON.plus;
    addBtn.addEventListener('click', function () {
      promptInput('新建标签页名称', '新标签', function (value) {
        var tab = { id: newId('wb-tab'), name: value, columns: [], rows: [] };
        var first = activeTab();
        tab.columns = first.columns.map(function (col) {
          return { id: newId('wb-col'), title: col.title };
        });
        // 每个新标签都保证有「日期 / Echo」列，作为默认日期列
        var hasDate = tab.columns.some(function (col) { return /日期|echo|date/i.test(String(col.title || '')); });
        if (!hasDate) {
          tab.columns.unshift({ id: newId('wb-col'), title: '日期 / Echo' });
        }
        var empty = {};
        tab.columns.forEach(function (col) { empty[col.id] = ''; });
        tab.rows.push({ id: newId('wb-row'), cells: empty });
        state.workbook.tabs.push(tab);
        state.workbook.activeTabId = tab.id;
        searchQuery = '';
        selectedRowIds.clear();
        persist();
        rerender();
      });
    });
    tabsBar.appendChild(addBtn);

    wrapper.appendChild(tabsBar);

    // 复制成功提示堆叠容器（图3红框位置：视图右上角），每次复制动态生成一个提示框
    var stack = document.createElement('div');
    stack.className = 'wb-copy-stack';
    wrapper.appendChild(stack);
  }

  /* ---------- 间距设置弹层 ---------- */

  function closeGapPopover() {
    if (gapPopover && gapPopover.parentNode) gapPopover.parentNode.removeChild(gapPopover);
    gapPopover = null;
  }

  function openGapPopover(anchor) {
    closeGapPopover();
    var pop = document.createElement('div');
    pop.className = 'wb-gap-popover';
    pop.innerHTML =
      '<div class="wb-gap-title">间距设置</div>' +
      '<label class="wb-gap-row"><span>行间距</span><input type="range" class="wb-gap-range" data-gap="rowGap" min="2" max="20" step="1"></label>' +
      '<label class="wb-gap-row"><span>列间距</span><input type="range" class="wb-gap-range" data-gap="colGap" min="2" max="24" step="1"></label>' +
      '<div class="wb-gap-hint">数值越大间距越宽，所有行保持一致</div>';
    document.body.appendChild(pop);
    gapPopover = pop;
    var rect = anchor.getBoundingClientRect();
    pop.style.top = Math.min(rect.bottom + 6, window.innerHeight - 160) + 'px';
    pop.style.left = Math.min(rect.left, window.innerWidth - 250) + 'px';

    var ui = state.workbook.ui;
    pop.querySelectorAll('.wb-gap-range').forEach(function (range) {
      var key = range.getAttribute('data-gap');
      range.value = ui[key];
      var out = range.parentNode.querySelector('.wb-gap-value');
      if (!out) {
        out = document.createElement('em');
        out.className = 'wb-gap-value';
        range.parentNode.appendChild(out);
      }
      out.textContent = ui[key] + 'px';
      range.addEventListener('input', function () {
        var value = Number(range.value);
        ui[key] = value;
        out.textContent = value + 'px';
        document.querySelector('.wb-view').style.setProperty('--wb-' + (key === 'rowGap' ? 'row' : 'col') + '-gap', value + 'px');
        persist();
      });
    });
  }

  /* ---------- 工具栏 ---------- */

  function renderToolbar(wrapper) {
    var bar = document.createElement('div');
    bar.className = 'wb-toolbar';

    var search = document.createElement('div');
    search.className = 'wb-search';
    search.innerHTML = ICON.search;
    var input = document.createElement('input');
    input.type = 'search';
    input.className = 'wb-search-input';
    input.placeholder = '搜索当前标签页数据…';
    input.value = searchQuery;
    input.addEventListener('input', function () {
      searchQuery = input.value.trim().toLowerCase();
      applyFilter();
    });
    search.appendChild(input);
    bar.appendChild(search);

    var addCol = document.createElement('button');
    addCol.type = 'button';
    addCol.className = 'wb-btn wb-btn-primary';
    addCol.innerHTML = ICON.plus + '<span>添加纵列</span>';
    addCol.addEventListener('click', function () {
      promptInput('新纵列标题', '新列', function (value) {
        var tab = activeTab();
        var col = { id: newId('wb-col'), title: value };
        tab.columns.push(col);
        tab.rows.forEach(function (row) { row.cells[col.id] = ''; });
        persist();
        rerender();
      });
    });
    bar.appendChild(addCol);

    var addRow = document.createElement('button');
    addRow.type = 'button';
    addRow.className = 'wb-btn';
    addRow.innerHTML = ICON.plus + '<span>添加行</span>';
    addRow.addEventListener('click', function () {
      var tab = activeTab();
      var cells = {};
      tab.columns.forEach(function (col) { cells[col.id] = ''; });
      tab.rows.push({ id: newId('wb-row'), cells: cells });
      searchQuery = '';
      selectedRowIds.clear();
      persist();
      rerender();
    });
    bar.appendChild(addRow);

    var importBtn = document.createElement('button');
    importBtn.type = 'button';
    importBtn.className = 'wb-btn wb-import-btn';
    importBtn.innerHTML = ICON.import + '<span>导入</span>';
    importBtn.title = '从 .xlsx 文件导入（标题行需与当前标签列完全一致）';
    importBtn.addEventListener('click', function () { importFromXlsx(); });
    bar.appendChild(importBtn);

    var exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'wb-btn wb-export-btn';
    exportBtn.innerHTML = ICON.export + '<span>导出</span>';
    exportBtn.title = '把当前标签页导出为 .xlsx 保存到桌面';
    exportBtn.addEventListener('click', function () { exportToXlsx(); });
    bar.appendChild(exportBtn);

    var bulkDelete = document.createElement('button');
    bulkDelete.type = 'button';
    bulkDelete.className = 'wb-btn wb-btn-danger wb-bulk-delete';
    bulkDelete.innerHTML = ICON.trash + '<span>删除选中</span>';
    bulkDelete.title = '删除所有勾选的行';
    bulkDelete.hidden = true;
    bulkDelete.addEventListener('click', function () {
      var count = selectedRowIds.size;
      if (!count) return;
      confirmAction('批量删除行', '确定删除选中的 ' + count + ' 行吗？此操作不可撤销。', function () {
        var tab = activeTab();
        tab.rows = tab.rows.filter(function (row) { return !selectedRowIds.has(row.id); });
        selectedRowIds.clear();
        persist();
        rerender();
        toast('已删除 ' + count + ' 行');
      });
    });
    bar.appendChild(bulkDelete);

    var pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = 'wb-btn wb-pin-btn';
    pinBtn.innerHTML = ICON.pin + '<span>钉桌面</span>';
    pinBtn.title = '把勾选的行钉到桌面，可拖动位置的只读快照';
    pinBtn.hidden = true;
    pinBtn.addEventListener('click', function () {
      pinSelectedRows();
    });
    bar.appendChild(pinBtn);

    var dateBtn = document.createElement('button');
    dateBtn.type = 'button';
    dateBtn.className = 'wb-btn';
    dateBtn.innerHTML = ICON.calendar + '<span>日期改为今天</span>';
    dateBtn.title = '把识别到的日期列统一改成今天（中国时间）';
    dateBtn.addEventListener('click', function () {
      var tab = activeTab();
      var col = detectDateColumn(tab);
      if (!col) { toast('没有找到日期列（可添加名为「日期 / Echo」的纵列）'); return; }
      var today = todayCN();
      tab.rows.forEach(function (row) {
        row.cells[col.id] = replaceDate(row.cells[col.id], today);
      });
      persist();
      rerender();
      toast('已把「' + col.title + '」列日期改为今天（' + today + '）');
    });
    bar.appendChild(dateBtn);

    var gapBtn = document.createElement('button');
    gapBtn.type = 'button';
    gapBtn.className = 'wb-icon-btn wb-tool-icon';
    gapBtn.title = '间距设置';
    gapBtn.innerHTML = ICON.settings;
    gapBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      if (gapPopover) { closeGapPopover(); return; }
      openGapPopover(gapBtn);
    });
    bar.appendChild(gapBtn);

    wrapper.appendChild(bar);
  }

  /* ---------- 表格 ---------- */

  function applyFilter() {
    var wrap = document.querySelector('.wb-view .wb-table-wrap');
    if (!wrap) return;
    var visible = 0;
    wrap.querySelectorAll('tbody tr[data-row-id]').forEach(function (tr) {
      var hit = !searchQuery || String(tr.getAttribute('data-search') || '').toLowerCase().indexOf(searchQuery) >= 0;
      tr.hidden = !hit;
      if (hit) visible++;
    });
    var tip = wrap.querySelector('.wb-filter-tip');
    if (tip) {
      tip.textContent = searchQuery ? ('找到 ' + visible + ' 条记录') : '';
      tip.hidden = !searchQuery;
    }
  }

  function renderTable(wrapper) {
    var tab = activeTab();
    var dateCol = detectDateColumn(tab);

    // 固定列宽：同时把 th/td 的 width/min/max 锁到同一值，保证列不随内容伸缩
    function setCellWidth(node, width) {
      node.classList.add('wb-col-fixed');
      node.style.width = width + 'px';
      node.style.minWidth = width + 'px';
      node.style.maxWidth = width + 'px';
    }

    var wrap = document.createElement('div');
    wrap.className = 'wb-table-wrap';

    var tip = document.createElement('div');
    tip.className = 'wb-filter-tip';
    tip.hidden = true;
    wrap.appendChild(tip);

    var table = document.createElement('table');
    table.className = 'wb-table';

    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');

    // 第一列：行勾选列（全选）
    var checkTh = document.createElement('th');
    checkTh.className = 'wb-check-col';
    var allCheck = document.createElement('button');
    allCheck.type = 'button';
    allCheck.className = 'wb-checkbox';
    allCheck.title = '全选/取消全选';
    allCheck.innerHTML = ICON.check;
    allCheck.addEventListener('click', function () {
      var visibleRows = tab.rows.filter(function (row) {
        return !searchQuery || rowText(row).toLowerCase().indexOf(searchQuery) >= 0;
      });
      var allSelected = visibleRows.length > 0 && visibleRows.every(function (row) { return selectedRowIds.has(row.id); });
      visibleRows.forEach(function (row) {
        if (allSelected) selectedRowIds.delete(row.id);
        else selectedRowIds.add(row.id);
      });
      updateRowSelection();
    });
    checkTh.appendChild(allCheck);
    headRow.appendChild(checkTh);

    tab.columns.forEach(function (col) {
      var th = document.createElement('th');
      th.dataset.colId = col.id;
      th.draggable = true;
      if (typeof col.fixedWidth === 'number' && col.fixedWidth > 0) setCellWidth(th, col.fixedWidth);
      // 整列拖拽排序：按住表头标题区拖动即可调整列顺序（避开按钮/手柄区域）
      th.addEventListener('dragstart', function (event) {
        if (dragRowId || dragTabId) { event.preventDefault(); return; }
        dragColId = col.id;
        th.classList.add('dragging');
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          try { event.dataTransfer.setData('text/plain', col.id); } catch (error) { /* noop */ }
        }
      });
      th.addEventListener('dragend', function () {
        dragColId = null;
        th.classList.remove('dragging');
        document.querySelectorAll('.wb-table th').forEach(function (node) { node.classList.remove('drag-over'); });
      });
      th.addEventListener('dragover', function (event) {
        if (!dragColId || dragColId === col.id) return;
        event.preventDefault();
        th.classList.add('drag-over');
      });
      th.addEventListener('dragleave', function () { th.classList.remove('drag-over'); });
      th.addEventListener('drop', function (event) {
        event.preventDefault();
        th.classList.remove('drag-over');
        if (!dragColId || dragColId === col.id) return;
        var from = tab.columns.findIndex(function (c) { return c.id === dragColId; });
        var to = tab.columns.indexOf(col);
        if (from < 0 || to < 0) return;
        var moved = tab.columns.splice(from, 1)[0];
        tab.columns.splice(to, 0, moved);
        persist();
        rerender();
      });
      var titleSpan = document.createElement('span');
      titleSpan.className = 'wb-col-title';
      titleSpan.textContent = col.title;
      titleSpan.title = '双击重命名 · 拖动可调整列顺序';
      titleSpan.addEventListener('dblclick', function (event) {
        event.stopPropagation();
        promptInput('重命名纵列', col.title, function (value) {
          col.title = value;
          persist();
          rerender();
        });
      });
      th.appendChild(titleSpan);
      th.appendChild(iconButton('wb-col-rename', ICON.edit, '重命名纵列', function () {
        promptInput('重命名纵列', col.title, function (value) {
          col.title = value;
          persist();
          rerender();
        });
      }));
      th.appendChild(iconButton('wb-col-delete', ICON.close, '删除纵列', function () {
        confirmAction('删除纵列', '确定删除「' + col.title + '」吗？该列所有数据会一并删除。', function () {
          tab.columns.splice(tab.columns.indexOf(col), 1);
          tab.rows.forEach(function (row) { delete row.cells[col.id]; });
          persist();
          rerender();
        });
      }));
      if (dateCol && col.id === dateCol.id) {
        var badge = document.createElement('span');
        badge.className = 'wb-col-badge';
        badge.textContent = '日期';
        th.appendChild(badge);
      }
      // 列宽拖拽手柄：贴在本列右边缘，左右拖动调整该列宽度
      var colResizer = document.createElement('div');
      colResizer.className = 'wb-col-resizer';
      colResizer.title = '左右拖动调整本列宽度';
      colResizer.addEventListener('mousedown', function (event) {
        event.preventDefault();
        event.stopPropagation();
        th.draggable = false; // 拖列宽时禁用整列拖拽，避免冲突
        document.body.classList.add('wb-col-resizing');
        var startX = event.clientX;
        var startWidth = th.getBoundingClientRect().width;
        var nodes = Array.prototype.slice.call(document.querySelectorAll('.wb-table [data-col-id="' + col.id + '"]'));
        function paint(w) {
          w = Math.max(90, Math.min(720, Math.round(w)));
          nodes.forEach(function (node) { setCellWidth(node, w); });
        }
        function onMove(e) { paint(startWidth + (e.clientX - startX)); }
        function onUp(e) {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          document.body.classList.remove('wb-col-resizing');
          th.draggable = true;
          var w = Math.max(90, Math.min(720, Math.round(startWidth + (e.clientX - startX))));
          col.fixedWidth = w;
          persist();
        }
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
      th.appendChild(colResizer);
      headRow.appendChild(th);
    });
    var actionTh = document.createElement('th');
    actionTh.className = 'wb-action-col';
    headRow.appendChild(actionTh);
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');
    tab.rows.forEach(function (row) {
      var tr = document.createElement('tr');
      tr.dataset.rowId = row.id;
      tr.setAttribute('data-search', rowText(row));
      if (selectedRowIds.has(row.id)) tr.classList.add('selected');
      tr.style.setProperty('--wb-lines', linesForHeight(row.heightExtra));
      if (typeof row.heightExtra === 'number' && row.heightExtra !== 0) {
        tr.style.height = (96 + row.heightExtra) + 'px';
      }

      // 行勾选 + 拖拽手柄
      var checkTd = document.createElement('td');
      checkTd.className = 'wb-check-col';
      checkTd.draggable = true;
      // 行高拖拽手柄：位于本行底部（用户截图红框位置），上下拖动调整该行高度
      var resizer = document.createElement('div');
      resizer.className = 'wb-row-resizer';
      resizer.title = '上下拖动调整本行高度';
      resizer.addEventListener('mousedown', function (event) {
        event.preventDefault();
        event.stopPropagation();
        checkTd.draggable = false; // 避免拖手柄时触发整行 HTML5 拖拽
        var startY = event.clientY;
        var startExtra = (typeof row.heightExtra === 'number') ? row.heightExtra : 0;
        tr.style.height = (96 + startExtra) + 'px';
        function onMove(e) {
          var delta = e.clientY - startY;
          var extra = Math.max(-50, Math.min(400, startExtra + delta));
          tr.style.height = (96 + extra) + 'px';
          tr.style.setProperty('--wb-lines', linesForHeight(extra));
        }
        function onUp(e) {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          checkTd.draggable = true;
          var delta = e.clientY - startY;
          var extra = Math.max(-50, Math.min(400, startExtra + delta));
          row.heightExtra = extra;
          if (extra === 0) delete row.heightExtra;
          persist();
        }
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
      checkTd.appendChild(resizer);
      var check = document.createElement('button');
      check.type = 'button';
      check.className = 'wb-checkbox' + (selectedRowIds.has(row.id) ? ' checked' : '');
      check.innerHTML = ICON.check;
      check.title = '选中整行 · 拖动可排序';
      check.addEventListener('click', function (event) {
        event.stopPropagation();
        if (selectedRowIds.has(row.id)) selectedRowIds.delete(row.id);
        else selectedRowIds.add(row.id);
        check.classList.toggle('checked', selectedRowIds.has(row.id));
        tr.classList.toggle('selected', selectedRowIds.has(row.id));
        updateBulkDelete();
      });
      checkTd.appendChild(check);
      checkTd.addEventListener('dragstart', function (event) {
        dragRowId = row.id;
        dragClientY = event.clientY || 0;
        // 若拖的是已选中行且选中多于 1 行，则整组一起拖（批量跨标签移动）
        if (selectedRowIds.has(row.id) && selectedRowIds.size > 1) {
          dragRowIds = Array.from(selectedRowIds);
        } else {
          dragRowIds = [row.id];
        }
        checkTd.classList.add('dragging');
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          try { event.dataTransfer.setData('text/plain', row.id); } catch (error) { /* noop */ }
        }
      });
      checkTd.addEventListener('dragend', function () {
        dragRowId = null;
        dragRowIds = null;
        stopAutoScroll();
        checkTd.classList.remove('dragging');
        document.querySelectorAll('.wb-table tbody tr').forEach(function (node) { node.classList.remove('drag-over'); });
        document.querySelectorAll('.wb-tab').forEach(function (node) { node.classList.remove('drag-over'); });
      });
      tr.addEventListener('dragover', function (event) {
        if (!dragRowId || dragRowId === row.id) return;
        event.preventDefault();
        tr.classList.add('drag-over');
      });
      tr.addEventListener('dragleave', function () { tr.classList.remove('drag-over'); });
      tr.addEventListener('drop', function (event) {
        event.preventDefault();
        tr.classList.remove('drag-over');
        if (!dragRowId || dragRowId === row.id) return;
        var from = tab.rows.findIndex(function (r) { return r.id === dragRowId; });
        var to = tab.rows.indexOf(row);
        if (from < 0 || to < 0) return;
        var moved = tab.rows.splice(from, 1)[0];
        tab.rows.splice(to, 0, moved);
        persist();
        rerender();
      });
      tr.appendChild(checkTd);

      tab.columns.forEach(function (col) {
        var td = document.createElement('td');
        td.dataset.colId = col.id;
        if (typeof col.fixedWidth === 'number' && col.fixedWidth > 0) setCellWidth(td, col.fixedWidth);
        var cell = document.createElement('div');
        cell.className = 'wb-cell-text';
        cell.contentEditable = 'true';
        cell.spellcheck = false;
        cell.textContent = escapeText(row.cells[col.id]);
        cell.addEventListener('blur', function () {
          var value = cell.innerText.replace(/\n$/, '');
          if (value !== row.cells[col.id]) {
            row.cells[col.id] = value;
            tr.setAttribute('data-search', rowText(row));
            persist();
            applyFilter();
          }
        });
        cell.addEventListener('keydown', function (event) {
          if (event.key === 'Escape') { cell.blur(); }
        });
        // 双击打开详情编辑（内容多时查看与编辑）
        cell.addEventListener('dblclick', function (event) {
          event.preventDefault();
          promptInput('编辑「' + col.title + '」（Ctrl/⌘ + Enter 保存）', row.cells[col.id] || '', function (value) {
            row.cells[col.id] = value;
            cell.textContent = value;
            tr.setAttribute('data-search', rowText(row));
            persist();
            applyFilter();
          }, true);
        });
        td.appendChild(cell);
        td.appendChild(iconButton('wb-cell-expand', ICON.expand, '查看/编辑完整内容', function () {
          promptInput('编辑「' + col.title + '」（Ctrl/⌘ + Enter 保存）', row.cells[col.id] || '', function (value) {
            row.cells[col.id] = value;
            cell.textContent = value;
            tr.setAttribute('data-search', rowText(row));
            persist();
            applyFilter();
          }, true);
        }));
        td.appendChild(iconButton('wb-cell-copy', ICON.copy, '复制这个值', function () {
          copyText(row.cells[col.id] || '', function () { showCopyIndicator(); });
        }));
        if (dateCol && col.id === dateCol.id) {
          td.appendChild(iconButton('wb-cell-today', ICON.calendar, '把日期改成今天', function () {
            row.cells[col.id] = replaceDate(row.cells[col.id], todayCN());
            cell.textContent = row.cells[col.id];
            tr.setAttribute('data-search', rowText(row));
            persist();
            applyFilter();
            toast('日期已改为今天');
          }));
        }
        tr.appendChild(td);
      });

      var actionTd = document.createElement('td');
      actionTd.className = 'wb-action-col';
      actionTd.appendChild(iconButton('wb-row-delete', ICON.trash, '删除这一行', function () {
        confirmAction('删除行', '确定删除这一行吗？', function () {
          var idx = tab.rows.indexOf(row);
          if (idx >= 0) tab.rows.splice(idx, 1);
          selectedRowIds.delete(row.id);
          persist();
          rerender();
        });
      }));
      tr.appendChild(actionTd);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);

    if (!tab.columns.length) {
      var empty = document.createElement('div');
      empty.className = 'wb-empty';
      empty.textContent = '还没有纵列，点右上「添加纵列」开始。';
      wrap.appendChild(empty);
    }

    wrapper.appendChild(wrap);
  }

  function updateRowSelection() {
    document.querySelectorAll('.wb-table tbody tr[data-row-id]').forEach(function (tr) {
      var selected = selectedRowIds.has(tr.getAttribute('data-row-id'));
      tr.classList.toggle('selected', selected);
      var box = tr.querySelector('.wb-checkbox');
      if (box) box.classList.toggle('checked', selected);
    });
    updateBulkDelete();
  }

  /* 把勾选的行做成只读快照，交给主进程钉到桌面 */
  function pinSelectedRows() {
    if (!ctx || typeof ctx.pinRows !== 'function') { toast('钉桌面需要在桌面应用中运行'); return; }
    var count = selectedRowIds.size;
    if (!count) { toast('请先勾选要钉住的行'); return; }
    var tab = activeTab();
    if (!tab.columns.length) { toast('当前标签页还没有纵列'); return; }
    var allColumns = tab.columns.map(function (col) {
      return { id: col.id, title: col.title };
    });
    pickColumnsForPin(allColumns, function (chosenColumns) {
      var columns = chosenColumns.map(function (col) {
        return { id: col.id, title: col.title };
      });
      var rows = tab.rows.filter(function (row) {
        return selectedRowIds.has(row.id);
      }).map(function (row) {
        var cells = {};
        columns.forEach(function (col) { cells[col.id] = escapeText(row.cells[col.id]); });
        return { id: row.id, cells: cells };
      });
      var now = Date.now();
      var payload = {
        id: 'wbpin-' + now + '-' + Math.random().toString(36).slice(2, 8),
        title: (tab.name || '工作簿') + ' · 钉选',
        columns: columns,
        rows: rows,
        pinned: true,
        width: Math.max(380, Math.min(960, 200 + columns.length * 150)),
        height: Math.max(240, Math.min(700, 130 + rows.length * 40))
      };
      ctx.pinRows(payload);
      toast('已钉到桌面 ' + rows.length + ' 行 × ' + columns.length + ' 列（可拖动标题栏移动）');
    });
  }

  /* ---------- 导入 / 导出 xlsx ---------- */

  /* 标题校验不通过时的详细提示：列出缺失/多余/顺序或名称不符，用户可据此修改后重试 */
  function showImportMismatch(tab, fileHeaders) {
    var expected = tab.columns.map(function (col) { return col.title; });
    var missing = expected.filter(function (title) { return fileHeaders.indexOf(title) < 0; });
    var extra = fileHeaders.filter(function (title) { return expected.indexOf(title) < 0; });
    var sameSet = !missing.length && !extra.length;
    var orderMismatch = sameSet && expected.some(function (title, i) { return fileHeaders[i] !== title; });

    var lines = [];
    lines.push('文件标题行（共 ' + fileHeaders.length + ' 列）：' + (fileHeaders.join(' | ') || '（空）'));
    lines.push('当前标签「' + (tab.name || '工作表') + '」标题行（共 ' + expected.length + ' 列）：' + (expected.join(' | ') || '（空）'));
    if (missing.length) lines.push('缺少这些列：' + missing.join('、'));
    if (extra.length) lines.push('多出这些列：' + extra.join('、'));
    if (orderMismatch) lines.push('列的名称一致，但顺序不一致，请按上面的顺序排列。');

    var backdrop = document.createElement('div');
    backdrop.className = 'wb-prompt-backdrop';
    var box = document.createElement('div');
    box.className = 'wb-confirm wb-import-error';
    var msgHtml = '<div class="wb-import-summary">标题行不匹配，已阻止导入。请修改 Excel 文件的第一行，使其与当前标签页的列标题完全一致后重试。</div>' +
      '<ul class="wb-import-lines">' + lines.map(function (l) {
        return '<li>' + escapeHtml(l) + '</li>';
      }).join('') + '</ul>';
    box.innerHTML =
      '<div class="wb-confirm-icon">' + ICON.alert + '</div>' +
      '<div class="wb-confirm-title">导入失败 · 标题行不匹配</div>' +
      '<div class="wb-confirm-message"></div>' +
      '<div class="wb-prompt-actions">' +
      '<button type="button" class="wb-btn wb-btn-primary wb-confirm-cancel">知道了</button>' +
      '</div>';
    backdrop.appendChild(box);
    document.body.appendChild(backdrop);
    box.querySelector('.wb-confirm-message').innerHTML = msgHtml;
    var finished = false;
    function close() {
      if (finished) return;
      finished = true;
      document.removeEventListener('keydown', onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    }
    function onKey(event) { if (event.key === 'Escape') { event.preventDefault(); close(); } }
    document.addEventListener('keydown', onKey, true);
    box.querySelector('.wb-confirm-cancel').addEventListener('click', close);
    backdrop.addEventListener('mousedown', function (event) { if (event.target === backdrop) close(); });
    box.querySelector('.wb-confirm-cancel').focus();
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* 读取一个已确定的文件路径并导入；点击选择文件与拖拽文件共用此逻辑 */
  function importXlsxFile(filePath) {
    if (!filePath) return;
    if (!ctx || typeof ctx.readXlsx !== 'function') { toast('导入需要在桌面应用中运行'); return; }
    var tab = activeTab();
    if (!tab) { toast('请先新建一个标签页'); return; }
    ctx.readXlsx(filePath).then(function (result) {
      if (!result || !result.ok) { toast((result && result.message) || '读取 Excel 失败'); return; }
      var headers = result.headers || [];
      var expected = tab.columns.map(function (col) { return col.title; });
      // 标题必须逐列、按顺序完全一致，否则阻止导入
      var match = headers.length === expected.length && expected.every(function (title, i) { return headers[i] === title; });
      if (!match) { showImportMismatch(tab, headers); return; }
      var rows = result.rows || [];
      if (!rows.length) { toast('文件里没有数据行，未导入'); return; }
      var ignored = result.ignoredColumns || 0;
      var ignoredHint = ignored ? '（已自动忽略 ' + ignored + ' 个空列）' : '';
      confirmAction('导入 Excel', '将从「' + (result.sheetName || '工作表') + '」导入 ' + rows.length + ' 行数据到标签「' + (tab.name || '工作表') + '」，追加到现有数据后面' + ignoredHint + '。确定继续吗？', function () {
        rows.forEach(function (record) {
          var cells = {};
          tab.columns.forEach(function (col, i) { cells[col.id] = escapeText(record[i]); });
          tab.rows.push({ id: newId('wb-row'), cells: cells });
        });
        persist();
        rerender();
        toast('已导入 ' + rows.length + ' 行到「' + (tab.name || '工作表') + '」' + ignoredHint);
      }, '确定导入');
    }).catch(function (error) {
      toast('导入失败：' + (error && error.message ? error.message : String(error)));
    });
  }

  function importFromXlsx() {
    if (!ctx || typeof ctx.pickXlsx !== 'function') { toast('导入需要在桌面应用中运行'); return; }
    ctx.pickXlsx().then(function (filePath) {
      importXlsxFile(filePath);
    }).catch(function (error) {
      toast('导入失败：' + (error && error.message ? error.message : String(error)));
    });
  }

  function exportToXlsx() {
    if (!ctx || typeof ctx.exportXlsx !== 'function') { toast('导出需要在桌面应用中运行'); return; }
    var tab = activeTab();
    if (!tab) { toast('没有可导出的标签页'); return; }
    var headers = tab.columns.map(function (col) { return col.title; });
    var rows = tab.rows.map(function (row) {
      return headers.map(function (_, i) { return row.cells[tab.columns[i].id] || ''; });
    });
    ctx.exportXlsx({ name: tab.name || '工作簿', headers: headers, rows: rows }).then(function (result) {
      if (!result || !result.ok) { toast((result && result.message) || '导出失败'); return; }
      toast('已导出到桌面：' + (result.filePath.split(/[\\/]/).pop()));
      if (ctx.showItemInFolder && result.filePath) {
        // 不自动弹文件夹，避免打扰；仅提示路径
      }
    }).catch(function (error) {
      toast('导出失败：' + (error && error.message ? error.message : String(error)));
    });
  }

  function updateBulkDelete(root) {
    // 渲染阶段 root 尚未挂进 DOM，用 root 作为查询范围；交互阶段 root 已挂载，退回 document
    var scope = root || document;
    var count = selectedRowIds.size;
    var btn = scope.querySelector('.wb-bulk-delete');
    if (btn) {
      btn.hidden = count === 0;
      var label = btn.querySelector('span');
      if (label) label.textContent = '删除选中' + (count ? ' (' + count + ')' : '');
    }
    var pinBtn = scope.querySelector('.wb-pin-btn');
    if (pinBtn) {
      pinBtn.hidden = count === 0;
      var pinLabel = pinBtn.querySelector('span');
      if (pinLabel) pinLabel.textContent = '钉桌面' + (count ? ' (' + count + ')' : '');
    }
    // 同步导入按钮：无标签页数据时禁用
    var importBtn = scope.querySelector('.wb-import-btn');
    if (importBtn) importBtn.disabled = !activeTab();
  }

  /* 把外部 .xlsx 文件拖进工作簿区域即可导入（与「导入」按钮共用校验逻辑）。
     只响应包含 Files 的拖拽，避免干扰标签/行/列的 move 拖拽。 */
  function attachFileDrop(root) {
    var overlay = document.createElement('div');
    overlay.className = 'wb-file-drop-overlay';
    overlay.innerHTML =
      '<div class="wb-file-drop-card">' +
        '<div class="wb-file-drop-icon">' + ICON.import + '</div>' +
        '<div class="wb-file-drop-title">松开即可导入 Excel</div>' +
        '<div class="wb-file-drop-hint">支持 .xlsx · 标题行需与当前标签的列一致</div>' +
      '</div>';
    overlay.hidden = true;
    root.appendChild(overlay);

    var depth = 0; // 处理子元素进出导致的 dragenter/dragleave 抖动
    function hasFiles(event) {
      var types = event.dataTransfer && event.dataTransfer.types;
      if (!types) return false;
      // types 是 DOMStringList（部分环境无 includes），用 indexOf 兼容
      return typeof types.indexOf === 'function' ? types.indexOf('Files') >= 0 : Array.prototype.indexOf.call(types, 'Files') >= 0;
    }
    function showOverlay() { if (!overlay.hidden) return; overlay.hidden = false; }
    function hideOverlay() { if (overlay.hidden) return; depth = 0; overlay.hidden = true; }

    root.addEventListener('dragenter', function (event) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      depth++;
      showOverlay();
    });
    root.addEventListener('dragover', function (event) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      showOverlay();
    });
    root.addEventListener('dragleave', function (event) {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) hideOverlay();
    });
    root.addEventListener('drop', function (event) {
      if (!hasFiles(event)) return;
      event.preventDefault();
      hideOverlay();
      var files = event.dataTransfer && event.dataTransfer.files;
      if (!files || !files.length) { toast('没有检测到文件'); return; }
      var file = null;
      for (var i = 0; i < files.length; i++) {
        if (/\.xlsx$/i.test(files[i].name || '')) { file = files[i]; break; }
      }
      if (!file) { toast('请拖入 .xlsx 格式的文件'); return; }
      if (!ctx || typeof ctx.getPathForFile !== 'function') { toast('拖拽导入需要在桌面应用中运行'); return; }
      var filePath = '';
      try { filePath = ctx.getPathForFile(file); } catch (error) { filePath = ''; }
      if (!filePath) { toast('无法读取拖入文件的路径，请改用「导入」按钮选择'); return; }
      importXlsxFile(filePath);
    });
  }

  function render(appState, context) {
    state = appState;
    ctx = context;
    ensureState(state);
    autoUpdateDates();
    closeGapPopover();

    var root = document.createElement('div');
    root.className = 'wb-view';
    root.style.setProperty('--wb-row-gap', state.workbook.ui.rowGap + 'px');
    root.style.setProperty('--wb-col-gap', state.workbook.ui.colGap + 'px');
    // 拖拽期间持续更新鼠标位置并启动边缘自动滚动
    root.addEventListener('dragover', function (event) {
      if (!dragRowId) return;
      dragClientY = event.clientY;
      var wrap = root.querySelector('.wb-table-wrap');
      if (wrap) startAutoScroll(wrap);
    }, true);
    attachFileDrop(root);
    renderTabs(root);
    renderToolbar(root);
    renderTable(root);
    applyFilter();
    updateBulkDelete(root);

    document.addEventListener('mousedown', onOutsideClick, true);
    return root;
  }

  function onOutsideClick(event) {
    if (gapPopover && !gapPopover.contains(event.target) && !event.target.closest('.wb-tool-icon')) {
      closeGapPopover();
    }
  }

  window.WorkbookDock = {
    ensureState: function (appState) {
      state = appState;
      ensureState(appState);
    },
    render: render
  };

  // 拖拽中滚轮通常被 DnD 吞掉，这里在捕获阶段接管，手动滚动表格容器
  document.addEventListener('wheel', function (event) {
    if (!dragRowId) return;
    var wrap = document.querySelector('.wb-view .wb-table-wrap');
    if (!wrap) return;
    event.preventDefault();
    wrap.scrollTop += event.deltaY;
  }, { passive: false, capture: true });
})();
