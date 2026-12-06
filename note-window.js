(function () {
  'use strict';

  const api = window.noteApi || null;
  const titleInput = document.getElementById('noteTitle');
  const contentInput = document.getElementById('noteContent');
  const pinBtn = document.getElementById('pinBtn');
  const closeBtn = document.getElementById('closeBtn');
  const resizeHandle = document.getElementById('resizeHandle');
  const attachmentsBox = document.getElementById('noteAttachments');

  let noteId = null;
  let saveTimer = null;
  let currentBounds = { width: 320, height: 250 };
  let currentAttachments = [];

  function pushUpdate(patch) {
    if (!api || !noteId) return;
    api.update(Object.assign({ id: noteId }, patch));
  }

  function scheduleUpdate(patch) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { pushUpdate(patch); }, 180);
  }

  function renderAttachments(attachments) {
    if (!attachmentsBox) return;
    currentAttachments = attachments || [];
    attachmentsBox.hidden = false;
    attachmentsBox.innerHTML = '<div class="note-attach-title">附件</div>' +
      (currentAttachments.map(function (attachment, index) {
        const name = String(attachment.path || '').split(/[\\/]/).pop();
        return '<button class="note-attach-btn" data-attach="' + index + '" title="' +
          String(attachment.path || '').replace(/"/g, '&quot;') + '">' + name + '</button>';
      }).join('') || '<span class="note-attach-hint">拖入文件添加附件</span>');
    attachmentsBox.querySelectorAll('[data-attach]').forEach(function (button) {
      button.addEventListener('click', async function () {
        if (!api) return;
        const attachment = currentAttachments[Number(button.dataset.attach)];
        if (attachment && attachment.path) await api.openPath(attachment.path);
      });
    });
  }

  if (attachmentsBox) {
    attachmentsBox.addEventListener('dragover', function (event) {
      if (!Array.from(event.dataTransfer.types || []).includes('Files')) return;
      event.preventDefault();
      attachmentsBox.classList.add('drag-over');
    });
    attachmentsBox.addEventListener('dragleave', function (event) {
      if (attachmentsBox.contains(event.relatedTarget)) return;
      attachmentsBox.classList.remove('drag-over');
    });
    attachmentsBox.addEventListener('drop', function (event) {
      if (!Array.from(event.dataTransfer.types || []).includes('Files')) return;
      event.preventDefault();
      attachmentsBox.classList.remove('drag-over');
      if (!api || typeof api.getPathForFile !== 'function') return;
      const paths = Array.from(event.dataTransfer.files || []).map(function (file) {
        return api.getPathForFile(file);
      }).filter(Boolean);
      if (!paths.length) return;
      paths.forEach(function (path) { currentAttachments.push({ path: path, addedAt: Date.now() }); });
      renderAttachments(currentAttachments);
      pushUpdate({ attachments: currentAttachments });
    });
  }

  if (api) {
    api.onData(function (note) {
      noteId = note.id;
      titleInput.value = note.title || '文本备注';
      contentInput.value = note.content || '';
      pinBtn.classList.toggle('active', note.pinned !== false);
      currentBounds = {
        width: Number(note.width) || currentBounds.width,
        height: Number(note.height) || currentBounds.height
      };
      renderAttachments(note.attachments || []);
    });
    api.onBounds(function (bounds) {
      currentBounds = bounds;
    });
    api.onPinState(function (data) {
      pinBtn.classList.toggle('active', !!data.pinned);
    });
  }

  titleInput.addEventListener('input', function () {
    scheduleUpdate({ title: titleInput.value });
  });
  titleInput.addEventListener('blur', function () {
    clearTimeout(saveTimer);
    pushUpdate({ title: titleInput.value });
  });

  contentInput.addEventListener('input', function () {
    scheduleUpdate({ content: contentInput.value });
  });
  contentInput.addEventListener('blur', function () {
    clearTimeout(saveTimer);
    pushUpdate({ content: contentInput.value });
  });

  pinBtn.addEventListener('click', function () {
    if (api && noteId) api.togglePin(noteId);
  });
  closeBtn.addEventListener('click', function () {
    if (api && noteId) api.close(noteId);
  });

  resizeHandle.addEventListener('mousedown', function (event) {
    if (!api || !noteId || event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const startWidth = currentBounds.width;
    const startHeight = currentBounds.height;

    function onMove(moveEvent) {
      const width = startWidth + (moveEvent.clientX - startX);
      const height = startHeight + (moveEvent.clientY - startY);
      api.resize(noteId, width, height);
    }
    function onUp() {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });
})();
