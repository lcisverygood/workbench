const { app, BrowserWindow, ipcMain, dialog, shell, screen, Menu, clipboard, session, net } = require('electron');
const { spawn } = require('child_process');
const nodeNet = require('net');
const path = require('path');
const fs = require('fs');
const iconManager = require('./icon-manager');
const trackingParser = require('./tracking-parser');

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
const TRACKING_URL = 'https://tools.usps.com/tracking/';

let mainWindow = null;
const noteWindows = new Map();
const wbPinWindows = new Map();


/* ---------- 物流单号查询会话（批次 / 解析结果保存在内存中，不落盘） ---------- */
const TRACK_BATCH_SIZE = 35;
let trackSession = null; // { numbers, batches, index, prefix, results }

function normalizeTrackingNumbers(numbers) {
  const seen = new Set();
  const out = [];
  (Array.isArray(numbers) ? numbers : []).forEach(function (value) {
    const n = String(value == null ? '' : value).replace(/[\s\-]/g, '').trim();
    if (!n || seen.has(n)) return;
    seen.add(n);
    out.push(n);
  });
  return out;
}

function trackSessionView() {
  if (!trackSession) return { active: false };
  return {
    active: true,
    index: trackSession.index,
    total: trackSession.batches.length,
    batchSize: trackSession.batches[trackSession.index] ? trackSession.batches[trackSession.index].length : 0,
    numbers: trackSession.batches[trackSession.index] || [],
    prefix: trackSession.prefix,
    resultCount: trackSession.results.length
  };
}

function sendToMainWindow(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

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
    // 指定 filePath 时直接覆盖写（物流 Dock 边查边更新同一份结果表用）
    const fixed = String((payload && payload.filePath) || '').trim();
    if (fixed) {
      fs.mkdirSync(path.dirname(fixed), { recursive: true });
      XLSX.writeFile(wb, fixed);
      return { ok: true, filePath: fixed };
    }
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

// 错误页与本窗口共用：把「整页文本」当查询结果解析
function applyTrackingPastedText(pageText) {
  if (!trackSession) return { ok: false, message: '没有查询会话，请回工作台点「运行查询」' };
  const text = String(pageText || '');
  if (text.trim().length < 10) return { ok: false, message: '粘贴的内容太短，请把 USPS 结果页整页复制过来' };
  const parsed = trackingParser.parseAll(text, trackSession.prefix);
  if (!parsed.length) {
    return { ok: false, message: '没在粘贴内容里找到单号状态，请确认复制的是查询结果页（含 Tracking Number）' };
  }
  const map = new Map();
  trackSession.results.forEach(function (r) { map.set(r.tracking, r); });
  parsed.forEach(function (r) {
    if (!r.tracking) return;
    map.set(r.tracking, { tracking: r.tracking, kind: r.kind, status: r.status, output: r.output });
  });
  trackSession.results = Array.from(map.values());
  sendToMainWindow('tracking:results', {
    results: trackSession.results,
    index: trackSession.index,
    total: trackSession.batches.length
  });
  return { ok: true, count: parsed.length, total: trackSession.results.length };
}

/* ---------- 物流窗口的网络相关 IPC ---------- */

// 手动填代理端口后重试
// 自动扫本机常见代理端口，命中就设上去重试
// 跟随系统代理重试
ipcMain.handle('tracking:openExternal', async function () {
  try {
    await shell.openExternal(TRACKING_URL);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: String(error && error.message ? error.message : error) };
  }
});

// 仅允许打开 http/https 链接（物流页、UPS 开发者门户等）
ipcMain.handle('shell:openExternal', async function (_event, url) {
  try {
    const target = String(url || '').trim();
    if (!/^https?:\/\//i.test(target)) return { ok: false, message: '只支持打开 http/https 链接' };
    await shell.openExternal(target);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: String(error && error.message ? error.message : error) };
  }
});

// 把当前批次的单号复制到剪贴板（浏览器兜底流程用）
ipcMain.handle('tracking:copyBatch', async function () {
  if (!trackSession) return { ok: false, message: '没有查询会话' };
  const batch = trackSession.batches[trackSession.index] || [];
  await Promise.resolve(clipboard.writeText(batch.join('\n')));
  return { ok: true, count: batch.length, index: trackSession.index, total: trackSession.batches.length };
});

