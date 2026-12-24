/* 内置脚本：模板批量拼接（写在脚本 Dock 顶部，不依赖外部 exe）
 * 使用方式：粘贴模板（每行一条）+ 相关数据（每行一条）→ 运行 → 每行结果可一键复制。
 * 规则：外层按数据行、内层按模板行；模板未写占位符时按「模板 + 空格 + 数据」拼接；
 *       模板里写了 {数据} / {值} / {data} 时替换成对应数据（不额外加空格）。
 */
(function () {
  'use strict';

  var SCRIPT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4l-5 8 5 8M16 4l5 8-5 8"/><path d="M14 3l-4 18"/></svg>';
  var PLACEHOLDER_TEST = /\{(?:数据|值|data)\}/i;
  var PLACEHOLDER_ALL = /\{(?:数据|值|data)\}/gi;

  function splitLines(text) {
    return String(text == null ? '' : text)
      .split(/\r?\n/)
      .map(function (line) { return line.trim(); })
      .filter(function (line) { return line.length > 0; });
  }

  function joinOne(templateLine, dataValue) {
    if (PLACEHOLDER_TEST.test(templateLine)) {
      return templateLine.replace(PLACEHOLDER_ALL, function () { return dataValue; });
    }
    return templateLine + ' ' + dataValue;
  }

  function buildOutput(templateText, dataText) {
    var templates = splitLines(templateText);
    var dataList = splitLines(dataText);
    var lines = [];
    dataList.forEach(function (value) {
      templates.forEach(function (tpl) {
        lines.push(joinOne(tpl, value));
      });
    });
    return lines.join('\n');
  }

  function ensureState(state) {
    if (!state.scripts || typeof state.scripts !== 'object') state.scripts = {};
    var tool = state.scripts.builtin;
    if (!tool || typeof tool !== 'object') {
      tool = state.scripts.builtin = {};
    }
    if (typeof tool.template !== 'string') tool.template = '';
    if (typeof tool.data !== 'string') tool.data = '';
    if (typeof tool.output !== 'string') tool.output = '';
    if (typeof tool.collapsed !== 'boolean') tool.collapsed = false;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (error) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function render(state, ctx) {
    ensureState(state);
    var tool = state.scripts.builtin;
    var save = (ctx && typeof ctx.save === 'function') ? ctx.save : function () {};
    var toast = (ctx && typeof ctx.toast === 'function') ? ctx.toast : function () {};

    var card = document.createElement('section');
    card.className = 'sbt-card' + (tool.collapsed ? ' collapsed' : '');
    card.dataset.builtin = 'template-join';
    card.innerHTML =
      '<div class="sbt-head">' +
        '<span class="sbt-icon">' + SCRIPT_ICON + '</span>' +
        '<div class="sbt-meta">' +
          '<div class="sbt-name">模板批量拼接 <span class="sbt-badge">内置脚本</span></div>' +
          '<div class="sbt-sub">粘贴模板和相关数据 → 点运行 → 每行结果可一键复制（模板里可用 {数据} 指定插入位置）</div>' +
        '</div>' +
        '<button type="button" class="sbt-toggle" data-action="toggle">' + (tool.collapsed ? '展开' : '收起') + '</button>' +
      '</div>' +
      '<div class="sbt-body"' + (tool.collapsed ? ' hidden' : '') + '>' +
        '<div class="sbt-fields">' +
          '<label class="sbt-field">' +
            '<span class="sbt-label">模板 <em>每行一条</em></span>' +
            '<textarea class="sbt-input sbt-template" rows="4" spellcheck="false" placeholder="每行一条模板"></textarea>' +
          '</label>' +
          '<label class="sbt-field">' +
            '<span class="sbt-label">相关数据 <em>每行一条</em></span>' +
            '<textarea class="sbt-input sbt-data" rows="4" spellcheck="false" placeholder="每行一条数据"></textarea>' +
          '</label>' +
        '</div>' +
        '<div class="sbt-actions">' +
          '<button type="button" class="run-btn sbt-run" data-action="run">▶ 运行</button>' +
          '<button type="button" class="sbt-btn sbt-copy" data-action="copy">复制全部</button>' +
          '<button type="button" class="sbt-btn sbt-clear" data-action="clear">清空</button>' +
          '<span class="sbt-status"></span>' +
        '</div>' +
        '<label class="sbt-field">' +
          '<span class="sbt-label">输出 <em>只读 · 可直接全选复制</em></span>' +
          '<textarea class="sbt-input sbt-output" rows="6" readonly spellcheck="false" placeholder="点「运行」后这里显示结果"></textarea>' +
        '</label>' +
      '</div>';

    var headToggle = card.querySelector('.sbt-toggle');
    var body = card.querySelector('.sbt-body');
    var templateInput = card.querySelector('.sbt-template');
    var dataInput = card.querySelector('.sbt-data');
    var outputBox = card.querySelector('.sbt-output');
    var statusEl = card.querySelector('.sbt-status');
    var runBtn = card.querySelector('.sbt-run');

    templateInput.value = tool.template || '';
    dataInput.value = tool.data || '';
    outputBox.value = tool.output || '';

    var saveTimer = null;
    function scheduleSave() {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(function () { saveTimer = null; save(); }, 350);
    }
    function flushSave() {
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
      save();
    }
    function countLines(text) { return splitLines(text).length; }
    function updatePreview() {
      var t = countLines(templateInput.value);
      var d = countLines(dataInput.value);
      if (!t || !d) {
        statusEl.textContent = t || d ? '还需要填写' + (t ? '相关数据' : '模板') : '模板与数据就绪后点「运行」';
        statusEl.className = 'sbt-status';
        return;
      }
      statusEl.textContent = '模板 ' + t + ' 行 × 数据 ' + d + ' 条 = ' + (t * d) + ' 行，点「运行」生成';
      statusEl.className = 'sbt-status';
    }
    function run() {
      var templateText = templateInput.value;
      var dataText = dataInput.value;
      var result = buildOutput(templateText, dataText);
      tool.template = templateText;
      tool.data = dataText;
      tool.output = result;
      outputBox.value = result;
      flushSave();
      if (!result) {
        statusEl.textContent = '模板或相关数据为空，没有生成结果';
        statusEl.className = 'sbt-status warn';
        toast('请先填写模板和相关数据');
        return;
      }
      var lines = result.split('\n').length;
      statusEl.textContent = '已生成 ' + lines + ' 行 · 可点「复制全部」或手动全选复制';
      statusEl.className = 'sbt-status ok';
      toast('已生成 ' + lines + ' 行结果');
    }
    function clearAll() {
      templateInput.value = '';
      dataInput.value = '';
      outputBox.value = '';
      tool.template = '';
      tool.data = '';
      tool.output = '';
      flushSave();
      updatePreview();
      toast('已清空模板、数据和输出');
    }
    function copyAll() {
      var text = outputBox.value;
      if (!text) {
        toast('还没有结果，请先点「运行」');
        outputBox.focus();
        return;
      }
      Promise.resolve(copyText(text)).then(function () {
        var lines = text.split('\n').length;
        statusEl.textContent = '已复制 ' + lines + ' 行到剪贴板';
        statusEl.className = 'sbt-status ok';
        toast('已复制 ' + lines + ' 行');
      });
    }

    headToggle.addEventListener('click', function () {
      tool.collapsed = !tool.collapsed;
      card.classList.toggle('collapsed', tool.collapsed);
      body.hidden = tool.collapsed;
      headToggle.textContent = tool.collapsed ? '展开' : '收起';
      flushSave();
    });
    [templateInput, dataInput].forEach(function (el) {
      el.addEventListener('input', function () {
        tool.template = templateInput.value;
        tool.data = dataInput.value;
        updatePreview();
        scheduleSave();
      });
      el.addEventListener('keydown', function (event) {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault();
          run();
        }
      });
    });
    runBtn.addEventListener('click', run);
    card.querySelector('.sbt-clear').addEventListener('click', clearAll);
    card.querySelector('.sbt-copy').addEventListener('click', copyAll);
    outputBox.addEventListener('click', function () { outputBox.select(); });

    updatePreview();
    if (tool.output) {
      var existing = tool.output.split('\n').length;
      statusEl.textContent = '上次生成 ' + existing + ' 行 · 修改后点「运行」重新生成';
      statusEl.className = 'sbt-status';
    }

    return card;
  }

  window.ScriptBuiltin = {
    ensureState: ensureState,
    render: render,
    buildOutput: buildOutput
  };
})();
