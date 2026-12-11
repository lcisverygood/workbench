(function () {
  'use strict';

  const api = window.mindApi || null;
  const titleInput = document.getElementById('mindTitle');
  const outlineInput = document.getElementById('outlineInput');
  const outlinePreview = document.getElementById('outlinePreview');
  const mindCanvas = document.getElementById('mindCanvas');
  const outlinePanel = document.getElementById('outlinePanel');
  const mindPanel = document.getElementById('mindPanel');
  const attachmentsBox = document.getElementById('mindAttachments');
  const closeBtn = document.getElementById('closeBtn');
  const tip = document.getElementById('mindTip');

  let noteId = null;
  let currentView = 'mind';
  let saveTimer = null;
  let tipTimer = null;
  let attachments = [];
  let tree = null;
  let selectedPath = '';
  let collapsed = new Set();
  let scale = 1;
  let dragState = null;
  let resizeState = null; // 拖拽节点右边缘调整宽度
  let mindOffsets = {}; // path -> {dx,dy}，节点手动移动的偏移量（持久化）
  let mindWidths = {}; // path -> 手动宽度（持久化）

  const COL_GAP = 64;   // 相邻列之间固定留白
  const V_GAP = 20;     // 同列相邻节点之间固定留白（按节点实际高度算，不再重叠）
  const LINE_H = 18;    // 文本行高
  const NODE_PAD_V = 12;// 节点上下内边距
  const MIN_W = 96;
  const MAX_W = 620;
  const AUTO_W_MAX = 260; // 自动宽度上限：超过则换行，不再隐藏文字
  let measureCtx = null;

  function pushUpdate(patch) {
    if (!api || !noteId) return;
    api.update(Object.assign({ id: noteId }, patch));
  }

  function scheduleUpdate(patch) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { pushUpdate(patch); }, 200);
  }

  function showTip(message) {
    if (!tip) return;
    tip.textContent = message;
    clearTimeout(tipTimer);
    tipTimer = setTimeout(function () {
      tip.textContent = '大纲与导图双向同步 · 双击节点编辑 · 拖节点右边缘调宽度（自动换行）· 拖到空白处移动 · 拖到另一节点改父级';
    }, 2200);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  function cleanLine(line) {
    return String(line).replace(/^\s*(?:#{1,6}\s+|[-*•]\s+|\d+[.)]\s+)/, '').trim();
  }

  function parseOutline(text) {
    const lines = String(text || '').split(/\r?\n/).filter(function (line) { return line.trim(); });
    if (!lines.length) return { text: '中心主题', children: [], _path: '' };
    const root = { text: cleanLine(lines[0]) || '中心主题', children: [], _path: '' };
    const stack = [root];
    lines.slice(1).forEach(function (line) {
      const rawIndent = line.match(/^[\t ]*/)[0].replace(/\t/g, '  ').length;
      const depth = Math.max(1, Math.floor(rawIndent / 2) + 1);
      const node = { text: cleanLine(line) || '未命名节点', children: [], _path: '' };
      while (stack.length > depth) stack.pop();
      const parent = stack[stack.length - 1] || root;
      parent.children.push(node);
      stack.push(node);
    });
    assignPaths(root);
    return root;
  }

  function serialize(root) {
    const lines = ['# ' + (root.text || '中心主题')];
    function walk(node, level) {
      node.children.forEach(function (child) {
        lines.push('  '.repeat(Math.max(0, level - 1)) + '- ' + child.text);
        walk(child, level + 1);
      });
    }
    walk(root, 1);
    return lines.join('\n');
  }

  function renderOutlinePreview() {
    if (!outlinePreview) return;
    const root = parseOutline(outlineInput.value);
    let html = '';
    function walk(node, level) {
      if (level === 0) {
        html += '<div class="md-row md-root"><span class="md-hash">#</span><span class="md-text">' + esc(node.text) + '</span></div>';
      } else {
        html += '<div class="md-row md-item" style="--md-level:' + level + '">' +
          '<span class="md-guide"></span><span class="md-bullet"></span>' +
          '<span class="md-text">' + esc(node.text) + '</span></div>';
      }
      node.children.forEach(function (child) { walk(child, level + 1); });
    }
    walk(root, 0);
    outlinePreview.innerHTML = html;
  }

  function assignPaths(root) {
    function walk(node, path) {
      node._path = path;
      node.children.forEach(function (child, index) {
        walk(child, path ? path + '-' + index : String(index));
      });
    }
    walk(root, '');
  }

  function findNode(path) {
    if (!tree) return null;
    if (!path) return tree;
    let node = tree;
    const parts = String(path).split('-');
    for (let i = 0; i < parts.length; i += 1) {
      if (!node) return null;
      node = node.children[Number(parts[i])];
    }
    return node || null;
  }

  function parentInfo(path) {
    if (!path) return null;
    const parts = String(path).split('-');
    const index = Number(parts.pop());
    const parentPath = parts.join('-');
    const parent = findNode(parentPath);
    if (!parent) return null;
    return { parent: parent, parentPath: parentPath, index: index };
  }

  function isDescendant(path, ancestorPath) {
    return !!path && !!ancestorPath && path.indexOf(ancestorPath + '-') === 0;
  }

  function measureText(text) {
    try {
      if (!measureCtx) {
        measureCtx = document.createElement('canvas').getContext('2d');
      }
      measureCtx.font = '12px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
      return measureCtx.measureText(String(text)).width;
    } catch (e) {
      return String(text).length * 12;
    }
  }

  // 节点宽度：手动设置优先，否则按内容测算（封顶 AUTO_W_MAX，超出交给换行处理）
  function boxWidth(node) {
    if (!node) return MIN_W;
    const manual = mindWidths[node._path];
    if (Number.isFinite(manual)) return Math.max(MIN_W, Math.min(MAX_W, manual));
    const text = String(node.text == null ? '' : node.text);
    return Math.max(MIN_W, Math.min(AUTO_W_MAX, measureText(text) + 30));
  }

  // 按可用宽度把文字折成多行（逐字符测量，兼容中英文混排）
  function wrapLines(text, width) {
    const chars = Array.from(String(text == null ? '' : text));
    const avail = Math.max(24, width - 24);
    const lines = [];
    let line = '';
    chars.forEach(function (ch) {
      if (ch === '\n') { lines.push(line); line = ''; return; }
      const next = line + ch;
      if (line && measureText(next) > avail) { lines.push(line); line = ch; }
      else line = next;
    });
    lines.push(line);
    return lines.length ? lines : [''];
  }

  function nodeLines(node) {
    return wrapLines(node.text == null ? '' : node.text, boxWidth(node));
  }

  function nodeHeight(node) {
    const lines = nodeLines(node).length;
    return Math.max(34, lines * LINE_H + NODE_PAD_V);
  }

  function nodeOffset(node) {
    const offset = mindOffsets[node._path];
    return {
      dx: offset && Number.isFinite(offset.dx) ? offset.dx : 0,
      dy: offset && Number.isFinite(offset.dy) ? offset.dy : 0
    };
  }

  // 动态列宽 + 固定间距：列间固定 COL_GAP，同列相邻节点按各自实际高度留 V_GAP，
  // 换行变高的节点会把后面的节点整体往下推开，不会贴在一起。
  function layoutTree(root) {
    const cursor = { y: 26 };
    const columnWidths = [];
    function measure(node, depth) {
      columnWidths[depth] = Math.max(columnWidths[depth] || 0, boxWidth(node));
      node.children.forEach(function (child) { measure(child, depth + 1); });
    }
    measure(root, 0);

    const columnX = [];
    let x = 26;
    for (let depth = 0; depth < columnWidths.length; depth += 1) {
      columnX[depth] = x;
      x += columnWidths[depth] + COL_GAP;
    }

    let maxRight = 620;
    let maxBottom = 320;
    function walk(node, depth) {
      node.depth = depth;
      const offset = nodeOffset(node);
      node.x = (columnX[depth] || 26) + offset.dx;
      node._folded = node.children.length > 0 && collapsed.has(node._path);
      const visible = node._folded ? [] : node.children;
      const h = nodeHeight(node);
      if (!visible.length) {
        node.y = cursor.y + h / 2 + offset.dy;
        cursor.y += h + V_GAP;
      } else {
        visible.forEach(function (child) { walk(child, depth + 1); });
        node.y = (visible[0].y + visible[visible.length - 1].y) / 2 + offset.dy;
      }
      maxRight = Math.max(maxRight, node.x + boxWidth(node));
      maxBottom = Math.max(maxBottom, node.y + h / 2);
    }
    walk(root, 0);
    return {
      height: Math.max(cursor.y + 20, maxBottom + 20, 320),
      width: Math.max(maxRight + 26, 620)
    };
  }

  // 从当前主题的 CSS 变量取色，深浅切换时节点随之重绘
  function cssVar(name, fallback) {
    try {
      var value = getComputedStyle(document.body).getPropertyValue(name).trim();
      return value || fallback;
    } catch (e) { return fallback; }
  }

  function edgePath(x1, y1, x2, y2) {
    const mid = (x1 + x2) / 2;
    return 'M ' + x1 + ' ' + y1 + ' C ' + mid + ' ' + y1 + ', ' + mid + ' ' + y2 + ', ' + x2 + ' ' + y2;
  }

  function renderMind() {
    if (!tree) tree = parseOutline(outlineInput.value);
    const size = layoutTree(tree);
    const nodes = [];
    const edges = [];
    function walk(node) {
      nodes.push(node);
      if (node._folded) return;
      node.children.forEach(function (child) {
        const x1 = node.x + boxWidth(node);
        const y1 = node.y;
        const x2 = child.x;
        const y2 = child.y;
        edges.push('<path class="mind-edge" data-from="' + esc(node._path) + '" data-to="' + esc(child._path) + '" d="' + edgePath(x1, y1, x2, y2) + '" fill="none" stroke="' + cssVar('--mind-edge', '#9db9ef') + '" stroke-width="1.6"/>');
        walk(child);
      });
    }
    walk(tree);

    const rects = nodes.map(function (node, index) {
      const w = boxWidth(node);
      const h = nodeHeight(node);
      const isRoot = index === 0;
      const selected = node._path === selectedPath;
      const fill = isRoot ? cssVar('--accent', '#5b8def') : (selected ? cssVar('--mind-node-sel', '#e8f0ff') : cssVar('--mind-node-bg', '#fff'));
      const stroke = selected ? cssVar('--accent', '#5b8def') : (isRoot ? cssVar('--accent', '#5b8def') : cssVar('--mind-node-stroke', '#cbd8ea'));
      const color = isRoot ? '#fff' : cssVar('--mind-node-text', '#334155');
      const lines = nodeLines(node);
      const firstY = node.y - ((lines.length - 1) * LINE_H) / 2 + 4;
      const textNode = '<text x="' + (node.x + w / 2) + '" y="' + firstY + '" text-anchor="middle" font-size="12" fill="' + color + '">' +
        lines.map(function (line, i) {
          return '<tspan x="' + (node.x + w / 2) + '" dy="' + (i === 0 ? 0 : LINE_H) + '">' + esc(line) + '</tspan>';
        }).join('') + '</text>';
      const toggle = node.children.length
        ? '<g class="mind-toggle" data-toggle="' + esc(node._path) + '">' +
            '<circle cx="' + (node.x - 10) + '" cy="' + node.y + '" r="8" fill="' + cssVar('--mind-node-bg', '#fff') + '" stroke="' + cssVar('--mind-edge', '#9db9ef') + '"/>' +
            '<text x="' + (node.x - 10) + '" y="' + (node.y + 4) + '" text-anchor="middle" font-size="11" fill="' + cssVar('--accent', '#5b8def') + '">' +
            (node._folded ? '+' : '−') + '</text></g>'
        : '';
      return '<g class="mind-node' + (selected ? ' selected' : '') + '" data-node="' + esc(node._path) + '">' +
        '<rect class="mind-node-box" x="' + node.x + '" y="' + (node.y - h / 2) + '" width="' + w + '" height="' + h + '" rx="8" fill="' + fill + '" stroke="' + stroke + '"/>' +
        textNode + toggle +
        '</g>';
    }).join('');

    const stageWidth = Math.round(size.width * scale);
    const stageHeight = Math.round(size.height * scale);
    mindCanvas.innerHTML =
      '<div class="mind-stage" style="width:' + stageWidth + 'px;height:' + stageHeight + 'px">' +
        '<svg width="' + stageWidth + '" height="' + stageHeight + '" viewBox="0 0 ' + size.width + ' ' + size.height + '">' +
          edges.join('') + rects +
        '</svg>' +
        '<input id="nodeEditor" class="node-editor" hidden>' +
      '</div>';
    bindMindEvents();
    updateToolState();
  }

  function updateToolState() {
    const node = findNode(selectedPath);
    mindPanel.querySelectorAll('[data-mind]').forEach(function (button) {
      const action = button.dataset.mind;
      if (action === 'sibling' || action === 'delete' || action === 'up' || action === 'down' ||
          action === 'widthdown' || action === 'widthup' || action === 'widthauto') {
        button.disabled = !selectedPath;
      } else if (action === 'edit') {
        button.disabled = !node;
      } else if (action === 'collapse') {
        button.disabled = !node || !node.children.length;
      }
      if (action === 'collapse' && node && node.children.length) {
        button.textContent = node._folded ? '展开' : '折叠';
      }
    });
  }

  function commitTree() {
    assignPaths(tree);
    outlineInput.value = serialize(tree);
    scheduleUpdate({ outline: outlineInput.value });
    renderOutlinePreview();
    renderMind();
  }

  function startEdit(path, shouldSelect) {
    const node = findNode(path);
    if (!node) return;
    selectedPath = path;
    renderMind();
    const editor = document.getElementById('nodeEditor');
    if (!editor) return;
    editor.style.left = (node.x * scale) + 'px';
    editor.style.top = ((node.y - nodeHeight(node) / 2) * scale) + 'px';
    editor.style.width = (boxWidth(node) * scale) + 'px';
    editor.style.height = (nodeHeight(node) * scale) + 'px';
    editor.style.fontSize = (12 * scale) + 'px';
    editor.value = node.text;
    editor.hidden = false;
    editor.focus();
    if (shouldSelect !== false) editor.select();
    let done = false;
    function finish(commit) {
      if (done) return;
      done = true;
      if (commit) {
        const value = editor.value.trim() || '未命名节点';
        if (value !== node.text) {
          node.text = value;
          commitTree();
          return;
        }
      }
      renderMind();
    }
    editor.addEventListener('keydown', function (event) {
      event.stopPropagation();
      if (event.key === 'Enter') { event.preventDefault(); finish(true); }
      else if (event.key === 'Escape') { event.preventDefault(); finish(false); }
    });
    editor.addEventListener('blur', function () { finish(true); });
  }

  function addChild() {
    const parent = findNode(selectedPath);
    if (!parent) return;
    const node = { text: '新节点', children: [], _path: '' };
    parent.children.push(node);
    collapsed.delete(selectedPath);
    selectedPath = selectedPath ? selectedPath + '-' + (parent.children.length - 1) : String(parent.children.length - 1);
    commitTree();
    startEdit(selectedPath);
  }

  function addSibling() {
    const info = parentInfo(selectedPath);
    if (!info) { showTip('中心主题没有同级节点'); return; }
    const node = { text: '新节点', children: [], _path: '' };
    info.parent.children.splice(info.index + 1, 0, node);
    selectedPath = info.parentPath
      ? info.parentPath + '-' + (info.index + 1)
      : String(info.index + 1);
    commitTree();
    startEdit(selectedPath);
  }

  function deleteNode() {
    if (!selectedPath) { showTip('中心主题不能删除'); return; }
    const info = parentInfo(selectedPath);
    if (!info) { showTip('中心主题不能删除'); return; }
    info.parent.children.splice(info.index, 1);
    selectedPath = info.parentPath;
    commitTree();
  }

  function toggleCollapse() {
    const node = findNode(selectedPath);
    if (!node || !node.children.length) return;
    if (collapsed.has(selectedPath)) collapsed.delete(selectedPath);
    else collapsed.add(selectedPath);
    renderMind();
  }

  function adjustWidth(delta) {
    const node = findNode(selectedPath);
    if (!node) { showTip('请先选中一个节点'); return; }
    const next = Math.max(MIN_W, Math.min(MAX_W, boxWidth(node) + delta));
    mindWidths[selectedPath] = next;
    scheduleUpdate({ mindWidths: mindWidths });
    renderMind();
    showTip('节点宽度已调整，文字会自动换行');
  }

  function resetWidth() {
    if (!selectedPath) { showTip('请先选中一个节点'); return; }
    delete mindWidths[selectedPath];
    scheduleUpdate({ mindWidths: mindWidths });
    renderMind();
    showTip('已恢复该节点宽度自适应');
  }

  function resetPositions() {
    mindOffsets = {};
    mindWidths = {};
    scheduleUpdate({ mindOffsets: mindOffsets, mindWidths: mindWidths });
    renderMind();
    showTip('已恢复自动排列与自适应宽度');
  }

  function moveSibling(offset) {
    const info = parentInfo(selectedPath);
    if (!info) return;
    const target = info.index + offset;
    if (target < 0 || target >= info.parent.children.length) return;
    const list = info.parent.children;
    const item = list.splice(info.index, 1)[0];
    list.splice(target, 0, item);
    selectedPath = info.parentPath ? info.parentPath + '-' + target : String(target);
    commitTree();
  }

  function reparent(sourcePath, targetPath) {
    if (!sourcePath || !targetPath || sourcePath === targetPath) return;
    if (isDescendant(targetPath, sourcePath)) { showTip('不能把节点拖到自己的子节点下'); return; }
    const source = parentInfo(sourcePath);
    const target = findNode(targetPath);
    if (!source || !target) return;
    const node = source.parent.children.splice(source.index, 1)[0];
    target.children.push(node);
    collapsed.delete(targetPath);
    selectedPath = targetPath ? targetPath + '-' + (target.children.length - 1) : String(target.children.length - 1);
    commitTree();
    showTip('已移动到「' + target.text + '」下');
  }

  // 判断鼠标是否位于节点右边缘热区（最右 12px，纵向留 4px 余量）
  function isOnRightEdge(group, clientX) {
    const box = group.querySelector('.mind-node-box');
    if (!box) return false;
    const r = box.getBoundingClientRect();
    return clientX >= r.right - 12 && clientX <= r.right + 4;
  }

  function bindMindEvents() {
    mindCanvas.querySelectorAll('.mind-node').forEach(function (group) {
      const path = group.dataset.node;
      group.addEventListener('mousedown', function (event) {
        if (event.button !== 0) return;
        if (event.target.closest('[data-toggle]')) return;
        // 鼠标落在节点内部靠右边缘的热区 → 调整宽度（无可见提示，光标提示）
        if (isOnRightEdge(group, event.clientX)) {
          const node = findNode(path);
          if (node) {
            event.preventDefault();
            event.stopPropagation();
            resizeState = { path: path, startX: event.clientX, startW: boxWidth(node) };
            mindCanvas.classList.add('resizing');
            return;
          }
        }
        event.preventDefault();
        dragState = { path: path, x: event.clientX, y: event.clientY, moved: false };
      });
      // 悬停在右边缘热区时显示左右调整光标（替代原来的蓝色手柄提示）
      group.addEventListener('mousemove', function (event) {
        if (dragState || resizeState) return;
        group.style.cursor = isOnRightEdge(group, event.clientX) ? 'ew-resize' : 'pointer';
      });
    });

    mindCanvas.onclick = function (event) {
      if (event.target.id === 'nodeEditor') return;
      if (event.detail >= 2) return;
      const toggle = event.target.closest('[data-toggle]');
      if (toggle) {
        event.stopPropagation();
        const path = toggle.dataset.toggle;
        if (collapsed.has(path)) collapsed.delete(path);
        else collapsed.add(path);
        renderMind();
        return;
      }
      const group = event.target.closest('[data-node]');
      if (group) {
        selectedPath = group.dataset.node;
        renderMind();
      }
    };

    mindCanvas.ondblclick = function (event) {
      if (event.target.closest('[data-toggle]')) return;
      const group = event.target.closest('[data-node]');
      if (group) {
        event.preventDefault();
        event.stopPropagation();
        startEdit(group.dataset.node);
      }
    };
  }

  document.addEventListener('mousemove', function (event) {
    if (resizeState) {
      const dw = (event.clientX - resizeState.startX) / scale;
      const width = Math.max(MIN_W, Math.min(MAX_W, resizeState.startW + dw));
      if (mindWidths[resizeState.path] !== width) {
        mindWidths[resizeState.path] = width;
        renderMind();
      }
      return;
    }
    if (!dragState || !dragState.path) return;
    const dx = event.clientX - dragState.x;
    const dy = event.clientY - dragState.y;
    if (!dragState.moved && Math.abs(dx) + Math.abs(dy) > 6) {
      dragState.moved = true;
      mindCanvas.classList.add('dragging');
      const sourcePath = dragState.path;
      dragState.ghosts = Array.from(mindCanvas.querySelectorAll('[data-node]')).filter(function (group) {
        const path = group.dataset.node;
        return path === sourcePath || path.indexOf(sourcePath + '-') === 0;
      });
      dragState.ghostSet = new Set(dragState.ghosts.map(function (group) { return group.dataset.node; }));
      dragState.edges = Array.from(mindCanvas.querySelectorAll('.mind-edge'));
      dragState.ghosts.forEach(function (group) {
        group.style.pointerEvents = 'none';
        group.classList.add('drag-ghost');
      });
    }
    if (!dragState.moved) return;

    const sx = dx / scale;
    const sy = dy / scale;
    dragState.ghosts.forEach(function (group) {
      group.setAttribute('transform', 'translate(' + sx + ',' + sy + ')');
    });
    dragState.edges.forEach(function (edge) {
      const fromGhost = dragState.ghostSet.has(edge.dataset.from);
      const toGhost = dragState.ghostSet.has(edge.dataset.to);
      if (fromGhost && toGhost) {
        edge.setAttribute('transform', 'translate(' + sx + ',' + sy + ')');
      } else if (!fromGhost && toGhost) {
        edge.removeAttribute('transform');
        const parent = findNode(edge.dataset.from);
        const child = findNode(edge.dataset.to);
        if (parent && child) {
          edge.setAttribute('d', edgePath(
            parent.x + boxWidth(parent), parent.y,
            child.x + sx, child.y + sy
          ));
        }
      }
    });

    mindCanvas.querySelectorAll('.drop-target').forEach(function (group) {
      group.classList.remove('drop-target');
    });
    const element = document.elementFromPoint(event.clientX, event.clientY);
    const group = element && element.closest ? element.closest('[data-node]') : null;
    dragState.targetPath = (group && !dragState.ghostSet.has(group.dataset.node)) ? group.dataset.node : null;
    if (dragState.targetPath) group.classList.add('drop-target');
  });

  document.addEventListener('mouseup', function (event) {
    if (resizeState) {
      resizeState = null;
      mindCanvas.classList.remove('resizing');
      scheduleUpdate({ mindWidths: mindWidths });
      showTip('已调整节点宽度，文字会自动换行');
      return;
    }
    if (!dragState) return;
    const state = dragState;
    dragState = null;
    if (!state.moved) return;
    let targetPath = state.targetPath;
    if (state.ghostSet) {
      const element = document.elementFromPoint(event.clientX, event.clientY);
      const group = element && element.closest ? element.closest('[data-node]') : null;
      if (group && !state.ghostSet.has(group.dataset.node)) targetPath = group.dataset.node;
    }

    const movedPaths = state.ghostSet ? Array.from(state.ghostSet) : [];
    mindCanvas.classList.remove('dragging');

    if (targetPath && targetPath !== state.path) {
      // 拖到另一节点上 → 改父级
      renderMind();
      reparent(state.path, targetPath);
      return;
    }

    // 拖到空白处 → 记录该节点（含子树）的位移，作为手动位置偏移持久化
    const dx = (event.clientX - state.x) / scale;
    const dy = (event.clientY - state.y) / scale;
    movedPaths.forEach(function (path) {
      const current = mindOffsets[path] || { dx: 0, dy: 0 };
      mindOffsets[path] = {
        dx: (Number.isFinite(current.dx) ? current.dx : 0) + dx,
        dy: (Number.isFinite(current.dy) ? current.dy : 0) + dy
      };
    });
    scheduleUpdate({ mindOffsets: mindOffsets });
    renderMind();
    if (movedPaths.length) showTip('已移动节点位置（拖到另一节点上仍可改父级）');
  });

  mindPanel.querySelectorAll('[data-mind]').forEach(function (button) {
    button.addEventListener('click', function () {
      const action = button.dataset.mind;
      if (action === 'child') addChild();
      else if (action === 'sibling') addSibling();
      else if (action === 'edit') startEdit(selectedPath);
      else if (action === 'delete') deleteNode();
      else if (action === 'collapse') toggleCollapse();
      else if (action === 'widthdown') adjustWidth(-24);
      else if (action === 'widthup') adjustWidth(24);
      else if (action === 'widthauto') resetWidth();
      else if (action === 'resetpos') resetPositions();
      else if (action === 'up') moveSibling(-1);
      else if (action === 'down') moveSibling(1);
      else if (action === 'zoomout') setScale(scale - 0.1);
      else if (action === 'zoomin') setScale(scale + 0.1);
      else if (action === 'zoomreset') setScale(1);
    });
  });

  function setScale(value) {
    scale = Math.max(0.6, Math.min(1.8, Math.round(value * 10) / 10));
    renderMind();
  }

  document.addEventListener('keydown', function (event) {
    if (currentView !== 'mind') return;
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
    if (event.key === 'Tab') { event.preventDefault(); addChild(); }
    else if (event.key === 'Enter') { event.preventDefault(); addSibling(); }
    else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); deleteNode(); }
    else if (event.key === 'F2') { event.preventDefault(); startEdit(selectedPath); }
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const info = parentInfo(selectedPath);
      if (!info) return;
      const next = info.index + (event.key === 'ArrowUp' ? -1 : 1);
      const node = info.parent.children[next];
      if (!node) return;
      selectedPath = info.parentPath ? info.parentPath + '-' + next : String(next);
      renderMind();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const info = parentInfo(selectedPath);
      if (!info) return;
      selectedPath = info.parentPath;
      renderMind();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      const node = findNode(selectedPath);
      if (node && node.children.length) {
        selectedPath = selectedPath ? selectedPath + '-0' : '0';
        renderMind();
      }
    }
  });

  function syncView() {
    document.querySelectorAll('[data-view]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.view === currentView);
    });
    outlinePanel.classList.toggle('active', currentView === 'outline');
    mindPanel.classList.toggle('active', currentView === 'mind');
    if (currentView === 'mind') renderMind();
  }

  document.querySelectorAll('[data-view]').forEach(function (button) {
    button.addEventListener('click', function () {
      currentView = button.dataset.view;
      scheduleUpdate({ view: currentView });
      syncView();
    });
  });

  titleInput.addEventListener('input', function () { scheduleUpdate({ title: titleInput.value }); });
  outlineInput.addEventListener('input', function () {
    scheduleUpdate({ outline: outlineInput.value });
    tree = parseOutline(outlineInput.value);
    collapsed.clear();
    if (selectedPath && !findNode(selectedPath)) selectedPath = '';
    renderOutlinePreview();
    if (currentView === 'mind') renderMind();
  });
  outlineInput.addEventListener('keydown', function (event) {
    if (event.key === 'Tab') {
      event.preventDefault();
      const start = outlineInput.selectionStart;
      const end = outlineInput.selectionEnd;
      const insert = event.shiftKey ? '' : '  ';
      if (event.shiftKey) {
        const before = outlineInput.value.slice(0, start);
        const lineStart = before.lastIndexOf('\n') + 1;
        if (outlineInput.value.slice(lineStart, lineStart + 2) === '  ') {
          outlineInput.value = outlineInput.value.slice(0, lineStart) + outlineInput.value.slice(lineStart + 2);
          outlineInput.selectionStart = outlineInput.selectionEnd = Math.max(lineStart, start - 2);
        }
      } else {
        outlineInput.value = outlineInput.value.slice(0, start) + insert + outlineInput.value.slice(end);
        outlineInput.selectionStart = outlineInput.selectionEnd = start + insert.length;
      }
      outlineInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  function renderAttachments() {
    if (!attachmentsBox) return;
    const list = attachmentsBox.querySelector('.mind-attach-list');
    if (!list) return;
    if (!attachments.length) {
      attachmentsBox.hidden = true;
      return;
    }
    attachmentsBox.hidden = false;
    list.innerHTML = '<span class="mind-attach-title">附件</span>' + attachments.map(function (attachment, index) {
      const name = String(attachment.path || '').split(/[\\/]/).pop();
      return '<button class="mind-attach-btn" data-attach="' + index + '" title="' + esc(attachment.path) + '">' + esc(name) + '</button>';
    }).join('');
    list.querySelectorAll('[data-attach]').forEach(function (button) {
      button.addEventListener('click', async function () {
        if (!api) return;
        const attachment = attachments[Number(button.dataset.attach)];
        if (attachment && attachment.path) await api.openPath(attachment.path);
      });
    });
  }

  function addDroppedFiles(files) {
    if (!api || typeof api.getPathForFile !== 'function') return;
    const paths = Array.from(files || []).map(function (file) { return api.getPathForFile(file); })
      .filter(function (path) { return !!path; });
    if (!paths.length) return;
    paths.forEach(function (path) { attachments.push({ path: path, addedAt: Date.now() }); });
    pushUpdate({ attachments: attachments });
    renderAttachments();
    showTip('已添加 ' + paths.length + ' 个附件');
  }

  if (attachmentsBox) {
    attachmentsBox.addEventListener('dragover', function (event) {
      if (!Array.from(event.dataTransfer.types || []).includes('Files')) return;
      event.preventDefault();
      attachmentsBox.classList.add('drag-over');
    });
    attachmentsBox.addEventListener('dragleave', function (event) {
      if (attachmentsBox.contains(event.relatedTarget)) return;
      attachmentsBox.classList.remove('drag-over');
    });
    attachmentsBox.addEventListener('drop', function (event) {
      if (!Array.from(event.dataTransfer.types || []).includes('Files')) return;
      event.preventDefault();
      attachmentsBox.classList.remove('drag-over');
      addDroppedFiles(event.dataTransfer.files);
    });
  }

  closeBtn.addEventListener('click', function () {
    clearTimeout(saveTimer);
    pushUpdate({ title: titleInput.value, outline: outlineInput.value, view: currentView, attachments: attachments, mindOffsets: mindOffsets, mindWidths: mindWidths });
    if (api && noteId) api.close(noteId);
  });

  // 主题跟随主窗口切换：节点 SVG 颜色需重绘才会更新
  window.addEventListener('window-theme-change', function () {
    if (currentView === 'mind') renderMind();
    renderOutlinePreview();
  });

  if (api) {
    api.onData(function (note) {
      noteId = note.id;
      titleInput.value = note.title || '思维导图';
      outlineInput.value = note.outline || '# 中心主题\n- 一级主题\n  - 二级主题';
      tree = parseOutline(outlineInput.value);
      selectedPath = '';
      collapsed.clear();
      currentView = note.view === 'outline' ? 'outline' : 'mind';
      attachments = note.attachments || [];
      mindOffsets = note.mindOffsets && typeof note.mindOffsets === 'object' ? note.mindOffsets : {};
      mindWidths = note.mindWidths && typeof note.mindWidths === 'object' ? note.mindWidths : {};
      renderAttachments();
      renderOutlinePreview();
      syncView();
    });
  }
})();