// 面板上「打不开？」按钮：直接切到诊断页
ipcMain.handle('tracking:start', async function (_event, payload) {
  try {
    const numbers = normalizeTrackingNumbers(payload && payload.numbers);
    if (!numbers.length) return { ok: false, message: '没有可用的物流单号' };
    const batches = [];
    for (let i = 0; i < numbers.length; i += TRACK_BATCH_SIZE) {
      batches.push(numbers.slice(i, i + TRACK_BATCH_SIZE));
    }
    trackSession = {
      numbers: numbers,
      batches: batches,
      index: 0,
      prefix: trackingParser.toPrefixDate(payload && payload.date),
      results: []
    };
    sendToMainWindow('tracking:state', trackSessionView());
    return { ok: true, count: numbers.length, batches: batches.length };
  } catch (error) {
    return { ok: false, message: '启动查询失败：' + (error && error.message ? error.message : String(error)) };
  }
});

ipcMain.handle('tracking:state', async function () {
  return trackSessionView();
});

// 查询窗口调用：把当前批次的单号交给页面填入（最多 35 个，换行分隔）
// 查询窗口调用：推进到下一批
ipcMain.handle('tracking:nextBatch', async function () {
  if (!trackSession) return { ok: false, message: '没有查询会话' };
  if (trackSession.index + 1 >= trackSession.batches.length) {
    return { ok: true, done: true };
  }
  trackSession.index += 1;
  const view = trackSessionView();
  sendToMainWindow('tracking:state', view);
  return { ok: true, done: false, view: view };
});

// 查询窗口抓取页面文本后回传：主进程解析并把结果发给主界面
ipcMain.handle('tracking:results', async function (_event, pageText) {
  try {
    return applyTrackingPastedText(pageText);
  } catch (error) {
    return { ok: false, message: '解析失败：' + (error && error.message ? error.message : String(error)) };
  }
});

/* ---------- UPS 自动查询（UPS 官方 OAuth Track API，需 Client ID / Client Secret） ---------- */
const UPS_TOKEN_URL = 'https://onlinetools.ups.com/security/v1/oauth/token';
const UPS_TRACK_URL = 'https://onlinetools.ups.com/api/track/v1/details/';
const UPS_CONCURRENCY = 4;
let upsTokenCache = { key: '', token: '', expiresAt: 0 };

function cleanUpsCreds(payload) {
  return {
    clientId: String((payload && payload.clientId) || '').trim(),
    clientSecret: String((payload && payload.clientSecret) || '').trim()
  };
}

function upsSleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function upsErrorMessage(json, text, status) {
  try {
    if (json && json.response && Array.isArray(json.response.errors) && json.response.errors[0]) {
      const e = json.response.errors[0];
      const msg = String(e.message || '').trim();
      const code = e.code ? '（' + e.code + '）' : '';
      if (/ClientId is Invalid/i.test(msg)) return 'Client ID 无效，请检查是否复制完整' + code;
      if (/ClientSecret is Invalid/i.test(msg)) return 'Client Secret 无效，请检查是否复制完整' + code;
      if (/Invalid ClientId or ClientSecret/i.test(msg)) return 'Client ID 或 Client Secret 不对' + code;
      if (msg) return 'UPS 返回错误：' + msg + code;
    }
  } catch (error) { /* ignore */ }
  if (status === 401) return '凭据无效或已过期（401）';
  if (status === 404) return '未查到该单号';
  const raw = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  return 'UPS 接口返回 ' + status + (raw ? '：' + raw : '');
}

