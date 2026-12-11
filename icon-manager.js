/* 自定义软件图标：上传图片 -> 生成本地 png/ico -> 应用窗口图标 + 更新快捷方式
 * 图标数据存放在 userData/custom-icon，覆盖安装不会丢失。
 * 不改动 exe 本体资源。
 */
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, nativeImage } = require('electron');
const { spawnSync } = require('child_process');

const SUPPORTED_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'];

function iconDir() { return path.join(app.getPath('userData'), 'custom-icon'); }
function pngFile() { return path.join(iconDir(), 'custom.png'); }
function icoFile() { return path.join(iconDir(), 'custom.ico'); }
function configFile() { return path.join(iconDir(), 'config.json'); }

let currentIconPath = null; // 当前生效的 ico 路径；null 表示默认

function ensureDir() {
  try { fs.mkdirSync(iconDir(), { recursive: true }); } catch (error) { console.error('创建图标目录失败:', error); }
}

function readConfig() {
  try {
    if (!fs.existsSync(configFile())) return null;
    const cfg = JSON.parse(fs.readFileSync(configFile(), 'utf8'));
    if (!cfg || !cfg.active) return null;
    if (!fs.existsSync(icoFile()) || !fs.existsSync(pngFile())) return null;
    return cfg;
  } catch (error) {
    return null;
  }
}

// 把 PNG 数据包装成 ICO（Vista+ 支持 PNG 压缩的图标），Windows 快捷方式与窗口图标通用
function pngBufferToIco(pngBuffer, size) {
  const dim = size >= 256 ? 0 : size; // ICO 中 0 表示 256
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);  // reserved
  header.writeUInt16LE(1, 2);  // type: icon
  header.writeUInt16LE(1, 4);  // image count
  const entry = Buffer.alloc(16);
  entry.writeUInt8(dim, 0);    // width
  entry.writeUInt8(dim, 1);    // height
  entry.writeUInt8(0, 2);      // color count
  entry.writeUInt8(0, 3);      // reserved
  entry.writeUInt16LE(1, 4);   // planes
  entry.writeUInt16LE(32, 6);  // bit count
  entry.writeUInt32LE(pngBuffer.length, 8);  // bytes in resource
  entry.writeUInt32LE(22, 12); // image offset
  return Buffer.concat([header, entry, pngBuffer]);
}

function getState() {
  const cfg = readConfig();
  if (!cfg) return { active: false, dataUrl: null, sourceName: null, updatedAt: null };
  let dataUrl = null;
  try {
    dataUrl = 'data:image/png;base64,' + fs.readFileSync(pngFile()).toString('base64');
  } catch (error) { /* noop */ }
  return {
    active: true,
    dataUrl: dataUrl,
    sourceName: cfg.sourceName || '',
    updatedAt: cfg.updatedAt || null
  };
}

async function setWindowIcon(win) {
  if (!win || win.isDestroyed()) return;
  try {
    if (currentIconPath && fs.existsSync(currentIconPath)) {
      // 传 NativeImage 而非路径，Windows 下 setIcon 支持最稳定
      win.setIcon(nativeImage.createFromPath(currentIconPath));
    } else {
      const defaultIcon = await app.getFileIcon(process.execPath);
      if (!win.isDestroyed()) win.setIcon(defaultIcon);
    }
  } catch (error) { /* noop */ }
}

function applyToAllWindows() {
  for (const win of BrowserWindow.getAllWindows()) setWindowIcon(win);
}

function init() {
  const cfg = readConfig();
  currentIconPath = cfg ? pngFile() : null; // 窗口图标用 PNG，兼容性最好
}

function psQuote(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

// 更新桌面 / 开始菜单快捷方式的图标；icoPath 为 null 时恢复为 exe 默认图标
function updateShortcuts(icoPath) {
  if (process.platform !== 'win32') return { ok: true, updated: 0, skipped: true };
  const exe = app.getPath('exe');
  const iconLocation = icoPath ? (icoPath + ',0') : (exe + ',0');
  const dirs = [
    app.getPath('desktop'),
    path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop'),
    path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs')
  ].filter(function (dir) { return dir && fs.existsSync(dir); });
  if (!dirs.length) return { ok: true, updated: 0 };

  const script = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    '$exe = ' + psQuote(exe),
    '$icon = ' + psQuote(iconLocation),
    '$dirs = @(' + dirs.map(psQuote).join(',') + ')',
    '$sh = New-Object -ComObject WScript.Shell',
    '$count = 0',
    'foreach ($dir in $dirs) {',
    '  Get-ChildItem -LiteralPath $dir -Recurse -Filter *.lnk | ForEach-Object {',
    '    $link = $sh.CreateShortcut($_.FullName)',
    '    $target = $link.TargetPath',
    '    if ($target -and ([string]$target).TrimEnd("\\\\") -ieq ([string]$exe).TrimEnd("\\\\")) {',
    '      $link.IconLocation = $icon',
    '      $link.Save()',
    '      $script:count++',
    '    }',
    '  }',
    '}',
    'Write-Output $count'
  ].join('\n');

  try {
    const result = spawnSync('powershell.exe',
      ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script],
      { encoding: 'utf8', windowsHide: true, timeout: 15000 });
    const updated = parseInt(String(result.stdout || '').trim(), 10);
    return { ok: !result.error && result.status === 0, updated: Number.isFinite(updated) ? updated : 0, error: result.error ? String(result.error) : null };
  } catch (error) {
    return { ok: false, updated: 0, error: String(error && error.message ? error.message : error) };
  }
}

function applyImage(filePath) {
  const ext = path.extname(filePath || '').toLowerCase();
  if (SUPPORTED_EXT.indexOf(ext) < 0) {
    return { ok: false, message: '不支持的图片格式，请选择 PNG / JPG / WEBP / BMP / GIF 图片' };
  }
  let image = nativeImage.createFromPath(filePath);
  if (image.isEmpty()) return { ok: false, message: '无法读取该图片，请换一张试试' };
  const size = image.getSize();
  if (!size.width || !size.height) return { ok: false, message: '图片尺寸无效' };

  // 居中裁剪成正方形再缩放到 256x256，避免图标变形
  const side = Math.min(size.width, size.height);
  if (size.width !== size.height) {
    image = image.crop({
      x: Math.floor((size.width - side) / 2),
      y: Math.floor((size.height - side) / 2),
      width: side,
      height: side
    });
  }
  const pngBuffer = image.resize({ width: 256, height: 256, quality: 'best' }).toPNG();

  ensureDir();
  fs.writeFileSync(pngFile(), pngBuffer);
  fs.writeFileSync(icoFile(), pngBufferToIco(pngBuffer, 256));
  fs.writeFileSync(configFile(), JSON.stringify({
    active: true,
    sourceName: path.basename(filePath),
    updatedAt: Date.now()
  }, null, 2));

  currentIconPath = pngFile();
  applyToAllWindows();
  const shortcuts = updateShortcuts(icoFile());
  return { ok: true, state: getState(), shortcuts: shortcuts };
}

function reset() {
  try { fs.unlinkSync(configFile()); } catch (error) { /* noop */ }
  try { fs.unlinkSync(pngFile()); } catch (error) { /* noop */ }
  try { fs.unlinkSync(icoFile()); } catch (error) { /* noop */ }
  currentIconPath = null;
  applyToAllWindows();
  const shortcuts = updateShortcuts(null);
  return { ok: true, state: getState(), shortcuts: shortcuts };
}

module.exports = {
  init: init,
  getState: getState,
  applyImage: applyImage,
  reset: reset,
  setWindowIcon: setWindowIcon
};
