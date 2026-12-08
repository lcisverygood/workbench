/* Workbench · Dock 液态高亮胶囊
 * 当前项用一枚半透明玻璃胶囊做底；切换时胶囊滑向新位置，
 * 移动中沿方向拉长，到位弹性回弹，边缘带一圈细高光。
 * 回退：从 index.html 删除本文件的 <script> 标签即可，不改动 renderer.js。
 */
(function () {
  var STYLE_ID = 'dock-liquid-pill-style';
  var PILL_CLASS = 'dock-liquid-pill';

  var css = [
    '.' + PILL_CLASS + ' {',
    '  position: absolute;',
    '  left: 50%; margin-left: -29px;',
    '  width: 58px; height: 58px;',
    '  border-radius: 17px;',
    '  z-index: 0; pointer-events: none;',
    '  background: var(--glass-tint-strong, rgba(255,255,255,0.72));',
    '  -webkit-backdrop-filter: blur(28px) saturate(140%);',
    '  backdrop-filter: blur(28px) saturate(140%);',
    '  border: 1px solid var(--glass-border, rgba(255,255,255,0.9));',
    '  box-shadow: inset 0 1px 0 rgba(255,255,255,0.96), 0 10px 28px rgba(90,70,60,0.20);',
    '  opacity: 0;',
    '  transition: top 0.44s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease;',
    '}',
    '.' + PILL_CLASS + '.dp-ready { opacity: 1; }',
    '.' + PILL_CLASS + '::after {',
    '  content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1px;',
    '  background: linear-gradient(160deg, rgba(255,255,255,0.95), rgba(255,255,255,0.06) 62%);',
    '  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);',
    '  -webkit-mask-composite: xor; mask-composite: exclude;',
    '  pointer-events: none;',
    '}',
    '.dock-item { z-index: 1; }',
    '.dock-item.active { background: transparent; box-shadow: none; border-color: transparent; }',
    '.dock-item.active::before { display: none; }'
  ].join('\n');

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = css;
    document.head.appendChild(s);
  }

  var dock = null;
  var dockList = null;
  var pill = null;
  var lastTop = null;
  var rafId = null;

  function ensurePill() {
    if (pill && pill.isConnected) return true;
    dock = document.querySelector('.dock');
    dockList = document.getElementById('dockList');
    if (!dock || !dockList) return false;
    pill = document.createElement('div');
    pill.className = PILL_CLASS;
    // 放进 .dock，作为 dockList 的兄弟节点，避免被 updateDock 的 innerHTML='' 清掉
    dock.insertBefore(pill, dockList);
    return true;
  }

  function stretch(dir) {
    if (!pill || !pill.animate) return;
    pill.style.transformOrigin = dir > 0 ? 'center top' : 'center bottom';
    pill.animate([
      { transform: 'scaleY(1)' },
      { transform: 'scaleY(1.38)', offset: 0.45 },
      { transform: 'scaleY(1)' }
    ], { duration: 520, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
  }

  function positionPill(animate) {
    if (!ensurePill()) return;
    var active = dockList.querySelector('.dock-item.active');
    if (!active) return;
    var dockRect = dock.getBoundingClientRect();
    var r = active.getBoundingClientRect();
    if (!r.height) return;
    var newTop = r.top - dockRect.top;

    pill.style.height = Math.round(r.height) + 'px';
    pill.style.top = Math.round(newTop) + 'px';

    if (lastTop !== null && animate && Math.abs(newTop - lastTop) > 1) {
      stretch(newTop > lastTop ? 1 : -1);
    }
    lastTop = newTop;
    pill.classList.add('dp-ready');
  }

  function schedule(animate) {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(function () {
      rafId = null;
      positionPill(animate);
    });
  }

  function bind() {
    injectStyle();
    if (!ensurePill()) { setTimeout(bind, 80); return; }
    positionPill(false);

    // dockList 被重建（innerHTML='' + 重建按钮）后重新定位胶囊
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { schedule(true); });
      mo.observe(dockList, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
    window.addEventListener('resize', function () { schedule(false); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();
