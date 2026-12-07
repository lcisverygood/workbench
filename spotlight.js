/* Workbench 卡片局部追光
 * 沿边框流动的柔光：离指针最近的一小段边线最亮，表面只有淡反射。
 * 指针离开后光束在原位渐隐；键盘聚焦时改用清晰静态描边。*/
(function () {
  var rafId = null;
  var pending = null;
  var decorated = new WeakSet();
  var observer = null;

  function decorate(leaf) {
    if (decorated.has(leaf)) return;
    decorated.add(leaf);

    // 表面淡反射层，垫在内容下方
    if (!leaf.querySelector(':scope > .leaf-surface')) {
      var surface = document.createElement('div');
      surface.className = 'leaf-surface';
      leaf.insertBefore(surface, leaf.firstChild);
    }
    // 边框追光层，覆盖在边框上（mask 后只显示边线）
    if (!leaf.querySelector(':scope > .leaf-edge-glow')) {
      var glow = document.createElement('div');
      glow.className = 'leaf-edge-glow';
      leaf.appendChild(glow);
    }
    // 让卡片本身可键盘聚焦，触发 :focus-visible 静态描边
    if (!leaf.hasAttribute('tabindex')) leaf.setAttribute('tabindex', '0');
  }

  function decorateAll() {
    var leaves = document.querySelectorAll('.leaf');
    for (var i = 0; i < leaves.length; i++) decorate(leaves[i]);
  }

  function update() {
    rafId = null;
    if (!pending) return;
    var leaf = pending.leaf;
    if (leaf.isConnected) {
      var rect = leaf.getBoundingClientRect();
      if (rect.width && rect.height) {
        var x = ((pending.clientX - rect.left) / rect.width) * 100;
        var y = ((pending.clientY - rect.top) / rect.height) * 100;
        leaf.style.setProperty('--spot-x', x.toFixed(2) + '%');
        leaf.style.setProperty('--spot-y', y.toFixed(2) + '%');
      }
    }
    pending = null;
  }

  function onMove(e) {
    var leaf = e.target.closest ? e.target.closest('.leaf') : null;
    if (!leaf) return;
    decorate(leaf);
    pending = { leaf: leaf, clientX: e.clientX, clientY: e.clientY };
    if (rafId === null) rafId = requestAnimationFrame(update);
  }

  function bind() {
    var workspace = document.getElementById('workspace');
    if (!workspace) { setTimeout(bind, 80); return; }
    decorateAll();
    workspace.addEventListener('mousemove', onMove, { passive: true });
    // 分区卡片是动态生成的，监听新增节点持续注入追光层
    if (window.MutationObserver) {
      observer = new MutationObserver(decorateAll);
      observer.observe(workspace, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();
