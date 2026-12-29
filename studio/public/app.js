const state = {
  brands: [],
  brand: '',
  post: '',
  version: '',
  postData: null,
  activeSlideIndex: 0,
  tool: 'box', // 'select' | 'box' | 'circle'
  color: '#FF4D4F',
  annotations: [], // { id, num, slide, shape, color, xPct, yPct, wPct, hPct, comment }
  selectedId: null,
  drawing: null, // { startX, startY, currX, currY }
  nextNum: 1,
  showCompare: false,
};

const els = {
  brandSelect: document.getElementById('brandSelect'),
  postSelect: document.getElementById('postSelect'),
  versionSelect: document.getElementById('versionSelect'),
  slidesList: document.getElementById('slidesList'),
  slideImage: document.getElementById('slideImage'),
  overlayCanvas: document.getElementById('overlayCanvas'),
  activeSlideLabel: document.getElementById('activeSlideLabel'),
  emptyState: document.getElementById('emptyState'),
  stageViewport: document.getElementById('stageViewport'),
  safeZoneBtn: document.getElementById('safeZoneBtn'),
  safeZoneOverlay: document.getElementById('safeZoneOverlay'),
  compareBtn: document.getElementById('compareBtn'),
  compareWrap: document.getElementById('compareWrap'),
  compareImage: document.getElementById('compareImage'),
  compareSlideLabel: document.getElementById('compareSlideLabel'),
  annotationsList: document.getElementById('annotationsList'),
  annoCountBadge: document.getElementById('annoCountBadge'),
  tabAnnoCount: document.getElementById('tabAnnoCount'),
  captionInput: document.getElementById('captionInput'),
  captionChars: document.getElementById('captionChars'),
  copyCaptionBtn: document.getElementById('copyCaptionBtn'),
  briefViewer: document.getElementById('briefViewer'),
  approveBtn: document.getElementById('approveBtn'),
  submitBtn: document.getElementById('submitBtn'),
  toastModal: document.getElementById('toastModal'),
  modalTitle: document.getElementById('modalTitle'),
  modalBody: document.getElementById('modalBody'),
  modalCloseBtn: document.getElementById('modalCloseBtn'),
};

const ctx = els.overlayCanvas.getContext('2d');

async function init() {
  const res = await fetch('/api/config');
  const cfg = await res.json();
  state.brands = cfg.brands || [];

  const params = new URLSearchParams(window.location.search);
  const reqBrand = params.get('brand') || cfg.initialBrand || state.brands[0]?.slug || '';
  const brandObj = state.brands.find((b) => b.slug === reqBrand) || state.brands[0];

  populateBrandSelect(brandObj?.slug || '');
  if (brandObj) {
    const reqPost = params.get('post') || cfg.initialPost || brandObj.posts[0] || '';
    populatePostSelect(brandObj, reqPost);
    if (reqPost) {
      await loadPost(brandObj.slug, reqPost, params.get('version') || cfg.initialVersion || '');
    } else {
      showEmpty();
    }
  } else {
    showEmpty();
  }

  bindEvents();
}

function showEmpty() {
  els.emptyState.hidden = false;
  els.stageViewport.hidden = true;
}

function populateBrandSelect(selected) {
  els.brandSelect.innerHTML = '';
  if (state.brands.length === 0) {
    const opt = new Option('Belum ada brand', '');
    els.brandSelect.add(opt);
    return;
  }
  for (const b of state.brands) {
    const opt = new Option(b.name || b.slug, b.slug);
    if (b.slug === selected) opt.selected = true;
    els.brandSelect.add(opt);
  }
  state.brand = els.brandSelect.value;
}

function populatePostSelect(brandObj, selected) {
  els.postSelect.innerHTML = '';
  const posts = brandObj?.posts || [];
  if (posts.length === 0) {
    els.postSelect.add(new Option('Belum ada post', ''));
    state.post = '';
    return;
  }
  for (const p of posts) {
    const opt = new Option(p, p);
    if (p === selected) opt.selected = true;
    els.postSelect.add(opt);
  }
  state.post = els.postSelect.value;
}

