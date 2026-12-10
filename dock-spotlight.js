/* Workbench · Dock 鼠标聚光灯
 * 在左侧 Dock 玻璃条内注入一层柔光，跟随鼠标位置。
 * 用 rAF 节流，鼠标离开后停留在原位渐隐。删除 index.html 的引入即可回退。
 */
(function () {
  var CLASS = 'dock-spotlight';
  var rafId = null;
  var pending = null;

  function ensureLayer() {
    var dock = document.querySelector('.dock');
    if (!dock) return null;
    var layer = dock.querySelector('.' + CLASS);
    if (!layer) {
      layer = document.createElement('div');
      layer.className = CLASS;
      dock.insertBefore(layer, dock.firstChild);
    }
    return { dock: dock, layer: layer };
  }

  function update() {
    rafId = null;
    if (!pending) return;
    var pair = ensureLayer();
    if (pair) {
      var rect = pair.dock.getBoundingClientRect();
      if (rect.width && rect.height) {
        var x = ((pending.x - rect.left) / rect.width) * 100;
        var y = ((pending.y - rect.top) / rect.height) * 100;
        pair.layer.style.setProperty('--dock-spot-x', x.toFixed(2) + '%');
        pair.layer.style.setProperty('--dock-spot-y', y.toFixed(2) + '%');
      }
    }
    pending = null;
  }

  function onMove(event) {
    pending = { x: event.clientX, y: event.clientY };
    if (rafId === null) rafId = requestAnimationFrame(update);
  }

  function bind() {
    var dock = document.querySelector('.dock');
    if (!dock) { setTimeout(bind, 80); return; }
    ensureLayer();
    dock.addEventListener('mousemove', onMove, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();
