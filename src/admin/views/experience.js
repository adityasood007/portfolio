import { apiRequest, confirmAction, esc, openModal, showFieldErrors, showToast } from '../api.js';

export async function renderExperienceView(container) {
  let entries = [];

  async function load() {
    const res = await apiRequest('/api/admin/experience');
    entries = res.experience || [];
    draw();
  }

  function openEntryModal(existing = null) {
    const isEdit = Boolean(existing);
    openModal({
      title: isEdit ? `Edit experience — ${existing.role}` : 'Add experience entry',
      bodyHtml: `
        <form id="exp-form">
          <div class="field-grid">
            <div class="field">
              <label for="ex-role">Role / Title *</label>
              <input class="input" id="ex-role" name="role" required maxlength="120" value="${esc(existing?.role || '')}" placeholder="Full-Stack Engineer" />
            </div>
            <div class="field">
              <label for="ex-company">Company *</label>
              <input class="input" id="ex-company" name="company" required maxlength="120" value="${esc(existing?.company || '')}" />
            </div>
            <div class="field">
              <label for="ex-period">Period *</label>
              <input class="input" id="ex-period" name="period" required maxlength="60" value="${esc(existing?.period || '')}" placeholder="2024 – PRESENT" />
            </div>
            <div class="field">
              <label for="ex-location">Location</label>
              <input class="input" id="ex-location" name="location" maxlength="100" value="${esc(existing?.location || '')}" placeholder="Berlin, Germany" />
            </div>
            <div class="field is-full">
              <label for="ex-summary">Summary</label>
              <textarea class="textarea" id="ex-summary" name="summary" maxlength="600">${esc(existing?.summary || '')}</textarea>
            </div>
            <div class="field is-full">
              <label for="ex-highlights">Highlights <small>(one per line)</small></label>
              <textarea class="textarea" id="ex-highlights" name="highlights">${esc((existing?.highlights || []).join('\n'))}</textarea>
            </div>
            <div class="field">
              <label for="ex-order">Order</label>
              <input class="input" id="ex-order" name="order" type="number" min="0" value="${esc(existing?.order ?? entries.length)}" />
            </div>
            <div class="field" style="justify-content:flex-end">
              <label class="check-label">
                <input type="checkbox" name="published" ${existing?.published !== false ? 'checked' : ''} />
                Published on portfolio
              </label>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn btn-ghost" type="button" data-modal-close>Cancel</button>
            <button class="btn btn-primary" type="submit">${isEdit ? 'Save entry' : 'Add experience'}</button>
          </div>
        </form>
      `,
      onMount(backdrop, close) {
        const form = backdrop.querySelector('#exp-form');
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const payload = {
            role: form.role.value.trim(),
            company: form.company.value.trim(),
            period: form.period.value.trim(),
            location: form.location.value.trim(),
            summary: form.summary.value.trim(),
            highlights: form.highlights.value,
            order: Number(form.order.value) || 0,
            published: form.published.checked,
          };
          const btn = form.querySelector('button[type="submit"]');
          btn.disabled = true;
          try {
            if (isEdit) {
              await apiRequest(`/api/admin/experience/${existing.id}`, { method: 'PUT', body: payload });
              showToast('Experience updated.');
            } else {
              await apiRequest('/api/admin/experience', { method: 'POST', body: payload });
              showToast('Experience added.');
            }
            close();
            await load();
          } catch (error) {
            showFieldErrors(form, error.errors);
            showToast(error.message, 'error');
            btn.disabled = false;
          }
        });
      },
    });
  }

  function draw() {
    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="margin-bottom:0">
          <div>
            <h2 class="card-title">Experience Timeline</h2>
            <p class="card-sub">When you publish experience items, an Experience section appears seamlessly on the public portfolio.</p>
          </div>
          <button class="btn btn-primary" type="button" id="new-exp-btn">+ Add experience</button>
        </div>
      </div>

      <div class="list-stack">
        ${entries.length === 0
          ? `<div class="card empty-state">No experience entries added yet. Your public portfolio keeps only the Education timeline until you publish an entry here.</div>`
          : entries.map((e) => `
            <div class="card">
              <div class="item-card" style="background:transparent;border:none;padding:0">
                <div class="item-card-main">
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                    <span class="badge badge-gold">${esc(e.period)}</span>
                    <span class="badge ${e.published ? 'badge-ok' : 'badge-muted'}">${e.published ? 'Published' : 'Draft'}</span>
                  </div>
                  <h3 class="item-card-title" style="margin-top:8px">${esc(e.role)}</h3>
                  <p class="item-card-meta">${esc(e.company)}${e.location ? ` · ${esc(e.location)}` : ''}</p>
                  ${e.summary ? `<p style="margin:6px 0 0;font-size:13px;line-height:1.5">${esc(e.summary)}</p>` : ''}
                </div>
                <div class="row-actions">
                  <button class="btn btn-sm" type="button" data-edit="${esc(e.id)}">Edit</button>
                  <button class="btn btn-sm btn-danger" type="button" data-del="${esc(e.id)}" data-name="${esc(e.role)}">Delete</button>
                </div>
              </div>
            </div>
          `).join('')}
      </div>
    `;

    container.querySelector('#new-exp-btn').addEventListener('click', () => openEntryModal(null));
    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const entry = entries.find((x) => x.id === btn.dataset.edit);
        if (entry) openEntryModal(entry);
      });
    });
    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Delete experience entry',
          message: `Remove "${btn.dataset.name}" from your experience timeline?`,
        });
        if (!ok) return;
        try {
          await apiRequest(`/api/admin/experience/${btn.dataset.del}`, { method: 'DELETE' });
          showToast('Experience deleted.');
          await load();
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });
  }

  container.innerHTML = `<div class="card"><p style="margin:0">Loading experience…</p></div>`;
  await load();
}