async function upsFetch(url, options, timeoutMs) {
  const controller = new AbortController();
  let timer = null;
  const timeout = new Promise(function (_resolve, reject) {
    timer = setTimeout(function () {
      try { controller.abort(); } catch (error) { /* ignore */ }
      reject(new Error('请求超时'));
    }, timeoutMs || 20000);
  });
  try {
    return await Promise.race([
      net.fetch(url, Object.assign({}, options || {}, { signal: controller.signal })),
      timeout
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function getUpsToken(clientId, clientSecret, forceRefresh) {
  const key = clientId + '\u0000' + clientSecret;
  if (!forceRefresh && upsTokenCache.key === key && upsTokenCache.token && Date.now() < upsTokenCache.expiresAt - 60000) {
    return { ok: true, token: upsTokenCache.token };
  }
  try {
    const res = await upsFetch(UPS_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(clientId + ':' + clientSecret, 'utf8').toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      },
      body: 'grant_type=client_credentials'
    }, 20000);
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (error) { /* ignore */ }
    if (!res.ok || !json || !json.access_token) {
      return { ok: false, message: upsErrorMessage(json, text, res.status) };
    }
    const ttl = Math.max(300, parseInt(json.expires_in, 10) || 14399);
    upsTokenCache = { key: key, token: json.access_token, expiresAt: Date.now() + ttl * 1000 };
    return { ok: true, token: json.access_token };
  } catch (error) {
    return { ok: false, message: '连接 UPS 接口失败：' + (error && error.message ? error.message : String(error)) };
  }
}

async function upsTrackNumber(token, number, prefix) {
  const url = UPS_TRACK_URL + encodeURIComponent(number) + '?locale=en_US&returnSignature=false';
  const transId = (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).slice(0, 32);
  const res = await upsFetch(url, {
    method: 'GET',
    headers: {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/json',
      'transId': transId,
      'transactionSrc': 'Workbench'
    }
  }, 20000);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (error) { /* ignore */ }
  if (!res.ok) {
    return { ok: false, status: res.status, message: upsErrorMessage(json, text, res.status), tracking: number };
  }
  return { ok: true, result: trackingParser.parseUpsDetails(number, json, prefix) };
}

/* ---------- UPS 自动查询 · 浏览器模拟（免账号，后台无头 Chrome 执行网页查询） ---------- */
const UPS_WEB_URL = 'https://www.ups.com/track?loc=cn_CN&requester=ST/';
const UPS_WEB_CONCURRENCY = 10;
const UPS_WEB_BATCH_SIZE = 10;
let upsBrowserProc = null;

function findChromeExecutable() {
  const candidates = [];
  if (process.env.PROGRAMFILES) candidates.push(path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  if (process.env['PROGRAMFILES(X86)']) candidates.push(path.join(process.env['PROGRAMFILES(X86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'));
  if (process.env.LOCALAPPDATA) candidates.push(path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  for (let i = 0; i < candidates.length; i++) {
    try { if (fs.existsSync(candidates[i])) return candidates[i]; } catch (error) { /* ignore */ }
  }
  return '';
}

function chromeMajorVersion(chromePath) {
  try {
    const dir = path.dirname(chromePath);
    const names = fs.readdirSync(dir);
    let best = 0;
    names.forEach(function (n) {
      const m = /^(\d+)\.\d+\.\d+\.\d+$/.exec(n);
      if (m) best = Math.max(best, parseInt(m[1], 10));
    });
    if (best) return best;
  } catch (error) { /* ignore */ }
  return 0;
}

function upsBrowserUserAgent(major) {
  const v = major || 130;
  return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + v + '.0.0.0 Safari/537.36';
}

function getFreeLocalPort() {
  return new Promise(function (resolve, reject) {
    const srv = nodeNet.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', function () {
      const p = srv.address().port;
      srv.close(function () { resolve(p); });
    });
  });
}

function upsKillTree(child) {
  if (!child) return;
  try { child.kill(); } catch (error) { /* ignore */ }
  try { spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch (error) { /* ignore */ }
}

// 启动一个临时无头 Chrome（用真实 Chrome 过 Akamai 风控，每次查询用全新临时 profile）
async function launchUpsBrowser(useFresh) {
  const chromePath = findChromeExecutable();
  if (!chromePath) return { ok: false, message: '未找到 Google Chrome，无法模拟浏览器查询 UPS（请先安装 Chrome）' };
  let profileDir = '';
  let tempProfile = false;
  if (useFresh) {
    try {
      profileDir = fs.mkdtempSync(path.join(app.getPath('temp'), 'wb-ups-browser-'));
      tempProfile = true;
    } catch (error) {
      profileDir = path.join(app.getPath('temp'), 'wb-ups-browser-' + Date.now());
      tempProfile = true;
      try { fs.mkdirSync(profileDir, { recursive: true }); } catch (e2) { /* ignore */ }
    }
  } else {
    // 固定 profile：保留 UPS 风控 cookie，第二次起打开页面更快、更稳
    profileDir = path.join(getUserDataDir(), 'ups-browser-profile');
    try { fs.mkdirSync(profileDir, { recursive: true }); } catch (error) {
      profileDir = path.join(app.getPath('temp'), 'wb-ups-browser-' + Date.now());
      tempProfile = true;
      try { fs.mkdirSync(profileDir, { recursive: true }); } catch (e2) { /* ignore */ }
    }
  }
  let port = 0;
  try { port = await getFreeLocalPort(); } catch (error) {
    return { ok: false, message: '无法分配本地调试端口' };
  }
  const ua = upsBrowserUserAgent(chromeMajorVersion(chromePath));
  const args = [
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profileDir,
    '--no-first-run', '--no-default-browser-check',
    '--disable-session-crashed-bubble', '--hide-crash-restore-bubble',
    '--disable-blink-features=AutomationControlled',
    '--window-size=1280,900', '--lang=zh-CN', '--remote-allow-origins=*',
    '--user-agent=' + ua,
    '--headless=new',
    'about:blank'
  ];
  let child = null;
  try { child = spawn(chromePath, args, { stdio: 'ignore', windowsHide: true }); } catch (error) {
    return { ok: false, message: '启动 Chrome 失败：' + (error && error.message ? error.message : String(error)) };
  }
  upsBrowserProc = child;

  let page = null;
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch('http://127.0.0.1:' + port + '/json/list');
      if (res.ok) {
        const arr = await res.json();
        const t = arr.find(function (x) { return x.type === 'page'; });
        if (t && t.webSocketDebuggerUrl) { page = t; break; }
      }
    } catch (error) { /* retry */ }
    if (child.exitCode !== null) break;
    await upsSleep(250);
  }
  if (!page) {
    upsKillTree(child);
    upsBrowserProc = null;
    if (tempProfile) { try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (error) { /* ignore */ } }
    return { ok: false, message: '启动 Chrome 失败，请稍后重试' };
  }

  let ws = null;
  try {
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise(function (resolve, reject) {
      const timer = setTimeout(function () { reject(new Error('连接浏览器调试端口超时')); }, 10000);
      ws.addEventListener('open', function () { clearTimeout(timer); resolve(); });
      ws.addEventListener('error', function () { clearTimeout(timer); reject(new Error('连接浏览器调试端口失败')); });
    });
  } catch (error) {
    upsKillTree(child);
    upsBrowserProc = null;
    try { if (ws) ws.close(); } catch (e2) { /* ignore */ }
    await upsSleep(500);
    if (tempProfile) { try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e3) { /* ignore */ } }
    return { ok: false, message: '连接 Chrome 失败：' + (error && error.message ? error.message : String(error)) };
  }

  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', function (ev) {
    let m = null;
    try { m = JSON.parse(ev.data); } catch (error) { return; }
    if (m && m.id && pending.has(m.id)) {
      const item = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) item.reject(new Error(m.error.message || '浏览器调试命令失败'));
      else item.resolve(m.result);
    }
  });
  function send(method, params) {
    return new Promise(function (resolve, reject) {
      const id = ++seq;
      pending.set(id, { resolve: resolve, reject: reject });
      try { ws.send(JSON.stringify({ id: id, method: method, params: params || {} })); } catch (error) { pending.delete(id); reject(error); }
    });
  }
  async function evaluate(expression, awaitPromise) {
    const r = await send('Runtime.evaluate', { expression: expression, returnByValue: true, awaitPromise: !!awaitPromise });
    if (r && r.exceptionDetails) throw new Error('页面脚本执行失败：' + (r.exceptionDetails.text || ''));
    return r && r.result ? r.result.value : undefined;
  }
  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    try { ws.close(); } catch (error) { /* ignore */ }
    upsKillTree(child);
    upsBrowserProc = null;
    await upsSleep(700);
    if (tempProfile) {
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (error) {
        await upsSleep(500);
        try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e2) { /* ignore */ }
      }
    }
  }
  return { ok: true, send: send, evaluate: evaluate, close: close };
}

