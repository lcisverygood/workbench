/* Workbench · 工作簿 Dock
 * 无分区的数据表：顶部可拖拽标签页 + 当前标签内搜索 + 自定义纵列/行 + 单元格复制。
 * 数据存放在 state.workbook，由 renderer.js 统一持久化。
 */
(function () {
  'use strict';

  var SEED = window.WORKBENCH_WORKBOOK_SEED || null;
  var state = null;
  var ctx = null;
  var searchQuery = '';
  var dragTabId = null;

  var ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>'
  };

  function newId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function escapeText(value) {
    return String(value == null ? '' : value);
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
    var tab = {
      id: newId('wb-tab'),
      name: '常用格式',
      columns: [],
      rows: []
    };
    var titles = (SEED && SEED.columns) ? SEED.columns.slice() : ['日期 / Echo'];
    titles.forEach(function (title) {
      tab.columns.push({ id: newId('wb-col'), title: String(title) });
    });
    var seedRows = (SEED && SEED.rows) ? SEED.rows : [];
    seedRows.forEach(function (record) {
      var cells = {};
      tab.columns.forEach(function (col, index) {
        var value = record[col.title];
        if (value == null) value = (record['__c' + index] != null ? record['__c' + index] : '');
        cells[col.id] = escapeText(value);
      });
      tab.rows.push({ id: newId('wb-row'), cells: cells });
    });
    if (!tab.rows.length) {
      var empty = {};
      tab.columns.forEach(function (col) { empty[col.id] = ''; });
      tab.rows.push({ id: newId('wb-row'), cells: empty });
    }
    return { tabs: [tab], activeTabId: tab.id };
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

  function confirmAction(message, onYes) {
    if (window.confirm(message)) onYes();
  }

  function promptInput(title, defaultValue, onOk) {
    var backdrop = document.createElement('div');
    backdrop.className = 'wb-prompt-backdrop';
    var box = document.createElement('div');
    box.className = 'wb-prompt';
    box.innerHTML =
      '<div class="wb-prompt-title"></div>' +
      '<input class="wb-prompt-input" type="text" autocomplete="off" spellcheck="false">' +
      '<div class="wb-prompt-actions">' +
      '<button type="button" class="wb-btn wb-btn-ghost wb-prompt-cancel">取消</button>' +
      '<button type="button" class="wb-btn wb-btn-primary wb-prompt-ok">确定</button>' +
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
      else if (event.key === 'Enter') { event.preventDefault(); submit(); }
    }
    document.addEventListener('keydown', onKey, true);
    box.querySelector('.wb-prompt-cancel').addEventListener('click', close);
    box.querySelector('.wb-prompt-ok').addEventListener('click', submit);
    backdrop.addEventListener('mousedown', function (event) {
      if (event.target === backdrop) close();
    });
    setTimeout(function () { input.focus(); input.select(); }, 0);
  }

  function rerender() {
    if (!ctx || typeof ctx.render !== 'function') return;
    ctx.render();
  }

  function persist() {
    if (ctx && typeof ctx.save === 'function') ctx.save();
  }

  function toast(message) {
    if (ctx && typeof ctx.toast === 'function') ctx.toast(message);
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
        confirmAction('确定删除标签页「' + tab.name + '」吗？其中数据也会一并删除。', function () {
          if (state.workbook.tabs.length <= 1) { toast('至少保留一个标签页'); return; }
          var idx = state.workbook.tabs.indexOf(tab);
          state.workbook.tabs.splice(idx, 1);
          if (state.workbook.activeTabId === tab.id) {
            state.workbook.activeTabId = state.workbook.tabs[Math.max(0, idx - 1)].id;
          }
          searchQuery = '';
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
        if (!dragTabId || dragTabId === tab.id) return;
        event.preventDefault();
        el.classList.add('drag-over');
      });
      el.addEventListener('dragleave', function () { el.classList.remove('drag-over'); });
      el.addEventListener('drop', function (event) {
        event.preventDefault();
        el.classList.remove('drag-over');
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
        var empty = {};
        tab.columns.forEach(function (col) { empty[col.id] = ''; });
        tab.rows.push({ id: newId('wb-row'), cells: empty });
        state.workbook.tabs.push(tab);
        state.workbook.activeTabId = tab.id;
        searchQuery = '';
        persist();
        rerender();
      });
    });
    tabsBar.appendChild(addBtn);
    wrapper.appendChild(tabsBar);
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
      persist();
      rerender();
    });
    bar.appendChild(addRow);

    var todayAll = document.createElement('button');
    todayAll.type = 'button';
    todayAll.className = 'wb-btn';
    todayAll.innerHTML = ICON.calendar + '<span>日期改为今天</span>';
    todayAll.title = '把当前标签页第 2 列的日期统一改成今天（中国时间）';
    todayAll.addEventListener('click', function () {
      var tab = activeTab();
      if (tab.columns.length < 2) { toast('请先添加第 2 列'); return; }
      var col = tab.columns[1];
      var today = todayCN();
      tab.rows.forEach(function (row) {
        row.cells[col.id] = replaceDate(row.cells[col.id], today);
      });
      persist();
      rerender();
      toast('已把第 2 列日期改为今天（' + today + '）');
    });
    bar.appendChild(todayAll);

    wrapper.appendChild(bar);
  }

  function replaceDate(value, today) {
    var text = escapeText(value);
    var match = text.match(/^\s*\d{1,2}\/\d{1,2}\/\d{2,4}/);
    if (match) return text.replace(/^\s*\d{1,2}\/\d{1,2}\/\d{2,4}/, today);
    return text ? (today + ' ' + text) : today;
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
    tab.columns.forEach(function (col, index) {
      var th = document.createElement('th');
      var titleSpan = document.createElement('span');
      titleSpan.className = 'wb-col-title';
      titleSpan.textContent = col.title;
      titleSpan.title = '双击重命名';
      titleSpan.addEventListener('dblclick', function () {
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
        confirmAction('确定删除纵列「' + col.title + '」吗？该列所有数据会一并删除。', function () {
          tab.columns.splice(index, 1);
          tab.rows.forEach(function (row) { delete row.cells[col.id]; });
          persist();
          rerender();
        });
      }));
      if (index === 1) {
        var badge = document.createElement('span');
        badge.className = 'wb-col-badge';
        badge.textContent = '日期';
        th.appendChild(badge);
      }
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
      tab.columns.forEach(function (col, colIndex) {
        var td = document.createElement('td');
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
        td.appendChild(cell);
        td.appendChild(iconButton('wb-cell-copy', ICON.copy, '复制这个值', function () {
          copyText(row.cells[col.id] || '', function () { toast('已复制'); });
        }));
        if (colIndex === 1) {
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
        confirmAction('确定删除这一行吗？', function () {
          var idx = tab.rows.indexOf(row);
          if (idx >= 0) tab.rows.splice(idx, 1);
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

  function render(appState, context) {
    state = appState;
    ctx = context;
    ensureState(state);
    var root = document.createElement('div');
    root.className = 'wb-view';
    renderTabs(root);
    renderToolbar(root);
    renderTable(root);
    applyFilter();
    return root;
  }

  window.WorkbookDock = {
    ensureState: function (appState) {
      state = appState;
      ensureState(appState);
    },
    render: render
  };
})();