async function loadPost(brand, post, requestedVersion = '') {
  const res = await fetch(`/api/post?brand=${encodeURIComponent(brand)}&post=${encodeURIComponent(post)}`);
  if (!res.ok) {
    showEmpty();
    return;
  }
  const data = await res.json();
  state.brand = brand;
  state.post = post;
  state.postData = data;
  state.annotations = [];
  state.selectedId = null;
  state.nextNum = 1;
  state.activeSlideIndex = 0;

  els.versionSelect.innerHTML = '';
  for (const v of data.versions) {
    els.versionSelect.add(new Option(v, v));
  }
  state.version = data.versions.includes(requestedVersion) ? requestedVersion : data.latestVersion;
  els.versionSelect.value = state.version;

  els.briefViewer.textContent = data.brief || 'Belum ada brief.md.';
  renderVersion();
}

function currentVersionObj() {
  return state.postData?.versionData?.[state.version] || { slides: [], caption: '' };
}

function renderVersion() {
  const verObj = currentVersionObj();
  if (!verObj.slides.length) {
    showEmpty();
    return;
  }
  els.emptyState.hidden = true;
  els.stageViewport.hidden = false;

  els.captionInput.value = verObj.caption || '';
  els.captionChars.textContent = String(els.captionInput.value.length);

  const verIdx = state.postData.versions.indexOf(state.version);
  els.compareBtn.hidden = verIdx <= 0;
  if (verIdx <= 0) {
    state.showCompare = false;
    els.compareBtn.classList.remove('active');
    els.compareWrap.hidden = true;
  }

  if (state.activeSlideIndex >= verObj.slides.length) {
    state.activeSlideIndex = 0;
  }

  renderSlideThumbnails();
  selectSlide(state.activeSlideIndex);
  renderAnnotationsPanel();
}

function mediaUrl(version, slideName) {
  return `/media/${encodeURIComponent(state.brand)}/${encodeURIComponent(state.post)}/${encodeURIComponent(version)}/${encodeURIComponent(slideName)}`;
}

function renderSlideThumbnails() {
  const { slides } = currentVersionObj();
  els.slidesList.innerHTML = '';
  slides.forEach((slideName, idx) => {
    const count = state.annotations.filter((a) => a.slide === slideName).length;
    const btn = document.createElement('button');
    btn.className = `slide-thumb ${idx === state.activeSlideIndex ? 'active' : ''}`;
    btn.innerHTML = `
      <img src="${mediaUrl(state.version, slideName)}" alt="${slideName}" />
      <div class="slide-thumb-meta">
        <span>Slide ${idx + 1}</span>
        ${count > 0 ? `<span class="thumb-badge">${count}</span>` : ''}
      </div>
    `;
    btn.addEventListener('click', () => selectSlide(idx));
    els.slidesList.appendChild(btn);
  });
}

function selectSlide(idx) {
  const { slides } = currentVersionObj();
  if (!slides[idx]) return;
  state.activeSlideIndex = idx;
  const slideName = slides[idx];
  els.activeSlideLabel.textContent = `${state.version} / ${slideName}`;

  els.slideImage.onload = () => {
    syncCanvasSize();
    drawOverlay();
  };
  els.slideImage.src = mediaUrl(state.version, slideName);

  updateCompareView();
  renderSlideThumbnails();
}

function updateCompareView() {
  const verIdx = state.postData.versions.indexOf(state.version);
  if (!state.showCompare || verIdx <= 0) {
    els.compareWrap.hidden = true;
    return;
  }
  const prevVersion = state.postData.versions[verIdx - 1];
  const prevSlides = state.postData.versionData[prevVersion]?.slides || [];
  const currSlideName = currentVersionObj().slides[state.activeSlideIndex];
  const targetSlide = prevSlides.includes(currSlideName) ? currSlideName : prevSlides[state.activeSlideIndex];

  if (!targetSlide) {
    els.compareWrap.hidden = true;
    return;
  }
  els.compareWrap.hidden = false;
  els.compareSlideLabel.textContent = `${prevVersion} / ${targetSlide} (sebelumnya)`;
  els.compareImage.src = mediaUrl(prevVersion, targetSlide);
}