// 打开 UPS 查询页并等页面 / 风控 token 就绪
async function upsBrowserOpenPage(browser) {
  await browser.send('Page.enable');
  await browser.send('Runtime.enable');
  await browser.send('Page.navigate', { url: UPS_WEB_URL });
  let ready = false;
  for (let i = 0; i < 30; i++) {
    await upsSleep(1000);
    let has = false;
    try { has = await browser.evaluate('!!document.querySelector("#stApp_trackingNumber")', false); } catch (error) { /* retry */ }
    if (has === true) { ready = true; break; }
  }
  if (!ready) return { ok: false, message: '打开 UPS 查询页超时，请检查网络后重试' };
  let tokenReady = false;
  for (let i = 0; i < 15; i++) {
    await upsSleep(700);
    let ck = '';
    try { ck = await browser.evaluate('document.cookie || ""', false); } catch (error) { /* retry */ }
    if (typeof ck === 'string' && ck.indexOf('X-XSRF-TOKEN-ST=') >= 0) { tokenReady = true; break; }
  }
  if (!tokenReady) return { ok: false, message: 'UPS 页面风控校验未通过，请稍后再试' };
  await upsSleep(1200);
  return { ok: true };
}

// 在页面上下文里并发请求 GetStatus 明细（带页面自己的 XSRF token，和网页点查询走同一接口）
function buildUpsPageChunkExpr(chunk, conc) {
  return `(async function(){
    function readXsrf(){
      var m = document.cookie.match(/(?:^|;\\s*)X-XSRF-TOKEN-ST=([^;]+)/);
      return m ? decodeURIComponent(m[1]) : '';
    }
    function compact(d){
      if (!d) return null;
      return {
        status: d.packageStatus || '', type: d.packageStatusType || '', code: d.packageStatusCode || '',
        isDelivered: !!d.isDelivered, isUAP: !!d.isDeliveredToUAP,
        delivered: d.deliveredDateDetail || null, scheduled: d.scheduledDeliveryDateDetail || null,
        attemptDate: d.deliveryAttemptMsgDate || '',
        currentMilestone: d.currentMilestone ? { name: d.currentMilestone.name || '', date: d.currentMilestone.date || '' } : null,
        activities: (d.shipmentProgressActivities || []).slice(0, 10).map(function(a){
          return { scan: a.activityScan || '', ms: (a.milestoneName && a.milestoneName.name) || '', date: a.date || '', code: a.actCode || '' };
        }),
        errorCode: d.errorCode || '', errorText: d.errorText || ''
      };
    }
    var list = ${JSON.stringify(chunk)};
    var CONC = ${conc};
    var out = new Array(list.length);
    var next = 0;
    async function worker(){
      while (true) {
        var idx = next++;
        if (idx >= list.length) return;
        var tn = list[idx];
        try {
          var ctrl = new AbortController();
          var timer = setTimeout(function(){ try { ctrl.abort(); } catch (e) {} }, 30000);
          var body = { Locale: 'en_US', TrackingNumber: [tn], isBarcodeScanned: false, Requester: 'st', ClientUrl: 'https://www.ups.com/track?loc=cn_CN&requester=ST/' };
          var res = await fetch('https://webapis.ups.com/track/api/Track/GetStatus?loc=en_US', {
            method: 'POST', credentials: 'include', signal: ctrl.signal,
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/plain, */*', 'X-XSRF-TOKEN': readXsrf() },
            body: JSON.stringify(body)
          });
          clearTimeout(timer);
          var txt = await res.text();
          var j = null;
          try { j = JSON.parse(txt); } catch (e) {}
          var d = j && j.trackDetails && j.trackDetails[0] ? j.trackDetails[0] : null;
          out[idx] = { tn: tn, http: res.status, d: compact(d) };
        } catch (e) {
          out[idx] = { tn: tn, http: 0, err: String(e && e.message || e) };
        }
      }
    }
    var workers = [];
    for (var w = 0; w < Math.min(CONC, list.length); w++) workers.push(worker());
    await Promise.all(workers);
    return out;
  })()`;
}

