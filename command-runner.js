const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const DEFAULT_TEMPLATE = '{inputs} {output}';
const MAX_LOG_CHARS = 20000;
const TIMEOUT_MS = 10 * 60 * 1000;
const RESULT_EXTENSIONS = new Set([
  '.xlsx', '.xls', '.xlsm', '.xlsb', '.csv', '.tsv',
  '.docx', '.doc', '.pptx', '.ppt', '.pdf', '.txt', '.md',
  '.json', '.xml', '.html', '.htm', '.zip', '.rar', '.7z',
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'
]);
const SKIP_EXTENSIONS = new Set(['.tmp', '.temp', '.part', '.crdownload', '.download']);

function quoteArg(value) {
  return String(value == null ? '' : value);
}

function safeDirName(name) {
  return String(name || '脚本').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60) || '脚本';
}

function resolveOutputDir(payload) {
  const root = String((payload && payload.outputRoot) || path.join(__dirname, 'output'));
  return path.join(root, safeDirName(payload && payload.name));
}

function buildArgs(template, inputs, outputDir) {
  const text = String(template || DEFAULT_TEMPLATE);
  const tokens = text.match(/"[^"]*"|\{[^{}]+\}|\S+/g) || [];
  const args = [];
  tokens.forEach(function (token) {
    const bare = /^"[^"]*"$/.test(token) ? token.slice(1, -1) : token;
    if (bare === '{inputs}') {
      inputs.forEach(function (input) { args.push(quoteArg(input)); });
    } else if (bare === '{input}' || bare === '{input:0}') {
      if (inputs[0]) args.push(quoteArg(inputs[0]));
    } else if (/^\{input:\d+\}$/.test(bare)) {
      const index = Number(bare.slice(7, -1));
      if (inputs[index]) args.push(quoteArg(inputs[index]));
    } else if (bare === '{output}' || bare === '{outputDir}') {
      args.push(quoteArg(outputDir));
    } else {
      args.push(bare);
    }
  });
  return args;
}

function snapshotDir(dir) {
  const result = new Map();
  if (!fs.existsSync(dir)) return result;
  function walk(current) {
    let names = [];
    try { names = fs.readdirSync(current); } catch (error) { return; }
    names.forEach(function (name) {
      const full = path.join(current, name);
      let stat = null;
      try { stat = fs.statSync(full); } catch (error) { return; }
      if (stat.isDirectory()) walk(full);
      else if (stat.isFile()) result.set(full, stat.size + ':' + Math.round(stat.mtimeMs));
    });
  }
  walk(dir);
  return result;
}

function collectOutputs(before, after) {
  const outputs = [];
  after.forEach(function (signature, file) {
    if (!before.has(file) || before.get(file) !== signature) outputs.push(file);
  });
  return outputs.sort();
}

function normalizeDir(dir) {
  try { return path.resolve(String(dir)); } catch (error) { return String(dir); }
}

function resolveWatchDirs(payload, outputDir) {
  const list = [];
  const outputKey = normalizeDir(outputDir);
  function add(value) {
    if (!value) return;
    const dir = normalizeDir(value);
    if (dir === outputKey || list.indexOf(dir) >= 0) return;
    list.push(dir);
  }
  const extra = payload && payload.watchDirs;
  if (Array.isArray(extra)) extra.forEach(add);
  else if (typeof extra === 'string') extra.split(/[\r\n]+/).forEach(function (line) { add(line.trim()); });
  add(payload && payload.desktopDir);
  return list.filter(function (dir) {
    try { return fs.statSync(dir).isDirectory(); } catch (error) { return false; }
  });
}

function scanTopFiles(dir) {
  const result = new Map();
  let names = [];
  try { names = fs.readdirSync(dir); } catch (error) { return result; }
  names.forEach(function (name) {
    const full = path.join(dir, name);
    try {
      const stat = fs.statSync(full);
      if (stat.isFile()) {
        result.set(full, { size: stat.size, mtime: stat.mtimeMs, ctime: stat.ctimeMs, birth: stat.birthtimeMs });
      }
    } catch (error) { /* skip inaccessible file */ }
  });
  return result;
}