function syncCanvasSize() {
  const rect = els.slideImage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  els.overlayCanvas.width = Math.max(1, Math.round(rect.width * dpr));
  els.overlayCanvas.height = Math.max(1, Math.round(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawShapesOnContext(targetCtx, width, height, list, selectedId = null) {
  for (const a of list) {
    const x = (a.xPct / 100) * width;
    const y = (a.yPct / 100) * height;
    const w = (a.wPct / 100) * width;
    const h = (a.hPct / 100) * height;
    const isSelected = a.id === selectedId;
    const lineW = Math.max(2.5, width * 0.0035);

    targetCtx.save();
    targetCtx.strokeStyle = a.color;
    targetCtx.lineWidth = isSelected ? lineW * 1.45 : lineW;
    targetCtx.fillStyle = hexToRgba(a.color, isSelected ? 0.16 : 0.08);

    if (a.shape === 'circle') {
      targetCtx.beginPath();
      targetCtx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
    } else {
      targetCtx.fillRect(x, y, w, h);
      targetCtx.strokeRect(x, y, w, h);
    }

    // Draw numbered badge
    const badgeR = Math.max(11, width * 0.018);
    const bx = Math.max(badgeR + 2, Math.min(width - badgeR - 2, x));
    const by = Math.max(badgeR + 2, Math.min(height - badgeR - 2, y));
    targetCtx.beginPath();
    targetCtx.arc(bx, by, badgeR, 0, Math.PI * 2);
    targetCtx.fillStyle = a.color;
    targetCtx.fill();
    targetCtx.strokeStyle = '#ffffff';
    targetCtx.lineWidth = Math.max(1.5, badgeR * 0.14);
    targetCtx.stroke();

    targetCtx.fillStyle = '#ffffff';
    targetCtx.font = `bold ${Math.round(badgeR * 1.05)}px system-ui, sans-serif`;
    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'middle';
    targetCtx.fillText(String(a.num), bx, by + 0.5);
    targetCtx.restore();
  }
}

function drawOverlay() {
  const rect = els.slideImage.getBoundingClientRect();
  ctx.clearRect(0, 0, rect.width, rect.height);

  const slideName = currentVersionObj().slides[state.activeSlideIndex];
  const slideAnnos = state.annotations.filter((a) => a.slide === slideName);
  drawShapesOnContext(ctx, rect.width, rect.height, slideAnnos, state.selectedId);

  if (state.drawing) {
    const { startX, startY, currX, currY } = state.drawing;
    const x = Math.min(startX, currX);
    const y = Math.min(startY, currY);
    const w = Math.abs(currX - startX);
    const h = Math.abs(currY - startY);

    ctx.save();
    ctx.strokeStyle = state.color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.fillStyle = hexToRgba(state.color, 0.12);
    if (state.tool === 'circle') {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    }
    ctx.restore();
  }
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function hitTestAnnotation(px, py, rect) {
  const slideName = currentVersionObj().slides[state.activeSlideIndex];
  const slideAnnos = state.annotations.filter((a) => a.slide === slideName);
  for (let i = slideAnnos.length - 1; i >= 0; i--) {
    const a = slideAnnos[i];
    const x = (a.xPct / 100) * rect.width;
    const y = (a.yPct / 100) * rect.height;
    const w = (a.wPct / 100) * rect.width;
    const h = (a.hPct / 100) * rect.height;
    if (px >= x - 12 && px <= x + w + 12 && py >= y - 12 && py <= y + h + 12) {
      return a;
    }
  }
  return null;
}

function renderAnnotationsPanel(focusId = null) {
  const count = state.annotations.length;
  els.annoCountBadge.textContent = String(count);
  els.tabAnnoCount.textContent = String(count);
  els.annotationsList.innerHTML = '';

  if (count === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Belum ada area yang ditandai.';
    els.annotationsList.appendChild(empty);
    return;
  }

  for (const a of state.annotations) {
    const card = document.createElement('div');
    card.className = `anno-card ${a.id === state.selectedId ? 'selected' : ''}`;
    const slideIdx = currentVersionObj().slides.indexOf(a.slide);

    card.innerHTML = `
      <div class="anno-card-head">
        <div class="anno-pill" data-jump="${a.id}">
          <span class="anno-dot" style="background:${a.color}">${a.num}</span>
          <span>Slide ${slideIdx + 1} (${a.shape === 'circle' ? 'Lingkaran' : 'Kotak'})</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="anno-coords">${Math.round(a.xPct)}%,${Math.round(a.yPct)}%</span>
          <button class="btn-mini" data-del="${a.id}">Hapus</button>
        </div>
      </div>
      <textarea class="anno-comment" data-comment="${a.id}" placeholder="Tulis revisi untuk area #${a.num}... (misal: kurang terang, font kegedean)">${a.comment || ''}</textarea>
    `;

    card.querySelector('[data-jump]').addEventListener('click', () => {
      state.selectedId = a.id;
      if (slideIdx !== -1 && slideIdx !== state.activeSlideIndex) {
        selectSlide(slideIdx);
      } else {
        drawOverlay();
      }
      renderAnnotationsPanel();
    });

    card.querySelector('[data-del]').addEventListener('click', () => {
      state.annotations = state.annotations.filter((item) => item.id !== a.id);
      if (state.selectedId === a.id) state.selectedId = null;
      drawOverlay();
      renderSlideThumbnails();
      renderAnnotationsPanel();
    });

    const textarea = card.querySelector('[data-comment]');
    textarea.addEventListener('input', (e) => {
      a.comment = e.target.value;
    });
    textarea.addEventListener('focus', () => {
      state.selectedId = a.id;
      if (slideIdx !== -1 && slideIdx !== state.activeSlideIndex) {
        selectSlide(slideIdx);
      } else {
        drawOverlay();
      }
    });

    els.annotationsList.appendChild(card);

    if (focusId && a.id === focusId) {
      activateTab('annotations');
      setTimeout(() => textarea.focus(), 10);
    }
  }
}

function activateTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-body').forEach((body) => {
    body.classList.toggle('active', body.id === `tab-${tabName}`);
  });
}

async function generateAnnotatedImages() {
  const { slides } = currentVersionObj();
  const grouped = new Map();
  for (const a of state.annotations) {
    if (!grouped.has(a.slide)) grouped.set(a.slide, []);
    grouped.get(a.slide).push(a);
  }

  const out = {};
  for (const [slideName, annos] of grouped.entries()) {
    if (!slides.includes(slideName)) continue;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = mediaUrl(state.version, slideName);
    });

    const off = document.createElement('canvas');
    off.width = img.naturalWidth;
    off.height = img.naturalHeight;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0);
    drawShapesOnContext(octx, off.width, off.height, annos, null);
    out[slideName] = off.toDataURL('image/png');
  }
  return out;
}

