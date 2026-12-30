import { apiRequest, confirmAction, esc, openModal, showFieldErrors, showToast } from '../api.js';

export async function renderSkillsView(container) {
  let skills = [];

  async function load() {
    const res = await apiRequest('/api/admin/skills');
    skills = res.skills || [];
    draw();
  }

  function openSkillModal(existing = null) {
    const isEdit = Boolean(existing);
    const items = Array.isArray(existing?.items) && existing.items.length
      ? existing.items.map((it) => ({ ...it }))
      : [{ name: '', level: 85, note: '' }];

    openModal({
      title: isEdit ? `Edit skill domain — ${existing.domain}` : 'New skill domain',
      bodyHtml: `
        <form id="skill-form">
          <div class="field-grid">
            <div class="field">
              <label for="sk-domain">Domain name *</label>
              <input class="input" id="sk-domain" name="domain" required maxlength="60" value="${esc(existing?.domain || '')}" placeholder="Frontend" />
            </div>
            <div class="field">
              <label for="sk-order">Order</label>
              <input class="input" id="sk-order" name="order" type="number" min="0" value="${esc(existing?.order ?? skills.length)}" />
            </div>
            <div class="field is-full">
              <label for="sk-desc">Description</label>
              <input class="input" id="sk-desc" name="description" maxlength="240" value="${esc(existing?.description || '')}" />
            </div>
            <div class="field is-full">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span class="field-label">Skills in this domain *</span>
                <button class="btn btn-sm" type="button" data-add-item>+ Add skill</button>
              </div>
              <div class="nested-rows" id="sk-items"></div>
            </div>
            <div class="field is-full">
              <label class="check-label">
                <input type="checkbox" name="published" ${existing?.published !== false ? 'checked' : ''} />
                Visible on public portfolio
              </label>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn btn-ghost" type="button" data-modal-close>Cancel</button>
            <button class="btn btn-primary" type="submit">${isEdit ? 'Save domain' : 'Create domain'}</button>
          </div>
        </form>
      `,
      onMount(backdrop, close) {
        const form = backdrop.querySelector('#skill-form');
        const listEl = backdrop.querySelector('#sk-items');

        function renderItems() {
          listEl.innerHTML = items.map((it, idx) => `
            <div class="nested-row">
              <input class="input" data-it-name placeholder="Skill name" value="${esc(it.name || '')}" />
              <input class="input" data-it-level type="number" min="0" max="100" value="${esc(it.level ?? 80)}" title="Proficiency 0-100" />
              <input class="input" data-it-note placeholder="Short note" value="${esc(it.note || '')}" />
              <button class="btn btn-sm btn-danger" type="button" data-it-del="${idx}">Remove</button>
            </div>
          `).join('');
          listEl.querySelectorAll('[data-it-name]').forEach((el, i) => {
            el.addEventListener('input', () => { items[i].name = el.value; });
          });
          listEl.querySelectorAll('[data-it-level]').forEach((el, i) => {
            el.addEventListener('input', () => { items[i].level = Number(el.value); });
          });
          listEl.querySelectorAll('[data-it-note]').forEach((el, i) => {
            el.addEventListener('input', () => { items[i].note = el.value; });
          });
          listEl.querySelectorAll('[data-it-del]').forEach((btn) => {
            btn.addEventListener('click', () => {
              items.splice(Number(btn.dataset.itDel), 1);
              renderItems();
            });
          });
        }
        renderItems();

        backdrop.querySelector('[data-add-item]').addEventListener('click', () => {
          items.push({ name: '', level: 80, note: '' });
          renderItems();
        });

        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const payload = {
            domain: form.domain.value.trim(),
            description: form.description.value.trim(),
            order: Number(form.order.value) || 0,
            published: form.published.checked,
            items,
          };
          const btn = form.querySelector('button[type="submit"]');
          btn.disabled = true;
          try {
            if (isEdit) {
              await apiRequest(`/api/admin/skills/${existing.id}`, { method: 'PUT', body: payload });
              showToast('Skill domain updated.');
            } else {
              await apiRequest('/api/admin/skills', { method: 'POST', body: payload });
              showToast('Skill domain created.');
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
            <h2 class="card-title">Skills &amp; Capabilities</h2>
            <p class="card-sub">${esc(skills.length)} domain${skills.length === 1 ? '' : 's'} powering the live Capabilities rails</p>
          </div>
          <button class="btn btn-primary" type="button" id="new-skill-btn">+ Add domain</button>
        </div>
      </div>

      <div class="list-stack">
        ${skills.length === 0
          ? `<div class="card empty-state">No skill domains yet. Add your first domain above.</div>`
          : skills.map((s) => `
            <div class="card">
              <div class="item-card" style="background:transparent;border:none;padding:0">
                <div class="item-card-main">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    <h3 class="item-card-title">${esc(s.domain)}</h3>
                    <span class="badge ${s.published ? 'badge-ok' : 'badge-muted'}">${s.published ? 'Published' : 'Hidden'}</span>
                    <span class="badge badge-gold">Order ${esc(s.order)}</span>
                  </div>
                  ${s.description ? `<p class="item-card-meta">${esc(s.description)}</p>` : ''}
                  <div class="tag-row">
                    ${(s.items || []).map((it) => `
                      <span class="badge badge-muted">${esc(it.name)} · ${esc(it.level)}%</span>
                    `).join('')}
                  </div>
                </div>
                <div class="row-actions">
                  <button class="btn btn-sm" type="button" data-edit="${esc(s.id)}">Edit</button>
                  <button class="btn btn-sm btn-danger" type="button" data-del="${esc(s.id)}" data-name="${esc(s.domain)}">Delete</button>
                </div>
              </div>
            </div>
          `).join('')}
      </div>
    `;

    container.querySelector('#new-skill-btn').addEventListener('click', () => openSkillModal(null));
    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = skills.find((x) => x.id === btn.dataset.edit);
        if (s) openSkillModal(s);
      });
    });
    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Delete skill domain',
          message: `Remove "${btn.dataset.name}" and all its items?`,
        });
        if (!ok) return;
        try {
          await apiRequest(`/api/admin/skills/${btn.dataset.del}`, { method: 'DELETE' });
          showToast('Skill domain deleted.');
          await load();
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });
  }

  container.innerHTML = `<div class="card"><p style="margin:0">Loading skills…</p></div>`;
  await load();
}