function isFreshResult(file, stat, before, startMs, inputsNorm) {
  if (before.has(file)) return false;
  const base = path.basename(file);
  if (/^(~\$|\.)/.test(base)) return false;
  const ext = path.extname(file).toLowerCase();
  if (SKIP_EXTENSIONS.has(ext) || !RESULT_EXTENSIONS.has(ext)) return false;
  if (inputsNorm.indexOf(path.resolve(file)) >= 0) return false;
  const createdAt = Math.min(stat.birth || Infinity, stat.ctime || Infinity);
  if (createdAt < startMs - 2000 && stat.mtime < startMs - 2000) return false;
  return true;
}

function waitForStable(file) {
  return new Promise(function (resolve) {
    let last = '';
    let count = 0;
    function tick() {
      let signature = '';
      try {
        const stat = fs.statSync(file);
        signature = stat.size + ':' + Math.round(stat.mtimeMs);
      } catch (error) {
        resolve(false);
        return;
      }
      if (signature === last) { resolve(true); return; }
      last = signature;
      count++;
      if (count >= 4) { resolve(true); return; }
      setTimeout(tick, 200);
    }
    tick();
  });
}

function moveInto(dir, file) {
  fs.mkdirSync(dir, { recursive: true });
  const ext = path.extname(file);
  const stem = path.basename(file, ext);
  let target = path.join(dir, path.basename(file));
  if (path.resolve(target) === path.resolve(file)) return target;
  let index = 1;
  while (fs.existsSync(target)) {
    target = path.join(dir, stem + '(' + index + ')' + ext);
    index++;
  }
  try {
    fs.renameSync(file, target);
  } catch (error) {
    if (error.code === 'EXDEV') {
      fs.copyFileSync(file, target);
      fs.unlinkSync(file);
    } else {
      throw error;
    }
  }
  return target;
}

async function collectExternalResults(watchDirs, beforeMaps, startMs, inputsNorm, outputDir) {
  const moved = [];
  const problems = [];
  const candidates = [];
  watchDirs.forEach(function (dir) {
    const before = beforeMaps.get(dir) || new Map();
    scanTopFiles(dir).forEach(function (stat, file) {
      if (isFreshResult(file, stat, before, startMs, inputsNorm)) candidates.push(file);
    });
  });
  for (const file of candidates) {
    const stable = await waitForStable(file);
    if (!stable) {
      problems.push('跳过尚未写入完成的文件：' + file);
      continue;
    }
    try {
      const target = moveInto(outputDir, file);
      moved.push({ from: file, to: target });
    } catch (error) {
      problems.push('无法移动 ' + file + '：' + (error && error.message ? error.message : String(error)));
    }
  }
  return { moved: moved, problems: problems };
}

