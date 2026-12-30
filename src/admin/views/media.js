import { apiRequest, confirmAction, esc, fileToBase64, formatBytes, openModal, showToast } from '../api.js';

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

export async function renderMediaView(container) {
  let assets = [];

  async function load() {
    const res = await apiRequest('/api/admin/media');
    assets = res.assets || [];
    draw();
  }

  async function handleFile(file) {
    if (!file) return;
    if (!ALLOWED_MIME.has(file.type)) {
      showToast('Only PNG, JPEG, WebP, and GIF images are supported.', 'error');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      showToast('Image must be 3 MB or smaller.', 'error');
      return;
    }
    try {
      const data = await fileToBase64(file);
      await apiRequest('/api/admin/media', {
        method: 'POST',
        body: { filename: file.name, label: file.name.replace(/\.[^.]+$/, ''), data },
      });
      showToast('Image uploaded to Media Library.');
      await load();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  function openEditModal(asset) {
    openModal({
      title: 'Edit media metadata',
      narrow: true,
      bodyHtml: `
        <form id="media-edit-form" class="list-stack">
          <div class="field">
            <label for="m-label">Display label</label>
            <input class="input" id="m-label" name="label" maxlength="120" value="${esc(asset.label || '')}" />
          </div>
          <div class="field">
            <label for="m-alt">Alt text</label>
            <input class="input" id="m-alt" name="alt" maxlength="200" value="${esc(asset.alt || '')}" />
          </div>
          <div class="form-actions">
            <button class="btn btn-ghost" type="button" data-modal-close>Cancel</button>
            <button class="btn btn-primary" type="submit">Save</button>
          </div>
        </form>
      `,
      onMount(backdrop, close) {
        backdrop.querySelector('#media-edit-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          try {
            await apiRequest(`/api/admin/media/${asset.id}`, {
              method: 'PATCH',
              body: { label: f.label.value.trim(), alt: f.alt.value.trim() },
            });
            showToast('Metadata updated.');
            close();
            await load();
          } catch (error) {
            showToast(error.message, 'error');
          }
        });
      },
    });
  }

  function draw() {
    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Media &amp; Asset Library</h2>
            <p class="card-sub">Images stored persistently in MongoDB Atlas (PNG, JPEG, WebP, GIF · max 3 MB).</p>
          </div>
        </div>
        <div class="dropzone" id="media-dropzone" tabindex="0" role="button" aria-label="Upload image">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;color:var(--brand-gold)">
            Drop an image here, or click to upload
          </p>
          <p style="margin:0;font-size:12px;opacity:0.85">Uploaded images become immediately selectable inside Projects.</p>
          <input type="file" id="media-file-input" accept="image/png,image/jpeg,image/webp,image/gif" hidden />
        </div>
      </section>

      <section class="card">
        ${assets.length === 0
          ? `<div class="empty-state">No uploaded media assets yet.</div>`
          : `
            <div class="media-grid">
              ${assets.map((a) => `
                <article class="media-card">
                  <img class="media-thumb" src="${esc(a.url)}" alt="${esc(a.alt || a.label)}" loading="lazy" />
                  <div class="media-body">
                    <h3 class="media-name">${esc(a.label || a.filename)}</h3>
                    <small style="opacity:0.8;font-size:11px">${esc(a.mimeType.replace('image/', '').toUpperCase())} · ${esc(formatBytes(a.sizeBytes))}</small>
                    <div class="row-actions" style="flex-wrap:wrap;margin-top:auto">
                      <button class="btn btn-sm btn-primary" type="button" data-copy="${esc(a.url)}">Copy URL</button>
                      <button class="btn btn-sm" type="button" data-edit="${esc(a.id)}">Edit</button>
                      <button class="btn btn-sm btn-danger" type="button" data-del="${esc(a.id)}" data-name="${esc(a.label || a.filename)}">Delete</button>
                    </div>
                  </div>
                </article>
              `).join('')}
            </div>
          `}
      </section>
    `;

    const dropzone = container.querySelector('#media-dropzone');
    const fileInput = container.querySelector('#media-file-input');

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', () => {
      handleFile(fileInput.files?.[0]);
      fileInput.value = '';
    });
    ['dragenter', 'dragover'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('is-drag');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-drag');
      });
    });
    dropzone.addEventListener('drop', (e) => handleFile(e.dataTransfer?.files?.[0]));

    container.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(btn.dataset.copy);
          showToast('Asset URL copied.');
        } catch {
          showToast(btn.dataset.copy, 'ok');
        }
      });
    });
    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const asset = assets.find((x) => x.id === btn.dataset.edit);
        if (asset) openEditModal(asset);
      });
    });
    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Delete media asset',
          message: `Delete "${btn.dataset.name}" from the Media Library?`,
        });
        if (!ok) return;
        try {
          await apiRequest(`/api/admin/media/${btn.dataset.del}`, { method: 'DELETE' });
          showToast('Asset deleted.');
          await load();
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });
  }

  container.innerHTML = `<div class="card"><p style="margin:0">Loading media library…</p></div>`;
  await load();
}
