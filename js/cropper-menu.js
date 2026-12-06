(function () {
  function setupMenuCropper(options) {
    const input = document.getElementById(options.inputId);
    const trigger = options.triggerId && document.getElementById(options.triggerId);
    const preview = document.getElementById(options.previewId);
    const modal = document.getElementById('crop-modal');
    const image = document.getElementById('crop-image');
    const frame = modal && modal.querySelector('.crop-frame');
    const zoom = document.getElementById('crop-zoom');
    if (!input || !preview || !modal || !image || !frame) return;
    let source = null, scale = 1, x = 0, y = 0, baseScale = 1, drag = null;
    const close = () => { modal.hidden = true; image.removeAttribute('src'); };
    const render = () => { image.style.transform = `translate(${x}px, ${y}px) scale(${scale})`; };
    const load = (src) => {
      source = new Image(); source.onload = () => {
        const size = frame.clientWidth || 320;
        baseScale = Math.max(size / source.width, size / source.height);
        scale = baseScale; x = (size - source.width * scale) / 2; y = (size - source.height * scale) / 2;
        image.src = src; zoom.value = 1; modal.hidden = false; render();
      }; source.src = src;
    };
    const apply = () => {
      const size = frame.clientWidth || 320, canvas = document.createElement('canvas'); canvas.width = canvas.height = 800;
      const factor = 800 / size, ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 800, 800);
      ctx.drawImage(source, x * factor, y * factor, source.width * scale * factor, source.height * scale * factor);
      const result = canvas.toDataURL('image/jpeg', .88); preview.style.backgroundImage = `url("${result}")`; preview.textContent = '';
      if (options.onSave) options.onSave(result); close();
    };
    if (trigger) trigger.addEventListener('click', (event) => { event.preventDefault(); input.click(); });
    else input.addEventListener('click', () => input.click());
    input.addEventListener('change', () => { const file = input.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => load(reader.result); reader.readAsDataURL(file); });
    document.getElementById('crop-cancel').addEventListener('click', close);
    document.getElementById('crop-save').addEventListener('click', apply);
    zoom.addEventListener('input', () => { const size = frame.clientWidth || 320, old = scale; scale = baseScale * Number(zoom.value); x = size / 2 - (size / 2 - x) * (scale / old); y = size / 2 - (size / 2 - y) * (scale / old); render(); });
    frame.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ox: x, oy: y }; frame.setPointerCapture(e.pointerId); });
    frame.addEventListener('pointermove', e => { if (!drag) return; x = drag.ox + e.clientX - drag.x; y = drag.oy + e.clientY - drag.y; render(); });
    frame.addEventListener('pointerup', () => { drag = null; });
    if (options.initial) load(options.initial);
    return { load };
  }
  window.setupMenuCropper = setupMenuCropper;
})();