function runCommand(payload) {
  const exePath = String((payload && payload.exePath) || '');
  const inputs = Array.isArray(payload && payload.inputs) ? payload.inputs.map(String) : [];
  const template = payload && payload.argsTemplate ? String(payload.argsTemplate) : DEFAULT_TEMPLATE;
  const name = String((payload && payload.name) || '脚本');
  const outputDir = resolveOutputDir(payload);

  if (!exePath) return Promise.resolve({ ok: false, log: '没有配置脚本程序路径' });
  if (!fs.existsSync(exePath)) return Promise.resolve({ ok: false, log: '找不到脚本程序：' + exePath });
  if (!inputs.length) return Promise.resolve({ ok: false, log: '请先在输入区拖入要处理的文件' });

  const missing = inputs.filter(function (input) { return !fs.existsSync(input); });
  if (missing.length) return Promise.resolve({ ok: false, log: '输入文件不存在：\n' + missing.join('\n') });

  try {
    fs.mkdirSync(outputDir, { recursive: true });
  } catch (error) {
    return Promise.resolve({ ok: false, log: '无法创建输出目录：' + outputDir + '\n' + error.message });
  }

  const args = buildArgs(template, inputs, outputDir);
  const before = snapshotDir(outputDir);
  const collectEnabled = !(payload && payload.collectResults === false);
  const startMs = Date.now();
  const watchDirs = collectEnabled ? resolveWatchDirs(payload, outputDir) : [];
  const beforeMaps = new Map();
  watchDirs.forEach(function (dir) { beforeMaps.set(dir, scanTopFiles(dir)); });
  const inputsNorm = inputs.map(function (input) { return path.resolve(input); });
  const isBatch = /\.(bat|cmd)$/i.test(exePath);
  const commandLine = quoteArg(exePath) + (args.length ? ' ' + args.join(' ') : '');

  return new Promise(function (resolve) {
    let child = null;
    try {
      child = spawn(exePath, args, {
        windowsHide: true,
        shell: isBatch,
        cwd: path.dirname(exePath),
        env: process.env
      });
    } catch (error) {
      resolve({ ok: false, log: '启动脚本失败：' + (error && error.message ? error.message : String(error)) });
      return;
    }

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let spawnError = '';
    const timer = setTimeout(function () {
      timedOut = true;
      try { child.kill(); } catch (error) { /* already exited */ }
    }, TIMEOUT_MS);

    if (child.stdout) {
      child.stdout.on('data', function (chunk) {
        stdout = (stdout + chunk.toString()).slice(-MAX_LOG_CHARS);
      });
    }
    if (child.stderr) {
      child.stderr.on('data', function (chunk) {
        stderr = (stderr + chunk.toString()).slice(-MAX_LOG_CHARS);
      });
    }
    child.on('error', function (error) {
      spawnError = error && error.message ? error.message : String(error);
    });
    child.on('close', async function (code) {
      clearTimeout(timer);
      const after = snapshotDir(outputDir);
      const outputs = collectOutputs(before, after);
      let moved = [];
      let problems = [];
      if (watchDirs.length) {
        const collection = await collectExternalResults(watchDirs, beforeMaps, startMs, inputsNorm, outputDir);
        moved = collection.moved;
        problems = collection.problems;
        moved.forEach(function (entry) { outputs.push(entry.to); });
      }
      const uniqueOutputs = Array.from(new Set(outputs));
      const header = [
        '命令：' + commandLine,
        '退出码：' + code + (timedOut ? '（超时，已终止）' : '')
      ];
      if (watchDirs.length) header.push('收集目录：' + watchDirs.join(' | '));
      header.push('');
      let text = header.join('\n');
      if (spawnError) text += '启动错误：' + spawnError + '\n';
      if (stdout.trim()) text += '标准输出：\n' + stdout.trim() + '\n';
      if (stderr.trim()) text += '错误输出：\n' + stderr.trim() + '\n';
      if (moved.length) {
        text += '从外部目录收集的结果（' + moved.length + '）：\n';
        moved.forEach(function (entry) {
          text += '  ' + entry.from + '\n  → ' + entry.to + '\n';
        });
      }
      if (problems.length) text += '收集提示：\n' + problems.join('\n') + '\n';
      if (uniqueOutputs.length) {
        text += '结果文件（' + uniqueOutputs.length + '）：\n' + uniqueOutputs.join('\n');
      } else {
        text += '没有发现新增的结果文件';
      }
      resolve({
        ok: !spawnError && code === 0 && !timedOut,
        log: text,
        outputs: uniqueOutputs,
        outputDir: outputDir,
        exitCode: code
      });
    });
  });
}

/* 仅启动 exe 图形界面：运行时不传参数、不隐藏窗口。
   用户在弹窗里自己拖文件处理，程序关闭后把新生成的文件收进输出目录。 */