async function upsBrowserQueryChunk(browser, chunk) {
  const expr = buildUpsPageChunkExpr(chunk, UPS_WEB_CONCURRENCY);
  let items = await Promise.race([
    browser.evaluate(expr, true),
    upsSleep(90000).then(function () { throw new Error('查询 UPS 超时'); })
  ]);
  if (!Array.isArray(items)) throw new Error('UPS 页面返回异常');
  const isBad = function (it) { return !!it && (it.http === 0 || it.http === 401 || it.http === 403 || it.http === 429 || it.http >= 500); };
  const bad = items.filter(isBad);
  if (bad.length) {
    await upsSleep(1500);
    let retry = null;
    try { retry = await browser.evaluate(buildUpsPageChunkExpr(bad.map(function (it) { return it.tn; }), 4), true); } catch (error) { retry = null; }
    if (Array.isArray(retry)) {
      const byTn = {};
      retry.forEach(function (x) { if (x && x.tn) byTn[x.tn] = x; });
      items = items.map(function (it) {
        if (!it) return it;
        const r = byTn[it.tn];
        if (!r) return it;
        return isBad(it) ? r : it;
      });
    }
  }
  // 大面积被风控 / 断网时直接报错，而不是把整批标成「未查到」
  const blocked = items.filter(function (it) { return it && (it.http === 401 || it.http === 403); }).length;
  if (chunk.length >= 3 && blocked >= Math.ceil(chunk.length / 2)) throw new Error('UPS 页面风控校验未通过，请稍后再试');
  const netFail = items.filter(function (it) { return it && it.http === 0; }).length;
  if (chunk.length >= 3 && netFail >= Math.ceil(chunk.length / 2)) throw new Error('连接 UPS 查询接口失败，请检查网络后重试');
  return items;
}