async function submitReview(action) {
  if (!state.brand || !state.post || !state.version) return;
  if (action === 'revise' && state.annotations.length === 0 && els.captionInput.value === (currentVersionObj().caption || '')) {
    showModal('Belum Ada Catatan', 'Tandai minimal satu area dengan Kotak/Lingkaran atau ubah caption sebelum mengirim revisi.');
    return;
  }

  els.submitBtn.disabled = true;
  els.approveBtn.disabled = true;
  try {
    const annotatedImages = action === 'revise' ? await generateAnnotatedImages() : {};
    const res = await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brand: state.brand,
        post: state.post,
        version: state.version,
        action,
        caption: els.captionInput.value,
        annotations: state.annotations.map((a) => ({
          num: a.num,
          slide: a.slide,
          shape: a.shape,
          color: a.color,
          xPct: Number(a.xPct.toFixed(2)),
          yPct: Number(a.yPct.toFixed(2)),
          wPct: Number(a.wPct.toFixed(2)),
          hPct: Number(a.hPct.toFixed(2)),
          comment: a.comment.trim(),
        })),
        annotatedImages,
      }),
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Gagal menyimpan');

    if (action === 'approve') {
      showModal(
        'Desain Disetujui (Final)',
        result.waitMode
          ? 'Status final sudah dikirim ke agent. Kamu boleh menutup tab browser ini.'
          : `Approval tersimpan di ${result.feedbackFile}.`
      );
    } else {
      showModal(
        'Revisi Terkirim ke Agent',
        result.waitMode
          ? 'Feedback & gambar beranotasi sudah diterima agent dan sedang diproses ke versi berikutnya. Kamu boleh tutup tab ini atau kembali ke chat.'
          : `Feedback tersimpan di ${result.feedbackFile}.`
      );
    }
  } catch (err) {
    showModal('Gagal Mengirim', err.message);
  } finally {
    els.submitBtn.disabled = false;
    els.approveBtn.disabled = false;
  }
}

function showModal(title, body) {
  els.modalTitle.textContent = title;
  els.modalBody.textContent = body;
  els.toastModal.hidden = false;
}

