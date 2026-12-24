(function () {
  'use strict';

  const api = window.workbench || null;
  const hasApi = !!api;
  const INTERNAL_MIME = 'application/x-workbench-file';
  const TODO_MIME = 'application/x-workbench-todo';
  const NOTE_MIME = 'application/x-workbench-note';

  const ICONS = {
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    layout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l2 8v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5z"/></svg>',
    folderOpen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1"/><path d="M3 10l2.2 8a2 2 0 0 0 2 1.6h10.6a2 2 0 0 0 2-1.6L22 10z"/></svg>',
    checklist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h12M9 12h12M9 18h12"/><path d="M3 6l1.5 1.5L7 5"/><path d="M3 12l1.5 1.5L7 11"/><path d="M3 18l1.5 1.5L7 17"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    restore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.6"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.2A10.6 10.6 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.1 3.5"/><path d="M6.3 7.8A16.7 16.7 0 0 0 2 12s3.6 6 10 6a10.4 10.4 0 0 0 3.5-.6"/><path d="M9.8 9.9a3 3 0 0 0 4.3 4.3"/></svg>',
    batch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="7" height="16" rx="1.5"/><path d="M14 7l2 2 4-4M14 15h6"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v12l-5 6H5z"/><path d="M19 15h-5v6"/><path d="M8 8h8M8 12h5"/></svg>',
    script: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4l-5 8 5 8M16 4l5 8-5 8"/><path d="M14 3l-4 18"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6l-1 6 4 3v2H6v-2l4-3z"/><path d="M12 14v7"/></svg>',
    workbook: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11M15 9v11"/></svg>',
    tracking: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h11v10H3z"/><path d="M14 10h4l3 3v4h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/></svg>'
  };

  const DOCK_ITEMS = [
    { id: 'workbook', label: '工作簿', icon: ICONS.workbook },
    { id: 'files', label: '文件', icon: ICONS.folder },
    { id: 'todo', label: '待办', icon: ICONS.checklist },
    { id: 'notes', label: '备注', icon: ICONS.note },
    { id: 'scripts', label: '脚本', icon: ICONS.script },
    { id: 'tracking', label: '物流', icon: ICONS.tracking }
  ];

  const TEMPLATES = [
    { id: 'lr', name: '左右两栏', spec: { dir: 'row', parts: [null, null], sizes: [50, 50] } },
    { id: 'tb', name: '上下两栏', spec: { dir: 'col', parts: [null, null], sizes: [50, 50] } },
    { id: 'r-narrow', name: '右窄栏', spec: { dir: 'row', parts: [null, null], sizes: [70, 30] } },
    { id: 'r-wide', name: '右宽栏', spec: { dir: 'row', parts: [null, null], sizes: [35, 65] } },
    { id: 'b-narrow', name: '下窄栏', spec: { dir: 'col', parts: [null, null], sizes: [70, 30] } },
    { id: 'b-wide', name: '下宽栏', spec: { dir: 'col', parts: [null, null], sizes: [35, 65] } },
    { id: 'three-col', name: '三栏', spec: { dir: 'row', parts: [null, null, null], sizes: [34, 33, 33] } },
    { id: 'three-row', name: '三行', spec: { dir: 'col', parts: [null, null, null], sizes: [34, 33, 33] } },
    { id: 'l1r2', name: '左1右2', spec: { dir: 'row', parts: [null, { dir: 'col', parts: [null, null], sizes: [50, 50] }], sizes: [50, 50] } },
    { id: 'l2r1', name: '左2右1', spec: { dir: 'row', parts: [{ dir: 'col', parts: [null, null], sizes: [50, 50] }, null], sizes: [50, 50] } },
    { id: 't1b2', name: '上1下2', spec: { dir: 'col', parts: [null, { dir: 'row', parts: [null, null], sizes: [50, 50] }], sizes: [50, 50] } },
    { id: 'grid4', name: '田字格', spec: { dir: 'row', parts: [{ dir: 'col', parts: [null, null], sizes: [50, 50] }, { dir: 'col', parts: [null, null], sizes: [50, 50] }], sizes: [50, 50] } }
  ];

  const els = {
    dockList: document.getElementById('dockList'),
    dockTabs: document.getElementById('dockTabs'),
    dockBrand: document.getElementById('dockBrand'),
    dockHelp: document.getElementById('dockHelp'),
    iconModal: document.getElementById('iconModal'),
    viewTitle: document.getElementById('viewTitle'),
    viewSubtitle: document.getElementById('viewSubtitle'),
    addRegionBtn: document.getElementById('addRegionBtn'),
    addTodoBtn: document.getElementById('addTodoBtn'),
    viewAllBtn: document.getElementById('viewAllBtn'),
    searchBtn: document.getElementById('searchBtn'),
    todoModal: document.getElementById('todoModal'),
    allModal: document.getElementById('allModal'),
    noteModal: document.getElementById('noteModal'),
    notesModal: document.getElementById('notesModal'),
    attachmentsModal: document.getElementById('attachmentsModal'),
    searchModal: document.getElementById('searchModal'),
    fallback: document.getElementById('fallbackBanner'),
    workspace: document.getElementById('workspace'),
    popover: document.getElementById('layoutPopover'),
    layoutGrid: document.getElementById('layoutGrid'),
    closePopover: document.getElementById('closePopover'),
    toast: document.getElementById('toast')
  };

  let state = null;
  let iconState = { active: false, dataUrl: null, sourceName: null };
  let trackingCtx = null;
  let activeDock = 'files';
  let openedDockIds = []; // 顶部标签栏：本次会话中用过的 Dock（不写入 state，重启后重建）
  let activeLeafId = null;
  let splitTargetId = null;
  let toastTimer = null;
  let namingRoot = null;
  let bulkKey = null;
  let bulkTargetId = null;
  let fileBulkKey = null;
  let fileBulkTargetId = null;
  let scriptBulkKey = null;
  let scriptBulkTargetId = null;
  let noteBulkKey = null;
  let noteBulkTargetId = null;
  const allFilter = { query: '', region: 'all', status: 'all' };
  const bulkSelected = new Set();
  const fileBulkSelected = new Set();
  const scriptBulkSelected = new Set();
  const noteBulkSelected = new Set();
  const pendingNames = new Set();
  const DAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  /* ---------------- utilities ---------------- */

  function uid() {
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function normalizePath(p) {
    return String(p || '').replace(/\//g, '\\').toLowerCase();
  }

  function hasFileDrag(event) {
    return Array.from(event.dataTransfer.types || []).indexOf('Files') >= 0;
  }

  function pathsFromDrag(dataTransfer) {
    return Array.from(dataTransfer.files || []).map(function (file) {
      if (api && typeof api.getPathForFile === 'function') {
        try {
          const path = api.getPathForFile(file);
          if (path) return path;
        } catch (error) {
          /* fall back to the legacy File.path below */
        }
      }
      return file.path;
    }).filter(Boolean);
  }

  function setupAttachmentDrop(element, onPaths) {
    if (!element) return;
    element.addEventListener('dragover', function (event) {
      if (!hasFileDrag(event)) return;
      event.preventDefault();
      event.stopPropagation();
      element.classList.add('drag-over');
    });
    element.addEventListener('dragleave', function (event) {
      if (element.contains(event.relatedTarget)) return;
      element.classList.remove('drag-over');
    });
    element.addEventListener('drop', function (event) {
      if (!hasFileDrag(event)) return;
      event.preventDefault();
      event.stopPropagation();
      element.classList.remove('drag-over');
      const paths = pathsFromDrag(event.dataTransfer);
      if (!paths.length) { toast('未能获取拖入的文件路径'); return; }
      onPaths(paths);
    });
  }

  function baseName(p) {
    const parts = String(p || '').replace(/[\\/]+$/, '').split(/[\\/]/);
    return parts.pop() || String(p);
  }

  function parentName(p) {
    const parts = String(p || '').replace(/[\\/]+$/, '').split(/[\\/]/);
    parts.pop();
    return parts.pop() || '';
  }

  function pathSep(p) {
    return String(p || '').indexOf('/') >= 0 ? '/' : '\\';
  }

  function dirName(p) {
    const text = String(p || '').replace(/[\\/]+$/, '');
    const match = text.match(/^(.*)[\\/][^\\/]*$/);
    if (!match) return '';
    const head = match[1];
    return head.replace(/[\\/]+$/, '') || (pathSep(text) === '/' ? '/' : '');
  }

  function formatSize(bytes) {
    if (!bytes || bytes <= 0) return '0 KB';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    let n = bytes;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return (i === 0 ? n : n.toFixed(1)) + ' ' + units[i];
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 2800);
  }

  /* 美化确认弹窗：复用工作簿的 wb-confirm 样式，替代丑陋的原生 confirm
   * options 可选：{ okLabel, okClass, iconHtml, iconClass } —— 兼容旧的第 4 个字符串参数 okLabel */
  const NOTE_INFO_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  function showConfirm(title, message, onYes, okLabel, options) {
    var opts = (options && typeof options === 'object') ? options : {};
    var label = opts.okLabel || (typeof okLabel === 'string' ? okLabel : '') || '确定删除';
    var okClass = opts.okClass || 'wb-btn-danger';
    var iconHtml = opts.iconHtml ||
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L2.5 20h19z"/><path d="M12 9v5M12 17.2v.1"/></svg>';
    var backdrop = document.createElement('div');
    backdrop.className = 'wb-prompt-backdrop';
    var box = document.createElement('div');
    box.className = 'wb-confirm';
    box.innerHTML =
      '<div class="wb-confirm-icon' + (opts.iconClass ? ' ' + opts.iconClass : '') + '">' + iconHtml + '</div>' +
      '<div class="wb-confirm-title"></div>' +
      '<div class="wb-confirm-message"></div>' +
      '<div class="wb-prompt-actions">' +
      '<button type="button" class="wb-btn wb-btn-ghost wb-confirm-cancel">取消</button>' +
      '<button type="button" class="wb-btn ' + okClass + ' wb-confirm-ok"></button>' +
      '</div>';
    backdrop.appendChild(box);
    document.body.appendChild(backdrop);
    box.querySelector('.wb-confirm-title').textContent = title;
    box.querySelector('.wb-confirm-message').textContent = message;
    box.querySelector('.wb-confirm-ok').textContent = label;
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
    box.querySelector('.wb-confirm-ok').addEventListener('click', function () { close(); onYes(); });
    backdrop.addEventListener('mousedown', function (event) { if (event.target === backdrop) close(); });
    setTimeout(function () { box.querySelector('.wb-confirm-ok').focus(); }, 0);
  }

  function forEachLeaf(node, callback) {
    if (!node) return;
    if (node.type === 'leaf') { callback(node); return; }
    (node.children || []).forEach(function (child) { forEachLeaf(child, callback); });
  }

  function findLeaf(node, id) {
    let found = null;
    forEachLeaf(node, function (leaf) { if (leaf.id === id) found = leaf; });
    return found;
  }

  function countLeaves(node) {
    let n = 0;
    forEachLeaf(node, function () { n++; });
    return n;
  }

  function firstLeafId(node) {
    let id = null;
    forEachLeaf(node, function (leaf) { if (!id) id = leaf.id; });
    return id;
  }

  function currentRoot() {
    if (activeDock === 'todo') return state.todo.customRoot;
    if (activeDock === 'notes') return state.notes.customRoot;
    if (activeDock === 'scripts') return state.scripts.customRoot;
    return state.root;
  }

  function setCurrentRoot(node) {
    if (activeDock === 'todo') state.todo.customRoot = node;
    else if (activeDock === 'notes') state.notes.customRoot = node;
    else if (activeDock === 'scripts') state.scripts.customRoot = node;
    else state.root = node;
  }

  function makeLeaf(name) {
    return {
      id: uid(), type: 'leaf', name: name || '新分区',
      files: [], items: [], notes: [], scripts: [], hidden: false
    };
  }

  function nextLeafName() {
    const root = namingRoot || (state ? state.root : null);
    let n = countLeaves(root) + pendingNames.size + 1;
    let candidate = '新分区 ' + n;
    while (true) {
      let exists = pendingNames.has(candidate);
      if (root) {
        forEachLeaf(root, function (leaf) { if (leaf.name === candidate) exists = true; });
      }
      if (!exists) break;
      n++;
      candidate = '新分区 ' + n;
    }
    pendingNames.add(candidate);
    return candidate;
  }

  function replaceNode(node, targetId, newNode) {
    if (!node) return { node: node, replaced: false };
    if (node.id === targetId) return { node: newNode, replaced: true };
    if (node.type === 'split') {
      let replaced = false;
      node.children = node.children.map(function (child) {
        const result = replaceNode(child, targetId, newNode);
        if (result.replaced) replaced = true;
        return result.node;
      });
      return { node: node, replaced: replaced };
    }
    return { node: node, replaced: false };
  }

  function removeLeaf(node, leafId) {
    if (!node) return null;
    if (node.type === 'leaf') return node.id === leafId ? null : node;

    const index = node.children.findIndex(function (child) { return child.id === leafId; });
    if (index >= 0) {
      node.children.splice(index, 1);
      node.sizes.splice(index, 1);
    } else {
      node.children = node.children.map(function (child) { return removeLeaf(child, leafId); }).filter(Boolean);
    }

    if (node.children.length === 0) return null;
    if (node.children.length === 1) return node.children[0];
    return node;
  }

  function save() {
    if (!api) return;
    state.activeDock = activeDock;
    if (activeDock === 'files') state.activeLeafId = activeLeafId;
    else if (activeDock === 'notes') state.activeNoteLeafId = activeLeafId;
    else if (activeDock === 'scripts') state.activeScriptLeafId = activeLeafId;
    else if (activeDock === 'todo') state.activeTodoLeafId = activeLeafId;
    Promise.resolve(api.saveState(state))
      .then(function (result) {
        if (result && result.ok === false) toast('保存失败：' + result.error);
      })
      .catch(function (error) { toast('保存失败：' + error); });
  }

  function saveAndRender() {
    save();
    render();
  }

  /* ---------------- layout templates ---------------- */

  function instantiateSpec(spec, original) {
    if (!spec) return original || makeLeaf(nextLeafName());
    const children = spec.parts.map(function (part, index) {
      if (index === 0 && original) return original;
      return instantiateSpec(part, null);
    });
    return { id: uid(), type: 'split', dir: spec.dir, sizes: spec.sizes.slice(), children: children };
  }

  function splitLeaf(leafId, template) {
    const root = currentRoot();
    const leaf = findLeaf(root, leafId);
    if (!leaf) return;
    const existing = new Set();
    forEachLeaf(root, function (item) { existing.add(item.id); });
    pendingNames.clear();
    namingRoot = root;

    const result = replaceNode(root, leafId, instantiateSpec(template.spec, leaf));
    if (!result.replaced) return;
    setCurrentRoot(result.node);

    let newActive = leafId;
    forEachLeaf(result.node, function (item) {
      if (!existing.has(item.id)) newActive = item.id;
    });
    activeLeafId = newActive;
    saveAndRender();
    toast('已按「' + template.name + '」拆分分区');
  }

  function specRects(spec, x, y, w, h) {
    x = x || 0; y = y || 0; w = w == null ? 100 : w; h = h == null ? 100 : h;
    if (!spec) return [{ x: x, y: y, w: w, h: h }];
    const total = spec.sizes.reduce(function (a, b) { return a + b; }, 0);
    let cursor = spec.dir === 'row' ? x : y;
    let rects = [];
    spec.parts.forEach(function (part, index) {
      const length = (spec.sizes[index] / total) * (spec.dir === 'row' ? w : h);
      const rect = {
        x: spec.dir === 'row' ? cursor : x,
        y: spec.dir === 'col' ? cursor : y,
        w: spec.dir === 'row' ? length : w,
        h: spec.dir === 'col' ? length : h
      };
      rects = rects.concat(specRects(part, rect.x, rect.y, rect.w, rect.h));
      cursor += length;
    });
    return rects;
  }

  function renderLayoutGrid() {
    els.layoutGrid.innerHTML = '';
    TEMPLATES.forEach(function (template) {
      const button = document.createElement('button');
      button.className = 'layout-option';
      button.title = template.name;
      const rects = specRects(template.spec);
      const shapes = rects.map(function (r) {
        return '<rect x="' + (r.x + 2).toFixed(2) + '" y="' + (r.y + 2).toFixed(2) +
          '" width="' + Math.max(r.w - 4, 1).toFixed(2) + '" height="' + Math.max(r.h - 4, 1).toFixed(2) + '" rx="3"/>';
      }).join('');
      button.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true">' + shapes + '</svg><span>' + escapeHtml(template.name) + '</span>';
      button.addEventListener('click', function () {
        splitLeaf(splitTargetId, template);
        closePopover();
      });
      els.layoutGrid.appendChild(button);
    });
  }

  function openPopover(leafId, anchor) {
    splitTargetId = leafId;
    renderLayoutGrid();
    els.popover.hidden = false;
    const rect = (anchor || els.addRegionBtn).getBoundingClientRect();
    const width = els.popover.offsetWidth || 344;
    const height = els.popover.offsetHeight || 380;
    let left = Math.min(rect.left, window.innerWidth - width - 12);
    left = Math.max(12, left);
    let top = rect.bottom + 8;
    if (top + height > window.innerHeight) top = Math.max(12, rect.top - height - 8);
    els.popover.style.left = left + 'px';
    els.popover.style.top = top + 'px';
  }

  function closePopover() {
    els.popover.hidden = true;
    splitTargetId = null;
  }

  /* ---------------- file operations ---------------- */

  async function addFiles(leafId, paths, beforeFileId) {
    const leaf = findLeaf(state.root, leafId);
    if (!leaf || !paths || !paths.length) return;

    let added = 0;
    let skipped = 0;
    let ignored = 0;
    const created = [];
    for (const target of paths) {
      let info = null;
      if (api) info = await api.stat(target);
      if (info && info.isDirectory) { ignored++; continue; }
      const normalized = normalizePath(target);
      if (leaf.files.some(function (file) { return normalizePath(file.path) === normalized; })) {
        skipped++;
        continue;
      }
      const item = {
        id: uid(),
        path: target,
        name: baseName(target),
        size: info ? info.size : 0,
        isDirectory: info ? info.isDirectory : false,
        addedAt: Date.now()
      };
      leaf.files.push(item);
      created.push(item);
      added++;
    }

    if (beforeFileId && created.length) {
      const targetIndex = leaf.files.findIndex(function (file) { return file.id === beforeFileId; });
      if (targetIndex >= 0) {
        created.forEach(function (item) {
          const i = leaf.files.indexOf(item);
          if (i >= 0) leaf.files.splice(i, 1);
        });
        let insertAt = leaf.files.findIndex(function (file) { return file.id === beforeFileId; });
        if (insertAt < 0) insertAt = leaf.files.length;
        leaf.files.splice(insertAt, 0, ...created);
      }
    }

    saveAndRender();
    toast('已添加 ' + added + ' 项' +
      (skipped ? '，跳过 ' + skipped + ' 个重复项' : '') +
      (ignored ? '，已忽略 ' + ignored + ' 个文件夹（仅支持文件）' : ''));
  }

  async function requestFiles(leafId) {
    let paths = [];
    if (api) {
      paths = await api.openFiles();
    } else {
      const input = window.prompt('输入文件的完整路径（多个路径用 | 分隔）');
      if (input) paths = input.split('|').map(function (p) { return p.trim(); }).filter(Boolean);
    }
    if (paths && paths.length) await addFiles(leafId, paths);
  }

  function handleInternalDrop(event, targetLeaf, beforeFileId) {
    let payload;
    try {
      payload = JSON.parse(event.dataTransfer.getData(INTERNAL_MIME));
    } catch (error) {
      return;
    }
    if (!payload || !payload.fileId || payload.fileId === beforeFileId) return;

    const sourceLeaf = findLeaf(state.root, payload.fromLeafId);
    if (!sourceLeaf || !targetLeaf) return;
    const index = sourceLeaf.files.findIndex(function (file) { return file.id === payload.fileId; });
    if (index < 0) return;

    const file = sourceLeaf.files.splice(index, 1)[0];
    let insertAt = beforeFileId ? targetLeaf.files.findIndex(function (item) { return item.id === beforeFileId; }) : -1;
    if (insertAt < 0) targetLeaf.files.push(file);
    else targetLeaf.files.splice(insertAt, 0, file);

    saveAndRender();
  }

  function fileIcon(file) {
    if (file.isDirectory) return { cls: 'folder', text: ICONS.folderOpen };
    const ext = baseName(file.path).split('.').pop().toLowerCase();
    if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) return { cls: 'xls', text: 'X' };
    if (['doc', 'docx', 'rtf'].includes(ext)) return { cls: 'doc', text: 'W' };
    if (ext === 'pdf') return { cls: 'pdf', text: 'P' };
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return { cls: 'img', text: 'I' };
    if (['mp4', 'mov', 'avi', 'mkv', 'wmv'].includes(ext)) return { cls: 'vid', text: 'V' };
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return { cls: 'zip', text: 'Z' };
    if (['txt', 'md', 'log', 'json', 'xml', 'ini'].includes(ext)) return { cls: 'txt', text: 'T' };
    if (ext === baseName(file.path).toLowerCase()) return { cls: 'other', text: '•' };
    return { cls: 'other', text: ext.slice(0, 2).toUpperCase() };
  }

  function metaText(file) {
    const parent = parentName(file.path);
    if (file.isDirectory) return '文件夹' + (parent ? ' · ' + parent : '');
    return formatSize(file.size) + (parent ? ' · ' + parent : '');
  }

  /* ---------------- rendering ---------------- */

  // 切换 Dock：左侧 Dock 栏与顶部标签栏共用同一套逻辑
  function switchDock(id) {
    if (activeDock === id) return;
    if (activeDock === 'files') state.activeLeafId = activeLeafId;
    else if (activeDock === 'notes') state.activeNoteLeafId = activeLeafId;
    else if (activeDock === 'scripts') state.activeScriptLeafId = activeLeafId;
    else if (activeDock === 'todo') state.activeTodoLeafId = activeLeafId;
    exitBulkMode();
    exitFileBulkMode();
    exitScriptBulkMode();
    exitNoteBulkMode();
    activeDock = id;
    if (activeDock === 'workbook') {
      // 工作簿无分区概念，保留上次离开时的分区状态即可
    } else if (activeDock === 'files') {
      activeLeafId = findLeaf(state.root, state.activeLeafId) ? state.activeLeafId : firstLeafId(state.root);
    } else if (activeDock === 'notes') {
      activeLeafId = findLeaf(state.notes.customRoot, state.activeNoteLeafId)
        ? state.activeNoteLeafId : firstLeafId(state.notes.customRoot);
    } else if (activeDock === 'scripts') {
      activeLeafId = findLeaf(state.scripts.customRoot, state.activeScriptLeafId)
        ? state.activeScriptLeafId : firstLeafId(state.scripts.customRoot);
    } else {
      activeLeafId = findLeaf(state.todo.customRoot, state.activeTodoLeafId)
        ? state.activeTodoLeafId : firstLeafId(state.todo.customRoot);
    }
    rememberDock(id);
    save();
    render();
  }

  // 把 Dock 记入顶部标签栏（去重，保持打开顺序）
  function rememberDock(id) {
    if (openedDockIds.indexOf(id) < 0) openedDockIds.push(id);
  }

  function updateDock() {
    els.dockList.innerHTML = '';
    DOCK_ITEMS.forEach(function (item) {
      const button = document.createElement('button');
      button.className = 'dock-item' + (item.id === activeDock ? ' active' : '');
      button.title = item.label;
      button.innerHTML = '<span class="dock-icon">' + item.icon + '</span><span class="dock-label">' + escapeHtml(item.label) + '</span>';
      button.addEventListener('click', function () { switchDock(item.id); });
      els.dockList.appendChild(button);
    });
    updateDockTabs();
  }

  // 顶部标签栏：只显示本次会话用过的 Dock，当前项高亮，可关闭
  function updateDockTabs() {
    if (!els.dockTabs) return;
    els.dockTabs.innerHTML = '';
    const itemsById = {};
    DOCK_ITEMS.forEach(function (item) { itemsById[item.id] = item; });

    openedDockIds.forEach(function (id) {
      const item = itemsById[id];
      if (!item) return;
      const tab = document.createElement('div');
      tab.className = 'dock-tab' + (id === activeDock ? ' active' : '');
      tab.dataset.dockId = id;
      tab.title = item.label;
      tab.innerHTML =
        '<span class="dock-tab-icon">' + item.icon + '</span>' +
        '<span class="dock-tab-label">' + escapeHtml(item.label) + '</span>' +
        '<button class="dock-tab-close" title="关闭标签" aria-label="关闭标签">×</button>';
      tab.addEventListener('click', function (event) {
        if (event.target.closest('.dock-tab-close')) return;
        switchDock(id);
      });
      const closeBtn = tab.querySelector('.dock-tab-close');
      closeBtn.addEventListener('click', function (event) {
        event.stopPropagation();
        closeDockTab(id);
      });
      els.dockTabs.appendChild(tab);
    });
  }

  // 关闭标签：若关的是当前项则切到相邻标签；至少保留一个标签
  function closeDockTab(id) {
    const index = openedDockIds.indexOf(id);
    if (index < 0) return;
    if (openedDockIds.length <= 1) { toast('至少保留一个标签'); return; }
    const wasActive = id === activeDock;
    openedDockIds.splice(index, 1);
    if (wasActive) {
      const nextId = openedDockIds[Math.min(index, openedDockIds.length - 1)];
      switchDock(nextId);
    } else {
      updateDockTabs();
    }
  }

  function updateTopbar() {
    const isWorkbook = activeDock === 'workbook';
    const isTodo = activeDock === 'todo';
    const isNotes = activeDock === 'notes';
    const isScripts = activeDock === 'scripts';
    const isTracking = activeDock === 'tracking';
    els.viewTitle.textContent = isWorkbook ? '工作簿' : (isTracking ? '物流' : (isScripts ? '脚本' : (isNotes ? '备注' : (isTodo ? '待办' : '文件'))));
    els.viewSubtitle.textContent = isWorkbook
      ? '标签页分类 · 自定义纵列 · 单元格一键复制'
      : (isTracking ? '拖入 xlsx · USPS 复制粘贴查 · UPS 免账号自动查 · 查完点导出表格生成新表'
        : (isScripts ? '内置模板批量拼接 · 拖入 exe 脚本运行'
          : (isNotes ? '分区管理 · 文本钉桌面 · 搜索备注'
            : (isTodo ? '勾选完成 · 拖拽排序 · 每周循环' : '拖入文件，双击打开'))));
    els.addRegionBtn.hidden = isWorkbook || isTracking;
    els.addTodoBtn.hidden = isWorkbook || !(isTodo || isNotes);
    els.searchBtn.hidden = !isNotes;
    els.addTodoBtn.innerHTML = isNotes
      ? '<span class="plus">＋</span> 添加备注'
      : '<span class="plus">＋</span> 添加待办';
    els.viewAllBtn.hidden = isWorkbook || !(isTodo || isNotes || isScripts);
    els.viewAllBtn.title = isScripts ? '管理脚本分区' : (isNotes ? '管理备注分区' : '查看全部待办');
  }

  function updateActiveClasses() {
    document.querySelectorAll('.leaf').forEach(function (element) {
      element.classList.toggle('active', element.dataset.leafId === activeLeafId);
    });
  }

  function render() {
    els.workspace.innerHTML = '';
    if (activeDock === 'workbook') {
      const WorkbookDock = window.WorkbookDock;
      els.workspace.appendChild(WorkbookDock.render(state, {
        save: save,
        render: render,
        toast: toast,
        pinRows: function (payload) {
          if (!api || typeof api.openWorkbookPinWindow !== 'function') {
            toast('钉桌面需要在桌面应用中运行');
            return false;
          }
          api.openWorkbookPinWindow(payload).then(function (ok) {
            if (ok === false) toast('打开钉选窗口失败');
          }).catch(function () { toast('打开钉选窗口失败'); });
          return true;
        },
        pickXlsx: function () {
          if (!api || typeof api.pickWorkbookXlsx !== 'function') return Promise.resolve(null);
          return api.pickWorkbookXlsx();
        },
        getPathForFile: function (file) {
          if (!api || typeof api.getPathForFile !== 'function') return '';
          return api.getPathForFile(file);
        },
        readXlsx: function (filePath) {
          if (!api || typeof api.readWorkbookXlsx !== 'function') return Promise.resolve({ ok: false, message: '导入需要在桌面应用中运行' });
          return api.readWorkbookXlsx(filePath);
        },
        exportXlsx: function (payload) {
          if (!api || typeof api.exportWorkbookXlsx !== 'function') return Promise.resolve({ ok: false, message: '导出需要在桌面应用中运行' });
          return api.exportWorkbookXlsx(payload);
        },
        showItemInFolder: function (target) {
          if (api && typeof api.showItemInFolder === 'function') api.showItemInFolder(target);
        }
      }));
    } else if (activeDock === 'files') els.workspace.appendChild(renderNode(state.root, 'files'));
    else if (activeDock === 'notes') els.workspace.appendChild(renderNoteView());
    else if (activeDock === 'scripts') els.workspace.appendChild(renderScriptView());
    else if (activeDock === 'tracking') {
      els.workspace.appendChild(window.TrackingDock.render(state, trackingCtx));
    }
    else els.workspace.appendChild(renderTodoView());
    updateDock();
    updateActiveClasses();
    updateTopbar();
    if (api) {
      markMissingFiles();
      markMissingNotes();
    }
  }

  function renderNode(node, kind) {
    if (node.type === 'leaf') {
      if (kind === 'todo') return renderTodoLeaf(node);
      if (kind === 'notes') return renderNoteLeaf(node);
      if (kind === 'scripts') return renderScriptLeaf(node);
      return renderLeaf(node);
    }

    const container = document.createElement('div');
    container.className = 'node node-' + node.dir;
    node.children.forEach(function (child, index) {
      if (index > 0) container.appendChild(createSplitter(node, index));
      const childElement = renderNode(child, kind);
      childElement.style.flexGrow = String(node.sizes[index] || 1);
      container.appendChild(childElement);
    });
    return container;
  }

  function createSplitter(node, index) {
    const splitter = document.createElement('div');
    splitter.className = 'splitter ' + (node.dir === 'row' ? 'splitter-v' : 'splitter-h');

    splitter.addEventListener('mousedown', function (event) {
      event.preventDefault();
      const container = splitter.parentElement;
      if (!container) return;
      const parts = Array.from(container.children).filter(function (child) { return !child.classList.contains('splitter'); });
      const total = node.sizes.reduce(function (a, b) { return a + b; }, 0);
      const usable = node.dir === 'row' ? container.clientWidth : container.clientHeight;
      const start = node.dir === 'row' ? event.clientX : event.clientY;
      const before = node.sizes[index - 1] || 1;
      const after = node.sizes[index] || 1;
      const minimum = Math.min(12, (before + after) / 2);

      document.body.classList.add('resizing');
      splitter.classList.add('dragging');

      function onMove(moveEvent) {
        const current = node.dir === 'row' ? moveEvent.clientX : moveEvent.clientY;
        let delta = ((current - start) / Math.max(usable, 1)) * total;
        delta = Math.max(minimum - before, Math.min(after - minimum, delta));
        node.sizes[index - 1] = before + delta;
        node.sizes[index] = after - delta;
        parts.forEach(function (part, i) { part.style.flexGrow = String(node.sizes[i] || 1); });
      }

      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.classList.remove('resizing');
        splitter.classList.remove('dragging');
        save();
      }

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });

    return splitter;
  }

  function setupRubberBand(area, options) {
    area.addEventListener('mousedown', function (event) {
      if (event.button !== 0) return;
      const target = event.target;
      if (target.closest('input, button, select, textarea, a, label, .bulk-bar, .file-actions, .todo-actions')) return;
      if (target.closest(options.selector)) return;

      const startX = event.clientX;
      const startY = event.clientY;
      let selectorRect = null;
      let activated = false;

      function updateRect(clientX, clientY) {
        if (!selectorRect) return;
        const left = Math.min(startX, clientX);
        const top = Math.min(startY, clientY);
        selectorRect.style.left = left + 'px';
        selectorRect.style.top = top + 'px';
        selectorRect.style.width = Math.abs(clientX - startX) + 'px';
        selectorRect.style.height = Math.abs(clientY - startY) + 'px';
      }

      function onMove(moveEvent) {
        if (moveEvent.buttons === 0) { onUp(moveEvent); return; }
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!activated && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
        if (!activated) {
          activated = true;
          selectorRect = document.createElement('div');
          selectorRect.className = 'selection-rect';
          document.body.appendChild(selectorRect);
        }
        updateRect(moveEvent.clientX, moveEvent.clientY);
        moveEvent.preventDefault();
      }

      function cleanup() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        window.removeEventListener('blur', onBlur);
        if (selectorRect && selectorRect.parentNode) selectorRect.remove();
      }

      function onBlur() {
        cleanup();
        activated = false;
      }

      function onUp(upEvent) {
        cleanup();
        if (!activated) return;

        const bounds = {
          left: Math.min(startX, upEvent.clientX),
          right: Math.max(startX, upEvent.clientX),
          top: Math.min(startY, upEvent.clientY),
          bottom: Math.max(startY, upEvent.clientY)
        };
        const ids = [];
        area.querySelectorAll(options.selector).forEach(function (item) {
          const rect = item.getBoundingClientRect();
          if (rect.right < bounds.left || rect.left > bounds.right ||
              rect.bottom < bounds.top || rect.top > bounds.bottom) return;
          const id = item.getAttribute(options.idAttr);
          if (id) ids.push(id);
        });
        if (!ids.length) return;

        const additive = upEvent.shiftKey || upEvent.ctrlKey || upEvent.metaKey;
        if (options.kind === 'file') {
          if (fileBulkKey !== options.leafId) enterFileBulkMode(options.leafId);
          if (!additive) fileBulkSelected.clear();
          ids.forEach(function (id) { fileBulkSelected.add(id); });
        } else {
          if (bulkKey !== options.key) enterBulkMode(options.key);
          if (!additive) bulkSelected.clear();
          ids.forEach(function (id) { bulkSelected.add(id); });
        }
        render();
      }

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      window.addEventListener('blur', onBlur);
      event.preventDefault();
    });
  }

  function exitFileBulkMode() {
    fileBulkKey = null;
    fileBulkTargetId = null;
    fileBulkSelected.clear();
  }

  function enterFileBulkMode(leafId) {
    if (fileBulkKey === leafId) return;
    fileBulkKey = leafId;
    fileBulkSelected.clear();
    const options = fileTargetLeaves(leafId);
    fileBulkTargetId = options.length ? options[0].id : null;
  }

  function toggleFileBulkMode(leafId) {
    if (fileBulkKey === leafId) {
      exitFileBulkMode();
      render();
      return;
    }
    enterFileBulkMode(leafId);
    render();
  }

  function fileTargetLeaves(leafId) {
    const leaves = [];
    forEachLeaf(state.root, function (leaf) {
      if (leaf.id !== leafId) leaves.push(leaf);
    });
    return leaves;
  }

  function fileBulkCandidates(leafId) {
    const leaf = findLeaf(state.root, leafId);
    return leaf ? leaf.files.slice() : [];
  }

  function renderFileBulkBar(leafId) {
    if (fileBulkKey !== leafId) return null;
    const candidates = fileBulkCandidates(leafId);
    const allChecked = candidates.length > 0 && candidates.every(function (file) { return fileBulkSelected.has(file.id); });
    const leaves = fileTargetLeaves(leafId);
    if (!fileBulkTargetId || !leaves.some(function (leaf) { return leaf.id === fileBulkTargetId; })) {
      fileBulkTargetId = leaves.length ? leaves[0].id : null;
    }
    const options = leaves.length
      ? leaves.map(function (leaf) {
          return '<option value="' + escapeHtml(leaf.id) + '"' +
            (leaf.id === fileBulkTargetId ? ' selected' : '') + '>' + escapeHtml(leaf.name) + '</option>';
        }).join('')
      : '<option value="">无可用分区</option>';

    const bar = document.createElement('div');
    bar.className = 'bulk-bar';
    bar.innerHTML =
      '<label class="bulk-all"><input type="checkbox"' + (allChecked ? ' checked' : '') + '> 全选</label>' +
      '<span class="bulk-count">已选 ' + fileBulkSelected.size + '</span>' +
      '<select class="bulk-target">' + options + '</select>' +
      '<button class="bulk-btn" data-bulk="move">移动</button>' +
      '<button class="bulk-btn danger" data-bulk="remove">移除</button>' +
      '<button class="bulk-btn ghost" data-bulk="exit">退出</button>';

    bar.querySelector('.bulk-all input').addEventListener('change', function (event) {
      fileBulkSelected.clear();
      if (event.target.checked) candidates.forEach(function (file) { fileBulkSelected.add(file.id); });
      render();
    });
    bar.querySelector('.bulk-target').addEventListener('change', function (event) {
      fileBulkTargetId = event.target.value;
    });
    bar.querySelectorAll('[data-bulk]').forEach(function (button) {
      button.addEventListener('click', function () {
        const action = button.dataset.bulk;
        if (action === 'exit') {
          exitFileBulkMode();
          render();
          return;
        }
        applyFileBulk(action, leafId);
      });
    });
    return bar;
  }

  function applyFileBulk(action, leafId) {
    const source = findLeaf(state.root, leafId);
    if (!source) { exitFileBulkMode(); render(); return; }
    const files = source.files.filter(function (file) { return fileBulkSelected.has(file.id); });
    if (!files.length) { toast('请先勾选文件'); return; }

    if (action === 'move') {
      const target = findLeaf(state.root, fileBulkTargetId);
      if (!target || target.id === source.id) { toast('请先选择目标分区'); return; }
      const existing = new Set(target.files.map(function (file) { return normalizePath(file.path); }));
      const moved = [];
      files.forEach(function (file) {
        const key = normalizePath(file.path);
        if (existing.has(key)) return;
        existing.add(key);
        target.files.push(file);
        moved.push(file);
      });
      if (!moved.length) { toast('所选文件已在目标分区中'); return; }
      const movedIds = new Set(moved.map(function (file) { return file.id; }));
      source.files = source.files.filter(function (file) { return !movedIds.has(file.id); });
      if (activeLeafId === source.id && source.files.length === 0) activeLeafId = target.id;
      toast('已移动 ' + moved.length + ' 个文件到「' + target.name + '」' +
        (moved.length < files.length ? '，' + (files.length - moved.length) + ' 个重复项已跳过' : ''));
    } else if (action === 'remove') {
      showConfirm('从页面移除文件', '确定从页面移除选中的 ' + files.length + ' 个文件吗？只会从页面移除，不会删除电脑中的原文件。', function () {
        const removeIds = new Set(files.map(function (file) { return file.id; }));
        source.files = source.files.filter(function (file) { return !removeIds.has(file.id); });
        exitFileBulkMode();
        saveAndRender();
        toast('已从页面移除 ' + files.length + ' 个文件，电脑中的原文件未删除');
      });
      return;
    }

    exitFileBulkMode();
    saveAndRender();
  }

  function renderLeaf(leaf) {
    const element = document.createElement('section');
    element.className = 'leaf';
    element.dataset.leafId = leaf.id;
    element.addEventListener('pointerdown', function () {
      if (activeLeafId !== leaf.id) {
        activeLeafId = leaf.id;
        save();
        updateActiveClasses();
      }
    });

    element.addEventListener('dragover', function (event) {
      if (!hasFileDrag(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      element.classList.add('leaf-drag-over');
    });
    element.addEventListener('dragleave', function (event) {
      if (!element.contains(event.relatedTarget)) element.classList.remove('leaf-drag-over');
    });
    element.addEventListener('drop', function (event) {
      if (!hasFileDrag(event)) return;
      event.preventDefault();
      element.classList.remove('leaf-drag-over');
      const paths = pathsFromDrag(event.dataTransfer);
      if (!paths.length) {
        toast('无法读取文件路径，请点击“选择文件”添加');
        return;
      }
      addFiles(leaf.id, paths);
    });

    const header = document.createElement('div');
    header.className = 'leaf-header';
    header.innerHTML =
      '<div class="leaf-title-wrap">' +
        '<span class="leaf-dot"></span>' +
        '<input class="leaf-name" value="' + escapeHtml(leaf.name) + '" readonly title="双击重命名">' +
        '<span class="leaf-count">' + leaf.files.length + '</span>' +
      '</div>' +
      '<div class="leaf-actions">' +
        '<button class="icon-btn' + (fileBulkKey === leaf.id ? ' active' : '') + '" data-action="bulk" title="批量操作">' + ICONS.batch + '</button>' +
        '<button class="icon-btn" data-action="add" title="添加文件">' + ICONS.plus + '</button>' +
        '<button class="icon-btn" data-action="split" title="拆分此分区">' + ICONS.layout + '</button>' +
        '<button class="icon-btn danger" data-action="delete" title="删除此分区">' + ICONS.close + '</button>' +
      '</div>';

    const nameInput = header.querySelector('.leaf-name');
    function beginRename() {
      nameInput.readOnly = false;
      nameInput.focus();
      nameInput.select();
    }
    nameInput.addEventListener('dblclick', beginRename);
    nameInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') nameInput.blur();
      if (event.key === 'Escape') { nameInput.value = leaf.name; nameInput.blur(); }
    });
    nameInput.addEventListener('blur', function () {
      nameInput.readOnly = true;
      const value = nameInput.value.trim();
      if (value && value !== leaf.name) {
        leaf.name = value;
        nameInput.value = value;
        save();
      } else {
        nameInput.value = leaf.name;
      }
    });

    header.querySelector('[data-action="bulk"]').addEventListener('click', function () { toggleFileBulkMode(leaf.id); });
    header.querySelector('[data-action="add"]').addEventListener('click', function () { requestFiles(leaf.id); });
    header.querySelector('[data-action="split"]').addEventListener('click', function (event) {
      openPopover(leaf.id, event.currentTarget);
    });
    header.querySelector('[data-action="delete"]').addEventListener('click', function () {
      if (countLeaves(state.root) <= 1) {
        toast('至少保留一个分区');
        return;
      }
      showConfirm('删除分区', '确定删除分区「' + leaf.name + '」吗？文件只会从页面移除，不会删除电脑中的原文件。', function () {
        if (fileBulkKey === leaf.id) exitFileBulkMode();
        const result = removeLeaf(state.root, leaf.id);
        if (!result) { toast('无法删除最后一个分区'); return; }
        state.root = result;
        if (activeLeafId === leaf.id) activeLeafId = firstLeafId(state.root);
        saveAndRender();
      });
    });

    element.appendChild(header);
    const bulkBar = renderFileBulkBar(leaf.id);
    if (bulkBar) element.appendChild(bulkBar);
    element.appendChild(renderFileArea(leaf));
    return element;
  }

  function renderFileArea(leaf) {
    const area = document.createElement('div');
    area.className = 'file-area';
    area.dataset.leafId = leaf.id;

    if (!leaf.files.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML =
        '<div class="empty-icon">' + ICONS.inbox + '</div>' +
        '<div class="empty-title">拖入文件</div>' +
        '<div class="empty-desc">也可以点击下方按钮选择</div>' +
        '<button class="ghost-btn">选择文件</button>';
      empty.querySelector('button').addEventListener('click', function () { requestFiles(leaf.id); });
      area.appendChild(empty);
    } else {
      leaf.files.forEach(function (file) { area.appendChild(renderFileItem(leaf, file)); });
    }

    function hasType(event, type) {
      return Array.from(event.dataTransfer.types || []).indexOf(type) >= 0;
    }

    area.addEventListener('dragover', function (event) {
      if (hasType(event, 'Files') || hasType(event, INTERNAL_MIME)) {
        event.preventDefault();
        event.dataTransfer.dropEffect = hasType(event, 'Files') ? 'copy' : 'move';
        area.classList.add('drag-over');
      }
    });

    area.addEventListener('dragleave', function (event) {
      if (!area.contains(event.relatedTarget)) area.classList.remove('drag-over');
    });

    area.addEventListener('drop', function (event) {
      event.preventDefault();
      event.stopPropagation();
      area.classList.remove('drag-over');
      if (hasType(event, INTERNAL_MIME)) {
        handleInternalDrop(event, leaf, null);
        return;
      }
      const paths = pathsFromDrag(event.dataTransfer);
      if (!paths.length) {
        toast('无法读取文件路径，请点击“选择文件”添加');
        return;
      }
      addFiles(leaf.id, paths);
    });

    setupRubberBand(area, {
      kind: 'file',
      leafId: leaf.id,
      selector: '.file-item[data-file-id]',
      idAttr: 'data-file-id'
    });

    return area;
  }

  async function ensureFileAvailable(leaf, file) {
    if (!api) return null;
    const existing = await api.stat(file.path);
    if (existing && !existing.isDirectory) return file.path;
    if (typeof api.relocateFile !== 'function') {
      toast('原文件已改名、移动或删除，请重新拖入该文件');
      return null;
    }
    toast('原文件已改名、移动或删除，请选择新的位置');
    const next = await api.relocateFile(dirName(file.path));
    if (!next) return null;
    const duplicate = leaf.files.some(function (entry) {
      return entry !== file && normalizePath(entry.path) === normalizePath(next);
    });
    if (duplicate) { toast('该文件已在当前分区中'); return null; }
    file.path = next;
    file.name = baseName(next);
    const info = await api.stat(next);
    if (info) { file.size = info.size; file.isDirectory = info.isDirectory; }
    save();
    render();
    toast('已重新定位到：' + file.name);
    return next;
  }

  function joinFilePath(dir, name) {
    const clean = String(name || '').trim();
    if (!dir) return clean;
    return String(dir).replace(/[\\/]+$/, '') + pathSep(dir) + clean;
  }

  function fileExtension(name) {
    const match = String(name || '').match(/\.[^.\\/]+$/);
    return match ? match[0] : '';
  }

  async function matchRenamedPath(oldPath, typedName) {
    if (!api) return null;
    const value = String(typedName || '').trim();
    if (!value) return null;
    const dir = dirName(oldPath);
    const ext = fileExtension(baseName(oldPath));
    const candidates = [value];
    if (!fileExtension(value) && ext) candidates.push(value + ext);
    for (const candidate of candidates) {
      const target = joinFilePath(dir, candidate);
      const info = await api.stat(target);
      if (info && !info.isDirectory) return target;
    }
    return null;
  }

  function startInlinePathRename(targetEl, oldPath, applyPath, after) {
    if (!api) { toast('预览模式无法重新匹配文件'); return; }
    const oldName = baseName(oldPath);
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'file-name-input';
    input.value = oldName;
    targetEl.replaceWith(input);

    const item = input.closest('.file-item, .note-item, .attachment-row');
    if (item) {
      item.draggable = false;
      item.classList.add('file-renaming');
      const blockDrag = function (event) { event.preventDefault(); event.stopPropagation(); };
      item.addEventListener('dragstart', blockDrag, true);
      input.addEventListener('dragstart', blockDrag);
      input.addEventListener('mousedown', function (event) { event.stopPropagation(); });
    }
    input.focus();
    input.select();
    let finished = false;

    async function commit() {
      if (finished) return;
      finished = true;
      const value = input.value.trim();
      if (!value || value === oldName) {
        if (after) after(false);
        return;
      }
      const target = await matchRenamedPath(oldPath, value);
      if (target) {
        applyPath(target);
        save();
        toast('已重新匹配：' + baseName(target));
        if (after) after(true);
      } else {
        toast('未在同一目录找到该文件，请检查文件名');
        if (after) after(false);
      }
    }

    input.addEventListener('keydown', function (event) {
      event.stopPropagation();
      if (event.key === 'Enter') { event.preventDefault(); commit(); }
      else if (event.key === 'Escape') { finished = true; if (after) after(false); }
    });
    input.addEventListener('blur', function () { commit(); });
    input.addEventListener('click', function (event) { event.stopPropagation(); });
    input.addEventListener('dblclick', function (event) { event.stopPropagation(); });
  }

  function startFileRename(leaf, file, nameEl) {
    if (!api) { toast('预览模式无法重新匹配文件'); return; }
    const oldName = file.name;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'file-name-input';
    input.value = oldName;
    nameEl.replaceWith(input);

    // 编辑文件名时暂时关闭父元素的拖拽，避免鼠标拖选文字变成拖动整个文件项
    const fileItem = input.closest('.file-item');
    if (fileItem) {
      fileItem.draggable = false;
      fileItem.classList.add('file-renaming');
      const blockDrag = function (event) {
        event.preventDefault();
        event.stopPropagation();
      };
      fileItem.addEventListener('dragstart', blockDrag, true);
      input.addEventListener('dragstart', blockDrag);
      input.addEventListener('mousedown', function (event) { event.stopPropagation(); });
    }

    input.focus();
    input.select();
    let finished = false;

    async function commit() {
      if (finished) return;
      finished = true;
      const value = input.value.trim();
      if (!value || value === oldName) { render(); return; }
      const dir = dirName(file.path);
      const ext = fileExtension(oldName);
      const candidates = [value];
      if (!fileExtension(value) && ext) candidates.push(value + ext);
      for (const candidate of candidates) {
        const target = joinFilePath(dir, candidate);
        const info = await api.stat(target);
        if (!info || info.isDirectory) continue;
        const duplicate = leaf.files.some(function (entry) {
          return entry !== file && normalizePath(entry.path) === normalizePath(target);
        });
        if (duplicate) { toast('该文件已在当前分区中'); render(); return; }
        file.path = target;
        file.name = baseName(target);
        file.size = info.size;
        file.isDirectory = false;
        save();
        render();
        toast('已重新匹配：' + file.name);
        return;
      }
      toast('未在同一目录找到该文件，请检查文件名');
      render();
    }

    input.addEventListener('keydown', function (event) {
      event.stopPropagation();
      if (event.key === 'Enter') { event.preventDefault(); commit(); }
      else if (event.key === 'Escape') { finished = true; render(); }
    });
    input.addEventListener('blur', function () { commit(); });
    input.addEventListener('click', function (event) { event.stopPropagation(); });
    input.addEventListener('dblclick', function (event) { event.stopPropagation(); });
  }

  async function markMissingFiles() {
    if (!api || activeDock !== 'files') return;
    const items = Array.from(document.querySelectorAll('.file-item'));
    for (const item of items) {
      let file = null;
      forEachLeaf(state.root, function (leaf) {
        const found = leaf.files.find(function (entry) { return entry.id === item.dataset.fileId; });
        if (found) file = found;
      });
      if (!file) continue;
      const info = await api.stat(file.path);
      const current = document.querySelector('.file-item[data-file-id="' + file.id + '"]');
      if (!current) continue;
      const missing = !info || info.isDirectory;
      current.classList.toggle('file-missing', missing);
      current.title = missing ? '原文件已改名、移动或删除，双击重新定位' : file.path;
      const meta = current.querySelector('.file-meta');
      if (meta) meta.textContent = missing ? '路径失效 · 双击重新定位' : metaText(file);
    }
  }

  function renderFileItem(leaf, file) {
    const item = document.createElement('div');
    item.className = 'file-item';
    const bulkMode = fileBulkKey === leaf.id;
    item.draggable = !bulkMode;
    if (bulkMode) item.classList.add('bulk-selectable');
    item.dataset.fileId = file.id;
    item.title = file.path;

    const icon = fileIcon(file);
    item.innerHTML =
      (bulkMode ? '<input type="checkbox" class="bulk-check"' + (fileBulkSelected.has(file.id) ? ' checked' : '') + ' title="选择此文件">' : '') +
      '<div class="file-icon ' + icon.cls + '">' + icon.text + '</div>' +
      '<div class="file-info">' +
        '<div class="file-name">' + escapeHtml(file.name) + '</div>' +
        '<div class="file-meta">' + escapeHtml(metaText(file)) + '</div>' +
      '</div>' +
      '<div class="file-actions">' +
        '<button class="icon-btn tiny" data-action="rename" title="修改文件名并重新匹配">' + ICONS.edit + '</button>' +
        '<button class="icon-btn tiny" data-action="reveal" title="在文件夹中显示">' + ICONS.folderOpen + '</button>' +
        '<button class="icon-btn tiny danger" data-action="remove" title="从页面移除">' + ICONS.close + '</button>' +
      '</div>';

    const nameEl = item.querySelector('.file-name');
    nameEl.title = '双击修改文件名以重新匹配（文件在磁盘上改名后可用）';
    nameEl.addEventListener('dblclick', function (event) {
      event.stopPropagation();
      if (fileBulkKey === leaf.id) return;
      startFileRename(leaf, file, nameEl);
    });
    item.querySelector('[data-action="rename"]').addEventListener('click', function (event) {
      event.stopPropagation();
      startFileRename(leaf, file, item.querySelector('.file-name'));
    });

    item.addEventListener('dblclick', async function () {
      if (fileBulkKey === leaf.id) return;
      if (!api) { toast('预览模式无法打开文件，请运行桌面应用'); return; }
      const target = await ensureFileAvailable(leaf, file);
      if (!target) return;
      const error = await api.openPath(target);
      if (error) toast('打开失败：' + error);
    });

    item.querySelector('[data-action="reveal"]').addEventListener('click', async function (event) {
      event.stopPropagation();
      if (!api) { toast('预览模式不可用'); return; }
      const target = await ensureFileAvailable(leaf, file);
      if (!target) return;
      await api.showItemInFolder(target);
    });

    item.querySelector('[data-action="remove"]').addEventListener('click', function (event) {
      event.stopPropagation();
      showConfirm('从页面移除文件', '确定从页面移除文件「' + file.name + '」吗？只会从页面移除，不会删除电脑中的原文件。', function () {
        const index = leaf.files.findIndex(function (entry) { return entry.id === file.id; });
        if (index >= 0) leaf.files.splice(index, 1);
        saveAndRender();
        toast('已从页面移除，电脑中的原文件未删除');
      });
    });

    item.addEventListener('dragstart', function (event) {
      event.dataTransfer.setData(INTERNAL_MIME, JSON.stringify({ fileId: file.id, fromLeafId: leaf.id }));
      event.dataTransfer.effectAllowed = 'move';
      item.classList.add('dragging');
    });

    item.addEventListener('dragend', function () { item.classList.remove('dragging'); });

    function isInternal(event) {
      return Array.from(event.dataTransfer.types || []).indexOf(INTERNAL_MIME) >= 0;
    }

    item.addEventListener('dragover', function (event) {
      if (isInternal(event)) {
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'move';
        item.classList.add('drop-before');
      } else if (Array.from(event.dataTransfer.types || []).indexOf('Files') >= 0) {
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'copy';
        item.classList.add('drop-before');
      }
    });

    item.addEventListener('dragleave', function () { item.classList.remove('drop-before'); });

    item.addEventListener('drop', function (event) {
      event.stopPropagation();
      item.classList.remove('drop-before');
      if (!isInternal(event) && Array.from(event.dataTransfer.types || []).indexOf('Files') < 0) return;
      event.preventDefault();
      if (isInternal(event)) {
        handleInternalDrop(event, leaf, file.id);
      } else {
        const paths = pathsFromDrag(event.dataTransfer);
        addFiles(leaf.id, paths, file.id);
      }
    });

    const check = item.querySelector('.bulk-check');
    if (check) {
      check.addEventListener('click', function (event) { event.stopPropagation(); });
      check.addEventListener('dblclick', function (event) { event.stopPropagation(); });
      check.addEventListener('change', function (event) {
        if (event.target.checked) fileBulkSelected.add(file.id);
        else fileBulkSelected.delete(file.id);
        render();
      });
    }

    return item;
  }

  /* ---------------- todo dock ---------------- */

  function ensureTodoState() {
    if (!state.todo || typeof state.todo !== 'object') state.todo = {};
    const root = state.todo.customRoot;
    if (!root || (root.type !== 'leaf' && root.type !== 'split')) {
      state.todo.customRoot = { id: uid(), type: 'leaf', name: '日常待办', items: [] };
    }
    if (!Array.isArray(state.todo.weeklyItems)) state.todo.weeklyItems = [];
    if (typeof state.todo.weeklyHidden !== 'boolean') state.todo.weeklyHidden = false;
    forEachLeaf(state.todo.customRoot, function (leaf) {
      if (!Array.isArray(leaf.items)) leaf.items = [];
      if (typeof leaf.hidden !== 'boolean') leaf.hidden = false;
    });
  }

  function visibleTodoLeaves() {
    const leaves = [];
    forEachLeaf(state.todo.customRoot, function (leaf) { if (!leaf.hidden) leaves.push(leaf); });
    return leaves;
  }

  function exitBulkMode() {
    bulkKey = null;
    bulkTargetId = null;
    bulkSelected.clear();
  }

  function enterBulkMode(key) {
    if (bulkKey === key) return;
    bulkKey = key;
    bulkSelected.clear();
    const leaves = visibleTodoLeaves().filter(function (leaf) { return key === 'weekly' || leaf.id !== key; });
    bulkTargetId = leaves.length ? leaves[0].id : null;
  }

  function toggleBulkMode(key) {
    if (bulkKey === key) {
      exitBulkMode();
      render();
      return;
    }
    enterBulkMode(key);
    render();
  }

  function bulkCandidates(key) {
    const result = [];
    if (key === 'weekly') {
      if (state.todo.weeklyHidden) return result;
      const today = new Date();
      state.todo.weeklyItems.forEach(function (item) {
        if (item.deleted) return;
        const display = weeklyDisplay(item, today);
        if (display) result.push({ item: item, weekly: true, leaf: null, display: display });
      });
    } else {
      const leaf = findLeaf(state.todo.customRoot, key);
      if (!leaf || leaf.hidden) return result;
      leaf.items.forEach(function (item) {
        if (!item.deleted) result.push({ item: item, weekly: false, leaf: leaf, display: null });
      });
    }
    return result;
  }

  function renderBulkBar(key) {
    if (bulkKey !== key) return null;
    const candidates = bulkCandidates(key);
    const allChecked = candidates.length > 0 && candidates.every(function (entry) { return bulkSelected.has(entry.item.id); });
    const leaves = visibleTodoLeaves().filter(function (leaf) { return key === 'weekly' || leaf.id !== key; });
    let options = '';
    if (!leaves.length) {
      options = '<option value="">无可用分区</option>';
    } else {
      if (!bulkTargetId || !leaves.some(function (leaf) { return leaf.id === bulkTargetId; })) bulkTargetId = leaves[0].id;
      leaves.forEach(function (leaf) {
        options += '<option value="' + escapeHtml(leaf.id) + '"' +
          (leaf.id === bulkTargetId ? ' selected' : '') + '>' + escapeHtml(leaf.name) + '</option>';
      });
    }
    const bar = document.createElement('div');
    bar.className = 'bulk-bar';
    bar.innerHTML =
      '<label class="bulk-all"><input type="checkbox"' + (allChecked ? ' checked' : '') + '> 全选</label>' +
      '<span class="bulk-count">已选 ' + bulkSelected.size + '</span>' +
      '<select class="bulk-target">' + options + '</select>' +
      '<button class="bulk-btn" data-bulk="move">移动</button>' +
      '<button class="bulk-btn" data-bulk="done">完成</button>' +
      '<button class="bulk-btn danger" data-bulk="remove">移除</button>' +
      '<button class="bulk-btn ghost" data-bulk="exit">退出</button>';

    bar.querySelector('.bulk-all input').addEventListener('change', function (event) {
      bulkSelected.clear();
      if (event.target.checked) candidates.forEach(function (entry) { bulkSelected.add(entry.item.id); });
      render();
    });
    bar.querySelector('.bulk-target').addEventListener('change', function (event) {
      bulkTargetId = event.target.value;
    });
    bar.querySelectorAll('[data-bulk]').forEach(function (button) {
      button.addEventListener('click', function () {
        const action = button.dataset.bulk;
        if (action === 'exit') {
          exitBulkMode();
          render();
          return;
        }
        applyBulk(action, key);
      });
    });
    return bar;
  }

  function applyBulk(action, key) {
    const candidates = bulkCandidates(key).filter(function (entry) { return bulkSelected.has(entry.item.id); });
    if (!candidates.length) { toast('请先勾选待办项'); return; }
    if (action === 'move') {
      const target = findLeaf(state.todo.customRoot, bulkTargetId);
      if (!target || target.hidden) { toast('请先选择目标分区'); return; }
      const source = key === 'weekly' ? null : findLeaf(state.todo.customRoot, key);
      candidates.forEach(function (entry) {
        const item = entry.item;
        if (entry.weekly) {
          const index = state.todo.weeklyItems.indexOf(item);
          if (index >= 0) state.todo.weeklyItems.splice(index, 1);
          item.done = false;
        } else if (source) {
          const index = source.items.indexOf(item);
          if (index >= 0) source.items.splice(index, 1);
        }
        target.items.push(item);
      });
      toast('已移动 ' + candidates.length + ' 项到「' + target.name + '」');
    } else if (action === 'done') {
      candidates.forEach(function (entry) {
        if (entry.weekly) {
          const item = entry.item;
          const originalKey = entry.display.originalKey || dateKey(weekdayDate(item.weekday, new Date()));
          item.doneDates = item.doneDates || {};
          item.doneDates[originalKey] = true;
        } else {
          entry.item.done = true;
        }
      });
      toast('已标记完成 ' + candidates.length + ' 项');
    } else if (action === 'remove') {
      candidates.forEach(function (entry) { entry.item.deleted = true; });
      toast('已移除 ' + candidates.length + ' 项，可在“全部待办”中恢复');
    }
    exitBulkMode();
    saveAndRender();
  }

  function dateKey(date) {
    return date.getFullYear() + '-' +
      String(date.getMonth() + 1).padStart(2, '0') + '-' +
      String(date.getDate()).padStart(2, '0');
  }

  function keyToDate(key) {
    const parts = String(key).split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function weekdayDate(wd, base) {
    const b = base || new Date();
    const diff = (wd - b.getDay() + 7) % 7;
    const d = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    d.setDate(d.getDate() + diff);
    return d;
  }

  function nextWeekdayDate(wd, from) {
    const b = from || new Date();
    let diff = (wd - b.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    const d = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    d.setDate(d.getDate() + diff);
    return d;
  }

  function weeklyDisplay(item, today) {
    if (!item || item.weekday == null) return null;
    const todayK = dateKey(today);
    const delays = item.delays || {};
    let originalKey = null;
    Object.keys(delays).forEach(function (key) { if (delays[key] === todayK) originalKey = key; });
    if (originalKey) return { originalKey: originalKey, delayed: true, targetKey: todayK };
    if (item.weekday === today.getDay()) {
      const naturalKey = dateKey(weekdayDate(item.weekday, today));
      if (delays[naturalKey] && delays[naturalKey] !== todayK) return null;
      return { originalKey: naturalKey, delayed: false, targetKey: todayK };
    }
    return null;
  }

  function delayOptions(item, originalKey) {
    const from = keyToDate(originalKey);
    const next = nextWeekdayDate(item.weekday, from);
    const options = [];
    const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    cursor.setDate(cursor.getDate() + 1);
    while (cursor < next) {
      const day = cursor.getDay();
      if (day >= 1 && day <= 5) {
        options.push({
          key: dateKey(cursor),
          label: DAY_NAMES[day] + ' ' + (cursor.getMonth() + 1) + '/' + cursor.getDate()
        });
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return options;
  }

  function isWeeklyDone(item, key) {
    return !!(item.doneDates || {})[key];
  }

  function findTodoItem(id) {
    const weekly = state.todo.weeklyItems.find(function (item) { return item.id === id; });
    if (weekly) return { item: weekly, weekly: true, leaf: null };
    let found = null;
    forEachLeaf(state.todo.customRoot, function (leaf) {
      const item = leaf.items.find(function (entry) { return entry.id === id; });
      if (item) found = { item: item, weekly: false, leaf: leaf };
    });
    return found;
  }

  function renderTodoView() {
    const wrapper = document.createElement('div');
    wrapper.className = 'node node-row';
    const weekly = renderWeeklyLeaf();
    weekly.style.flexGrow = '1';
    wrapper.appendChild(weekly);
    const custom = renderNode(state.todo.customRoot, 'todo');
    custom.style.flexGrow = '2';
    wrapper.appendChild(custom);
    return wrapper;
  }

  function renderWeeklyLeaf() {
    const leaf = document.createElement('section');
    leaf.className = 'leaf weekly-leaf';

    const today = new Date();
    const todayItems = [];
    state.todo.weeklyItems.forEach(function (item) {
      if (item.deleted) return;
      const display = weeklyDisplay(item, today);
      if (display) todayItems.push({ item: item, display: display });
    });

    const hidden = !!state.todo.weeklyHidden;
    if (hidden) leaf.classList.add('leaf-hidden');

    const header = document.createElement('div');
    header.className = 'leaf-header';
    const dateLabel = (today.getMonth() + 1) + '月' + today.getDate() + '日 ' + DAY_NAMES[today.getDay()];
    header.innerHTML =
      '<div class="leaf-title-wrap"><span class="leaf-dot"></span>' +
      '<input class="leaf-name" value="周待办" readonly title="固定区域">' +
      '<span class="leaf-date">' + dateLabel + '</span>' +
      '<span class="leaf-count">' + todayItems.length + '</span></div>' +
      '<div class="leaf-actions">' +
      (hidden ? '<span class="fixed-badge">已隐藏</span>' : '') +
      (hidden ? '' : '<button class="icon-btn' + (bulkKey === 'weekly' ? ' active' : '') + '" data-action="bulk" title="批量操作">' + ICONS.batch + '</button>') +
      '<button class="icon-btn" data-action="hide" title="' + (hidden ? '取消隐藏周待办' : '隐藏周待办') + '">' +
      (hidden ? ICONS.eyeOff : ICONS.eye) + '</button>' +
      '<button class="icon-btn" data-action="add" title="添加待办">' + ICONS.plus + '</button></div>';
    header.querySelector('[data-action="add"]').addEventListener('click', function () {
      openAddTodoModal(null, true);
    });
    const weeklyBulkButton = header.querySelector('[data-action="bulk"]');
    if (weeklyBulkButton) weeklyBulkButton.addEventListener('click', function () { toggleBulkMode('weekly'); });
    header.querySelector('[data-action="hide"]').addEventListener('click', function () {
      state.todo.weeklyHidden = !state.todo.weeklyHidden;
      if (state.todo.weeklyHidden && bulkKey === 'weekly') exitBulkMode();
      saveAndRender();
      toast(state.todo.weeklyHidden ? '周待办已隐藏，全部待办中也不再显示' : '周待办已显示');
    });
    leaf.appendChild(header);
    const weeklyBulkBar = renderBulkBar('weekly');
    if (weeklyBulkBar) leaf.appendChild(weeklyBulkBar);

    const area = document.createElement('div');
    area.className = 'todo-area';
    if (hidden) {
      const empty = document.createElement('div');
      empty.className = 'empty-mini';
      empty.textContent = '周待办已隐藏，点击标题栏的眼睛图标恢复显示';
      area.appendChild(empty);
    } else if (!todayItems.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-mini';
      empty.textContent = '今天（' + DAY_NAMES[today.getDay()] + '）没有周待办';
      area.appendChild(empty);
    } else {
      todayItems.forEach(function (entry) {
        area.appendChild(renderTodoItem(entry.item, { weekly: true, display: entry.display, leaf: null }));
      });
    }
    if (!hidden) {
      setupTodoDropArea(area, 'weekly');
      setupRubberBand(area, {
        kind: 'todo',
        key: 'weekly',
        selector: '.todo-item[data-item-id]',
        idAttr: 'data-item-id'
      });
    }
    leaf.appendChild(area);
    return leaf;
  }

  function renderTodoLeaf(leaf) {
    const element = document.createElement('section');
    element.className = 'leaf' + (leaf.hidden ? ' leaf-hidden' : '');
    element.dataset.leafId = leaf.id;
    element.addEventListener('pointerdown', function () {
      if (activeLeafId !== leaf.id) {
        activeLeafId = leaf.id;
        save();
        updateActiveClasses();
      }
    });

    const header = document.createElement('div');
    header.className = 'leaf-header';
    header.innerHTML =
      '<div class="leaf-title-wrap"><span class="leaf-dot"></span>' +
      '<input class="leaf-name" value="' + escapeHtml(leaf.name) + '" readonly title="双击重命名">' +
      '<span class="leaf-count">' + leaf.items.filter(function (item) { return !item.deleted; }).length + '</span></div>' +
      '<div class="leaf-actions">' +
      (leaf.hidden ? '' : '<button class="icon-btn' + (bulkKey === leaf.id ? ' active' : '') + '" data-action="bulk" title="批量操作">' + ICONS.batch + '</button>') +
      '<button class="icon-btn" data-action="hide" title="' + (leaf.hidden ? '取消隐藏分区' : '隐藏此分区') + '">' +
      (leaf.hidden ? ICONS.eyeOff : ICONS.eye) + '</button>' +
      '<button class="icon-btn" data-action="add" title="添加待办">' + ICONS.plus + '</button>' +
      '<button class="icon-btn" data-action="split" title="拆分此分区">' + ICONS.layout + '</button>' +
      '<button class="icon-btn danger" data-action="delete" title="删除此分区">' + ICONS.close + '</button></div>';

    const nameInput = header.querySelector('.leaf-name');
    nameInput.addEventListener('dblclick', function () {
      nameInput.readOnly = false;
      nameInput.focus();
      nameInput.select();
    });
    nameInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') nameInput.blur();
      if (event.key === 'Escape') { nameInput.value = leaf.name; nameInput.blur(); }
    });
    nameInput.addEventListener('blur', function () {
      nameInput.readOnly = true;
      const value = nameInput.value.trim();
      if (value && value !== leaf.name) {
        leaf.name = value;
        nameInput.value = value;
        save();
      } else {
        nameInput.value = leaf.name;
      }
    });

    header.querySelector('[data-action="add"]').addEventListener('click', function () {
      openAddTodoModal(leaf.id, false);
    });
    header.querySelector('[data-action="hide"]').addEventListener('click', function () {
      leaf.hidden = !leaf.hidden;
      if (leaf.hidden && bulkKey === leaf.id) exitBulkMode();
      saveAndRender();
      toast(leaf.hidden ? '分区已隐藏，全部待办中也不再显示' : '分区已显示');
    });
    const bulkButton = header.querySelector('[data-action="bulk"]');
    if (bulkButton) bulkButton.addEventListener('click', function () { toggleBulkMode(leaf.id); });
    header.querySelector('[data-action="split"]').addEventListener('click', function (event) {
      openPopover(leaf.id, event.currentTarget);
    });
    header.querySelector('[data-action="delete"]').addEventListener('click', function () {
      if (countLeaves(state.todo.customRoot) <= 1) { toast('至少保留一个待办分区'); return; }
      showConfirm('删除待办分区', '确定删除分区「' + leaf.name + '」吗？里面的待办项会一起移除。', function () {
        const result = removeLeaf(state.todo.customRoot, leaf.id);
        if (!result) { toast('无法删除最后一个分区'); return; }
        state.todo.customRoot = result;
        if (activeLeafId === leaf.id) activeLeafId = firstLeafId(state.todo.customRoot);
        saveAndRender();
      });
    });

    element.appendChild(header);
    const bulkBar = renderBulkBar(leaf.id);
    if (bulkBar) element.appendChild(bulkBar);
    element.appendChild(renderTodoArea(leaf));
    return element;
  }

  function renderTodoArea(leaf) {
    const area = document.createElement('div');
    area.className = 'todo-area';
    if (leaf.hidden) {
      const empty = document.createElement('div');
      empty.className = 'empty-mini';
      empty.textContent = '此分区已隐藏，点击标题栏的眼睛图标恢复显示';
      area.appendChild(empty);
      return area;
    }
    if (!leaf.items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-mini';
      empty.textContent = '暂无待办，点击上方 + 添加';
      area.appendChild(empty);
    } else {
      leaf.items.forEach(function (item) {
        if (item.deleted) return;
        area.appendChild(renderTodoItem(item, { weekly: false, leaf: leaf }));
      });
    }
    setupTodoDropArea(area, leaf.id);
    setupRubberBand(area, {
      kind: 'todo',
      key: leaf.id,
      selector: '.todo-item[data-item-id]',
      idAttr: 'data-item-id'
    });
    return area;
  }

  function setupTodoDropArea(area, targetKey) {
    area.addEventListener('dragover', function (event) {
      if (Array.from(event.dataTransfer.types || []).indexOf(TODO_MIME) < 0) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      area.classList.add('drag-over');
    });
    area.addEventListener('dragleave', function (event) {
      if (!area.contains(event.relatedTarget)) area.classList.remove('drag-over');
    });
    area.addEventListener('drop', function (event) {
      if (Array.from(event.dataTransfer.types || []).indexOf(TODO_MIME) < 0) return;
      event.preventDefault();
      event.stopPropagation();
      area.classList.remove('drag-over');
      handleTodoDrop(event, targetKey, null);
    });
  }

  function renderTodoItem(item, context) {
    const element = document.createElement('div');
    const done = context.weekly ? isWeeklyDone(item, context.display.originalKey) : !!item.done;
    element.className = 'todo-item' + (done ? ' done' : '');
    element.draggable = true;
    element.dataset.itemId = item.id;

    const targetKey = context.weekly ? 'weekly' : context.leaf.id;
    if (bulkKey === targetKey) {
      element.draggable = false;
      element.classList.add('bulk-selectable');
      const selectBox = document.createElement('input');
      selectBox.type = 'checkbox';
      selectBox.className = 'bulk-check';
      selectBox.checked = bulkSelected.has(item.id);
      selectBox.addEventListener('change', function () {
        if (selectBox.checked) bulkSelected.add(item.id);
        else bulkSelected.delete(item.id);
        render();
      });
      const bulkContent = document.createElement('div');
      bulkContent.className = 'todo-content';
      bulkContent.textContent = item.content;
      element.appendChild(selectBox);
      element.appendChild(bulkContent);
      return element;
    }

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = done;
    checkbox.addEventListener('change', function () {
      if (context.weekly) {
        item.doneDates = item.doneDates || {};
        if (checkbox.checked) item.doneDates[context.display.originalKey] = true;
        else delete item.doneDates[context.display.originalKey];
      } else {
        item.done = checkbox.checked;
      }
      saveAndRender();
    });

    const content = document.createElement('div');
    content.className = 'todo-content';
    content.textContent = item.content;
    content.title = context.weekly
      ? DAY_NAMES[item.weekday] + ' 循环' + (context.display.delayed ? '，延迟至 ' + context.display.targetKey.slice(5).replace('-', '/') : '')
      : '仅一次';
    content.addEventListener('dblclick', function () {
      openEditTodoModal({ item: item, weekly: context.weekly, leaf: context.leaf });
    });

    const actions = document.createElement('div');
    actions.className = 'todo-actions';
    const editButton = document.createElement('button');
    editButton.className = 'icon-btn tiny';
    editButton.title = '编辑待办';
    editButton.innerHTML = ICONS.edit;
    editButton.addEventListener('click', function (event) {
      event.stopPropagation();
      openEditTodoModal({ item: item, weekly: context.weekly, leaf: context.leaf });
    });
    actions.appendChild(editButton);
    if (context.weekly) {
      const options = delayOptions(item, context.display.originalKey);
      if (options.length) {
        const delayButton = document.createElement('button');
        delayButton.className = 'icon-btn tiny';
        delayButton.title = '延迟待办';
        delayButton.innerHTML = ICONS.clock;
        delayButton.addEventListener('click', function (event) {
          event.stopPropagation();
          const existing = element.querySelector('.delay-menu');
          if (existing) { existing.remove(); return; }
          const menu = document.createElement('div');
          menu.className = 'delay-menu';
          options.forEach(function (option) {
            const button = document.createElement('button');
            button.textContent = '延迟到 ' + option.label;
            button.addEventListener('click', function (event) {
              event.stopPropagation();
              item.delays = item.delays || {};
              item.delays[context.display.originalKey] = option.key;
              saveAndRender();
            });
            menu.appendChild(button);
          });
          if (context.display.delayed) {
            const cancel = document.createElement('button');
            cancel.textContent = '取消延迟';
            cancel.addEventListener('click', function (event) {
              event.stopPropagation();
              delete item.delays[context.display.originalKey];
              saveAndRender();
            });
            menu.appendChild(cancel);
          }
          element.appendChild(menu);
        });
        actions.appendChild(delayButton);
      }
    }
    const removeButton = document.createElement('button');
    removeButton.className = 'icon-btn tiny danger';
    removeButton.title = '删除待办';
    removeButton.innerHTML = ICONS.close;
    removeButton.addEventListener('click', function (event) {
      event.stopPropagation();
      item.deleted = true;
      saveAndRender();
      toast('已从页面移除，可在“全部待办”中恢复或彻底删除');
    });
    actions.appendChild(removeButton);

    element.appendChild(checkbox);
    element.appendChild(content);
    element.appendChild(actions);

    element.addEventListener('dragstart', function (event) {
      event.dataTransfer.setData(TODO_MIME, JSON.stringify({
        itemId: item.id,
        weekly: context.weekly,
        from: targetKey
      }));
      event.dataTransfer.effectAllowed = 'move';
      element.classList.add('dragging');
    });
    element.addEventListener('dragend', function () { element.classList.remove('dragging'); });
    element.addEventListener('dragover', function (event) {
      if (Array.from(event.dataTransfer.types || []).indexOf(TODO_MIME) < 0) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      element.classList.add('drop-before');
    });
    element.addEventListener('dragleave', function () { element.classList.remove('drop-before'); });
    element.addEventListener('drop', function (event) {
      if (Array.from(event.dataTransfer.types || []).indexOf(TODO_MIME) < 0) return;
      event.preventDefault();
      event.stopPropagation();
      element.classList.remove('drop-before');
      handleTodoDrop(event, targetKey, item.id);
    });

    return element;
  }

  function handleTodoDrop(event, targetKey, beforeId) {
    let payload;
    try {
      payload = JSON.parse(event.dataTransfer.getData(TODO_MIME));
    } catch (error) {
      return;
    }
    if (!payload || !payload.itemId) return;
    if (payload.weekly && targetKey !== 'weekly') {
      toast('周待办请留在周待办区域调整');
      return;
    }
    if (!payload.weekly && targetKey === 'weekly') {
      toast('仅一次待办不能放入周待办');
      return;
    }

    let sourceList;
    let targetList;
    if (payload.weekly) {
      sourceList = state.todo.weeklyItems;
      targetList = state.todo.weeklyItems;
    } else {
      const sourceLeaf = findLeaf(state.todo.customRoot, payload.from);
      const targetLeaf = findLeaf(state.todo.customRoot, targetKey);
      if (!sourceLeaf || !targetLeaf) return;
      sourceList = sourceLeaf.items;
      targetList = targetLeaf.items;
    }

    const index = sourceList.findIndex(function (entry) { return entry.id === payload.itemId; });
    if (index < 0) return;
    const item = sourceList.splice(index, 1)[0];
    let insertAt = beforeId ? targetList.findIndex(function (entry) { return entry.id === beforeId; }) : -1;
    if (insertAt < 0) targetList.push(item);
    else targetList.splice(insertAt, 0, item);
    saveAndRender();
  }

  function closeModal(element) {
    element.hidden = true;
    element.innerHTML = '';
  }

  function openAddTodoModal(regionId, weekly) {
    const leaves = [];
    forEachLeaf(state.todo.customRoot, function (leaf) { if (!leaf.hidden) leaves.push(leaf); });
    let type = weekly ? 'weekly' : 'once';

    let optionsHtml = '';
    leaves.forEach(function (leaf) {
      optionsHtml += '<label class="option-check"><input type="checkbox" value="' + escapeHtml(leaf.id) + '"' +
        (leaf.id === regionId ? ' checked' : '') + '> ' + escapeHtml(leaf.name) + '</label>';
    });
    let daysHtml = '';
    for (let day = 1; day <= 6; day++) {
      daysHtml += '<button type="button" class="day-chip" data-day="' + day + '">' + DAY_NAMES[day] + '</button>';
    }
    daysHtml += '<button type="button" class="day-chip" data-day="0">' + DAY_NAMES[0] + '</button>';

    els.todoModal.innerHTML =
      '<div class="modal-card">' +
        '<div class="modal-head"><span>添加待办</span><button class="icon-btn" data-close="1">×</button></div>' +
        '<label class="modal-label">待办内容</label>' +
        '<textarea id="todoContent" class="modal-textarea" placeholder="输入要做的事情..."></textarea>' +
        '<label class="modal-label">标签</label>' +
        '<div class="tag-row">' +
          '<button type="button" class="tag-option" data-type="once">仅一次</button>' +
          '<button type="button" class="tag-option" data-type="weekly">每周重复</button>' +
        '</div>' +
        '<div id="onceTargets">' +
          '<label class="modal-label">放入哪些待办分区（可多选）</label>' +
          '<div class="option-grid">' + optionsHtml + '</div>' +
        '</div>' +
        '<div id="weeklyTargets" hidden>' +
          '<label class="modal-label">选择每周几显示（可多选）</label>' +
          '<div class="tag-row">' + daysHtml + '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn-cancel" data-close="1">取消</button>' +
          '<button class="btn-confirm" data-submit="1">添加</button>' +
        '</div>' +
      '</div>';
    els.todoModal.hidden = false;
    const modal = els.todoModal;

    function syncType() {
      modal.querySelectorAll('.tag-option').forEach(function (button) {
        button.classList.toggle('active', button.dataset.type === type);
      });
      modal.querySelector('#onceTargets').hidden = type !== 'once';
      modal.querySelector('#weeklyTargets').hidden = type !== 'weekly';
    }
    modal.querySelectorAll('.tag-option').forEach(function (button) {
      button.addEventListener('click', function () { type = button.dataset.type; syncType(); });
    });
    modal.querySelectorAll('.day-chip').forEach(function (button) {
      button.addEventListener('click', function () { button.classList.toggle('active'); });
    });
    modal.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { closeModal(modal); });
    });
    modal.onclick = function (event) { if (event.target === modal) closeModal(modal); };
    modal.querySelector('[data-submit]').addEventListener('click', function () {
      const content = modal.querySelector('#todoContent').value.trim();
      if (!content) { toast('请输入待办内容'); return; }
      if (type === 'once') {
        const selected = Array.from(modal.querySelectorAll('#onceTargets input:checked')).map(function (input) { return input.value; });
        if (!selected.length) { toast('请选择至少一个待办分区'); return; }
        selected.forEach(function (id) {
          const leaf = findLeaf(state.todo.customRoot, id);
          if (leaf) leaf.items.push({ id: uid(), content: content, done: false, createdAt: Date.now() });
        });
      } else {
        const days = Array.from(modal.querySelectorAll('.day-chip.active')).map(function (button) { return Number(button.dataset.day); });
        if (!days.length) { toast('请选择至少一个星期'); return; }
        days.forEach(function (weekday) {
          state.todo.weeklyItems.push({
            id: uid(), content: content, weekday: weekday,
            doneDates: {}, delays: {}, createdAt: Date.now()
          });
        });
      }
      closeModal(modal);
      saveAndRender();
      toast('待办已添加');
    });
    syncType();
    modal.querySelector('#todoContent').focus();
  }

  function openEditTodoModal(found) {
    if (!found || !found.item) return;
    const item = found.item;
    const leaves = [];
    forEachLeaf(state.todo.customRoot, function (leaf) { if (!leaf.hidden) leaves.push(leaf); });
    let type = found.weekly ? 'weekly' : 'once';
    let optionsHtml = '';
    leaves.forEach(function (leaf) {
      const checked = !found.weekly && found.leaf && found.leaf.id === leaf.id;
      optionsHtml += '<label class="option-check"><input type="radio" name="editRegion" value="' + escapeHtml(leaf.id) + '"' +
        (checked ? ' checked' : '') + '> ' + escapeHtml(leaf.name) + '</label>';
    });
    let daysHtml = '';
    for (let day = 1; day <= 6; day++) {
      daysHtml += '<button type="button" class="day-chip' + (found.weekly && item.weekday === day ? ' active' : '') +
        '" data-day="' + day + '">' + DAY_NAMES[day] + '</button>';
    }
    daysHtml += '<button type="button" class="day-chip' + (found.weekly && item.weekday === 0 ? ' active' : '') +
      '" data-day="0">' + DAY_NAMES[0] + '</button>';

    els.todoModal.innerHTML =
      '<div class="modal-card">' +
        '<div class="modal-head"><span>编辑待办</span><button class="icon-btn" data-close="1">×</button></div>' +
        '<label class="modal-label">待办内容</label>' +
        '<textarea id="todoContent" class="modal-textarea">' + escapeHtml(item.content) + '</textarea>' +
        '<label class="modal-label">标签</label>' +
        '<div class="tag-row">' +
          '<button type="button" class="tag-option" data-type="once">仅一次</button>' +
          '<button type="button" class="tag-option" data-type="weekly">每周重复</button>' +
        '</div>' +
        '<div id="onceTargets">' +
          '<label class="modal-label">放入哪个待办分区</label>' +
          '<div class="option-grid">' + optionsHtml + '</div>' +
        '</div>' +
        '<div id="weeklyTargets" hidden>' +
          '<label class="modal-label">选择每周几显示</label>' +
          '<div class="tag-row">' + daysHtml + '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn-cancel" data-close="1">取消</button>' +
          '<button class="btn-confirm" data-submit="1">保存</button>' +
        '</div>' +
      '</div>';
    els.todoModal.hidden = false;
    const modal = els.todoModal;

    function syncType() {
      modal.querySelectorAll('.tag-option').forEach(function (button) {
        button.classList.toggle('active', button.dataset.type === type);
      });
      modal.querySelector('#onceTargets').hidden = type !== 'once';
      modal.querySelector('#weeklyTargets').hidden = type !== 'weekly';
    }
    modal.querySelectorAll('.tag-option').forEach(function (button) {
      button.addEventListener('click', function () { type = button.dataset.type; syncType(); });
    });
    modal.querySelectorAll('.day-chip').forEach(function (button) {
      button.addEventListener('click', function () {
        modal.querySelectorAll('.day-chip').forEach(function (other) { other.classList.remove('active'); });
        button.classList.add('active');
      });
    });
    modal.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { closeModal(modal); });
    });
    modal.onclick = function (event) { if (event.target === modal) closeModal(modal); };
    modal.querySelector('[data-submit]').addEventListener('click', function () {
      const content = modal.querySelector('#todoContent').value.trim();
      if (!content) { toast('请输入待办内容'); return; }

      if (type === 'weekly') {
        const active = modal.querySelector('.day-chip.active');
        if (!active) { toast('请选择每周几'); return; }
        const weekday = Number(active.dataset.day);
        if (found.weekly) {
          if (weekday !== item.weekday) { item.delays = {}; item.doneDates = {}; }
          item.weekday = weekday;
        } else {
          const index = found.leaf ? found.leaf.items.indexOf(item) : -1;
          if (index >= 0) found.leaf.items.splice(index, 1);
          item.weekday = weekday;
          item.delays = {};
          item.doneDates = {};
          state.todo.weeklyItems.push(item);
        }
        item.content = content;
      } else {
        const selected = modal.querySelector('input[name="editRegion"]:checked');
        if (!selected) { toast('请选择待办分区'); return; }
        const target = findLeaf(state.todo.customRoot, selected.value);
        if (!target) return;
        if (found.weekly) {
          const index = state.todo.weeklyItems.indexOf(item);
          if (index >= 0) state.todo.weeklyItems.splice(index, 1);
          item.done = false;
        } else if (found.leaf && found.leaf.id !== target.id) {
          const index = found.leaf.items.indexOf(item);
          if (index >= 0) found.leaf.items.splice(index, 1);
        }
        if (target.items.indexOf(item) < 0) target.items.push(item);
        item.content = content;
      }
      closeModal(modal);
      saveAndRender();
      toast('待办已更新');
    });
    syncType();
    modal.querySelector('#todoContent').focus();
  }

  /* ---------------- 自定义软件图标 ---------------- */

  function applyBrandIcon() {
    if (!els.dockBrand) return;
    if (iconState.active && iconState.dataUrl) {
      els.dockBrand.classList.add('has-custom-icon');
      els.dockBrand.setAttribute('data-custom', '1');
      els.dockBrand.style.backgroundImage = 'url("' + iconState.dataUrl + '")';
      els.dockBrand.title = '软件图标：' + (iconState.sourceName || '自定义') + '（点击更换）';
    } else {
      els.dockBrand.classList.remove('has-custom-icon');
      els.dockBrand.removeAttribute('data-custom');
      els.dockBrand.style.backgroundImage = '';
      els.dockBrand.title = '点击更换软件图标';
    }
  }

  function renderIconModal() {
    const modal = els.iconModal;
    const custom = iconState.active && iconState.dataUrl;
    const previewStyle = custom ? 'background-image:url("' + iconState.dataUrl + '")' : '';
    const sourceLine = custom
      ? '当前使用自定义图片：<b>' + escapeHtml(iconState.sourceName || '自定义图片') + '</b>'
      : '当前使用默认图标（暖铜色 W 徽标）';
    modal.innerHTML =
      '<div class="modal-card icon-modal-card">' +
        '<div class="modal-head"><span>自定义软件图标</span><button class="icon-btn" data-close="1" title="关闭">×</button></div>' +
        '<div class="icon-current">' +
          '<div class="icon-preview' + (custom ? ' custom' : '') + '" style="' + previewStyle + '">' + (custom ? '' : 'W') + '</div>' +
          '<div class="icon-current-meta">' +
            '<div class="icon-current-title">图标预览</div>' +
            '<div class="icon-current-sub">' + sourceLine + '</div>' +
          '</div>' +
        '</div>' +
        '<p class="icon-note">上传图片后会同时更新：<b>软件内图标</b>、<b>窗口与任务栏图标</b>、<b>桌面与开始菜单快捷方式图标</b>。' +
          '图片会自动裁剪成正方形，数据保存在本地，覆盖安装新版本也不会丢失。安装包与 exe 本体图标不受影响。</p>' +
          '<p class="icon-note icon-note-tip">提示：Windows 会缓存图标，桌面图标通常会自动刷新；若<b>任务栏图标</b>暂时没变，' +
          '完全退出软件后重新打开即可（必要时重启资源管理器）。</p>' +
        '<div class="icon-drop" data-drop="1">也可以把图片拖到这里上传</div>' +
        '<div class="modal-foot">' +
          (custom ? '<button class="btn-cancel btn-danger" data-reset="1" type="button">恢复默认</button>' : '') +
          '<button class="btn-cancel" data-close="1" type="button">取消</button>' +
          '<button class="btn-confirm" data-pick="1" type="button">选择图片</button>' +
        '</div>' +
      '</div>';

    modal.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { closeModal(modal); });
    });
    modal.onclick = function (event) { if (event.target === modal) closeModal(modal); };

    const resetBtn = modal.querySelector('[data-reset]');
    if (resetBtn) resetBtn.addEventListener('click', resetCustomIcon);
    modal.querySelector('[data-pick]').addEventListener('click', pickCustomIcon);

    const drop = modal.querySelector('[data-drop]');
    drop.addEventListener('click', pickCustomIcon);
    ['dragenter', 'dragover'].forEach(function (type) {
      drop.addEventListener(type, function (event) { event.preventDefault(); drop.classList.add('dragover'); });
    });
    ['dragleave', 'drop'].forEach(function (type) {
      drop.addEventListener(type, function (event) { event.preventDefault(); drop.classList.remove('dragover'); });
    });
    drop.addEventListener('drop', function (event) {
      const files = event.dataTransfer && event.dataTransfer.files;
      if (api && files && files.length && typeof api.getPathForFile === 'function') {
        const filePath = api.getPathForFile(files[0]);
        if (filePath) applyCustomIconFile(filePath);
      } else {
        toast('请点击此处选择图片上传');
      }
    });
  }

  function openIconModal() {
    renderIconModal();
    els.iconModal.hidden = false;
  }

  async function pickCustomIcon() {
    if (!api || typeof api.pickIcon !== 'function') { toast('请在桌面应用中更换图标'); return; }
    const filePath = await api.pickIcon();
    if (filePath) applyCustomIconFile(filePath);
  }

  async function applyCustomIconFile(filePath) {
    toast('正在应用图标…');
    const result = await api.applyIcon(filePath);
    if (!result || !result.ok) {
      toast('应用失败：' + ((result && result.message) || '未知错误'));
      return;
    }
    iconState = result.state || { active: true, dataUrl: null, sourceName: filePath };
    applyBrandIcon();
    renderIconModal();
    const shortcuts = result.shortcuts || {};
    const updated = shortcuts.updated;
    let msg = '图标已更新';
    if (updated) msg += '，已同步 ' + updated + ' 个快捷方式';
    else msg += '（当前未找到快捷方式，窗口图标已生效）';
    toast(msg);
    askRestart('图标已更新', '软件内图标已经生效。要让任务栏和快捷方式的图标也完全更新，需要重启软件。是否现在重启？');
  }

  // 换图标 / 恢复默认后询问是否重启，让任务栏与快捷方式图标完全生效
  function askRestart(title, message) {
    if (!api || typeof api.restartApp !== 'function') return;
    const restartIcon =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>';
    showConfirm(title, message, async function () {
      toast('正在重启…');
      try { await api.restartApp(); } catch (error) { toast('重启失败：' + (error && error.message ? error.message : error)); }
    }, '', { okLabel: '立即重启', okClass: 'wb-btn-primary', iconHtml: restartIcon });
  }

  async function resetCustomIcon() {
    const result = await api.resetIcon();
    if (!result || !result.ok) { toast('恢复失败：' + ((result && result.message) || '未知错误')); return; }
    iconState = result.state || { active: false, dataUrl: null, sourceName: null };
    applyBrandIcon();
    renderIconModal();
    toast('已恢复默认图标');
    askRestart('已恢复默认图标', '软件内图标已经恢复默认。要让任务栏和快捷方式也变回默认图标，需要重启软件。是否现在重启？');
  }

  function openAllModal() {
    const leaves = [];
    forEachLeaf(state.todo.customRoot, function (leaf) { if (!leaf.hidden) leaves.push(leaf); });
    const weeklyVisible = !state.todo.weeklyHidden;
    const validRegions = ['all', 'weekly', 'deleted'].concat(leaves.map(function (leaf) { return leaf.id; }));
    if (validRegions.indexOf(allFilter.region) < 0) allFilter.region = 'all';

    function buildRow(found, deletedGroup) {
      const item = found.item;
      let middle = '';
      if (!deletedGroup && found.weekly) {
        let days = '';
        for (let day = 1; day <= 6; day++) {
          days += '<option value="' + day + '"' + (item.weekday === day ? ' selected' : '') + '>' + DAY_NAMES[day] + '</option>';
        }
        days += '<option value="0"' + (item.weekday === 0 ? ' selected' : '') + '>' + DAY_NAMES[0] + '</option>';
        middle = '<select class="weekday-select">' + days + '</select>' +
          '<span class="all-meta">' + (Object.keys(item.delays || {}).length ? '有延迟设置' : DAY_NAMES[item.weekday] + ' 周待办') + '</span>';
      } else if (!deletedGroup) {
        let options = '';
        leaves.forEach(function (target) {
          options += '<option value="' + escapeHtml(target.id) + '"' +
            (target.id === found.leaf.id ? ' selected' : '') + '>' + escapeHtml(target.name) + '</option>';
        });
        middle = '<select class="region-select">' + options + '</select><span class="all-meta">仅一次</span>';
      } else {
        middle = '<span class="all-meta">' +
          (found.weekly ? DAY_NAMES[item.weekday] + ' 周待办' : escapeHtml(found.leaf.name) + ' · 仅一次') + '</span>';
      }
      const actions = deletedGroup
        ? '<button class="icon-btn tiny" data-restore="1" title="恢复">' + ICONS.restore + '</button>' +
          '<button class="icon-btn tiny danger" data-delete="1" title="彻底删除">×</button>'
        : '<button class="icon-btn tiny" data-edit="1" title="编辑">' + ICONS.edit + '</button>' +
          '<button class="icon-btn tiny danger" data-soft="1" title="从页面移除">×</button>';
      const isDone = found.weekly ? Object.keys(item.doneDates || {}).length : item.done;
      const regionKey = found.weekly ? 'weekly' : found.leaf.id;
      const searchText = item.content + ' ' +
        (found.weekly ? DAY_NAMES[item.weekday] + ' 周待办' : found.leaf.name + ' 仅一次') +
        ' ' + (isDone ? '已完成' : '未完成');
      return '<div class="all-row' + (deletedGroup ? ' deleted' : '') + '" data-id="' + escapeHtml(item.id) +
        '" data-region="' + escapeHtml(regionKey) + '" data-status="' + (isDone ? 'done' : 'active') +
        '" data-text="' + escapeHtml(searchText) + '">' +
        '<input type="checkbox"' + (deletedGroup ? ' disabled' : '') + (isDone ? ' checked' : '') + '>' +
        '<input type="text" value="' + escapeHtml(item.content) + '"' + (deletedGroup ? ' disabled' : '') + '>' +
        middle + actions + '</div>';
    }

    let regionOptions = '<option value="all"' + (allFilter.region === 'all' ? ' selected' : '') + '>全部分区</option>' +
      '<option value="weekly"' + (allFilter.region === 'weekly' ? ' selected' : '') + '>周待办</option>' +
      '<option value="deleted"' + (allFilter.region === 'deleted' ? ' selected' : '') + '>已删除</option>';
    leaves.forEach(function (leaf) {
      regionOptions += '<option value="' + escapeHtml(leaf.id) + '"' +
        (allFilter.region === leaf.id ? ' selected' : '') + '>' + escapeHtml(leaf.name) + '</option>';
    });
    let statusOptions = '<option value="all"' + (allFilter.status === 'all' ? ' selected' : '') + '>全部状态</option>' +
      '<option value="active"' + (allFilter.status === 'active' ? ' selected' : '') + '>未完成</option>' +
      '<option value="done"' + (allFilter.status === 'done' ? ' selected' : '') + '>已完成</option>';

    let html =
      '<div class="modal-card wide">' +
        '<div class="modal-head"><span>全部待办</span><button class="icon-btn" data-close="1">×</button></div>' +
        '<div class="all-filters">' +
          '<input id="allSearch" class="all-search" type="search" placeholder="搜索待办内容（支持空格分隔多个关键词）" value="' + escapeHtml(allFilter.query) + '">' +
          '<select id="allRegion" class="all-select" title="按分区筛选">' + regionOptions + '</select>' +
          '<select id="allStatus" class="all-select" title="按状态筛选">' + statusOptions + '</select>' +
          '<button id="allReset" class="all-reset" type="button">重置</button>' +
        '</div>' +
        '<div id="allList">';

    const activeWeekly = weeklyVisible ? state.todo.weeklyItems.filter(function (item) { return !item.deleted; }) : [];
    html += '<div class="all-group" data-group="weekly"><div class="all-group-title">周待办 <span>' +
      (weeklyVisible ? '每周循环，可修改内容与星期' : '已隐藏，取消隐藏后可见') + '</span></div>';
    if (!activeWeekly.length) html += '<div class="all-empty">' + (weeklyVisible ? '暂无周待办' : '周待办已隐藏') + '</div>';
    else activeWeekly.forEach(function (item) { html += buildRow({ item: item, weekly: true, leaf: null }, false); });
    html += '<div class="all-empty all-filter-empty" hidden>无匹配待办</div></div>';

    leaves.forEach(function (leaf) {
      const active = leaf.items.filter(function (item) { return !item.deleted; });
      html += '<div class="all-group" data-group="' + escapeHtml(leaf.id) + '"><div class="all-group-title">' +
        escapeHtml(leaf.name) + ' <span>仅一次待办</span></div>';
      if (!active.length) html += '<div class="all-empty">暂无待办</div>';
      else active.forEach(function (item) { html += buildRow({ item: item, weekly: false, leaf: leaf }, false); });
      html += '<div class="all-empty all-filter-empty" hidden>无匹配待办</div></div>';
    });

    const deletedItems = [];
    if (weeklyVisible) {
      state.todo.weeklyItems.forEach(function (item) {
        if (item.deleted) deletedItems.push({ item: item, weekly: true, leaf: null });
      });
    }
    leaves.forEach(function (leaf) {
      leaf.items.forEach(function (item) {
        if (item.deleted) deletedItems.push({ item: item, weekly: false, leaf: leaf });
      });
    });
    if (deletedItems.length) {
      html += '<div class="all-group" data-group="deleted"><div class="all-group-title">已删除 <span>可从这里恢复，或彻底删除</span></div>';
      deletedItems.forEach(function (found) { html += buildRow(found, true); });
      html += '<div class="all-empty all-filter-empty" hidden>无匹配待办</div></div>';
    }

    html += '</div></div>';
    els.allModal.innerHTML = html;
    els.allModal.hidden = false;
    const modal = els.allModal;

    modal.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { closeModal(modal); });
    });
    modal.onclick = function (event) { if (event.target === modal) closeModal(modal); };

    function applyAllFilter() {
      const terms = allFilter.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const filtering = terms.length > 0 || allFilter.region !== 'all' || allFilter.status !== 'all';
      modal.querySelectorAll('.all-group').forEach(function (group) {
        const key = group.dataset.group;
        let groupVisible = allFilter.region === 'all' ||
          key === allFilter.region ||
          (key === 'deleted' && allFilter.region !== 'deleted');
        if (allFilter.region === 'deleted') groupVisible = key === 'deleted';
        group.hidden = !groupVisible;
        let visible = 0;
        group.querySelectorAll('.all-row').forEach(function (row) {
          let show = groupVisible;
          if (allFilter.status !== 'all' && row.dataset.status !== allFilter.status) show = false;
          if (key === 'deleted' && allFilter.region !== 'all' && allFilter.region !== 'deleted' &&
              row.dataset.region !== allFilter.region) show = false;
          if (terms.length) {
            const text = (row.dataset.text || '').toLowerCase();
            if (!terms.every(function (term) { return text.indexOf(term) >= 0; })) show = false;
          }
          row.hidden = !show;
          if (show) visible++;
        });
        const emptyMark = group.querySelector(':scope > .all-empty:not(.all-filter-empty)');
        if (emptyMark) emptyMark.hidden = filtering;
        const filterEmpty = group.querySelector('.all-filter-empty');
        if (filterEmpty) filterEmpty.hidden = !filtering || visible > 0;
      });
    }

    const searchInput = modal.querySelector('#allSearch');
    const regionSelect = modal.querySelector('#allRegion');
    const statusSelect = modal.querySelector('#allStatus');
    searchInput.addEventListener('input', function () { allFilter.query = searchInput.value; applyAllFilter(); });
    regionSelect.addEventListener('change', function () { allFilter.region = regionSelect.value; applyAllFilter(); });
    statusSelect.addEventListener('change', function () { allFilter.status = statusSelect.value; applyAllFilter(); });
    modal.querySelector('#allReset').addEventListener('click', function () {
      allFilter.query = '';
      allFilter.region = 'all';
      allFilter.status = 'all';
      searchInput.value = '';
      regionSelect.value = 'all';
      statusSelect.value = 'all';
      applyAllFilter();
    });
    applyAllFilter();

    modal.querySelectorAll('.all-row').forEach(function (row) {
      const found = findTodoItem(row.dataset.id);
      if (!found) return;

      const restore = row.querySelector('[data-restore]');
      const permanent = row.querySelector('[data-delete]');
      const soft = row.querySelector('[data-soft]');
      const edit = row.querySelector('[data-edit]');

      if (restore) {
        restore.addEventListener('click', function () {
          found.item.deleted = false;
          save();
          render();
          openAllModal();
          toast('待办已恢复');
        });
      }
      if (permanent) {
        permanent.addEventListener('click', function () {
          showConfirm('彻底删除待办', '确定彻底删除这条待办吗？此操作不可恢复。', function () {
            if (found.weekly) {
              const index = state.todo.weeklyItems.indexOf(found.item);
              if (index >= 0) state.todo.weeklyItems.splice(index, 1);
            } else {
              const index = found.leaf.items.indexOf(found.item);
              if (index >= 0) found.leaf.items.splice(index, 1);
            }
            save();
            render();
            openAllModal();
            toast('待办已彻底删除');
          }, '彻底删除');
        });
      }
      if (soft) {
        soft.addEventListener('click', function () {
          found.item.deleted = true;
          save();
          render();
          openAllModal();
          toast('已从页面移除，可在“已删除”中恢复或彻底删除');
        });
      }
      if (edit) {
        edit.addEventListener('click', function () {
          closeModal(modal);
          openEditTodoModal(found);
        });
      }

      const checkbox = row.querySelector('input[type="checkbox"]');
      const textInput = row.querySelector('input[type="text"]');
      const select = row.querySelector('select');

      checkbox.addEventListener('change', function () {
        if (found.weekly) {
          const key = dateKey(weekdayDate(found.item.weekday, new Date()));
          found.item.doneDates = found.item.doneDates || {};
          if (checkbox.checked) found.item.doneDates[key] = true;
          else delete found.item.doneDates[key];
        } else {
          found.item.done = checkbox.checked;
        }
        save();
        render();
      });
      textInput.addEventListener('change', function () {
        const value = textInput.value.trim();
        if (value) found.item.content = value;
        else textInput.value = found.item.content;
        save();
        render();
      });
      if (select) {
        select.addEventListener('change', function () {
          if (found.weekly) {
            found.item.weekday = Number(select.value);
            found.item.delays = {};
            found.item.doneDates = {};
          } else {
            const target = findLeaf(state.todo.customRoot, select.value);
            if (!target) return;
            const index = found.leaf.items.indexOf(found.item);
            if (index >= 0) found.leaf.items.splice(index, 1);
            target.items.push(found.item);
            found.leaf = target;
          }
          save();
          render();
          openAllModal();
        });
      }
    });
  }

  /* ---------------- notes dock ---------------- */

  function ensureNoteState() {
    if (!state.notes || typeof state.notes !== 'object') state.notes = {};
    const root = state.notes.customRoot;
    if (!root || (root.type !== 'leaf' && root.type !== 'split')) {
      state.notes.customRoot = { id: uid(), type: 'leaf', name: '常用备注', notes: [], hidden: false };
    }
    forEachLeaf(state.notes.customRoot, function (leaf) {
      if (!Array.isArray(leaf.notes)) leaf.notes = [];
      if (typeof leaf.hidden !== 'boolean') leaf.hidden = false;
    });
  }

  function visibleNoteLeaves() {
    const leaves = [];
    forEachLeaf(state.notes.customRoot, function (leaf) { if (!leaf.hidden) leaves.push(leaf); });
    return leaves;
  }

  function findNoteItem(id) {
    let found = null;
    forEachLeaf(state.notes.customRoot, function (leaf) {
      const item = leaf.notes.find(function (entry) { return entry.id === id; });
      if (item) found = { item: item, leaf: leaf };
    });
    return found;
  }

  async function firstMissingNotePath(note) {
    if (!api || !note) return null;
    const paths = [];
    if (note.path) paths.push({ kind: 'file', index: -1, path: note.path });
    (note.attachments || []).forEach(function (attachment, index) {
      if (attachment.path) paths.push({ kind: 'attachment', index: index, path: attachment.path });
    });
    for (const entry of paths) {
      const info = await api.stat(entry.path);
      if (!info || info.isDirectory) return entry;
    }
    return null;
  }

  function applyNotePathFix(note, found, target) {
    if (!found) return;
    if (found.kind === 'file') note.path = target;
    else if (note.attachments && note.attachments[found.index]) note.attachments[found.index].path = target;
  }

  function beginNotePathFix(note, found, metaEl) {
    if (!found || !metaEl) return;
    startInlinePathRename(metaEl, found.path, function (target) {
      applyNotePathFix(note, found, target);
    }, function () { render(); });
  }

  async function openNoteFile(item) {
    if (!api) { toast('预览模式无法打开文件'); return; }
    const info = await api.stat(item.path);
    if (!info || info.isDirectory) {
      toast('文件路径已失效，请点击备注中的“路径失效”修改文件名重新匹配');
      const meta = document.querySelector('.note-item[data-note-id="' + item.id + '"] .note-preview');
      if (meta) beginNotePathFix(item, { kind: 'file', index: -1, path: item.path }, meta);
      return;
    }
    const error = await api.openPath(item.path);
    if (error) toast('打开失败：' + error);
  }

  async function markMissingNotes() {
    if (!api || activeDock !== 'notes') return;
    const elements = Array.from(document.querySelectorAll('.note-item[data-note-id]'));
    for (const element of elements) {
      const found = findNoteItem(element.dataset.noteId);
      if (!found) continue;
      const missing = await firstMissingNotePath(found.item);
      const current = document.querySelector('.note-item[data-note-id="' + found.item.id + '"]');
      if (!current) continue;
      current.classList.toggle('note-missing', !!missing);
      const meta = current.querySelector('.note-preview');
      if (!meta) continue;
      if (!missing) {
        current.title = found.item.kind === 'wps' ? found.item.path : '双击打开';
        continue;
      }
      current.title = missing.path;
      meta.textContent = (missing.kind === 'file' ? '文件路径失效' : '附件路径失效') + ' · 点击修改文件名重新匹配';
      meta.classList.add('path-missing');
      meta.onclick = function () { beginNotePathFix(found.item, missing, meta); };
    }
  }

  function applyNoteUpdate(payload) {
    if (!payload || !payload.id || !state || !state.notes) return;
    const found = findNoteItem(payload.id);
    if (!found) return;
    ['title', 'content', 'outline', 'view', 'attachments', 'mindOffsets', 'mindWidths', 'x', 'y', 'width', 'height', 'pinned'].forEach(function (key) {
      if (payload[key] !== undefined) found.item[key] = payload[key];
    });
    save();
  }

  async function openPinnedNote(item) {
    if (!api) { toast('钉桌面需要在桌面应用中运行'); return; }
    const ok = await api.openNoteWindow({
      id: item.id,
      title: item.title || '文本备注',
      content: item.content || '',
      x: item.x,
      y: item.y,
      width: item.width,
      height: item.height,
      pinned: item.pinned !== false,
      attachments: item.attachments || []
    });
    if (ok === false) toast('打开备注窗口失败');
  }

  async function openMindNote(item) {
    if (!api) { toast('思维导图编辑需要桌面应用'); return; }
    const ok = await api.openMindWindow({
      id: item.id,
      title: item.title || '思维导图',
      outline: item.outline || '中心主题\n  一级主题\n    二级主题',
      view: item.view || 'mind',
      attachments: item.attachments || []
    });
    if (ok === false) toast('打开思维导图失败');
  }

  function renderNoteView() {
    const wrapper = document.createElement('div');
    wrapper.className = 'node node-row note-view';
    const custom = renderNode(state.notes.customRoot, 'notes');
    custom.style.flexGrow = '1';
    wrapper.appendChild(custom);
    return wrapper;
  }

  function renderNoteLeaf(leaf) {
    const element = document.createElement('section');
    element.className = 'leaf note-leaf' + (leaf.hidden ? ' leaf-hidden' : '');
    element.dataset.leafId = leaf.id;
    element.addEventListener('pointerdown', function () {
      if (activeLeafId !== leaf.id) {
        activeLeafId = leaf.id;
        save();
        updateActiveClasses();
      }
    });

    const header = document.createElement('div');
    header.className = 'leaf-header';
    header.innerHTML =
      '<div class="leaf-title-wrap">' +
        '<span class="leaf-dot"></span>' +
        '<input class="leaf-name" value="' + escapeHtml(leaf.name) + '" readonly title="双击重命名">' +
        '<span class="leaf-count">' + leaf.notes.length + '</span>' +
      '</div>' +
      '<div class="leaf-actions">' +
        (leaf.hidden ? '<span class="fixed-badge">已隐藏</span>' : '') +
        '<button class="icon-btn" data-action="hide" title="' + (leaf.hidden ? '取消隐藏分区' : '隐藏分区') + '">' +
          (leaf.hidden ? ICONS.eyeOff : ICONS.eye) + '</button>' +
        '<button class="icon-btn" data-action="add" title="添加备注">' + ICONS.plus + '</button>' +
        '<button class="icon-btn" data-action="split" title="拆分此分区">' + ICONS.layout + '</button>' +
        '<button class="icon-btn' + (noteBulkKey === leaf.id ? ' active' : '') + '" data-action="bulk" title="批量操作">' + ICONS.batch + '</button>' +
        '<button class="icon-btn danger" data-action="delete" title="删除此分区">' + ICONS.close + '</button>' +
      '</div>';

    const nameInput = header.querySelector('.leaf-name');
    header.querySelector('[data-action="bulk"]').addEventListener('click', function (event) {
      event.stopPropagation();
      toggleNoteBulkMode(leaf.id);
    });
    nameInput.addEventListener('dblclick', function () {
      nameInput.readOnly = false;
      nameInput.focus();
      nameInput.select();
    });
    nameInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') nameInput.blur();
      if (event.key === 'Escape') { nameInput.value = leaf.name; nameInput.blur(); }
    });
    nameInput.addEventListener('blur', function () {
      nameInput.readOnly = true;
      const value = nameInput.value.trim();
      if (value && value !== leaf.name) {
        leaf.name = value;
        save();
      } else {
        nameInput.value = leaf.name;
      }
    });

    header.querySelector('[data-action="hide"]').addEventListener('click', function () {
      leaf.hidden = !leaf.hidden;
      saveAndRender();
      toast(leaf.hidden ? '备注分区已隐藏' : '备注分区已显示');
    });
    header.querySelector('[data-action="add"]').addEventListener('click', function () {
      openNoteModal(leaf.id);
    });
    header.querySelector('[data-action="split"]').addEventListener('click', function (event) {
      openPopover(leaf.id, event.currentTarget);
    });
    header.querySelector('[data-action="delete"]').addEventListener('click', function () {
      if (countLeaves(state.notes.customRoot) <= 1) { toast('至少保留一个备注分区'); return; }
      showConfirm('删除备注分区', '确定删除备注分区「' + leaf.name + '」吗？备注只会从页面移除，WPS 原文件不会删除。', function () {
        const result = removeLeaf(state.notes.customRoot, leaf.id);
        if (!result) return;
        state.notes.customRoot = result;
        if (activeLeafId === leaf.id) activeLeafId = firstLeafId(state.notes.customRoot);
        saveAndRender();
      }, '确定删除');
    });

    element.appendChild(header);
    if (noteBulkKey === leaf.id) element.appendChild(renderNoteBulkBar(leaf));
    element.appendChild(renderNoteArea(leaf));
    return element;
  }

  function noteBulkTargetLeaves(leafId) {
    return visibleNoteLeaves().filter(function (leaf) { return leaf.id !== leafId; });
  }

  function exitNoteBulkMode() {
    noteBulkKey = null;
    noteBulkSelected.clear();
    noteBulkTargetId = null;
  }

  function toggleNoteBulkMode(leafId) {
    if (noteBulkKey === leafId) {
      exitNoteBulkMode();
      render();
      return;
    }
    noteBulkKey = leafId;
    noteBulkSelected.clear();
    const options = noteBulkTargetLeaves(leafId);
    noteBulkTargetId = options.length ? options[0].id : null;
    render();
  }

  function renderNoteBulkBar(leaf) {
    const bar = document.createElement('div');
    bar.className = 'bulk-bar';
    const options = noteBulkTargetLeaves(leaf.id);
    bar.innerHTML =
      '<button class="bulk-btn" data-bulk="all">全选</button>' +
      '<span class="bulk-count">已选 ' + noteBulkSelected.size + '</span>' +
      '<select class="bulk-select">' + options.map(function (target) {
        return '<option value="' + escapeHtml(target.id) + '"' +
          (target.id === noteBulkTargetId ? ' selected' : '') + '>' + escapeHtml(target.name) + '</option>';
      }).join('') + '</select>' +
      '<button class="bulk-btn" data-bulk="move">移动</button>' +
      '<button class="bulk-btn danger" data-bulk="remove">移除</button>' +
      '<button class="bulk-btn" data-bulk="exit">退出</button>';
    bar.querySelector('.bulk-select').addEventListener('change', function (event) {
      noteBulkTargetId = event.target.value;
    });
    bar.querySelector('[data-bulk="all"]').addEventListener('click', function () {
      leaf.notes.forEach(function (note) { noteBulkSelected.add(note.id); });
      render();
    });
    bar.querySelector('[data-bulk="move"]').addEventListener('click', function () {
      if (!noteBulkSelected.size) { toast('请先选择备注'); return; }
      const target = findLeaf(state.notes.customRoot, noteBulkTargetId);
      if (!target || target.id === leaf.id) { toast('请选择其他分区'); return; }
      const moved = leaf.notes.filter(function (note) { return noteBulkSelected.has(note.id); });
      leaf.notes = leaf.notes.filter(function (note) { return !noteBulkSelected.has(note.id); });
      moved.forEach(function (note) { target.notes.push(note); });
      exitNoteBulkMode();
      saveAndRender();
      toast('已移动 ' + moved.length + ' 个备注');
    });
    bar.querySelector('[data-bulk="remove"]').addEventListener('click', function () {
      if (!noteBulkSelected.size) { toast('请先选择备注'); return; }
      showConfirm('移除备注', '确定从页面移除选中的 ' + noteBulkSelected.size + ' 个备注吗？WPS 原文件不会删除。', function () {
        leaf.notes = leaf.notes.filter(function (note) { return !noteBulkSelected.has(note.id); });
        exitNoteBulkMode();
        saveAndRender();
        toast('已从页面移除，电脑中的原文件未删除');
      }, '确定移除');
    });
    bar.querySelector('[data-bulk="exit"]').addEventListener('click', function () {
      exitNoteBulkMode();
      render();
    });
    return bar;
  }

  function renderNoteArea(leaf) {
    const area = document.createElement('div');
    area.className = 'todo-area note-area';
    area.dataset.leafId = leaf.id;

    if (leaf.hidden) {
      const empty = document.createElement('div');
      empty.className = 'empty-mini';
      empty.textContent = '此分区已隐藏，点击标题栏的眼睛图标恢复显示';
      area.appendChild(empty);
      return area;
    }
    if (!leaf.notes.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-mini';
      empty.innerHTML = '暂无备注，点击上方 <b>＋</b> 添加';
      area.appendChild(empty);
    } else {
      leaf.notes.forEach(function (item) { area.appendChild(renderNoteItem(item, leaf)); });
    }

    area.addEventListener('dragover', function (event) {
      if (Array.from(event.dataTransfer.types || []).indexOf(NOTE_MIME) < 0) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      area.classList.add('drag-over');
    });
    area.addEventListener('dragleave', function (event) {
      if (!area.contains(event.relatedTarget)) area.classList.remove('drag-over');
    });
    area.addEventListener('drop', function (event) {
      if (Array.from(event.dataTransfer.types || []).indexOf(NOTE_MIME) < 0) return;
      event.preventDefault();
      event.stopPropagation();
      area.classList.remove('drag-over');
      handleNoteDrop(event, leaf.id, null);
    });
    return area;
  }

  function renderNoteItem(item, leaf) {
    const element = document.createElement('div');
    element.className = 'note-item' + (item.kind === 'wps' ? ' note-wps' : '');
    element.draggable = true;
    element.dataset.noteId = item.id;
    element.title = item.kind === 'wps' ? item.path : '双击钉到桌面';

    const icon = item.kind === 'wps'
      ? fileIcon({ path: item.path || 'file.' + (item.wpsType || 'xlsx'), isDirectory: false })
      : { cls: 'txt', text: ICONS.note };
    const attachmentText = item.attachments && item.attachments.length
      ? ' · 附件 ' + item.attachments.length : '';
    const preview = item.kind === 'wps'
      ? String(item.wpsType || '').toUpperCase() + ' 文件 · ' + parentName(item.path) + attachmentText
      : item.kind === 'mind'
        ? '思维导图 · ' + String(item.title || '未命名导图') + attachmentText
        : (String(item.content || '').replace(/\s+/g, ' ').slice(0, 60) || '空白文本备注') + attachmentText;

    element.innerHTML =
      (noteBulkKey === leaf.id
        ? '<input type="checkbox" class="note-check"' + (noteBulkSelected.has(item.id) ? ' checked' : '') + '>'
        : '') +
      '<div class="file-icon ' + icon.cls + '">' + icon.text + '</div>' +
      '<div class="note-body">' +
        '<div class="note-title">' + escapeHtml(item.title || '未命名备注') + '</div>' +
        '<div class="note-preview">' + escapeHtml(preview) + '</div>' +
      '</div>' +
      '<div class="note-actions">' +
        (item.kind === 'text'
          ? '<button class="icon-btn tiny" data-action="pin" title="钉到桌面">' + ICONS.pin + '</button>'
          : item.kind === 'mind'
            ? '<button class="icon-btn tiny" data-action="pin" title="打开思维导图">' + ICONS.pin + '</button>'
            : '<button class="icon-btn tiny" data-action="show" title="在文件夹中显示">' + ICONS.folderOpen + '</button>') +
        (item.attachments && item.attachments.length
          ? '<button class="icon-btn tiny" data-action="attachments" title="附件（' + item.attachments.length + '）">' + ICONS.folderOpen + '</button>'
          : '') +
        '<button class="icon-btn tiny" data-action="edit" title="编辑备注">' + ICONS.edit + '</button>' +
        '<button class="icon-btn tiny danger" data-action="remove" title="从页面移除">' + ICONS.close + '</button>' +
      '</div>';

    element.addEventListener('dblclick', function () {
      if (noteBulkKey === leaf.id) return;
      if (item.kind === 'text') openPinnedNote(item);
      else if (item.kind === 'mind') openMindNote(item);
      else openNoteFile(item);
    });

    const noteCheck = element.querySelector('.note-check');
    if (noteCheck) {
      element.classList.toggle('selected', noteBulkSelected.has(item.id));
      noteCheck.addEventListener('change', function () {
        if (noteCheck.checked) noteBulkSelected.add(item.id);
        else noteBulkSelected.delete(item.id);
        element.classList.toggle('selected', noteCheck.checked);
        const count = document.querySelector('.note-leaf .bulk-count');
        if (count) count.textContent = '已选 ' + noteBulkSelected.size;
      });
    }

    const pinBtn = element.querySelector('[data-action="pin"]');
    if (pinBtn) pinBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      if (item.kind === 'mind') openMindNote(item);
      else openPinnedNote(item);
    });
    const showBtn = element.querySelector('[data-action="show"]');
    if (showBtn) showBtn.addEventListener('click', async function (event) {
      event.stopPropagation();
      if (!api) { toast('预览模式不可用'); return; }
      const info = await api.stat(item.path);
      if (!info || info.isDirectory) {
        toast('文件路径已失效，请点击“路径失效”修改文件名重新匹配');
        const meta = element.querySelector('.note-preview');
        if (meta) beginNotePathFix(item, { kind: 'file', index: -1, path: item.path }, meta);
        return;
      }
      await api.showItemInFolder(item.path);
    });
    const attachmentsBtn = element.querySelector('[data-action="attachments"]');
    if (attachmentsBtn) attachmentsBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      openAttachmentsModal(item.id);
    });
    element.querySelector('[data-action="edit"]').addEventListener('click', function (event) {
      event.stopPropagation();
      openNoteModal(leaf.id, item);
    });
    element.querySelector('[data-action="remove"]').addEventListener('click', function (event) {
      event.stopPropagation();
      const suffix = item.kind === 'wps' ? ' WPS 原文件不会删除。' : '';
      showConfirm('移除备注', '确定从页面移除备注「' + (item.title || '未命名备注') + '」吗？' + suffix, function () {
        const index = leaf.notes.findIndex(function (entry) { return entry.id === item.id; });
        if (index >= 0) leaf.notes.splice(index, 1);
        saveAndRender();
        toast('备注已从页面移除');
      }, '确定移除');
    });

    element.addEventListener('dragstart', function (event) {
      event.dataTransfer.setData(NOTE_MIME, JSON.stringify({ itemId: item.id, from: leaf.id }));
      event.dataTransfer.effectAllowed = 'move';
      element.classList.add('dragging');
    });
    element.addEventListener('dragend', function () { element.classList.remove('dragging'); });
    element.addEventListener('dragover', function (event) {
      if (Array.from(event.dataTransfer.types || []).indexOf(NOTE_MIME) < 0) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      element.classList.add('drop-before');
    });
    element.addEventListener('dragleave', function () { element.classList.remove('drop-before'); });
    element.addEventListener('drop', function (event) {
      if (Array.from(event.dataTransfer.types || []).indexOf(NOTE_MIME) < 0) return;
      event.preventDefault();
      event.stopPropagation();
      element.classList.remove('drop-before');
      handleNoteDrop(event, leaf.id, item.id);
    });
    return element;
  }

  function handleNoteDrop(event, targetKey, beforeId) {
    let payload;
    try { payload = JSON.parse(event.dataTransfer.getData(NOTE_MIME)); } catch (error) { return; }
    if (!payload || !payload.itemId) return;
    const sourceLeaf = findLeaf(state.notes.customRoot, payload.from);
    const targetLeaf = findLeaf(state.notes.customRoot, targetKey);
    if (!sourceLeaf || !targetLeaf) return;
    const index = sourceLeaf.notes.findIndex(function (entry) { return entry.id === payload.itemId; });
    if (index < 0) return;
    const item = sourceLeaf.notes.splice(index, 1)[0];
    const insertAt = beforeId ? targetLeaf.notes.findIndex(function (entry) { return entry.id === beforeId; }) : -1;
    if (insertAt < 0) targetLeaf.notes.push(item);
    else targetLeaf.notes.splice(insertAt, 0, item);
    saveAndRender();
  }

  function openNoteModal(regionId, editingItem) {
    const leaves = visibleNoteLeaves();
    if (!leaves.length) { toast('请先创建可见的备注分区'); return; }
    const selectedId = editingItem && findNoteItem(editingItem.id)
      ? findNoteItem(editingItem.id).leaf.id
      : (regionId || activeLeafId || leaves[0].id);
    let type = editingItem ? editingItem.kind : 'text';
    let wpsType = editingItem && editingItem.wpsType ? editingItem.wpsType : 'xlsx';
    let pendingAttachments = editingItem && Array.isArray(editingItem.attachments)
      ? editingItem.attachments.slice() : [];

    let regionOptions = '';
    leaves.forEach(function (leaf) {
      regionOptions += '<option value="' + escapeHtml(leaf.id) + '"' +
        (leaf.id === selectedId ? ' selected' : '') + '>' + escapeHtml(leaf.name) + '</option>';
    });
    let wpsButtons = '';
    [{ ext: 'xlsx', label: '表格 xlsx' }, { ext: 'docx', label: '文字 docx' }, { ext: 'pptx', label: '演示 pptx' }].forEach(function (entry) {
      wpsButtons += '<button type="button" class="tag-option" data-ext="' + entry.ext + '">' + entry.label + '</button>';
    });
    let attachmentHtml = pendingAttachments.map(function (attachment, index) {
      return '<div class="attachment-row" data-pending="' + index + '">' +
        '<span class="file-icon other">A</span>' +
        '<div class="attachment-info"><div class="attachment-name">' +
        escapeHtml(baseName(attachment.path)) + '</div>' +
        '<div class="attachment-path">' + escapeHtml(attachment.path) + '</div></div>' +
        '<button class="bulk-btn danger" data-remove-attachment="' + index + '">移除</button>' +
        '</div>';
    }).join('');

    els.noteModal.innerHTML =
      '<div class="modal-card">' +
        '<div class="modal-head"><span>' + (editingItem ? '编辑备注' : '添加备注') + '</span><button class="icon-btn" data-close="1">×</button></div>' +
        '<label class="modal-label">备注标题</label>' +
        '<input id="noteTitle" class="modal-input" value="' + escapeHtml(editingItem ? editingItem.title : '') + '" placeholder="例如：会议记录">' +
        '<label class="modal-label">备注类型</label>' +
        '<div class="tag-row">' +
          '<button type="button" class="tag-option" data-kind="text">纯文本备注</button>' +
          '<button type="button" class="tag-option" data-kind="wps">WPS 文件</button>' +
          '<button type="button" class="tag-option" data-kind="mind">思维导图</button>' +
        '</div>' +
        '<div id="noteTextPanel">' +
          '<label class="modal-label">备注内容</label>' +
          '<textarea id="noteContent" class="modal-textarea" placeholder="输入备注内容...">' + escapeHtml(editingItem ? (editingItem.content || '') : '') + '</textarea>' +
        '</div>' +
        '<div id="noteWpsPanel" hidden>' +
          '<label class="modal-label">新建文件类型</label>' +
          '<div class="tag-row" id="noteWpsTypes">' + wpsButtons + '</div>' +
        '</div>' +
        '<div id="noteMindPanel" hidden>' +
          '<label class="modal-label">大纲内容（用缩进表示层级）</label>' +
          '<textarea id="noteOutline" class="modal-textarea" placeholder="# 中心主题&#10;- 一级主题&#10;  - 二级主题">' +
            escapeHtml(editingItem ? (editingItem.outline || '') : '# 中心主题\n- 一级主题\n  - 二级主题') +
          '</textarea>' +
        '</div>' +
        '<label class="modal-label">附件（可拖拽文件到下方区域）</label>' +
        '<div class="attachment-dropzone" id="noteAttachmentDrop">' +
          '<div class="attachment-list" id="noteAttachmentList">' +
            (attachmentHtml || '<div class="all-empty">暂无附件，可拖入文件</div>') +
          '</div>' +
          '<button type="button" class="ghost-btn" id="addNoteAttachments" style="margin-top:8px">选择附件文件</button>' +
        '</div>' +
        '<label class="modal-label">放入分区</label>' +
        '<select id="noteRegion" class="all-select">' + regionOptions + '</select>' +
        '<div class="modal-foot">' +
          '<button class="btn-cancel" data-close="1">取消</button>' +
          '<button class="btn-confirm" data-submit="1">' + (editingItem ? '保存' : '创建') + '</button>' +
        '</div>' +
      '</div>';
    els.noteModal.hidden = false;
    const modal = els.noteModal;

    function syncType() {
      modal.querySelectorAll('[data-kind]').forEach(function (button) {
        button.classList.toggle('active', button.dataset.kind === type);
        button.disabled = !!editingItem;
      });
      modal.querySelector('#noteTextPanel').hidden = type !== 'text';
      modal.querySelector('#noteWpsPanel').hidden = type !== 'wps';
      modal.querySelector('#noteMindPanel').hidden = type !== 'mind';
      modal.querySelectorAll('[data-ext]').forEach(function (button) {
        button.classList.toggle('active', button.dataset.ext === wpsType);
        button.disabled = !!editingItem;
      });
    }
    modal.querySelectorAll('[data-kind]').forEach(function (button) {
      button.addEventListener('click', function () { type = button.dataset.kind; syncType(); });
    });
    modal.querySelectorAll('[data-ext]').forEach(function (button) {
      button.addEventListener('click', function () { wpsType = button.dataset.ext; syncType(); });
    });
    modal.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { closeModal(modal); });
    });
    modal.onclick = function (event) { if (event.target === modal) closeModal(modal); };

    function renderPendingAttachments() {
      const list = modal.querySelector('#noteAttachmentList');
      list.innerHTML = pendingAttachments.map(function (attachment, index) {
        return '<div class="attachment-row" data-pending="' + index + '">' +
          '<span class="file-icon other">A</span>' +
          '<div class="attachment-info"><div class="attachment-name">' +
          escapeHtml(baseName(attachment.path)) + '</div>' +
          '<div class="attachment-path">' + escapeHtml(attachment.path) + '</div></div>' +
          '<button class="bulk-btn danger" data-remove-attachment="' + index + '">移除</button>' +
          '</div>';
      }).join('') || '<div class="all-empty">暂无附件，可拖入文件</div>';
      list.querySelectorAll('[data-remove-attachment]').forEach(function (button) {
        button.addEventListener('click', function () {
          pendingAttachments.splice(Number(button.dataset.removeAttachment), 1);
          renderPendingAttachments();
        });
      });
    }

    function addPendingPaths(paths) {
      if (!paths || !paths.length) return;
      paths.forEach(function (path) { pendingAttachments.push({ path: path, addedAt: Date.now() }); });
      renderPendingAttachments();
      toast('已添加 ' + paths.length + ' 个附件');
    }

    modal.querySelector('#addNoteAttachments').addEventListener('click', async function () {
      if (!api) { toast('预览模式无法选择附件'); return; }
      addPendingPaths(await api.openFiles());
    });
    setupAttachmentDrop(modal.querySelector('#noteAttachmentDrop'), addPendingPaths);
    renderPendingAttachments();
    syncType();

    modal.querySelector('[data-submit]').addEventListener('click', async function () {
      const title = modal.querySelector('#noteTitle').value.trim() ||
        (type === 'text' ? '文本备注' : (type === 'mind' ? '思维导图' : '新建 WPS 备注'));
      const targetId = modal.querySelector('#noteRegion').value;
      const targetLeaf = findLeaf(state.notes.customRoot, targetId);
      if (!targetLeaf) { toast('请选择备注分区'); return; }

      if (editingItem) {
        const found = findNoteItem(editingItem.id);
        if (!found) { closeModal(modal); return; }
        found.item.title = title;
        if (found.item.kind === 'text') found.item.content = modal.querySelector('#noteContent').value;
        if (found.item.kind === 'mind') found.item.outline = modal.querySelector('#noteOutline').value;
        found.item.attachments = pendingAttachments;
        if (found.leaf.id !== targetId) {
          const index = found.leaf.notes.indexOf(found.item);
          if (index >= 0) found.leaf.notes.splice(index, 1);
          targetLeaf.notes.push(found.item);
        }
        closeModal(modal);
        saveAndRender();
        toast('备注已更新');
        return;
      }

      if (!api) { toast('创建备注需要桌面应用'); return; }
      if (type === 'text') {
        targetLeaf.notes.push({
          id: uid(), kind: 'text', title: title,
          content: modal.querySelector('#noteContent').value,
          attachments: pendingAttachments,
          pinned: true, createdAt: Date.now()
        });
        closeModal(modal);
        saveAndRender();
        toast('文本备注已创建，双击可钉到桌面');
        return;
      }
      if (type === 'mind') {
        targetLeaf.notes.push({
          id: uid(), kind: 'mind', title: title,
          outline: modal.querySelector('#noteOutline').value,
          view: 'mind', attachments: pendingAttachments,
          pinned: true, createdAt: Date.now()
        });
        closeModal(modal);
        saveAndRender();
        toast('思维导图已创建，双击可切换大纲与导图');
        return;
      }

      const target = await api.createWpsFile({
        extension: wpsType,
        defaultName: title.replace(/[\\/:*?"<>|]/g, '_')
      });
      if (!target) return;
      targetLeaf.notes.push({
        id: uid(), kind: 'wps', title: title, wpsType: wpsType,
        path: target, attachments: pendingAttachments, createdAt: Date.now()
      });
      closeModal(modal);
      saveAndRender();
      toast('已新建 WPS 文件：' + baseName(target));
    });
  }

  function openAttachmentsModal(noteId) {
    const found = findNoteItem(noteId);
    if (!found) return;
    const note = found.item;
    const attachments = Array.isArray(note.attachments) ? note.attachments : [];
    const rows = attachments.map(function (attachment, index) {
      return '<div class="attachment-row" data-index="' + index + '">' +
        '<span class="file-icon other">A</span>' +
        '<div class="attachment-info">' +
          '<div class="attachment-name">' + escapeHtml(baseName(attachment.path)) + '</div>' +
          '<div class="attachment-path">' + escapeHtml(attachment.path) + '</div>' +
        '</div>' +
        '<div class="attachment-actions">' +
          '<button class="bulk-btn" data-open="1">打开</button>' +
          '<button class="bulk-btn" data-rename="1">改名重连</button>' +
          '<button class="bulk-btn danger" data-remove="1">移除</button>' +
        '</div>' +
      '</div>';
    }).join('');

    els.attachmentsModal.innerHTML =
      '<div class="modal-card">' +
        '<div class="modal-head"><span>备注附件 · ' + escapeHtml(note.title || '未命名备注') + '</span><button class="icon-btn" data-close="1">×</button></div>' +
        '<p class="popover-desc">附件只会从备注中移除，不会删除电脑中的原文件。文件改名失效后可直接在这里改名重连，也可直接拖入文件添加附件。</p>' +
        '<div class="attachment-dropzone">' +
          '<div class="attachment-list">' + (rows || '<div class="all-empty">暂无附件，可拖入文件</div>') + '</div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn-cancel" data-add="1">添加附件</button>' +
          '<button class="btn-confirm" data-close="1">完成</button>' +
        '</div>' +
      '</div>';
    els.attachmentsModal.hidden = false;
    const modal = els.attachmentsModal;

    modal.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { closeModal(modal); });
    });
    modal.onclick = function (event) { if (event.target === modal) closeModal(modal); };

    async function refreshMissing() {
      for (const row of modal.querySelectorAll('.attachment-row')) {
        const index = Number(row.dataset.index);
        const attachment = attachments[index];
        if (!attachment) continue;
        const info = await api ? await api.stat(attachment.path) : null;
        const missing = !info || info.isDirectory;
        row.classList.toggle('attachment-missing', !!missing);
        const pathEl = row.querySelector('.attachment-path');
        pathEl.textContent = missing ? '路径失效 · 点击“改名重连”重新匹配' : attachment.path;
      }
    }
    if (api) refreshMissing();

    function addAttachmentPaths(paths) {
      if (!paths || !paths.length) return;
      if (!Array.isArray(note.attachments)) note.attachments = [];
      paths.forEach(function (path) { note.attachments.push({ path: path, addedAt: Date.now() }); });
      save();
      render();
      openAttachmentsModal(noteId);
      toast('已添加 ' + paths.length + ' 个附件');
    }

    modal.querySelector('[data-add]').addEventListener('click', async function () {
      if (!api) { toast('预览模式无法添加附件'); return; }
      addAttachmentPaths(await api.openFiles());
    });
    setupAttachmentDrop(modal.querySelector('.attachment-dropzone'), addAttachmentPaths);

    modal.querySelectorAll('.attachment-row').forEach(function (row) {
      const index = Number(row.dataset.index);
      const attachment = attachments[index];
      const nameEl = row.querySelector('.attachment-name');
      row.querySelector('[data-open]').addEventListener('click', async function () {
        if (!api) { toast('预览模式无法打开附件'); return; }
        const info = await api.stat(attachment.path);
        if (!info || info.isDirectory) {
          toast('附件路径已失效，请点击“改名重连”');
          startInlinePathRename(nameEl, attachment.path, function (target) { attachment.path = target; }, function () {
            save();
            render();
            openAttachmentsModal(noteId);
          });
          return;
        }
        const error = await api.openPath(attachment.path);
        if (error) toast('打开失败：' + error);
      });
      row.querySelector('[data-rename]').addEventListener('click', function () {
        startInlinePathRename(nameEl, attachment.path, function (target) { attachment.path = target; }, function () {
          save();
          render();
          openAttachmentsModal(noteId);
        });
      });
      row.querySelector('[data-remove]').addEventListener('click', function () {
        showConfirm('移除附件', '从备注中移除附件「' + baseName(attachment.path) + '」吗？电脑中的原文件不会删除。', function () {
          note.attachments.splice(index, 1);
          save();
          render();
          openAttachmentsModal(noteId);
          toast('附件已从备注中移除');
        }, '确定移除');
      });
    });
  }

  function openNotesModal() {
    els.notesModal.innerHTML =
      '<div class="modal-card">' +
        '<div class="modal-head"><span>管理备注分区</span><button class="icon-btn" data-close="1">×</button></div>' +
        '<p class="popover-desc">隐藏的分区仍保留内容，可在这里或分区标题栏恢复显示。</p>' +
        '<div class="notes-manage-list">' +
        (function () {
          let rows = '';
          forEachLeaf(state.notes.customRoot, function (leaf) {
            rows += '<div class="notes-manage-row">' +
              '<span class="notes-manage-name">' + escapeHtml(leaf.name) + '</span>' +
              '<span class="notes-manage-meta">' + leaf.notes.length + ' 条备注' + (leaf.hidden ? ' · 已隐藏' : '') + '</span>' +
              '<button class="bulk-btn" data-toggle="' + escapeHtml(leaf.id) + '">' + (leaf.hidden ? '显示' : '隐藏') + '</button>' +
              '</div>';
          });
          return rows;
        })() +
        '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn-cancel" data-reset-layout="1">整理布局</button>' +
          '<button class="btn-confirm" data-close="1">完成</button>' +
        '</div>' +
      '</div>';
    els.notesModal.hidden = false;
    const modal = els.notesModal;
    modal.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { closeModal(modal); });
    });
    modal.onclick = function (event) { if (event.target === modal) closeModal(modal); };
    modal.querySelector('[data-reset-layout]').addEventListener('click', function () {
      showConfirm('整理备注布局', '将所有备注合并到一个分区并重置分区布局吗？备注内容不会删除。', function () {
        const allNotes = [];
        forEachLeaf(state.notes.customRoot, function (leaf) {
          leaf.notes.forEach(function (note) { allNotes.push(note); });
        });
        const leaf = { id: uid(), type: 'leaf', name: '常用备注', notes: allNotes, hidden: false };
        state.notes.customRoot = leaf;
        activeLeafId = leaf.id;
        saveAndRender();
        openNotesModal();
        toast('备注布局已整理，内容已保留');
      }, undefined, { okLabel: '确定整理', okClass: 'wb-btn-primary', iconHtml: NOTE_INFO_ICON, iconClass: 'is-info' });
    });
    modal.querySelectorAll('[data-toggle]').forEach(function (button) {
      button.addEventListener('click', function () {
        const leaf = findLeaf(state.notes.customRoot, button.dataset.toggle);
        if (!leaf) return;
        leaf.hidden = !leaf.hidden;
        save();
        render();
        openNotesModal();
      });
    });
  }

  /* ---------------- notes search ---------------- */

  let noteSearchTimer = null;

  function noteSearchKeywords(value) {
    return String(value || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  }

  function findKeywordHit(text, keywords) {
    const lower = String(text || '').toLowerCase();
    return keywords.every(function (keyword) { return lower.indexOf(keyword) >= 0; });
  }

  function highlightMatch(text, keywords) {
    let html = escapeHtml(String(text || ''));
    keywords.forEach(function (keyword) {
      const escaped = escapeHtml(keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!escaped) return;
      html = html.replace(new RegExp(escaped, 'gi'), function (match) { return '<mark>' + match + '</mark>'; });
    });
    return html;
  }

  function noteSearchFields(item) {
    const fields = [{ label: '标题', text: item.title || '' }];
    if (item.kind === 'text') fields.push({ label: '正文', text: item.content || '' });
    else if (item.kind === 'mind') fields.push({ label: '大纲', text: item.outline || '' });
    else if (item.kind === 'wps') fields.push({ label: '路径', text: item.path || '' });
    (item.attachments || []).forEach(function (attachment) {
      fields.push({ label: '附件', text: attachment.path || '' });
    });
    return fields;
  }

  function buildHitSummary(fields, keywords, documentText) {
    const parts = [];
    function add(label, text) {
      if (!text || !findKeywordHit(text, keywords)) return;
      const normalized = String(text).replace(/\s+/g, ' ');
      let at = normalized.toLowerCase().indexOf(keywords[0]);
      if (at < 0) at = 0;
      const start = Math.max(0, at - 24);
      let snippet = normalized.slice(start, start + 90);
      if (start > 0) snippet = '…' + snippet;
      if (start + 90 < normalized.length) snippet += '…';
      parts.push({ label: label, text: snippet });
    }
    fields.forEach(function (field) { add(field.label, field.text); });
    if (documentText) add('文档内容', documentText);
    return parts.slice(0, 2);
  }

  function collectNoteMatches(keywords, leafId, documentTexts) {
    const results = [];
    forEachLeaf(state.notes.customRoot, function (leaf) {
      if (leafId && leaf.id !== leafId) return;
      leaf.notes.forEach(function (item) {
        const fields = noteSearchFields(item);
        const documentText = item.kind === 'wps' && documentTexts ? (documentTexts[item.path] || '') : '';
        const allText = fields.map(function (field) { return field.text; }).join('\n') + '\n' + documentText;
        if (!findKeywordHit(allText, keywords)) return;
        results.push({
          item: item,
          leaf: leaf,
          summaries: buildHitSummary(fields, keywords, documentText)
        });
      });
    });
    return results;
  }

  function revealNoteItem(noteId, leafId) {
    const leaf = findLeaf(state.notes.customRoot, leafId);
    if (!leaf) return;
    function finish() {
      activeLeafId = leaf.id;
      state.activeNoteLeafId = leaf.id;
      closeModal(els.searchModal);
      saveAndRender();
      setTimeout(function () {
        let element = null;
        document.querySelectorAll('.note-item[data-note-id]').forEach(function (node) {
          if (node.dataset.noteId === noteId) element = node;
        });
        if (!element) return;
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.classList.add('note-search-hit');
        setTimeout(function () { element.classList.remove('note-search-hit'); }, 2600);
      }, 120);
    }
    if (leaf.hidden) {
      showConfirm('显示隐藏分区', '该备注位于隐藏分区「' + leaf.name + '」，是否显示并定位？', function () {
        leaf.hidden = false;
        finish();
      }, undefined, { okLabel: '显示并定位', okClass: 'wb-btn-primary', iconHtml: NOTE_INFO_ICON, iconClass: 'is-info' });
      return;
    }
    finish();
  }

  function openNoteSearchModal() {
    if (activeDock !== 'notes') return;
    let options = '<option value="">全部分区</option>';
    forEachLeaf(state.notes.customRoot, function (leaf) {
      options += '<option value="' + escapeHtml(leaf.id) + '">' + escapeHtml(leaf.name) + (leaf.hidden ? '（已隐藏）' : '') + '</option>';
    });
    els.searchModal.innerHTML =
      '<div class="modal-card search-card">' +
        '<div class="modal-head"><span>搜索备注</span><button class="icon-btn" data-close="1">×</button></div>' +
        '<div class="search-toolbar">' +
          '<input id="noteSearchInput" class="modal-input" placeholder="输入关键词，多个词用空格分隔" autocomplete="off">' +
          '<select id="noteSearchLeaf" class="all-select">' + options + '</select>' +
        '</div>' +
        '<div class="search-status" id="noteSearchStatus">输入关键词开始搜索</div>' +
        '<div class="search-results" id="noteSearchResults"></div>' +
        '<div class="modal-foot">' +
          '<span class="search-tip">可检索文本正文、导图大纲、附件名与 WPS 文档内容</span>' +
          '<button class="btn-cancel" data-close="1">关闭</button>' +
        '</div>' +
      '</div>';
    els.searchModal.hidden = false;
    const modal = els.searchModal;
    const input = modal.querySelector('#noteSearchInput');
    const select = modal.querySelector('#noteSearchLeaf');
    const status = modal.querySelector('#noteSearchStatus');
    const results = modal.querySelector('#noteSearchResults');
    modal.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { closeModal(modal); });
    });
    modal.onclick = function (event) { if (event.target === modal) closeModal(modal); };
    input.focus();

    let generation = 0;
    function renderMatches(matches, keywords) {
      status.textContent = matches.length ? '找到 ' + matches.length + ' 条备注' : '没有找到匹配的备注';
      if (!matches.length) {
        results.innerHTML = '<div class="all-empty">换个关键词试试</div>';
        return;
      }
      results.innerHTML = matches.map(function (entry) {
        const item = entry.item;
        const typeLabel = item.kind === 'text' ? '纯文本'
          : (item.kind === 'mind' ? '思维导图' : 'WPS ' + String(item.wpsType || '文件').toUpperCase());
        const summaries = entry.summaries.length ? entry.summaries : [{ label: '标题', text: item.title || '未命名备注' }];
        return '<div class="search-result" data-note="' + escapeHtml(item.id) + '" data-leaf="' + escapeHtml(entry.leaf.id) + '">' +
          '<div class="search-result-head">' +
            '<span class="search-type">' + escapeHtml(typeLabel) + '</span>' +
            '<span class="search-leaf">' + escapeHtml(entry.leaf.name) + (entry.leaf.hidden ? ' · 已隐藏' : '') + '</span>' +
            '<span class="search-result-title">' + highlightMatch(item.title || '未命名备注', keywords) + '</span>' +
          '</div>' +
          summaries.map(function (summary) {
            return '<div class="search-snippet"><span>' + escapeHtml(summary.label) + '</span>' +
              highlightMatch(summary.text, keywords) + '</div>';
          }).join('') +
          '<div class="search-result-actions"><button class="bulk-btn" data-open="1">打开</button></div>' +
        '</div>';
      }).join('');
      results.querySelectorAll('.search-result').forEach(function (card) {
        card.addEventListener('click', function (event) {
          if (event.target.closest('[data-open]')) return;
          revealNoteItem(card.dataset.note, card.dataset.leaf);
        });
      });
      results.querySelectorAll('[data-open]').forEach(function (button) {
        button.addEventListener('click', function (event) {
          event.stopPropagation();
          const card = button.closest('.search-result');
          const found = findNoteItem(card.dataset.note);
          if (!found) return;
          closeModal(modal);
          if (found.item.kind === 'text') openPinnedNote(found.item);
          else if (found.item.kind === 'mind') openMindNote(found.item);
          else openNoteFile(found.item);
        });
      });
    }

    function update() {
      const token = ++generation;
      const keywords = noteSearchKeywords(input.value);
      const leafId = select.value;
      if (!keywords.length) {
        status.textContent = '输入关键词开始搜索';
        results.innerHTML = '';
        return;
      }
      const matches = collectNoteMatches(keywords, leafId, null);
      renderMatches(matches, keywords);
      if (!api || typeof api.searchFileContents !== 'function') return;
      const paths = [];
      forEachLeaf(state.notes.customRoot, function (leaf) {
        if (leafId && leaf.id !== leafId) return;
        leaf.notes.forEach(function (item) {
          if (item.kind === 'wps' && item.path && paths.indexOf(item.path) < 0) paths.push(item.path);
        });
      });
      if (!paths.length) return;
      status.textContent = '正在检索文档内容…';
      api.searchFileContents(paths).then(function (contents) {
        if (token !== generation || modal.hidden) return;
        renderMatches(collectNoteMatches(keywords, leafId, contents), keywords);
      }).catch(function () {
        if (token === generation && !modal.hidden) status.textContent = '找到 ' + matches.length + ' 条备注（文档内容检索失败）';
      });
    }

    input.addEventListener('input', function () {
      clearTimeout(noteSearchTimer);
      noteSearchTimer = setTimeout(update, 200);
    });
    select.addEventListener('change', update);
    update();
  }

  /* ---------------- scripts dock ---------------- */

  function ensureScriptState() {
    if (!state.scripts || typeof state.scripts !== 'object') state.scripts = {};
    const root = state.scripts.customRoot;
    if (!root || (root.type !== 'leaf' && root.type !== 'split')) {
      state.scripts.customRoot = { id: uid(), type: 'leaf', name: '常用脚本', scripts: [], hidden: false };
    }
    forEachLeaf(state.scripts.customRoot, function (leaf) {
      if (!Array.isArray(leaf.scripts)) leaf.scripts = [];
      if (typeof leaf.hidden !== 'boolean') leaf.hidden = false;
      leaf.scripts.forEach(function (script) {
        if (!Array.isArray(script.outputs)) script.outputs = [];
        if (typeof script.collectResults !== 'boolean') script.collectResults = true;
        if (typeof script.watchDirs !== 'string') script.watchDirs = '';
      });
    });
  }

  function visibleScriptLeaves() {
    const leaves = [];
    forEachLeaf(state.scripts.customRoot, function (leaf) { if (!leaf.hidden) leaves.push(leaf); });
    return leaves;
  }

  function findScriptItem(id) {
    let found = null;
    forEachLeaf(state.scripts.customRoot, function (leaf) {
      const script = leaf.scripts.find(function (entry) { return entry.id === id; });
      if (script) found = { script: script, leaf: leaf };
    });
    return found;
  }

  function addScriptToLeaf(leafId, exePath) {
    const leaf = findLeaf(state.scripts.customRoot, leafId);
    if (!leaf) return;
    if (!exePath) {
      if (!api) { toast('拖拽 exe 脚本到分区，或在桌面应用中选择'); return; }
      api.openFiles().then(function (paths) {
        const exe = paths.find(function (path) { return /\.exe$/i.test(path); });
        if (exe) addScriptToLeaf(leafId, exe);
        else toast('请选择 exe 脚本文件');
      });
      return;
    }
    if (leaf.scripts.some(function (script) { return normalizePath(script.exePath) === normalizePath(exePath); })) {
      toast('该脚本已在此分区中');
      return;
    }
    const name = baseName(exePath).replace(/\.exe$/i, '');
    leaf.scripts.push({
      id: uid(), name: name, exePath: exePath,
      outputs: [], createdAt: Date.now()
    });
    saveAndRender();
    toast('已添加脚本：' + name + '（点击运行会打开程序窗口）');
  }

  function renderScriptView() {
    const wrapper = document.createElement('div');
    wrapper.className = 'node node-row script-view';
    if (window.ScriptBuiltin && typeof window.ScriptBuiltin.render === 'function') {
      wrapper.appendChild(window.ScriptBuiltin.render(state, { save: save, toast: toast }));
    }
    const custom = renderNode(state.scripts.customRoot, 'scripts');
    custom.classList.add('script-tree');
    custom.style.flex = '1 1 0';
    custom.style.minHeight = '0';
    wrapper.appendChild(custom);
    return wrapper;
  }

  function scriptBulkTargetLeaves(leafId) {
    return visibleScriptLeaves().filter(function (leaf) { return leaf.id !== leafId; });
  }

  function exitScriptBulkMode() {
    scriptBulkKey = null;
    scriptBulkSelected.clear();
    scriptBulkTargetId = null;
  }

  function toggleScriptBulkMode(leafId) {
    if (scriptBulkKey === leafId) {
      exitScriptBulkMode();
      render();
      return;
    }
    scriptBulkKey = leafId;
    scriptBulkSelected.clear();
    const options = scriptBulkTargetLeaves(leafId);
    scriptBulkTargetId = options.length ? options[0].id : null;
    render();
  }

  function renderScriptLeaf(leaf) {
    const element = document.createElement('section');
    element.className = 'leaf script-leaf' + (leaf.hidden ? ' leaf-hidden' : '');
    element.dataset.leafId = leaf.id;
    element.addEventListener('pointerdown', function () {
      if (activeLeafId !== leaf.id) {
        activeLeafId = leaf.id;
        save();
        updateActiveClasses();
      }
    });

    const header = document.createElement('div');
    header.className = 'leaf-header';
    header.innerHTML =
      '<div class="leaf-title-wrap">' +
        '<span class="leaf-dot"></span>' +
        '<input class="leaf-name" value="' + escapeHtml(leaf.name) + '" readonly title="双击重命名">' +
      '</div>' +
      '<div class="leaf-actions">' +
        (leaf.hidden ? '<span class="fixed-badge">已隐藏</span>' : '') +
        '<button class="icon-btn" data-action="hide" title="' + (leaf.hidden ? '取消隐藏分区' : '隐藏分区') + '">' +
          (leaf.hidden ? ICONS.eyeOff : ICONS.eye) + '</button>' +
        '<button class="icon-btn" data-action="add" title="添加脚本">' + ICONS.plus + '</button>' +
        '<button class="icon-btn" data-action="split" title="拆分此分区">' + ICONS.layout + '</button>' +
        '<button class="icon-btn' + (scriptBulkKey === leaf.id ? ' active' : '') + '" data-action="bulk" title="批量操作">' + ICONS.batch + '</button>' +
        '<button class="icon-btn danger" data-action="delete" title="删除此分区">' + ICONS.close + '</button>' +
      '</div>';

    const nameInput = header.querySelector('.leaf-name');
    bindLeafRename(nameInput, leaf);
    header.querySelector('[data-action="hide"]').addEventListener('click', function (event) {
      event.stopPropagation();
      leaf.hidden = !leaf.hidden;
      saveAndRender();
    });
    header.querySelector('[data-action="add"]').addEventListener('click', function (event) {
      event.stopPropagation();
      addScriptToLeaf(leaf.id);
    });
    header.querySelector('[data-action="split"]').addEventListener('click', function (event) {
      event.stopPropagation();
      openPopover(leaf.id, event.currentTarget);
    });
    header.querySelector('[data-action="bulk"]').addEventListener('click', function (event) {
      event.stopPropagation();
      toggleScriptBulkMode(leaf.id);
    });
    header.querySelector('[data-action="delete"]').addEventListener('click', function (event) {
      event.stopPropagation();
      showConfirm('删除分区', '确定删除分区「' + leaf.name + '」吗？分区里的脚本配置和处理结果记录都会从页面移除，不会删除电脑上的原文件。', function () {
        const result = removeLeaf(state.scripts.customRoot, leaf.id);
        if (!result) state.scripts.customRoot = makeLeaf('常用脚本');
        else state.scripts.customRoot = result;
        exitScriptBulkMode();
        activeLeafId = firstLeafId(state.scripts.customRoot);
        saveAndRender();
        toast('分区已删除，电脑中的原文件未删除');
      });
    });

    element.appendChild(header);
    if (scriptBulkKey === leaf.id) element.appendChild(renderScriptBulkBar(leaf));
    element.appendChild(renderScriptArea(leaf));
    return element;
  }

  function renderScriptBulkBar(leaf) {
    const bar = document.createElement('div');
    bar.className = 'bulk-bar';
    const options = scriptBulkTargetLeaves(leaf.id);
    bar.innerHTML =
      '<button class="bulk-btn" data-bulk="all">全选</button>' +
      '<span class="bulk-count">已选 ' + scriptBulkSelected.size + '</span>' +
      '<select class="bulk-select">' + options.map(function (target) {
        return '<option value="' + escapeHtml(target.id) + '"' +
          (target.id === scriptBulkTargetId ? ' selected' : '') + '>' + escapeHtml(target.name) + '</option>';
      }).join('') + '</select>' +
      '<button class="bulk-btn" data-bulk="move">移动</button>' +
      '<button class="bulk-btn danger" data-bulk="remove">移除</button>' +
      '<button class="bulk-btn" data-bulk="exit">退出</button>';
    bar.querySelector('.bulk-select').addEventListener('change', function (event) {
      scriptBulkTargetId = event.target.value;
    });
    bar.querySelector('[data-bulk="all"]').addEventListener('click', function () {
      leaf.scripts.forEach(function (script) { scriptBulkSelected.add(script.id); });
      render();
    });
    bar.querySelector('[data-bulk="move"]').addEventListener('click', function () {
      if (!scriptBulkSelected.size) { toast('请先选择脚本'); return; }
      const target = findLeaf(state.scripts.customRoot, scriptBulkTargetId);
      if (!target || target.id === leaf.id) { toast('请选择其他分区'); return; }
      const moved = leaf.scripts.filter(function (script) { return scriptBulkSelected.has(script.id); });
      leaf.scripts = leaf.scripts.filter(function (script) { return !scriptBulkSelected.has(script.id); });
      moved.forEach(function (script) { target.scripts.push(script); });
      exitScriptBulkMode();
      saveAndRender();
      toast('已移动 ' + moved.length + ' 个脚本');
    });
    bar.querySelector('[data-bulk="remove"]').addEventListener('click', function () {
      if (!scriptBulkSelected.size) { toast('请先选择脚本'); return; }
      showConfirm('移除脚本', '确定从页面移除选中的 ' + scriptBulkSelected.size + ' 个脚本吗？电脑上的 exe 原文件不会删除。', function () {
        leaf.scripts = leaf.scripts.filter(function (script) { return !scriptBulkSelected.has(script.id); });
        exitScriptBulkMode();
        saveAndRender();
        toast('已从页面移除，电脑中的原文件未删除');
      }, '确定移除');
    });
    bar.querySelector('[data-bulk="exit"]').addEventListener('click', function () {
      exitScriptBulkMode();
      render();
    });
    return bar;
  }

  function renderScriptArea(leaf) {
    const area = document.createElement('div');
    area.className = 'script-area';
    area.dataset.leafId = leaf.id;

    if (!leaf.scripts.length) {
      const empty = document.createElement('div');
      empty.className = 'script-empty';
      empty.innerHTML = '<div class="script-empty-icon">' + ICONS.script + '</div>' +
        '<div>把支持命令行的 exe 脚本拖到这里</div>' +
        '<div class="script-empty-sub">或点顶部「添加脚本」选择 exe 文件</div>';
      area.appendChild(empty);
    } else {
      leaf.scripts.forEach(function (script) { area.appendChild(renderScriptItem(leaf, script)); });
    }

    area.addEventListener('dragover', function (event) {
      if (!hasFileDrag(event)) return;
      event.preventDefault();
      area.classList.add('drag-over');
    });
    area.addEventListener('dragleave', function (event) {
      if (area.contains(event.relatedTarget)) return;
      area.classList.remove('drag-over');
    });
    area.addEventListener('drop', function (event) {
      if (!hasFileDrag(event)) return;
      event.preventDefault();
      area.classList.remove('drag-over');
      const paths = pathsFromDrag(event.dataTransfer);
      const exes = paths.filter(function (path) { return /\.exe$/i.test(path); });
      if (!exes.length) { toast('请拖入 exe 脚本文件'); return; }
      exes.forEach(function (path) { addScriptToLeaf(leaf.id, path); });
    });

    return area;
  }

  function renderScriptItem(leaf, script) {
    const item = document.createElement('div');
    item.className = 'script-item' + (scriptBulkKey === leaf.id ? ' bulk-mode' : '') +
      (scriptBulkSelected.has(script.id) ? ' selected' : '');
    item.dataset.scriptId = script.id;

    const head =
      '<div class="script-head">' +
        (scriptBulkKey === leaf.id
          ? '<input type="checkbox" class="script-check"' + (scriptBulkSelected.has(script.id) ? ' checked' : '') + '>'
          : '') +
        '<span class="script-icon">' + ICONS.script + '</span>' +
        '<div class="script-meta"><div class="script-name" title="' + escapeHtml(script.exePath) + '">' + escapeHtml(script.name) + '</div>' +
          '<div class="script-runner">点击运行打开程序，在弹窗里拖入文件处理</div></div>' +
        '<button class="script-args-btn" data-action="args" title="设置结果收集目录">设置</button>' +
        '<button class="icon-btn tiny" data-action="show" title="在文件夹中显示脚本程序">' + ICONS.folderOpen + '</button>' +
        '<button class="icon-btn tiny danger" data-action="remove" title="从页面移除脚本">' + ICONS.close + '</button>' +
      '</div>';

    const body =
      '<div class="script-body">' +
        '<div class="script-actions">' +
          '<button class="run-btn" data-action="run">' + ICONS.play + '运行</button>' +
          '<button class="ghost-btn script-refresh" data-action="refresh">刷新结果</button>' +
          '<span class="script-status">' + escapeHtml(script.lastStatus || '') + '</span>' +
        '</div>' +
        '<div class="script-results">' +
          '<div class="script-results-head"><span>处理后的文件</span><span class="script-zone-count">' + script.outputs.length + '</span></div>' +
          '<div class="script-file-list">' +
            (script.outputs.length
              ? script.outputs.map(function (entry, index) {
                  return '<div class="script-file-row output" data-output="' + index + '">' +
                    '<span class="file-icon xls">X</span>' +
                    '<span class="script-file-name" title="' + escapeHtml(entry.path) + '">' + escapeHtml(baseName(entry.path)) + '</span>' +
                    '<button class="icon-btn tiny" data-open-output="' + index + '" title="打开">↗</button>' +
                    '<button class="icon-btn tiny" data-show-output="' + index + '" title="在文件夹中显示">' + ICONS.folderOpen + '</button>' +
                    '<button class="icon-btn tiny danger" data-remove-output="' + index + '" title="移除">×</button></div>';
                }).join('')
              : '<div class="script-zone-empty">暂无处理后的文件</div>') +
          '</div>' +
        '</div>' +
      '</div>';

    item.innerHTML = head + body;

    const check = item.querySelector('.script-check');
    if (check) check.addEventListener('change', function () {
      if (check.checked) scriptBulkSelected.add(script.id);
      else scriptBulkSelected.delete(script.id);
      const count = document.querySelector('.script-leaf .bulk-count');
      if (count) count.textContent = '已选 ' + scriptBulkSelected.size;
      item.classList.toggle('selected', check.checked);
    });

    item.querySelector('[data-action="args"]').addEventListener('click', function (event) {
      event.stopPropagation();
      const existing = item.querySelector('.script-command-editor');
      if (existing) { existing.remove(); return; }
      const editor = document.createElement('div');
      editor.className = 'script-command-editor';
      editor.innerHTML =
        '<div class="sce-title">结果文件收集</div>' +
        '<label class="sce-check"><input type="checkbox" class="sce-collect"' + (script.collectResults !== false ? ' checked' : '') + '> 自动把新生成的文件移动到输出目录</label>' +
        '<div class="sce-help">默认扫描桌面；脚本固定输出到其他位置时，在这里每行填一个目录。只收集运行期间新增的文件，不动已有文件。</div>' +
        '<textarea class="sce-dirs" rows="2" spellcheck="false" placeholder="例如 D:\\脚本输出">' + escapeHtml(script.watchDirs || '') + '</textarea>' +
        '<div class="sce-actions"><button class="sce-cancel">取消</button><button class="sce-save">保存</button></div>';
      item.appendChild(editor);
      editor.querySelector('.sce-cancel').addEventListener('click', function () { editor.remove(); });
      editor.querySelector('.sce-save').addEventListener('click', function () {
        script.collectResults = editor.querySelector('.sce-collect').checked;
        script.watchDirs = editor.querySelector('.sce-dirs').value
          .split(/[\r\n]+/).map(function (line) { return line.trim(); }).filter(Boolean).join('\n');
        saveAndRender();
        toast('已保存结果收集设置');
      });
    });

    item.querySelector('[data-action="show"]').addEventListener('click', function (event) {
      event.stopPropagation();
      if (api) api.showItemInFolder(script.exePath);
    });
    item.querySelector('[data-action="remove"]').addEventListener('click', function (event) {
      event.stopPropagation();
      showConfirm('移除脚本', '从页面移除脚本「' + script.name + '」吗？电脑上的 exe 原文件不会删除。', function () {
        const index = leaf.scripts.findIndex(function (entry) { return entry.id === script.id; });
        if (index >= 0) leaf.scripts.splice(index, 1);
        saveAndRender();
        toast('已从页面移除，电脑中的原文件未删除');
      }, '确定移除');
    });

    item.querySelectorAll('[data-open-output]').forEach(function (button) {
      button.addEventListener('click', function () {
        const entry = script.outputs[Number(button.dataset.openOutput)];
        if (entry && api) api.openPath(entry.path);
      });
    });
    item.querySelectorAll('[data-show-output]').forEach(function (button) {
      button.addEventListener('click', function () {
        const entry = script.outputs[Number(button.dataset.showOutput)];
        if (entry && api) api.showItemInFolder(entry.path);
      });
    });
    item.querySelectorAll('[data-remove-output]').forEach(function (button) {
      button.addEventListener('click', function () {
        script.outputs.splice(Number(button.dataset.removeOutput), 1);
        saveAndRender();
      });
    });
    function addResultPaths(paths) {
      let added = 0;
      (paths || []).forEach(function (filePath) {
        if (!script.outputs.some(function (entry) { return normalizePath(entry.path) === normalizePath(filePath); })) {
          script.outputs.unshift({ path: filePath, createdAt: Date.now() });
          added++;
        }
      });
      return added;
    }

    item.querySelector('[data-action="run"]').addEventListener('click', async function () {
      if (!api) { toast('需要桌面应用才能运行脚本'); return; }
      const button = item.querySelector('[data-action="run"]');
      button.disabled = true;
      button.textContent = '运行中…';
      const status = item.querySelector('.script-status');
      if (status) status.textContent = '程序已启动，请在弹窗中拖入文件处理…';
      const result = await api.runScript({
        exePath: script.exePath,
        name: script.name,
        collectResults: script.collectResults,
        watchDirs: script.watchDirs
      });
      if (result && result.startedAt) {
        const added = addResultPaths(result.outputs);
        script.lastRunAt = result.startedAt;
        script.lastRunFiles = result.beforeFiles || [];
        script.lastStatus = result.message || '脚本窗口已关闭';
        toast(added ? '脚本已关闭，收集到 ' + added + ' 个结果文件' : '脚本已关闭，未发现新结果文件');
      } else {
        script.lastStatus = result && result.message ? result.message : '运行失败';
        toast('脚本运行失败：' + script.lastStatus);
      }
      saveAndRender();
    });

    item.querySelector('[data-action="refresh"]').addEventListener('click', async function () {
      if (!api) { toast('需要桌面应用才能刷新结果'); return; }
      const result = await api.collectScriptResults({
        name: script.name,
        since: script.lastRunAt || Date.now() - 24 * 60 * 60 * 1000,
        existingFiles: script.lastRunFiles || [],
        collectResults: script.collectResults,
        watchDirs: script.watchDirs
      });
      const added = addResultPaths(result && result.outputs);
      if (result && result.problems && result.problems.length) toast(result.problems[0]);
      else toast(added ? '已收集 ' + added + ' 个结果文件' : '没有新的结果文件');
      saveAndRender();
    });

    return item;
  }

  function openScriptsModal() {
    let rows = '';
    forEachLeaf(state.scripts.customRoot, function (leaf) {
      rows += '<div class="notes-manage-row' + (leaf.hidden ? ' hidden-row' : '') + '">' +
        '<span class="notes-manage-name">' + escapeHtml(leaf.name) + '</span>' +
        '<span class="notes-manage-count">' + leaf.scripts.length + ' 个脚本</span>' +
        '<button class="bulk-btn" data-toggle-hide="' + escapeHtml(leaf.id) + '">' + (leaf.hidden ? '恢复显示' : '隐藏分区') + '</button>' +
        '</div>';
    });
    els.notesModal.innerHTML =
      '<div class="modal-card">' +
        '<div class="modal-head"><span>管理脚本分区</span><button class="icon-btn" data-close="1">×</button></div>' +
        '<p class="popover-desc">隐藏的分区仍保留脚本与处理结果记录，可在这里恢复显示。</p>' +
        '<div class="notes-manage-list">' + (rows || '<div class="all-empty">暂无分区</div>') + '</div>' +
        '<div class="modal-foot"><button class="btn-confirm" data-close="1">完成</button></div>' +
      '</div>';
    els.notesModal.hidden = false;
    const modal = els.notesModal;
    modal.querySelectorAll('[data-close]').forEach(function (button) {
      button.addEventListener('click', function () { closeModal(modal); });
    });
    modal.onclick = function (event) { if (event.target === modal) closeModal(modal); };
    modal.querySelectorAll('[data-toggle-hide]').forEach(function (button) {
      button.addEventListener('click', function () {
        const leaf = findLeaf(state.scripts.customRoot, button.dataset.toggleHide);
        if (!leaf) return;
        leaf.hidden = !leaf.hidden;
        saveAndRender();
        openScriptsModal();
      });
    });
  }

  function bindLeafRename(nameInput, leaf) {
    nameInput.addEventListener('dblclick', function () {
      nameInput.readOnly = false;
      nameInput.focus();
      nameInput.select();
    });
    nameInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') nameInput.blur();
      if (event.key === 'Escape') { nameInput.value = leaf.name; nameInput.blur(); }
    });
    nameInput.addEventListener('blur', function () {
      nameInput.readOnly = true;
      const value = nameInput.value.trim();
      if (value && value !== leaf.name) {
        leaf.name = value;
        saveAndRender();
      } else {
        nameInput.value = leaf.name;
      }
    });
  }

  /* ---------------- init ---------------- */

  function validateState(loaded) {
    if (!loaded || !loaded.root || typeof loaded.root !== 'object') return null;
    if (loaded.root.type !== 'leaf' && loaded.root.type !== 'split') return null;
    if (loaded.root.type === 'split' && (!Array.isArray(loaded.root.children) || loaded.root.children.length < 2)) return null;
    let valid = true;
    forEachLeaf(loaded.root, function (leaf) {
      if (!Array.isArray(leaf.files)) valid = false;
    });
    return valid ? loaded : null;
  }

  async function init() {
    let loaded = null;
    if (api) loaded = await api.loadState();
    state = validateState(loaded) || {
      version: 1,
      root: makeLeaf('常用文件'),
      activeDock: 'files',
      activeLeafId: null
    };
    ensureTodoState();
    ensureNoteState();
    ensureScriptState();
    if (window.ScriptBuiltin && typeof window.ScriptBuiltin.ensureState === 'function') {
      window.ScriptBuiltin.ensureState(state);
    }
    if (window.WorkbookDock && typeof window.WorkbookDock.ensureState === 'function') {
      window.WorkbookDock.ensureState(state);
    }
    if (window.TrackingDock) {
      trackingCtx = {
        save: save,
        render: render,
        toast: toast,
        readXlsx: function (filePath) {
          if (!api || typeof api.readWorkbookXlsx !== 'function') return Promise.resolve({ ok: false, message: '导入需要在桌面应用中运行' });
          return api.readWorkbookXlsx(filePath);
        },
        exportXlsx: function (payload) {
          if (!api || typeof api.exportWorkbookXlsx !== 'function') return Promise.resolve({ ok: false, message: '导出需要在桌面应用中运行' });
          return api.exportWorkbookXlsx(payload);
        },
        getPathForFile: function (file) {
          if (!api || typeof api.getPathForFile !== 'function') return '';
          return api.getPathForFile(file);
        },
        showItemInFolder: function (target) {
          if (api && typeof api.showItemInFolder === 'function') api.showItemInFolder(target);
        },
        trackingStart: function (payload) {
          if (!api || typeof api.trackingStart !== 'function') return Promise.resolve({ ok: false, message: '查询需要在桌面应用中运行' });
          return api.trackingStart(payload);
        },
        onTrackingResults: function (callback) {
          if (api && typeof api.onTrackingResults === 'function') return api.onTrackingResults(callback);
          return function () {};
        },
        onTrackingState: function (callback) {
          if (api && typeof api.onTrackingState === 'function') return api.onTrackingState(callback);
          return function () {};
        },
        trackingCopyBatch: function () {
          if (!api || typeof api.trackingCopyBatch !== 'function') return Promise.resolve({ ok: false, message: '需要在桌面应用中运行' });
          return api.trackingCopyBatch();
        },
        trackingNextBatch: function () {
          if (!api || typeof api.trackingNextBatch !== 'function') return Promise.resolve({ ok: false, message: '需要在桌面应用中运行' });
          return api.trackingNextBatch();
        },
        trackingParse: function (text) {
          if (!api || typeof api.trackingParse !== 'function') return Promise.resolve({ ok: false, message: '需要在桌面应用中运行' });
          return api.trackingParse(text);
        },
        trackingOpenPage: function () {
          if (!api || typeof api.trackingOpenPage !== 'function') return Promise.resolve({ ok: false });
          return api.trackingOpenPage();
        },
        trackingUpsTest: function (payload) {
          if (!api || typeof api.trackingUpsTest !== 'function') return Promise.resolve({ ok: false, message: '需要在桌面应用中运行' });
          return api.trackingUpsTest(payload);
        },
        trackingUpsQuery: function (payload) {
          if (!api || typeof api.trackingUpsQuery !== 'function') return Promise.resolve({ ok: false, message: '需要在桌面应用中运行' });
          return api.trackingUpsQuery(payload);
        },
        onTrackingUpsProgress: function (callback) {
          if (api && typeof api.onTrackingUpsProgress === 'function') return api.onTrackingUpsProgress(callback);
          return function () {};
        },
        openExternalUrl: function (url) {
          if (!api || typeof api.openExternalUrl !== 'function') return Promise.resolve({ ok: false });
          return api.openExternalUrl(url);
        },
        openPath: function (target) {
          if (api && typeof api.openPath === 'function') return api.openPath(target);
          return Promise.resolve(null);
        },
        confirm: function (title, message, onYes, okLabel, options) {
          showConfirm(title, message, onYes, okLabel, options);
        }
      };
      window.TrackingDock.init(state, trackingCtx);
    }
    namingRoot = state.root;
    activeDock = ['workbook', 'files', 'todo', 'notes', 'scripts', 'tracking'].indexOf(state.activeDock) >= 0 ? state.activeDock : 'files';
    openedDockIds = [activeDock]; // 不持久化：每次启动只重建当前模块这一个标签
    if (activeDock === 'workbook') {
      // 工作簿无分区概念，activeLeafId 保持默认即可
    } else if (activeDock === 'files') {
      activeLeafId = findLeaf(state.root, state.activeLeafId) ? state.activeLeafId : firstLeafId(state.root);
    } else if (activeDock === 'notes') {
      activeLeafId = findLeaf(state.notes.customRoot, state.activeNoteLeafId)
        ? state.activeNoteLeafId : firstLeafId(state.notes.customRoot);
    } else if (activeDock === 'scripts') {
      activeLeafId = findLeaf(state.scripts.customRoot, state.activeScriptLeafId)
        ? state.activeScriptLeafId : firstLeafId(state.scripts.customRoot);
    } else {
      activeLeafId = findLeaf(state.todo.customRoot, state.activeTodoLeafId)
        ? state.activeTodoLeafId : firstLeafId(state.todo.customRoot);
    }
    if (api) save();
    if (api && typeof api.getIconState === 'function') {
      try {
        const saved = await api.getIconState();
        if (saved) iconState = saved;
      } catch (error) { /* noop */ }
    }
    applyBrandIcon();
    els.fallback.hidden = hasApi;
    render();
  }

  if (api && typeof api.onNoteUpdate === 'function') api.onNoteUpdate(applyNoteUpdate);

  els.closePopover.addEventListener('click', closePopover);
  els.addRegionBtn.addEventListener('click', function (event) {
    if (activeDock === 'workbook') return;
    const root = currentRoot();
    openPopover(activeLeafId || firstLeafId(root), event.currentTarget);
  });
  els.addTodoBtn.addEventListener('click', function () {
    if (activeDock === 'notes') openNoteModal(activeLeafId);
    else if (activeDock === 'scripts') addScriptToLeaf(activeLeafId);
    else openAddTodoModal();
  });
  els.viewAllBtn.addEventListener('click', function () {
    if (activeDock === 'notes') openNotesModal();
    else if (activeDock === 'scripts') openScriptsModal();
    else openAllModal();
  });
  els.searchBtn.addEventListener('click', openNoteSearchModal);
  document.addEventListener('keydown', function (event) {
    if (!(event.ctrlKey || event.metaKey) || String(event.key).toLowerCase() !== 'f' || activeDock !== 'notes') return;
    event.preventDefault();
    if (!els.searchModal.hidden) {
      const input = els.searchModal.querySelector('#noteSearchInput');
      if (input) input.focus();
      return;
    }
    openNoteSearchModal();
  });
  if (els.dockBrand) els.dockBrand.addEventListener('click', openIconModal);
  els.dockHelp.addEventListener('click', function () {
    if (activeDock === 'workbook') {
      toast('顶部标签可双击改名、拖动排序、点 × 删除；标签内可添加纵列/行，双击单元格编辑，悬停单元格点复制按钮；勾选行后可「钉桌面」或「删除选中」。');
    } else if (activeDock === 'notes') {
      toast('添加备注 → 选择纯文本或 WPS 文件；文本备注双击可钉到桌面，可拖动标题栏和调整右下角大小。');
    } else if (activeDock === 'scripts') {
      toast('内置「模板批量拼接」：填模板 + 相关数据点运行即可复制；exe 脚本：拖进分区 → 点运行 → 在弹窗里拖入文件处理。');
    } else if (activeDock === 'todo') {
      toast('双击待办可编辑；分区眼睛图标可隐藏；拖拽或框选可批量操作。');
    } else {
      toast('拖入文件 → 双击打开；双击分区名可重命名；拖动分区之间的分割线可调整大小。');
    }
  });
  document.addEventListener('mousedown', function (event) {
    if (!els.popover.hidden && !els.popover.contains(event.target) && !els.addRegionBtn.contains(event.target)) {
      closePopover();
    }
  });
  window.addEventListener('resize', closePopover);

  init();
})();