async function upsQueryViaBrowser(numbers, prefix, sender) {
  const total = numbers.length;
  let done = 0, okCount = 0, failCount = 0, lastSent = 0;
  const results = [];
  let sentCount = 0;
  // 进度里带上「上次进度之后新查出的结果」，界面上的已查出数量才能实时对上
  function sendProgress(final) {
    if (!sender || sender.isDestroyed()) return;
    const now = Date.now();
    if (!final && now - lastSent < 350) return;
    lastSent = now;
    const delta = results.slice(sentCount);
    sentCount = results.length;
    sender.send('tracking:upsProgress', {
      done: done, total: total, okCount: okCount, failCount: failCount,
      results: delta, final: !!final
    });
  }
  let browser = null;
  try {
    browser = await launchUpsBrowser(false);
    if (!browser || !browser.ok) {
      const firstMsg = (browser && browser.message) || '';
      if (/未找到/.test(firstMsg)) return { ok: false, message: firstMsg };
      browser = await launchUpsBrowser(true);
      if (!browser || !browser.ok) return { ok: false, message: firstMsg || (browser && browser.message) || '无法启动 Chrome' };
    }
    const prep = await upsBrowserOpenPage(browser);
    if (!prep.ok) return prep;
    for (let start = 0; start < total; start += UPS_WEB_BATCH_SIZE) {
      if (sender && sender.isDestroyed()) return { ok: false, message: '窗口已关闭，查询已取消' };
      const chunk = numbers.slice(start, start + UPS_WEB_BATCH_SIZE);
      const items = await upsBrowserQueryChunk(browser, chunk);
      for (let i = 0; i < chunk.length; i++) {
        const tn = chunk[i];
        const it = items[i];
        let r;
        if (!it || it.http !== 200 || (it.err && !it.d)) {
          failCount++;
          r = { tracking: tn, found: false, kind: 'unknown', status: '未查到', output: '' };
        } else {
          r = trackingParser.parseUpsWebTrack(tn, it.d, prefix);
          if (r.found) okCount++; else failCount++;
        }
        results.push(r);
        done++;
        sendProgress(false);
      }
    }
    sendProgress(true);
    const failed = results.filter(function (r) { return r && !r.found; }).map(function (r) { return { tracking: r.tracking, message: '' }; });
    return { ok: true, total: total, okCount: okCount, failCount: failCount, results: results, failed: failed };
  } catch (error) {
    return { ok: false, message: '自动查询失败：' + (error && error.message ? error.message : String(error)) };
  } finally {
    if (browser && browser.close) { try { await browser.close(); } catch (error) { /* ignore */ } }
  }
}