function bindEvents() {
  window.addEventListener('resize', () => {
    if (!els.stageViewport.hidden) {
      syncCanvasSize();
      drawOverlay();
    }
  });

  els.brandSelect.addEventListener('change', async () => {
    const b = state.brands.find((item) => item.slug === els.brandSelect.value);
    populatePostSelect(b, b?.posts?.[0] || '');
    if (b && state.post) {
      await loadPost(b.slug, state.post);
    } else {
      showEmpty();
    }
  });

  els.postSelect.addEventListener('change', async () => {
    if (state.brand && els.postSelect.value) {
      await loadPost(state.brand, els.postSelect.value);
    }
  });

  els.versionSelect.addEventListener('change', () => {
    state.version = els.versionSelect.value;
    renderVersion();
  });

  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tool = btn.dataset.tool;
      document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('active', b === btn));
      els.overlayCanvas.classList.toggle('mode-select', state.tool === 'select');
    });
  });

  document.querySelectorAll('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.color = btn.dataset.color;
      document.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  els.safeZoneBtn.addEventListener('click', () => {
    const next = els.safeZoneOverlay.hidden;
    els.safeZoneOverlay.hidden = !next;
    els.safeZoneBtn.classList.toggle('active', next);
  });

  els.compareBtn.addEventListener('click', () => {
    state.showCompare = !state.showCompare;
    els.compareBtn.classList.toggle('active', state.showCompare);
    updateCompareView();
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  });

  els.captionInput.addEventListener('input', () => {
    els.captionChars.textContent = String(els.captionInput.value.length);
  });

  els.copyCaptionBtn.addEventListener('click', async () => {
    await navigator.clipboard.writeText(els.captionInput.value);
    els.copyCaptionBtn.textContent = 'Copied!';
    setTimeout(() => {
      els.copyCaptionBtn.textContent = 'Copy';
    }, 1200);
  });

  els.overlayCanvas.addEventListener('pointerdown', (e) => {
    const rect = els.overlayCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (state.tool === 'select') {
      const hit = hitTestAnnotation(x, y, rect);
      state.selectedId = hit ? hit.id : null;
      drawOverlay();
      renderAnnotationsPanel();
      return;
    }

    els.overlayCanvas.setPointerCapture(e.pointerId);
    state.drawing = { startX: x, startY: y, currX: x, currY: y };
    drawOverlay();
  });

  els.overlayCanvas.addEventListener('pointermove', (e) => {
    if (!state.drawing) return;
    const rect = els.overlayCanvas.getBoundingClientRect();
    state.drawing.currX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    state.drawing.currY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    drawOverlay();
  });

  els.overlayCanvas.addEventListener('pointerup', (e) => {
    if (!state.drawing) return;
    const rect = els.overlayCanvas.getBoundingClientRect();
    const { startX, startY, currX, currY } = state.drawing;
    state.drawing = null;

    const x = Math.min(startX, currX);
    const y = Math.min(startY, currY);
    const w = Math.abs(currX - startX);
    const h = Math.abs(currY - startY);

    if (w < 8 || h < 8) {
      // Treat tiny click as selecting existing shape if hit
      const hit = hitTestAnnotation(currX, currY, rect);
      state.selectedId = hit ? hit.id : null;
      drawOverlay();
      renderAnnotationsPanel();
      return;
    }

    const slideName = currentVersionObj().slides[state.activeSlideIndex];
    const newId = `anno_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const anno = {
      id: newId,
      num: state.nextNum++,
      slide: slideName,
      shape: state.tool === 'circle' ? 'circle' : 'box',
      color: state.color,
      xPct: (x / rect.width) * 100,
      yPct: (y / rect.height) * 100,
      wPct: (w / rect.width) * 100,
      hPct: (h / rect.height) * 100,
      comment: '',
    };

    state.annotations.push(anno);
    state.selectedId = newId;
    drawOverlay();
    renderSlideThumbnails();
    renderAnnotationsPanel(newId);
  });

  window.addEventListener('keydown', (e) => {
    if (['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (e.key.toLowerCase() === 'r') document.querySelector('[data-tool="box"]').click();
    if (e.key.toLowerCase() === 'c') document.querySelector('[data-tool="circle"]').click();
    if (e.key.toLowerCase() === 'v') document.querySelector('[data-tool="select"]').click();
    if (e.key.toLowerCase() === 's') els.safeZoneBtn.click();
  });

  els.submitBtn.addEventListener('click', () => submitReview('revise'));
  els.approveBtn.addEventListener('click', () => submitReview('approve'));
  els.modalCloseBtn.addEventListener('click', () => {
    els.toastModal.hidden = true;
  });
}

init();
