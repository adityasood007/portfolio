import { apiRequest, confirmAction, esc, openModal, showFieldErrors, showToast } from '../api.js';

export async function renderProjectsView(container) {
  let state = { q: '', status: 'all', projects: [], media: [] };

  async function load() {
    const params = new URLSearchParams();
    if (state.status !== 'all') params.set('status', state.status);
    if (state.q) params.set('q', state.q);
    const [projRes, mediaRes] = await Promise.all([
      apiRequest(`/api/admin/projects?${params.toString()}`),
      apiRequest('/api/admin/media').catch(() => ({ assets: [] })),
    ]);
    state.projects = projRes.projects || [];
    state.media = mediaRes.assets || [];
    draw();
  }

  function openProjectModal(existing = null) {
    const isEdit = Boolean(existing);
    const metrics = Array.isArray(existing?.metrics) ? existing.metrics.map((m) => ({ ...m })) : [];

    const mediaOptions = state.media
      .map((a) => `<option value="${esc(a.url)}">${esc(a.label || a.filename)}</option>`)
      .join('');

    openModal({
      title: isEdit ? `Edit project — ${existing.title}` : 'New project',
      bodyHtml: `
        <form id="project-form">
          <div class="field-grid">
            <div class="field">
              <label for="p-title">Title *</label>
              <input class="input" id="p-title" name="title" required maxlength="100" value="${esc(existing?.title || '')}" />
            </div>
            <div class="field">
              <label for="p-slug">Slug *</label>
              <input class="input" id="p-slug" name="slug" maxlength="80" placeholder="auto-from-title" value="${esc(existing?.slug || '')}" />
            </div>
            <div class="field is-full">
              <label for="p-subtitle">Subtitle</label>
              <input class="input" id="p-subtitle" name="subtitle" maxlength="200" value="${esc(existing?.subtitle || '')}" />
            </div>
            <div class="field">
              <label for="p-category">Category</label>
              <input class="input" id="p-category" name="category" maxlength="50" placeholder="Full-Stack" value="${esc(existing?.category || 'Full-Stack')}" />
            </div>
            <div class="field">
              <label for="p-year">Year</label>
              <input class="input" id="p-year" name="year" maxlength="12" value="${esc(existing?.year || String(new Date().getFullYear()))}" />
            </div>
            <div class="field is-full">
              <label for="p-summary">Summary *</label>
              <textarea class="textarea" id="p-summary" name="summary" required maxlength="1000">${esc(existing?.summary || '')}</textarea>
            </div>
            <div class="field">
              <label for="p-challenge">Challenge</label>
              <textarea class="textarea" id="p-challenge" name="challenge" maxlength="1000">${esc(existing?.challenge || '')}</textarea>
            </div>
            <div class="field">
              <label for="p-solution">Solution</label>
              <textarea class="textarea" id="p-solution" name="solution" maxlength="1000">${esc(existing?.solution || '')}</textarea>
            </div>
            <div class="field is-full">
              <label for="p-stack">Tech stack <small>(comma-separated)</small></label>
              <input class="input" id="p-stack" name="stack" value="${esc((existing?.stack || []).join(', '))}" />
            </div>
            <div class="field is-full">
              <label for="p-arch">Architecture notes <small>(one per line)</small></label>
              <textarea class="textarea" id="p-arch" name="architecture">${esc((existing?.architecture || []).join('\n'))}</textarea>
            </div>
            <div class="field">
              <label for="p-image">Image URL or uploaded asset</label>
              <input class="input" id="p-image" name="image" value="${esc(existing?.image || '')}" placeholder="/images/..." />
              ${state.media.length ? `
                <select class="select" id="p-media-pick" aria-label="Pick from media library" style="margin-top:6px">
                  <option value="">Choose from Media Library…</option>
                  ${mediaOptions}
                </select>` : ''}
            </div>
            <div class="field">
              <label for="p-repo">GitHub / Repo URL</label>
              <input class="input" id="p-repo" name="repoUrl" type="url" value="${esc(existing?.repoUrl || '')}" placeholder="https://github.com/..." />
            </div>
            <div class="field is-full">
              <label for="p-live">Live URL</label>
              <input class="input" id="p-live" name="liveUrl" type="url" value="${esc(existing?.liveUrl || '')}" placeholder="https://..." />
            </div>
            <div class="field is-full">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span class="field-label">Metrics (optional)</span>
                <button class="btn btn-sm" type="button" data-add-metric>+ Add metric</button>
              </div>
              <div class="nested-rows" id="p-metrics"></div>
            </div>
            <div class="field is-full">
              <div class="check-row">
                <label class="check-label">
                  <input type="checkbox" name="published" ${existing?.published !== false ? 'checked' : ''} />
                  Published on portfolio
                </label>
                <label class="check-label">
                  <input type="checkbox" name="featured" ${existing?.featured ? 'checked' : ''} />
                  Featured work
                </label>
              </div>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn btn-ghost" type="button" data-modal-close>Cancel</button>
            <button class="btn btn-primary" type="submit">${isEdit ? 'Save changes' : 'Create project'}</button>
          </div>
        </form>
      `,
      onMount(backdrop, close) {
        const form = backdrop.querySelector('#project-form');
        const metricsRoot = backdrop.querySelector('#p-metrics');
        const mediaPick = backdrop.querySelector('#p-media-pick');
        if (mediaPick) {
          mediaPick.addEventListener('change', () => {
            if (mediaPick.value) form.image.value = mediaPick.value;
          });
        }

        function renderMetrics() {
          metricsRoot.innerHTML = metrics
            .map((m, idx) => `
              <div class="nested-row-2" data-metric-idx="${idx}">
                <input class="input" data-m-label placeholder="Label (e.g. Latency)" value="${esc(m.label || '')}" />
                <input class="input" data-m-value placeholder="Value (e.g. 18 ms)" value="${esc(m.value || '')}" />
                <button class="btn btn-sm btn-danger" type="button" data-m-del="${idx}">Remove</button>
              </div>
            `)
            .join('');
          metricsRoot.querySelectorAll('[data-m-label]').forEach((el, i) => {
            el.addEventListener('input', () => { metrics[i].label = el.value; });
          });
          metricsRoot.querySelectorAll('[data-m-value]').forEach((el, i) => {
            el.addEventListener('input', () => { metrics[i].value = el.value; });
          });
          metricsRoot.querySelectorAll('[data-m-del]').forEach((btn) => {
            btn.addEventListener('click', () => {
              metrics.splice(Number(btn.dataset.mDel), 1);
              renderMetrics();
            });
          });
        }
        renderMetrics();

        backdrop.querySelector('[data-add-metric]').addEventListener('click', () => {
          if (metrics.length < 6) {
            metrics.push({ label: '', value: '' });
            renderMetrics();
          }
        });

        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          const payload = {
            title: form.title.value.trim(),
            slug: form.slug.value.trim(),
            subtitle: form.subtitle.value.trim(),
            category: form.category.value.trim(),
            year: form.year.value.trim(),
            summary: form.summary.value.trim(),
            challenge: form.challenge.value.trim(),
            solution: form.solution.value.trim(),
            stack: form.stack.value,
            architecture: form.architecture.value,
            image: form.image.value.trim(),
            repoUrl: form.repoUrl.value.trim(),
            liveUrl: form.liveUrl.value.trim(),
            metrics,
            published: form.published.checked,
            featured: form.featured.checked,
          };

          const btn = form.querySelector('button[type="submit"]');
          btn.disabled = true;
          try {
            if (isEdit) {
              await apiRequest(`/api/admin/projects/${existing._id}`, { method: 'PUT', body: payload });
              showToast('Project updated.');
            } else {
              await apiRequest('/api/admin/projects', { method: 'POST', body: payload });
              showToast('Project created.');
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

  async function moveProject(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= state.projects.length) return;
    const ids = state.projects.map((p) => p._id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    await apiRequest('/api/admin/projects/reorder', { method: 'PATCH', body: { ids } });
    showToast('Project order updated.');
    await load();
  }

  function draw() {
    container.innerHTML = `
      <div class="card">
        <div class="pill-bar">
          <div class="pill-group">
            ${['all', 'published', 'draft'].map((s) => `
              <button class="pill-btn ${state.status === s ? 'is-active' : ''}" type="button" data-status="${s}">
                ${s === 'all' ? 'All' : s === 'published' ? 'Published' : 'Drafts'}
              </button>
            `).join('')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input class="input" id="proj-search" placeholder="Search projects…" value="${esc(state.q)}" style="width:220px;padding:7px 11px" />
            <button class="btn btn-primary" type="button" id="new-project-btn">+ New project</button>
          </div>
        </div>
      </div>

      <div class="card">
        ${state.projects.length === 0
          ? `<div class="empty-state">No projects match this filter.</div>`
          : `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Project</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Likes</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.projects.map((p, idx) => `
                    <tr>
                      <td>
                        <div class="row-actions">
                          <button class="btn btn-sm btn-ghost" type="button" data-move="${idx}" data-delta="-1" ${idx === 0 || state.status !== 'all' || state.q ? 'disabled' : ''} aria-label="Move up">↑</button>
                          <button class="btn btn-sm btn-ghost" type="button" data-move="${idx}" data-delta="1" ${idx === state.projects.length - 1 || state.status !== 'all' || state.q ? 'disabled' : ''} aria-label="Move down">↓</button>
                        </div>
                      </td>
                      <td>
                        <strong>${esc(p.title)}</strong>
                        ${p.featured ? `<span class="badge badge-gold" style="margin-left:6px">Featured</span>` : ''}
                        <br />
                        <small style="opacity:0.78">/${esc(p.slug)} · ${esc(p.year)}</small>
                      </td>
                      <td>${esc(p.category)}</td>
                      <td>
                        <span class="badge ${p.published ? 'badge-ok' : 'badge-muted'}">
                          ${p.published ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td>${esc(p.likes ?? 0)}</td>
                      <td>
                        <div class="row-actions">
                          <button class="btn btn-sm" type="button" data-edit="${esc(p._id)}">Edit</button>
                          <button class="btn btn-sm btn-danger" type="button" data-del="${esc(p._id)}" data-title="${esc(p.title)}">Delete</button>
                        </div>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
      </div>
    `;

    container.querySelectorAll('[data-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.status = btn.dataset.status;
        load();
      });
    });

    const search = container.querySelector('#proj-search');
    let debounce = null;
    search.addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        state.q = search.value.trim();
        load();
      }, 240);
    });

    container.querySelector('#new-project-btn').addEventListener('click', () => openProjectModal(null));

    container.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', () =>
        moveProject(Number(btn.dataset.move), Number(btn.dataset.delta)).catch((e) => showToast(e.message, 'error'))
      );
    });

    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const proj = state.projects.find((p) => p._id === btn.dataset.edit);
        if (proj) openProjectModal(proj);
      });
    });

    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Delete project',
          message: `Permanently delete "${btn.dataset.title}"? This updates your live portfolio immediately.`,
        });
        if (!ok) return;
        try {
          await apiRequest(`/api/admin/projects/${btn.dataset.del}`, { method: 'DELETE' });
          showToast('Project deleted.');
          await load();
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });
  }

  container.innerHTML = `<div class="card"><p style="margin:0">Loading projects…</p></div>`;
  await load();
}
