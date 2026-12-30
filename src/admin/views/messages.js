import { apiRequest, confirmAction, esc, formatDate, openModal, showToast } from '../api.js';

export async function renderMessagesView(container, { setUnreadCount }) {
  let state = { status: 'all', q: '', messages: [] };

  async function load() {
    const params = new URLSearchParams();
    if (state.status !== 'all') params.set('status', state.status);
    if (state.q) params.set('q', state.q);
    const res = await apiRequest(`/api/admin/messages?${params.toString()}`);
    state.messages = res.messages || [];
    setUnreadCount(res.unreadCount || 0);
    draw();
  }

  function openMessage(msg) {
    openModal({
      title: msg.subject || 'Portfolio Inquiry',
      bodyHtml: `
        <div class="list-stack" style="font-size:13px">
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div>
              <strong style="color:var(--brand-gold)">${esc(msg.name)}</strong><br />
              <a href="mailto:${esc(msg.email)}" style="text-decoration:underline">${esc(msg.email)}</a>
            </div>
            <div style="text-align:right">
              <span class="badge ${msg.status === 'unread' ? 'badge-gold' : msg.status === 'archived' ? 'badge-muted' : 'badge-ok'}">${esc(msg.status)}</span><br />
              <small style="opacity:0.78">${esc(formatDate(msg.createdAt))}</small>
            </div>
          </div>
          <div style="padding:14px;border-radius:10px;background:var(--bg-input);border:1px solid var(--border);white-space:pre-wrap;line-height:1.55">
            ${esc(msg.message)}
          </div>
          <form id="msg-update-form" class="list-stack">
            <div class="field">
              <label for="msg-status">Status</label>
              <select class="select" id="msg-status" name="status">
                <option value="unread" ${msg.status === 'unread' ? 'selected' : ''}>Unread</option>
                <option value="read" ${msg.status === 'read' ? 'selected' : ''}>Read</option>
                <option value="archived" ${msg.status === 'archived' ? 'selected' : ''}>Archived</option>
              </select>
            </div>
            <div class="field">
              <label for="msg-notes">Internal admin notes</label>
              <textarea class="textarea" id="msg-notes" name="notes" maxlength="1000" placeholder="Follow-up notes…">${esc(msg.notes || '')}</textarea>
            </div>
            <div class="form-actions">
              <button class="btn btn-danger" type="button" id="msg-del-btn">Delete</button>
              <button class="btn btn-primary" type="submit">Save update</button>
            </div>
          </form>
        </div>
      `,
      onMount(backdrop, close) {
        if (msg.status === 'unread') {
          apiRequest(`/api/admin/messages/${msg.id}`, {
            method: 'PATCH',
            body: { status: 'read' },
          }).then(() => {
            const select = backdrop.querySelector('#msg-status');
            if (select) select.value = 'read';
            load();
          }).catch(() => {});
        }

        backdrop.querySelector('#msg-update-form').addEventListener('submit', async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          try {
            await apiRequest(`/api/admin/messages/${msg.id}`, {
              method: 'PATCH',
              body: { status: form.status.value, notes: form.notes.value },
            });
            showToast('Message updated.');
            close();
            await load();
          } catch (error) {
            showToast(error.message, 'error');
          }
        });

        backdrop.querySelector('#msg-del-btn').addEventListener('click', async () => {
          const ok = await confirmAction({
            title: 'Delete message',
            message: `Permanently delete the message from "${msg.name}"?`,
          });
          if (!ok) return;
          try {
            await apiRequest(`/api/admin/messages/${msg.id}`, { method: 'DELETE' });
            showToast('Message deleted.');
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
      <div class="card">
        <div class="pill-bar">
          <div class="pill-group">
            ${['all', 'unread', 'read', 'archived'].map((s) => `
              <button class="pill-btn ${state.status === s ? 'is-active' : ''}" type="button" data-status="${s}">
                ${s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            `).join('')}
          </div>
          <input class="input" id="msg-search" placeholder="Search sender or subject…" value="${esc(state.q)}" style="width:240px;padding:7px 11px" />
        </div>
      </div>

      <div class="card">
        ${state.messages.length === 0
          ? `<div class="empty-state">No messages in this view.</div>`
          : `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Sender</th>
                    <th>Subject</th>
                    <th>Status</th>
                    <th>Received</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.messages.map((m) => `
                    <tr>
                      <td>
                        <strong>${esc(m.name)}</strong><br />
                        <small style="opacity:0.78">${esc(m.email)}</small>
                      </td>
                      <td>${esc(m.subject)}</td>
                      <td>
                        <span class="badge ${m.status === 'unread' ? 'badge-gold' : m.status === 'archived' ? 'badge-muted' : 'badge-ok'}">
                          ${esc(m.status)}
                        </span>
                      </td>
                      <td>${esc(formatDate(m.createdAt))}</td>
                      <td>
                        <div class="row-actions">
                          <button class="btn btn-sm btn-primary" type="button" data-open="${esc(m.id)}">Open</button>
                          <button class="btn btn-sm btn-danger" type="button" data-del="${esc(m.id)}" data-name="${esc(m.name)}">Delete</button>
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

    const search = container.querySelector('#msg-search');
    let timer = null;
    search.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        state.q = search.value.trim();
        load();
      }, 240);
    });

    container.querySelectorAll('[data-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const msg = state.messages.find((m) => m.id === btn.dataset.open);
        if (msg) openMessage(msg);
      });
    });

    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Delete message',
          message: `Permanently delete the message from "${btn.dataset.name}"?`,
        });
        if (!ok) return;
        try {
          await apiRequest(`/api/admin/messages/${btn.dataset.del}`, { method: 'DELETE' });
          showToast('Message deleted.');
          await load();
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });
  }

  container.innerHTML = `<div class="card"><p style="margin:0">Loading contact messages…</p></div>`;
  await load();
}
