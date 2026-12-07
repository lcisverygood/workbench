/* Workbench 主题切换：浅色 / 深色液态玻璃，选择持久化到 localStorage */
(function () {
  var KEY = 'workbench-theme';
  var THEMES = { LIGHT: 'light', DARK: 'dark' };

  function apply(theme) {
    var value = theme === THEMES.DARK ? THEMES.DARK : THEMES.LIGHT;
    document.body.setAttribute('data-theme', value);
    try { localStorage.setItem(KEY, value); } catch (e) {}
  }

  function current() {
    return document.body.getAttribute('data-theme') || THEMES.LIGHT;
  }

  // 页面加载时恢复上次选择（默认浅色）；URL 带 ?theme=dark/light 可强制指定
  var saved = null;
  try {
    var match = window.location.search.match(/[?&]theme=(dark|light)/i);
    saved = match ? match[1].toLowerCase() : localStorage.getItem(KEY);
  } catch (e) {}
  apply(saved === THEMES.DARK ? THEMES.DARK : THEMES.LIGHT);

  // 绑定切换按钮（DOM 就绪后）
  function bind() {
    var btn = document.getElementById('themeToggle');
    if (!btn) { setTimeout(bind, 50); return; }
    btn.addEventListener('click', function () {
      apply(current() === THEMES.LIGHT ? THEMES.DARK : THEMES.LIGHT);
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();
