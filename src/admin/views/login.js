import { apiRequest, esc } from '../api.js';

export function renderLoginView(root, { errorMessage = '', onSuccess, onToggleTheme, getTheme }) {
  const themeLabel = getTheme() === 'light' ? 'Dark mode' : 'Light mode';
  root.innerHTML = `
    <div class="login-shell">
      <div class="login-card">
        <div class="login-top">
          <div class="brand-lockup">
            <div class="brand-badge" aria-hidden="true">DF</div>
            <div>
              <div class="brand-name">DevFolio Admin</div>
              <div class="brand-sub">www.adityasood.in</div>
            </div>
          </div>
          <button class="btn btn-sm btn-ghost" type="button" data-theme-btn>${esc(themeLabel)}</button>
        </div>

        <h1 class="login-title">Administrator Sign In</h1>
        <p class="login-desc">
          Manage projects, skills, timeline, CV, messages, and media. Recruiter accounts cannot access this console.
        </p>

        <div id="login-error" class="alert alert-danger" style="margin-bottom:16px" ${errorMessage ? '' : 'hidden'}>
          ${esc(errorMessage)}
        </div>

        <form id="admin-login-form" class="list-stack">
          <div class="field">
            <label for="admin-email">Admin email</label>
            <input class="input" id="admin-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com" />
          </div>
          <div class="field">
            <label for="admin-password">Password</label>
            <input class="input" id="admin-password" name="password" type="password" autocomplete="current-password" required placeholder="••••••••" />
          </div>
          <button class="btn btn-primary" type="submit" id="admin-login-submit" style="margin-top:6px;padding:12px 16px;font-size:14px">
            Sign in to DevFolio Admin
          </button>
        </form>

        <div style="margin-top:20px;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:12px;opacity:0.85">
          <a href="/" style="color:var(--brand-gold);font-weight:600">← Back to portfolio</a>
          <span>Role-protected access</span>
        </div>
      </div>
    </div>
  `;

  root.querySelector('[data-theme-btn]').addEventListener('click', (event) => {
    const next = onToggleTheme();
    event.currentTarget.textContent = next === 'light' ? 'Dark mode' : 'Light mode';
  });

  const form = root.querySelector('#admin-login-form');
  const errBox = root.querySelector('#login-error');
  const submitBtn = root.querySelector('#admin-login-submit');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errBox.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in…';

    const email = form.email.value.trim();
    const password = form.password.value;

    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
        suppressAuthRedirect: true,
      });

      if (!res?.user || res.user.role !== 'admin') {
        await apiRequest('/api/auth/logout', { method: 'POST', suppressAuthRedirect: true }).catch(() => {});
        throw new Error('This account does not have administrator permissions. Recruiter accounts are kept separate.');
      }
      onSuccess(res.user);
    } catch (error) {
      errBox.textContent = error.message || 'Sign-in failed.';
      errBox.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign in to DevFolio Admin';
    }
  });
}
