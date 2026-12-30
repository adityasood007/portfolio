import { apiRequest, confirmAction, esc, openModal, showFieldErrors, showToast } from '../api.js';

export async function renderEducationView(container) {
  let entries = [];

  async function load() {
    const res = await apiRequest('/api/admin/education');
    entries = res.education || [];
    draw();
  }

  function openEntryModal(existing = null) {
    const isEdit = Boolean(existing);
    openModal({
      title: isEdit ? `Edit education — ${existing.title}` : 'Add education entry',
      bodyHtml: `
        <form id="edu-form">
          <div class="field-grid">
            <div class="field">
              <label for="ed-period">Period *</label>
              <input class="input" id="ed-period" name="period" required maxlength="60" value="${esc(existing?.period || '')}" placeholder="2024 – PRESENT" />
            </div>
            <div class="field">
              <label for="ed-location">Location</label>
              <input class="input" id="ed-location" name="location" maxlength="100" value="${esc(existing?.location || '')}" placeholder="Germany" />
            </div>
            <div class="field is-full">
              <label for="ed-title">Qualification / Degree *</label>
              <input class="input" id="ed-title" name="title" required maxlength="160" value="${esc(existing?.title || '')}" />
            </div>
            <div class="field is-full">
              <label for="ed-org">Institution *</label>
              <input class="input" id="ed-org" name="organization" required maxlength="160" value="${esc(existing?.organization || '')}" />
            </div>
            <div class="field">
              <label for="ed-detail">Additional detail <small>(e.g. CGPA / Score)</small></label>
              <input class="input" id="ed-detail" name="detail" maxlength="240" value="${esc(existing?.detail || '')}" />
            </div>
            <div class="field">
              <label for="ed-order">Order</label>
              <input class="input" id="ed-order" name="order" type="number" min="0" value="${esc(existing?.order ?? entries.length)}" />
            </div>
            <div class="field is-full">
              <label class="check-label">
                <input type="checkbox" name="published" ${existing?.published !== false ? 'checked' : ''} />
                Published on Academic Journey timeline
              </label>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn btn-ghost" type="button" data-modal-close>Cancel</button>
            <button class="btn btn-primary" type="submit">${isEdit ? 'Save entry' : 'Add education'}</button>
          </div>
        </form>
      `,
      onMount(backdrop, close) {
        const form = backdrop.querySelector('#edu-form');
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const payload = {
            period: form.period.value.trim(),
            title: form.title.value.trim(),
            organization: form.organization.value.trim(),
            location: form.location.value.trim(),
            detail: form.detail.value.trim(),
            order: Number(form.order.value) || 0,
            published: form.published.checked,
          };
          const btn = form.querySelector('button[type="submit"]');
          btn.disabled = true;
          try {
            if (isEdit) {
              await apiRequest(`/api/admin/education/${existing.id}`, { method: 'PUT', body: payload });
              showToast('Education entry updated.');
            } else {
              await apiRequest('/api/admin/education', { method: 'POST', body: payload });
              showToast('Education entry added.');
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
            <h2 class="card-title">Education Timeline</h2>
            <p class="card-sub">Drives the “Learning never stops.” Academic Journey section on the live site.</p>
          </div>
          <button class="btn btn-primary" type="button" id="new-edu-btn">+ Add education</button>
        </div>
      </div>

      <div class="list-stack">
        ${entries.length === 0
          ? `<div class="card empty-state">No education entries yet.</div>`
          : entries.map((e) => `
            <div class="card">
              <div class="item-card" style="background:transparent;border:none;padding:0">
                <div class="item-card-main">
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                    <span class="badge badge-gold">${esc(e.period)}</span>
                    <span class="badge ${e.published ? 'badge-ok' : 'badge-muted'}">${e.published ? 'Published' : 'Draft'}</span>
                    <span class="badge badge-muted">Order ${esc(e.order)}</span>
                  </div>
                  <h3 class="item-card-title" style="margin-top:8px">${esc(e.title)}</h3>
                  <p class="item-card-meta">${esc(e.organization)}${e.location ? ` · Location: ${esc(e.location)}` : ''}</p>
                  ${e.detail ? `<span class="badge badge-gold">${esc(e.detail)}</span>` : ''}
                </div>
                <div class="row-actions">
                  <button class="btn btn-sm" type="button" data-edit="${esc(e.id)}">Edit</button>
                  <button class="btn btn-sm btn-danger" type="button" data-del="${esc(e.id)}" data-name="${esc(e.title)}">Delete</button>
                </div>
              </div>
            </div>
          `).join('')}
      </div>
    `;

    container.querySelector('#new-edu-btn').addEventListener('click', () => openEntryModal(null));
    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const entry = entries.find((x) => x.id === btn.dataset.edit);
        if (entry) openEntryModal(entry);
      });
    });
    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Delete education entry',
          message: `Remove "${btn.dataset.name}" from your Academic Journey?`,
        });
        if (!ok) return;
        try {
          await apiRequest(`/api/admin/education/${btn.dataset.del}`, { method: 'DELETE' });
          showToast('Education entry deleted.');
          await load();
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });
  }

  container.innerHTML = `<div class="card"><p style="margin:0">Loading education…</p></div>`;
  await load();
}
