import { apiRequest, confirmAction, esc, fileToBase64, formatBytes, formatDate, showToast } from '../api.js';

const MAX_PDF_BYTES = 4 * 1024 * 1024;

export async function renderCvView(container) {
  let cv = null;

  async function load() {
    const res = await apiRequest('/api/admin/cv');
    cv = res.cv;
    draw();
  }

  async function handleFile(file) {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      showToast('Please select a PDF document.', 'error');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      showToast('PDF must be 4 MB or smaller for serverless storage.', 'error');
      return;
    }
    try {
      const dataUrl = await fileToBase64(file);
      await apiRequest('/api/admin/cv', {
        method: 'POST',
        body: { filename: file.name, data: dataUrl },
      });
      showToast('CV uploaded and activated.');
      await load();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  function draw() {
    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Active CV / Resume</h2>
            <p class="card-sub">Served securely to authenticated recruiters via <code>/api/cv/download</code></p>
          </div>
          <span class="badge ${cv?.source === 'mongodb' ? 'badge-ok' : 'badge-gold'}">
            ${cv?.source === 'mongodb' ? 'Custom MongoDB PDF' : 'Bundled Default PDF'}
          </span>
        </div>

        <div class="item-card">
          <div class="item-card-main">
            <h3 class="item-card-title">${esc(cv?.filename || 'Aditya_Sood_CV.pdf')}</h3>
            <p class="item-card-meta">
              Size: ${esc(formatBytes(cv?.sizeBytes))} · Updated: ${esc(formatDate(cv?.updatedAt))}
            </p>
            <p style="margin:0;font-size:12px;opacity:0.82">
              Stored durably in MongoDB Atlas so replacements survive Netlify serverless deployments.
            </p>
          </div>
          <div class="row-actions" style="flex-wrap:wrap">
            <a class="btn btn-sm btn-primary" href="/api/cv/download" target="_blank" rel="noreferrer">Download active PDF</a>
            ${cv?.source === 'mongodb'
              ? `<button class="btn btn-sm btn-danger" type="button" id="revert-cv-btn">Revert to bundled PDF</button>`
              : ''}
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Upload &amp; Replace CV</h2>
            <p class="card-sub">Validated server-side with PDF signature checks (max 4 MB).</p>
          </div>
        </div>
        <div class="dropzone" id="cv-dropzone" tabindex="0" role="button" aria-label="Upload PDF resume">
          <p style="margin:0 0 6px;font-size:15px;font-weight:700;color:var(--brand-gold)">
            Drop a PDF file here, or click to browse
          </p>
          <p style="margin:0;font-size:12px;opacity:0.85">Only genuine .pdf files up to 4 MB are accepted.</p>
          <input type="file" id="cv-file-input" accept="application/pdf,.pdf" hidden />
        </div>
      </section>
    `;

    const dropzone = container.querySelector('#cv-dropzone');
    const fileInput = container.querySelector('#cv-file-input');

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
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
    dropzone.addEventListener('drop', (e) => {
      handleFile(e.dataTransfer?.files?.[0]);
    });

    const revertBtn = container.querySelector('#revert-cv-btn');
    if (revertBtn) {
      revertBtn.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Revert CV',
          message: 'Delete the uploaded custom PDF and fall back to the bundled server/assets/Aditya_Sood_CV.pdf?',
          confirmLabel: 'Revert',
        });
        if (!ok) return;
        try {
          await apiRequest('/api/admin/cv', { method: 'DELETE' });
          showToast('Reverted to bundled default CV.');
          await load();
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    }
  }

  container.innerHTML = `<div class="card"><p style="margin:0">Loading CV metadata…</p></div>`;
  await load();
}