// 配置面板「保存并测试」：只验证凭据能否换到 token
ipcMain.handle('tracking:upsTest', async function (_event, payload) {
  const creds = cleanUpsCreds(payload);
  if (!creds.clientId || !creds.clientSecret) return { ok: false, message: '请填写 Client ID 和 Client Secret' };
  const tok = await getUpsToken(creds.clientId, creds.clientSecret, true);
  if (!tok.ok) return tok;
  return { ok: true, message: '连接成功' };
});

// 批量自动查询 1Z 开头的 UPS 单号：
//   没有官方接口凭据时 → 用无头 Chrome 模拟网页查询（免账号）；配置过凭据 → 走官方 Track API
ipcMain.handle('tracking:upsQuery', async function (event, payload) {
  const creds = cleanUpsCreds(payload);
  const numbers = normalizeTrackingNumbers(payload && payload.numbers).filter(trackingParser.isUpsTracking);
  if (!numbers.length) return { ok: false, message: '没有 UPS 单号（1Z 开头的 18 位单号）' };
  const prefix = trackingParser.toPrefixDate(payload && payload.date);
  if (!creds.clientId || !creds.clientSecret) {
    return upsQueryViaBrowser(numbers, prefix, event && event.sender);
  }
  const tok = await getUpsToken(creds.clientId, creds.clientSecret, false);
  if (!tok.ok) return tok;

  let token = tok.token;
  let tokenRetried = false;
  const total = numbers.length;
  const results = new Array(total);
  let done = 0, okCount = 0, failCount = 0, next = 0, lastSent = 0;
  const sender = event && event.sender;

  function sendProgress(result, final) {
    if (!sender || sender.isDestroyed()) return;
    const now = Date.now();
    if (!final && now - lastSent < 350) return;
    lastSent = now;
    sender.send('tracking:upsProgress', {
      done: done, total: total, okCount: okCount, failCount: failCount,
      result: result || null, final: !!final
    });
  }

  async function work() {
    while (next < total) {
      const idx = next++;
      const num = numbers[idx];
      let out = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const r = await upsTrackNumber(token, num, prefix);
          if (r.ok) { out = r.result; break; }
          if (r.status === 401 && !tokenRetried) {
            tokenRetried = true;
            const nt = await getUpsToken(creds.clientId, creds.clientSecret, true);
            if (nt.ok) { token = nt.token; continue; }
            out = { tracking: num, found: false, kind: 'unknown', status: '凭据失效', output: '', message: nt.message || '' };
            break;
          }
          if ((r.status === 429 || r.status >= 500) && attempt < 2) { await upsSleep(600 * (attempt + 1)); continue; }
          out = { tracking: num, found: false, kind: 'unknown', status: '未查到', output: '', message: r.message || '' };
          break;
        } catch (error) {
          if (attempt < 2) { await upsSleep(600 * (attempt + 1)); continue; }
          out = { tracking: num, found: false, kind: 'unknown', status: '请求失败', output: '', message: (error && error.message) ? error.message : String(error) };
        }
      }
      results[idx] = out;
      done++;
      if (out && out.found) okCount++; else failCount++;
      sendProgress(out, false);
    }
  }

  const workers = [];
  for (let w = 0; w < Math.min(UPS_CONCURRENCY, total); w++) workers.push(work());
  await Promise.all(workers);
  sendProgress(null, true);
  const failed = results.filter(function (r) { return r && !r.found; }).map(function (r) { return { tracking: r.tracking, message: r.message || '' }; });
  return {
    ok: true,
    total: total,
    okCount: okCount,
    failCount: failCount,
    results: results.filter(Boolean),
    failed: failed
  };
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

// 退出时清理后台查询用的 Chrome
app.on('before-quit', () => {
  if (upsBrowserProc) {
    try { upsBrowserProc.kill(); } catch (error) { /* ignore */ }
    try { spawn('taskkill', ['/pid', String(upsBrowserProc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch (error) { /* ignore */ }
    upsBrowserProc = null;
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