function runGui(payload) {
  const exePath = String((payload && payload.exePath) || '');
  const name = String((payload && payload.name) || '脚本');
  const outputDir = resolveOutputDir(payload);

  if (!exePath) return Promise.resolve({ ok: false, message: '没有配置脚本程序路径' });
  if (!fs.existsSync(exePath)) return Promise.resolve({ ok: false, message: '找不到脚本程序：' + exePath });
  try {
    fs.mkdirSync(outputDir, { recursive: true });
  } catch (error) {
    return Promise.resolve({ ok: false, message: '无法创建输出目录：' + outputDir + '\n' + error.message });
  }

  const collectEnabled = !(payload && payload.collectResults === false);
  const startMs = Date.now();
  const watchDirs = collectEnabled ? resolveWatchDirs(payload, outputDir) : [];
  const beforeMaps = new Map();
  watchDirs.forEach(function (dir) { beforeMaps.set(dir, scanTopFiles(dir)); });
  const outputBefore = snapshotDir(outputDir);
  const isBatch = /\.(bat|cmd)$/i.test(exePath);

  return new Promise(function (resolve) {
    let settled = false;
    function finish(result) {
      if (settled) return;
      settled = true;
      resolve(result);
    }
    let child = null;
    try {
      child = spawn(exePath, [], {
        windowsHide: false,
        shell: isBatch,
        cwd: path.dirname(exePath),
        env: process.env,
        stdio: 'ignore'
      });
    } catch (error) {
      finish({ ok: false, message: '启动脚本失败：' + (error && error.message ? error.message : String(error)) });
      return;
    }

    let spawnError = '';
    child.on('error', function (error) {
      spawnError = error && error.message ? error.message : String(error);
      finish({ ok: false, message: '启动脚本失败：' + spawnError });
    });
    child.on('close', async function (code) {
      await new Promise(function (done) { setTimeout(done, 600); });
      const outputs = collectOutputs(outputBefore, snapshotDir(outputDir));
      let moved = [];
      let problems = [];
      if (watchDirs.length) {
        const collection = await collectExternalResults(watchDirs, beforeMaps, startMs, [], outputDir);
        moved = collection.moved;
        problems = collection.problems;
        moved.forEach(function (entry) { outputs.push(entry.to); });
      }
      const uniqueOutputs = Array.from(new Set(outputs));
      const notes = [];
      if (spawnError) notes.push('启动错误：' + spawnError);
      if (moved.length) notes.push('已从外部目录收集 ' + moved.length + ' 个文件');
      if (problems.length) notes.push(problems.join('；'));
      finish({
        ok: !spawnError && code === 0,
        outputs: uniqueOutputs,
        outputDir: outputDir,
        startedAt: startMs,
        beforeFiles: Array.from(beforeMaps.values()).reduce(function (all, map) {
          return all.concat(Array.from(map.keys()));
        }, []),
        message: notes.join(' ') || '脚本窗口已关闭',
        problems: problems
      });
    });
  });
}

/* 手动刷新：把指定时间之后生成在外部目录的文件补收进输出目录 */
function collectNow(payload) {
  const name = String((payload && payload.name) || '脚本');
  const outputDir = resolveOutputDir(payload);
  if (payload && payload.collectResults === false) return Promise.resolve({ ok: true, outputs: [], problems: [] });
  const since = Number(payload && payload.since) || Date.now() - 24 * 60 * 60 * 1000;
  const watchDirs = resolveWatchDirs(payload, outputDir);
  const beforeMaps = new Map();
  watchDirs.forEach(function (dir) { beforeMaps.set(dir, new Map()); });
  const existing = Array.isArray(payload && payload.existingFiles)
    ? payload.existingFiles.map(function (file) { return path.resolve(String(file)); })
    : [];
  try {
    fs.mkdirSync(outputDir, { recursive: true });
  } catch (error) {
    return Promise.resolve({ ok: false, outputs: [], problems: ['无法创建输出目录：' + error.message] });
  }
  return collectExternalResults(watchDirs, beforeMaps, since, existing, outputDir).then(function (collection) {
    return {
      ok: true,
      outputs: collection.moved.map(function (entry) { return entry.to; }),
      problems: collection.problems
    };
  });
}

module.exports = {
  DEFAULT_TEMPLATE: DEFAULT_TEMPLATE,
  buildArgs: buildArgs,
  runCommand: runCommand,
  runGui: runGui,
  collectNow: collectNow
};
