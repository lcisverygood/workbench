const { app, BrowserWindow, ipcMain, dialog, shell, screen, Menu, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const iconManager = require('./icon-manager');

function getUserDataDir() {
  return app.getPath('userData');
}
function getStateFile() {
  return path.join(getUserDataDir(), 'state.json');
}
function getOutputRoot() {
  return path.join(getUserDataDir(), 'output');
}
function migrateLegacyData() {
  const userDir = getUserDataDir();
  try { fs.mkdirSync(userDir, { recursive: true }); } catch (error) { console.error('创建用户数据目录失败:', error); }
  const stateFile = getStateFile();
  const candidates = [path.join(__dirname, 'state.json'), path.join(__dirname, 'initial-state.json')];
  if (!fs.existsSync(stateFile)) {
    for (const candidate of candidates) {
      if (!fs.existsSync(candidate)) continue;
      try {
        fs.copyFileSync(candidate, stateFile);
        console.log('已初始化状态文件:', stateFile, '来源:', candidate);
        break;
      } catch (error) { console.error('初始化状态文件失败:', error); }
    }
  }
  const outputRoot = getOutputRoot();
  const legacyOutput = path.join(__dirname, 'output');
  if (!fs.existsSync(outputRoot) && fs.existsSync(legacyOutput)) {
    try {
      fs.cpSync(legacyOutput, outputRoot, { recursive: true });
      console.log('已迁移旧输出目录到:', outputRoot);
    } catch (error) { console.error('迁移输出目录失败:', error); }
  }
}

const NOTE_PRELOAD = path.join(__dirname, 'note-preload.js');
const NOTE_HTML = path.join(__dirname, 'note-window.html');
const MIND_PRELOAD = path.join(__dirname, 'mind-preload.js');
const MIND_HTML = path.join(__dirname, 'mind-window.html');
const WBPIN_PRELOAD = path.join(__dirname, 'wbpin-preload.js');
const WBPIN_HTML = path.join(__dirname, 'wbpin-window.html');

let mainWindow = null;
const noteWindows = new Map();
const wbPinWindows = new Map();

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 880,
    minHeight: 560,
    backgroundColor: '#f2efe6',
    title: 'Workbench',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow = win;
  iconManager.setWindowIcon(win);
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', function () { mainWindow = null; });
}

