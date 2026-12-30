import { apiRequest, confirmAction, esc, formatDate, showFieldErrors, showToast } from '../api.js';

export async function renderAccountView(container, { onUserUpdated }) {
  container.innerHTML = `<div class="card"><p style="margin:0">Loading account settings…</p></div>`;
  const [accountRes, recRes] = await Promise.all([
    apiRequest('/api/admin/account'),
    apiRequest('/api/admin/recruiters'),
  ]);

  const user = accountRes.user;
  const security = accountRes.security;
  let recruiters = recRes.recruiters || [];

  function draw() {
    container.innerHTML = `
      <div class="two-col">
        <form id="account-form" class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Admin Account</h2>
              <p class="card-sub">Update your administrator identity (kept separate from recruiter accounts).</p>
            </div>
            <span class="badge badge-gold">Role: admin</span>
          </div>
          <div class="list-stack">
            <div class="field">
              <label for="ac-name">Display name *</label>
              <input class="input" id="ac-name" name="name" required maxlength="80" value="${esc(user.name)}" />
            </div>
            <div class="field">
              <label for="ac-email">Admin email *</label>
              <input class="input" id="ac-email" name="email" type="email" required maxlength="120" value="${esc(user.email)}" />
            </div>
            <div class="field">
              <label for="ac-company">Organization / label</label>
              <input class="input" id="ac-company" name="company" maxlength="100" value="${esc(user.company || '')}" />
            </div>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" type="submit">Save account</button>
          </div>
        </form>

        <form id="password-form" class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Change Password</h2>
              <p class="card-sub">Minimum 8 characters. Rotates token version to invalidate old sessions.</p>
            </div>
          </div>
          <div class="list-stack">
            <div class="field">
              <label for="pw-cur">Current password *</label>
              <input class="input" id="pw-cur" name="currentPassword" type="password" autocomplete="current-password" required />
            </div>
            <div class="field">
              <label for="pw-new">New password *</label>
              <input class="input" id="pw-new" name="newPassword" type="password" autocomplete="new-password" minlength="8" required />
            </div>
            <div class="field">
              <label for="pw-confirm">Confirm new password *</label>
              <input class="input" id="pw-confirm" name="confirmPassword" type="password" autocomplete="new-password" minlength="8" required />
            </div>
          </div>
          <div class="form-actions">
            <button class="btn btn-primary" type="submit">Update password</button>
          </div>
        </form>
      </div>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Security Posture</h2>
            <p class="card-sub">Server-side authentication &amp; environment configuration</p>
          </div>
        </div>
        <div class="tag-row">
          <span class="badge ${security.usingDefaultJwtSecret ? 'badge-warn' : 'badge-ok'}">
            JWT_SECRET: ${security.usingDefaultJwtSecret ? 'Fallback active — set custom env secret' : 'Configured'}
          </span>
          <span class="badge ${security.adminEmailConfigured ? 'badge-ok' : 'badge-warn'}">
            ADMIN_EMAIL: ${security.adminEmailConfigured ? 'Configured' : 'Not set'}
          </span>
          <span class="badge badge-gold">Environment: ${esc(security.nodeEnv)}</span>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Registered Recruiter Accounts (${esc(recruiters.length)})</h2>
            <p class="card-sub">Recruiters can only download your CV — they have zero access to <code>/api/admin/*</code>.</p>
          </div>
        </div>
        ${recruiters.length === 0
          ? `<div class="empty-state">No recruiter accounts registered yet.</div>`
          : `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Company</th>
                    <th>Logins</th>
                    <th>Last Sign-In</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${recruiters.map((r) => `
                    <tr>
                      <td><strong>${esc(r.name)}</strong></td>
                      <td>${esc(r.email)}</td>
                      <td>${esc(r.company || '—')}</td>
                      <td>${esc(r.loginCount)}</td>
                      <td>${esc(formatDate(r.lastLoginAt))}</td>
                      <td>
                        <button class="btn btn-sm btn-danger" type="button" data-del-rec="${esc(r.id)}" data-email="${esc(r.email)}">Remove</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
      </section>
    `;

    container.querySelector('#account-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      try {
        const res = await apiRequest('/api/admin/account', {
          method: 'PUT',
          body: {
            name: form.name.value.trim(),
            email: form.email.value.trim(),
            company: form.company.value.trim(),
          },
        });
        Object.assign(user, res.user);
        onUserUpdated(res.user);
        showFieldErrors(form, null);
        showToast('Account settings saved.');
      } catch (error) {
        showFieldErrors(form, error.errors);
        showToast(error.message, 'error');
      }
    });

    container.querySelector('#password-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (form.newPassword.value !== form.confirmPassword.value) {
        showFieldErrors(form, { confirmPassword: 'Passwords do not match.' });
        return;
      }
      try {
        await apiRequest('/api/admin/account/password', {
          method: 'POST',
          body: {
            currentPassword: form.currentPassword.value,
            newPassword: form.newPassword.value,
          },
        });
        form.reset();
        showFieldErrors(form, null);
        showToast('Password changed and old sessions invalidated.');
      } catch (error) {
        showFieldErrors(form, error.errors);
        showToast(error.message, 'error');
      }
    });

    container.querySelectorAll('[data-del-rec]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Remove recruiter account',
          message: `Remove "${btn.dataset.email}"? They will need to re-register to download your CV.`,
          confirmLabel: 'Remove',
        });
        if (!ok) return;
        try {
          await apiRequest(`/api/admin/recruiters/${btn.dataset.delRec}`, { method: 'DELETE' });
          recruiters = recruiters.filter((r) => r.id !== btn.dataset.delRec);
          showToast('Recruiter account removed.');
          draw();
        } catch (error) {
          showToast(error.message, 'error');
        }
      });
    });
  }

  draw();
}
