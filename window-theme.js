/* Workbench 独立窗口主题同步：跟随主窗口的浅色/深色选择
 * 同一 Electron session 下 localStorage 共享，storage 事件可跨窗口同步。
 * 导图在收到主题变化后派发 window-theme-change，供节点重绘取新颜色。*/
(function () {
  var KEY = 'workbench-theme';

  function readStored() {
    try {
      var saved = localStorage.getItem(KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) {}
    return 'light';
  }

  function readTheme() {
    // URL 参数仅用于无头截图验证，不参与后续同步
    try {
      var match = window.location.search.match(/[?&]theme=(dark|light)/i);
      if (match) return match[1].toLowerCase();
    } catch (e) {}
    return readStored();
  }

  function apply(theme) {
    var value = theme === 'dark' ? 'dark' : 'light';
    if (document.body.getAttribute('data-theme') === value) return;
    document.body.setAttribute('data-theme', value);
    window.dispatchEvent(new CustomEvent('window-theme-change', { detail: { theme: value } }));
  }

  function onStorage(e) {
    if (e && e.key === KEY) apply(e.newValue === 'dark' ? 'dark' : 'light');
  }

  function start() {
    var urlOverride = false;
    try { urlOverride = /[?&]theme=(dark|light)/i.test(window.location.search); } catch (e) {}
    apply(readTheme());
    if (urlOverride) return; // ?theme= 仅用于无头截图验证，锁定主题不跟随

    window.addEventListener('storage', onStorage);
    // 兜底：同 session 下若 storage 事件未触发，轮询 localStorage
    setInterval(function () {
      var t = readStored();
      if (document.body.getAttribute('data-theme') !== t) apply(t);
    }, 1200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