function sendToMainWindow(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function findNoteWindow(id) {
  const win = noteWindows.get(id);
  return win && !win.isDestroyed() ? win : null;
}

function noteBoundsFrom(note) {
  const work = screen.getPrimaryDisplay().workArea;
  const width = Math.max(220, Math.min(900, Number(note && note.width) || 320));
  const height = Math.max(160, Math.min(720, Number(note && note.height) || 250));
  let x = Number(note && note.x);
  let y = Number(note && note.y);
  if (!Number.isFinite(x)) x = Math.max(work.x + 40, work.x + work.width - width - 80);
  if (!Number.isFinite(y)) y = Math.max(work.y + 40, work.y + 100 + noteWindows.size * 30);
  x = Math.max(work.x, Math.min(x, work.x + work.width - width));
  y = Math.max(work.y, Math.min(y, work.y + work.height - height));
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

function publishNoteWindowState(id, win) {
  if (!win || win.isDestroyed()) return;
  const bounds = win.getBounds();
  sendToMainWindow('note:window-update', {
    id: id,
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height
  });
}

ipcMain.handle('note:openWindow', async function (_event, note) {
  if (!note || !note.id) return false;
  let win = findNoteWindow(note.id);
  if (win) {
    win.webContents.send('note:data', note);
    win.show();
    win.focus();
    return true;
  }

  const bounds = noteBoundsFrom(note);
  win = new BrowserWindow({
    ...bounds,
    frame: false,
    resizable: false,
    movable: true,
    skipTaskbar: true,
    alwaysOnTop: note.pinned !== false,
    backgroundColor: '#f2efe6',
    title: '备注',
    webPreferences: {
      preload: NOTE_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  noteWindows.set(note.id, win);
  iconManager.setWindowIcon(win);
  win.loadFile(NOTE_HTML);
  win.webContents.once('did-finish-load', function () {
    if (!win.isDestroyed()) win.webContents.send('note:data', note);
  });
  win.on('moved', function () { publishNoteWindowState(note.id, win); });
  win.on('resized', function () { publishNoteWindowState(note.id, win); });
  win.on('closed', function () { noteWindows.delete(note.id); });
  return true;
});

ipcMain.handle('mind:openWindow', async function (_event, note) {
  if (!note || !note.id) return false;
  let win = findNoteWindow(note.id);
  if (win) {
    win.webContents.send('mind:data', note);
    win.show();
    win.focus();
    return true;
  }

  win = new BrowserWindow({
    width: 980,
    height: 660,
    minWidth: 640,
    minHeight: 420,
    backgroundColor: '#f2efe6',
    title: note.title || '思维导图',
    webPreferences: {
      preload: MIND_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  noteWindows.set(note.id, win);
  iconManager.setWindowIcon(win);
  win.loadFile(MIND_HTML);
  win.webContents.once('did-finish-load', function () {
    if (!win.isDestroyed()) win.webContents.send('mind:data', note);
  });
  win.on('closed', function () { noteWindows.delete(note.id); });
  return true;
});

ipcMain.on('note:update', function (event, payload) {
  if (!payload || !payload.id) return;
  sendToMainWindow('note:window-update', payload);
});

ipcMain.on('note:toggle-pin', function (event, id) {
  const win = findNoteWindow(id);
  if (!win) return;
  const pinned = !win.isAlwaysOnTop();
  win.setAlwaysOnTop(pinned);
  event.sender.send('note:pin-state', { pinned: pinned });
  sendToMainWindow('note:window-update', { id: id, pinned: pinned });
});

ipcMain.on('note:resize', function (event, id, widthValue, heightValue) {
  const win = findNoteWindow(id);
  if (!win) return;
  const bounds = win.getBounds();
  const width = Math.max(220, Math.min(900, Number(widthValue) || bounds.width));
  const height = Math.max(160, Math.min(720, Number(heightValue) || bounds.height));
  win.setBounds({ x: bounds.x, y: bounds.y, width: Math.round(width), height: Math.round(height) });
  const next = win.getBounds();
  event.sender.send('note:bounds', next);
  sendToMainWindow('note:window-update', {
    id: id,
    x: next.x,
    y: next.y,
    width: next.width,
    height: next.height
  });
});

ipcMain.on('note:close', function (_event, id) {
  const win = findNoteWindow(id);
  if (win) win.close();
});

/* ---------- 工作簿「钉桌面」：只读快照小窗（可拖动、可置顶、可关闭） ---------- */

/* 跨钉窗「接力选择」会话：目标窗可多选单元格 + 中文备注 + 原因，用于回填预览（不改动原始数据） */
let wbPinSession = { targets: [], cn: null, reason: null, scene: null };

function wbPinScene(title) {
  const t = String(title || '');
  if (/stockx/i.test(t)) return 'stockx';
  if (/goat/i.test(t)) return 'goat';
  return null;
}
function samePinCell(a, b) {
  return !!(a && b && a.pinId === b.pinId && a.rowIndex === b.rowIndex && a.colIndex === b.colIndex);
}
function wbPinSessionView() {
  return {
    targets: wbPinSession.targets.map(function (t) {
      return { pinId: t.pinId, rowIndex: t.rowIndex, colIndex: t.colIndex, title: t.title };
    }),
    cn: wbPinSession.cn ? { pinId: wbPinSession.cn.pinId, rowIndex: wbPinSession.cn.rowIndex, colIndex: wbPinSession.cn.colIndex } : null,
    reason: wbPinSession.reason ? { pinId: wbPinSession.reason.pinId, rowIndex: wbPinSession.reason.rowIndex, colIndex: wbPinSession.reason.colIndex } : null,
    scene: wbPinSession.scene,
    ready: !!(wbPinSession.targets.length && (wbPinSession.cn || wbPinSession.reason))
  };
}
function broadcastWbPinSession() {
  const payload = wbPinSessionView();
  for (const win of wbPinWindows.values()) {
    try { if (win && !win.isDestroyed()) win.webContents.send('wbpin:session', payload); } catch (error) { /* noop */ }
  }
}

function findWbPinWindow(id) {
  const win = wbPinWindows.get(id);
  return win && !win.isDestroyed() ? win : null;
}

function wbPinBoundsFrom(pin) {
  const work = screen.getPrimaryDisplay().workArea;
  const width = Math.max(360, Math.min(1100, Number(pin && pin.width) || 620));
  const height = Math.max(240, Math.min(820, Number(pin && pin.height) || 420));
  let x = Number(pin && pin.x);
  let y = Number(pin && pin.y);
  if (!Number.isFinite(x)) x = Math.max(work.x + 40, work.x + work.width - width - 100);
  if (!Number.isFinite(y)) y = Math.max(work.y + 40, work.y + 120 + wbPinWindows.size * 30);
  x = Math.max(work.x, Math.min(x, work.x + work.width - width));
  y = Math.max(work.y, Math.min(y, work.y + work.height - height));
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

ipcMain.handle('wbpin:openWindow', async function (_event, pin) {
  if (!pin || !pin.id) return false;
  let win = findWbPinWindow(pin.id);
  if (win) {
    win.webContents.send('wbpin:data', pin);
    win.show();
    win.focus();
    return true;
  }

  const bounds = wbPinBoundsFrom(pin);
  win = new BrowserWindow({
    ...bounds,
    frame: false,
    resizable: true,
    movable: true,
    skipTaskbar: true,
    alwaysOnTop: pin.pinned !== false,
    minWidth: 320,
    minHeight: 200,
    backgroundColor: '#f7f4ec',
    title: '工作簿钉选',
    webPreferences: {
      preload: WBPIN_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  wbPinWindows.set(pin.id, win);
  iconManager.setWindowIcon(win);
  win.loadFile(WBPIN_HTML);
  win.webContents.once('did-finish-load', function () {
    if (!win.isDestroyed()) {
      win.webContents.send('wbpin:data', pin);
      win.webContents.send('wbpin:session', wbPinSessionView());
    }
  });
  win.on('closed', function () {
    wbPinWindows.delete(pin.id);
    // 会话里若引用了被关闭的窗，清掉对应选择并广播
    let changed = false;
    const before = wbPinSession.targets.length;
    wbPinSession.targets = wbPinSession.targets.filter(function (t) { return t.pinId !== pin.id; });
    if (wbPinSession.targets.length !== before) changed = true;
    if (wbPinSession.cn && wbPinSession.cn.pinId === pin.id) { wbPinSession.cn = null; changed = true; }
    if (wbPinSession.reason && wbPinSession.reason.pinId === pin.id) { wbPinSession.reason = null; changed = true; }
    if (changed) broadcastWbPinSession();
  });
  return true;
});

ipcMain.on('wbpin:toggle-pin', function (event, id) {
  const win = findWbPinWindow(id);
  if (!win) return;
  const pinned = !win.isAlwaysOnTop();
  win.setAlwaysOnTop(pinned);
  event.sender.send('wbpin:pin-state', { pinned: pinned });
});

ipcMain.on('wbpin:close', function (_event, id) {
  const win = findWbPinWindow(id);
  if (win) win.close();
});

ipcMain.on('wbpin:copy', function (_event, text) {
  try { clipboard.writeText(String(text == null ? '' : text)); } catch (error) { /* noop */ }
});

/* --- 跨窗接力选择 --- */
// 目标窗选中/取消一个单元格：同一个格再点一次即取消；不同格可多选。落点由格子内容决定（括号 / Reason 行）
ipcMain.on('wbpin:toggle-target', function (_event, payload) {
  if (!payload || !payload.pinId) return;
  const item = {
    pinId: payload.pinId,
    rowIndex: payload.rowIndex,
    colIndex: payload.colIndex,
    title: payload.title || '',
    value: payload.value == null ? '' : String(payload.value)
  };
  if (wbPinScene(payload.sceneTitle || payload.title)) wbPinSession.scene = wbPinScene(payload.sceneTitle || payload.title);
  const idx = wbPinSession.targets.findIndex(function (t) { return samePinCell(t, item); });
  if (idx >= 0) wbPinSession.targets.splice(idx, 1);
  else wbPinSession.targets.push(item);
  broadcastWbPinSession();
});

// 备注窗选中/取消一个单元格：kind = cn | reason，同一个格再点一次即取消
ipcMain.on('wbpin:select-cell', function (_event, payload) {
  if (!payload || !payload.pinId) return;
  const item = {
    pinId: payload.pinId,
    rowIndex: payload.rowIndex,
    colIndex: payload.colIndex,
    value: payload.value == null ? '' : String(payload.value)
  };
  const field = payload.kind === 'cn' ? 'cn' : (payload.kind === 'reason' ? 'reason' : null);
  if (!field) return;
  if (samePinCell(wbPinSession[field], item)) wbPinSession[field] = null;
  else wbPinSession[field] = item;
  broadcastWbPinSession();
});

ipcMain.on('wbpin:session-clear', function () {
  wbPinSession = { targets: [], cn: null, reason: null, scene: null };
  broadcastWbPinSession();
});

// 落点判定：格子文本里有空括号 → 可接中文备注；有 Reason 行 → 可接原因
function hasEchoBracket(text) {
  return /（\s*）|\(\s*\)/.test(String(text == null ? '' : text));
}
function hasReasonLine(text) {
  return String(text == null ? '' : text).split('\n').some(function (line) {
    return /reason/i.test(line) && /[:：]/.test(line);
  });
}

// 把中文备注填进文本的括号里：（）→（内容）；无括号则原样返回
function fillEchoBracket(text, note) {
  const s = String(text == null ? '' : text);
  const m = s.match(/（\s*）|\(\s*\)/);
  if (!m) return s;
  const close = m[0].indexOf('（') >= 0 ? '）' : ')';
  const open = m[0].slice(0, 1);
  return s.replace(m[0], open + note + close);
}
// 把原因填到含 reason 的那一行「:」后面（直接覆盖原有内容）
function fillReasonLine(text, reason) {
  const lines = String(text == null ? '' : text).split('\n');
  let done = false;
  return lines.map(function (line) {
    if (done || !/reason/i.test(line)) return line;
    const colon = Math.max(line.lastIndexOf(':'), line.lastIndexOf('：'));
    if (colon < 0) return line;
    done = true;
    return line.slice(0, colon + 1) + reason;
  }).join('\n');
}

// 生成回填预览（只读，不写回任何数据）。对每个选中的目标格按其自身内容判定落点，
// 只回填用户在备注窗选中的项：选了中文备注填括号、选了原因填 Reason 行，可二者都填。
ipcMain.handle('wbpin:session-generate', async function () {
  const s = wbPinSession;
  if (!s.targets.length) return { ok: false, message: '请先在 StockX / GOAT 钉窗选中要回填的单元格' };
  if (!s.cn && !s.reason) return { ok: false, message: '请先在备注窗选中「中文备注」或「原因」单元格' };

  const note = s.cn ? (s.cn.value || '') : '';
  const reason = s.reason ? (s.reason.value || '') : '';
  const segments = [];

  s.targets.forEach(function (t) {
    const text = String(t.value == null ? '' : t.value);
    let merged = text;
    let changed = false;
    if (note && hasEchoBracket(merged)) { merged = fillEchoBracket(merged, note); changed = true; }
    if (reason && hasReasonLine(merged)) { merged = fillReasonLine(merged, reason); changed = true; }
    if (!changed) return;
    segments.push({
      label: String(t.title || '单元格') + '（第 ' + (Number(t.rowIndex) + 1) + ' 行）',
      value: merged,
      filled: [note && hasEchoBracket(text) ? '中文备注' : null, reason && hasReasonLine(text) ? '原因' : null].filter(Boolean)
    });
  });

  if (!segments.length) {
    return { ok: false, message: '选中的单元格里没有可回填的位置（需含空括号（）或 Reason 行）' };
  }
  return { ok: true, scene: s.scene, note: note, reason: reason, segments: segments };
});

/* 工作簿：导入/导出 xlsx */
ipcMain.handle('workbook:pickXlsx', async function () {
  const result = await dialog.showOpenDialog({
    title: '选择要导入的 Excel 文件',
    filters: [{ name: 'Excel 工作簿', extensions: ['xlsx'] }],
    properties: ['openFile']
  });
  return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
});

ipcMain.handle('workbook:readXlsx', async function (_event, filePath) {
  try {
    const XLSX = require('xlsx');
    const wb = XLSX.readFile(filePath, { cellDates: false });
    const sheetName = wb.SheetNames[0];
    const ws = wb.Sheets[sheetName];
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
    if (!aoa.length) return { ok: true, headers: [], rows: [], sheetName: sheetName };
    // Excel 常把删过内容/只设了格式的空列算进 !ref（本例 A1:P57 里 D~P 全空）。
    // 这类「幽灵列」标题为空且所有数据行也为空，先剔除再做严格标题校验，
    // 避免用户自己的文件被误判为「多出这些列」而导入失败。
    const width = aoa.reduce(function (m, r) { return Array.isArray(r) ? Math.max(m, r.length) : m; }, 0);
    const keep = [];
    for (let c = 0; c < width; c++) {
      const title = String((aoa[0] && aoa[0][c]) == null ? '' : aoa[0][c]).trim();
      if (title) { keep.push(c); continue; }
      let hasData = false;
      for (let r = 1; r < aoa.length && !hasData; r++) {
        if (String((aoa[r] && aoa[r][c]) == null ? '' : aoa[r][c]).trim() !== '') hasData = true;
      }
      if (hasData) keep.push(c); // 无标题但有数据的列保留，交由严格校验提示
    }
    const ignoredColumns = width - keep.length;
    const headers = keep.map(function (c) { return String((aoa[0] && aoa[0][c]) == null ? '' : aoa[0][c]).trim(); });
    const rows = aoa.slice(1)
      .filter(function (r) { return Array.isArray(r) && r.some(function (v) { return String(v == null ? '' : v).trim() !== ''; }); })
      .map(function (r) {
        return keep.map(function (c) { return String((r && r[c]) == null ? '' : r[c]).trim(); });
      });
    return { ok: true, headers: headers, rows: rows, sheetName: sheetName, ignoredColumns: ignoredColumns };
  } catch (error) {
    return { ok: false, message: '读取 Excel 失败：' + (error && error.message ? error.message : String(error)) };
  }
});

ipcMain.handle('workbook:exportXlsx', async function (_event, payload) {
  try {
    const XLSX = require('xlsx');
    const headers = Array.isArray(payload && payload.headers) ? payload.headers : [];
    const rows = Array.isArray(payload && payload.rows) ? payload.rows : [];
    const aoa = [headers].concat(rows.map(function (r) {
      return headers.map(function (_, i) { return Array.isArray(r) ? (r[i] == null ? '' : r[i]) : ''; });
    }));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const desktop = app.getPath('desktop');
    let base = String((payload && payload.name) || '工作簿').replace(/[\\/:*?"<>|]/g, '_').trim() || '工作簿';
    let out = path.join(desktop, base + '.xlsx');
    let n = 2;
    while (fs.existsSync(out)) { out = path.join(desktop, base + ' (' + n++ + ').xlsx'); }
    XLSX.writeFile(wb, out);
    return { ok: true, filePath: out };
  } catch (error) {
    return { ok: false, message: '导出 Excel 失败：' + (error && error.message ? error.message : String(error)) };
  }
});

ipcMain.handle('dialog:openFiles', async () => {
  const result = await dialog.showOpenDialog({
    title: '选择文件',
    filters: [{ name: '所有文件', extensions: ['*'] }],
    properties: ['openFile', 'multiSelections']
  });
  return result.canceled ? [] : result.filePaths;
});

ipcMain.handle('dialog:relocateFile', async (_event, defaultPath) => {
  const options = {
    title: '重新定位文件',
    filters: [{ name: '所有文件', extensions: ['*'] }],
    properties: ['openFile']
  };
  if (defaultPath && fs.existsSync(defaultPath)) options.defaultPath = defaultPath;
  const result = await dialog.showOpenDialog(options);
  return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
});

ipcMain.handle('shell:openPath', async (_event, target) => {
  try {
    return await shell.openPath(target);
  } catch (error) {
    return String(error && error.message ? error.message : error);
  }
});

ipcMain.handle('shell:showItem', async (_event, target) => {
  shell.showItemInFolder(target);
  return true;
});

ipcMain.handle('fs:stat', async (_event, target) => {
  try {
    const stat = fs.statSync(target);
    return {
      size: stat.size,
      isDirectory: stat.isDirectory(),
      mtime: stat.mtimeMs
    };
  } catch (error) {
    return null;
  }
});

ipcMain.handle('search:fileContents', async function (_event, paths) {
  return require('./file-text-extractor').extractForSearch(paths);
});

ipcMain.handle('script:run', async function (_event, payload) {
  try {
    const launchPayload = Object.assign({}, payload, { desktopDir: app.getPath('desktop'), outputRoot: getOutputRoot() });
    return require('./command-runner').runGui(launchPayload);
  } catch (error) {
    return { ok: false, message: '运行失败：' + (error && error.message ? error.message : String(error)) };
  }
});

ipcMain.handle('script:collect', async function (_event, payload) {
  try {
    const collectPayload = Object.assign({}, payload, { desktopDir: app.getPath('desktop'), outputRoot: getOutputRoot() });
    return require('./command-runner').collectNow(collectPayload);
  } catch (error) {
    return { ok: false, problems: ['收集失败：' + (error && error.message ? error.message : String(error))] };
  }
});

ipcMain.handle('note:createFile', async function (_event, options) {
  const extension = String((options && options.extension) || 'xlsx').replace(/^\./, '').toLowerCase();
  if (!['xlsx', 'docx', 'pptx'].includes(extension)) return null;
  const defaultName = String((options && options.defaultName) || '新建备注').replace(/[\\/:*?"<>|]/g, '_') + '.' + extension;
  const labels = { xlsx: 'WPS 表格', docx: 'WPS 文字', pptx: 'WPS 演示' };
  const result = await dialog.showSaveDialog({
    title: '新建' + labels[extension] + '文件',
    defaultPath: path.join(app.getPath('documents'), defaultName),
    filters: [{ name: labels[extension] + ' (*.' + extension + ')', extensions: [extension] }],
    properties: ['createDirectory']
  });
  if (result.canceled || !result.filePath) return null;
  let target = result.filePath;
  if (path.extname(target).toLowerCase() !== '.' + extension) target += '.' + extension;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, makeOfficeFile(extension));
  return target;
});

/* ---------- minimal OOXML package writer ---------- */

const CRC_TABLE = (function () {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = -1;
  for (let i = 0; i < buffer.length; i++) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}

function makeZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  entries.forEach(function (entry) {
    const nameBuffer = Buffer.from(entry.name, 'utf8');
    const dataBuffer = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const crc = crc32(dataBuffer);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuffer.length, 18);
    local.writeUInt32LE(dataBuffer.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuffer, dataBuffer);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuffer.length, 20);
    central.writeUInt32LE(dataBuffer.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuffer);

    offset += local.length + nameBuffer.length + dataBuffer.length;
  });
  const centralSize = centrals.reduce(function (sum, buffer) { return sum + buffer.length; }, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat(locals.concat(centrals, [end]));
}

function makeOfficeFile(extension) {
  if (extension === 'xlsx') return makeXlsx();
  if (extension === 'docx') return makeDocx();
  return makePptx();
}

function makeXlsx() {
  return makeZip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '</Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>' },
    { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>' },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '</Relationships>' },
    { name: 'xl/worksheets/sheet1.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>' }
  ]);
}

function makeDocx() {
  return makeZip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>' },
    { name: 'word/document.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p/></w:body></w:document>' }
  ]);
}

function slideTree() {
  return '<p:spTree>' +
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
    '</p:spTree>';
}

function makePptx() {
  const pNs = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const aNs = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
  const rNs = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  return makeZip([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' +
      '<Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>' +
      '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>' +
      '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>' +
      '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
      '</Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>' +
      '</Relationships>' },
    { name: 'ppt/presentation.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:presentation ' + pNs + ' ' + aNs + ' ' + rNs + '>' +
      '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
      '<p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst>' +
      '<p:sldSz cx="9144000" cy="6858000" type="screen4x3"/><p:notesSz cx="6858000" cy="9144000"/>' +
      '</p:presentation>' },
    { name: 'ppt/_rels/presentation.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>' +
      '</Relationships>' },
    { name: 'ppt/slideMasters/slideMaster1.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sldMaster ' + pNs + ' ' + aNs + ' ' + rNs + '><p:cSld>' + slideTree() + '</p:cSld>' +
      '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
      '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>' },
    { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>' +
      '</Relationships>' },
    { name: 'ppt/slideLayouts/slideLayout1.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sldLayout ' + pNs + ' ' + aNs + ' ' + rNs + ' type="blank" preserve="1"><p:cSld name="Blank">' + slideTree() + '</p:cSld>' +
      '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>' },
    { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>' +
      '</Relationships>' },
    { name: 'ppt/slides/slide1.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sld ' + pNs + ' ' + aNs + ' ' + rNs + '><p:cSld>' + slideTree() + '</p:cSld>' +
      '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>' },
    { name: 'ppt/slides/_rels/slide1.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>' +
      '</Relationships>' },
    { name: 'ppt/theme/theme1.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Workbench Theme">' +
      '<a:themeElements>' +
      '<a:clrScheme name="Workbench"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>' +
      '<a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2>' +
      '<a:accent1><a:srgbClr val="5B8DEF"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2><a:accent3><a:srgbClr val="A5A5A5"/></a:accent3>' +
      '<a:accent4><a:srgbClr val="FFC000"/></a:accent4><a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6>' +
      '<a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme>' +
      '<a:fontScheme name="Workbench"><a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>' +
      '<a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>' +
      '<a:fmtScheme name="Workbench"><a:fillStyleLst>' +
      '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' +
      '<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"/></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"/></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill>' +
      '<a:blipFill><a:tile rect="0 0 100000 100000"/></a:blipFill></a:fillStyleLst>' +
      '<a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>' +
      '<a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>' +
      '<a:ln w="38100"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>' +
      '<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>' +
      '<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>' +
      '</a:fmtScheme></a:themeElements></a:theme>' }
  ]);
}

/* ---------- 自定义软件图标 ---------- */
ipcMain.handle('icon:getState', async function () {
  return iconManager.getState();
});

ipcMain.handle('icon:pick', async function () {
  const result = await dialog.showOpenDialog({
    title: '选择一张图片作为软件图标',
    filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'] }],
    properties: ['openFile']
  });
  return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
});

ipcMain.handle('icon:apply', async function (_event, filePath) {
  try {
    return iconManager.applyImage(filePath);
  } catch (error) {
    return { ok: false, message: '应用图标失败：' + (error && error.message ? error.message : String(error)) };
  }
});

ipcMain.handle('icon:reset', async function () {
  try {
    return iconManager.reset();
  } catch (error) {
    return { ok: false, message: '恢复默认图标失败：' + (error && error.message ? error.message : String(error)) };
  }
});

// 重启应用：让自定义图标在任务栏 / 快捷方式上完全生效
ipcMain.handle('app:restart', async function () {
  try {
    // 开发模式下 app.relaunch 会用当前 argv 重启，打包后同样适用
    app.relaunch();
    app.exit(0);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: String(error && error.message ? error.message : error) };
  }
});

ipcMain.handle('state:load', async () => {
  try {
    const stateFile = getStateFile();
    if (fs.existsSync(stateFile)) {
      return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    }
  } catch (error) {
    console.error('读取工作台状态失败:', error);
  }
  return null;
});

ipcMain.handle('state:save', async (_event, state) => {
  try {
    fs.mkdirSync(getUserDataDir(), { recursive: true });
    fs.writeFileSync(getStateFile(), JSON.stringify(state, null, 2), 'utf8');
    return { ok: true };
  } catch (error) {
    console.error('保存工作台状态失败:', error);
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
});

app.whenReady().then(function () {
  Menu.setApplicationMenu(null);
  // 固定 AppUserModelID，让自定义窗口图标能正确反映到任务栏
  try { app.setAppUserModelId('com.workbench.local'); } catch (error) { /* noop */ }
  migrateLegacyData();
  iconManager.init();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
