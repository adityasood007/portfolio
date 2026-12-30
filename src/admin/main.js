import './admin.css';
import { apiRequest, esc, setUnauthorizedHandler, showToast } from './api.js';
import { renderLoginView } from './views/login.js';
import { renderOverviewView } from './views/overview.js';
import { renderProjectsView } from './views/projects.js';
import { renderSkillsView } from './views/skills.js';
import { renderExperienceView } from './views/experience.js';
import { renderEducationView } from './views/education.js';
import { renderProfileView } from './views/profile.js';
import { renderCvView } from './views/cv.js';
import { renderMessagesView } from './views/messages.js';
import { renderMediaView } from './views/media.js';
import { renderAccountView } from './views/account.js';

const root = document.getElementById('admin-root');

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: '◈', render: renderOverviewView },
  { id: 'projects', label: 'Projects', icon: '▤', render: renderProjectsView },
  { id: 'skills', label: 'Skills', icon: '◇', render: renderSkillsView },
  { id: 'experience', label: 'Experience', icon: '◫', render: renderExperienceView },
  { id: 'education', label: 'Education', icon: '◎', render: renderEducationView },
  { id: 'profile', label: 'Profile', icon: '◐', render: renderProfileView },
  { id: 'cv', label: 'CV / Resume', icon: '⌸', render: renderCvView },
  { id: 'messages', label: 'Messages', icon: '✉', render: renderMessagesView },
  { id: 'media', label: 'Media Library', icon: '◩', render: renderMediaView },
  { id: 'account', label: 'Account', icon: '⚙', render: renderAccountView },
];

let currentUser = null;
let activeRoute = 'overview';
let unreadMessages = 0;

function getTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function setTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = next === 'light' ? '#E9AB3B' : '#140A2B';
  try {
    localStorage.setItem('portfolio-theme', next);
  } catch {
    // Ignore storage errors
  }
  return next;
}

function toggleTheme() {
  return setTheme(getTheme() === 'light' ? 'dark' : 'light');
}

function parseRouteFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  return NAV_ITEMS.some((item) => item.id === hash) ? hash : 'overview';
}

function setUnreadCount(count) {
  unreadMessages = Math.max(0, Number(count) || 0);
  const badge = document.getElementById('nav-unread-badge');
  if (!badge) return;
  badge.textContent = String(unreadMessages);
  badge.hidden = unreadMessages <= 0;
}

function showLogin(errorMessage = '') {
  currentUser = null;
  if (window.location.pathname !== '/admin/login') {
    window.history.replaceState(null, '', '/admin/login');
  }
  renderLoginView(root, {
    errorMessage,
    getTheme,
    onToggleTheme: toggleTheme,
    onSuccess(user) {
      currentUser = user;
      activeRoute = parseRouteFromHash();
      window.history.replaceState(null, '', `/admin#/${activeRoute}`);
      renderShell();
      navigate(activeRoute);
    },
  });
}

setUnauthorizedHandler((msg) => {
  showLogin(msg || 'Your session expired. Please sign in again.');
});

function renderShell() {
  root.innerHTML = `
    <div class="admin-shell">
      <div class="drawer-backdrop" id="drawer-backdrop"></div>
      <aside class="sidebar" id="admin-sidebar" aria-label="Admin navigation">
        <div class="sidebar-brand">
          <div class="brand-lockup">
            <div class="brand-badge" aria-hidden="true">DF</div>
            <div>
              <div class="brand-name">DevFolio Admin</div>
              <div class="brand-sub">adityasood.in</div>
            </div>
          </div>
          <button class="btn btn-sm btn-ghost sidebar-close-btn" type="button" id="sidebar-close" aria-label="Close navigation">✕</button>
        </div>

        <nav class="nav-group">
          ${NAV_ITEMS.map((item) => `
            <button class="nav-item ${item.id === activeRoute ? 'is-active' : ''}" type="button" data-route="${item.id}">
              <span aria-hidden="true">${item.icon}</span>
              <span>${esc(item.label)}</span>
              ${item.id === 'messages' ? `<span class="nav-badge" id="nav-unread-badge" ${unreadMessages > 0 ? '' : 'hidden'}>${unreadMessages}</span>` : ''}
            </button>
          `).join('')}
        </nav>

        <div class="sidebar-footer">
          <div class="sidebar-user">
            <strong id="sidebar-user-name">${esc(currentUser?.name || 'Admin')}</strong>
            <span id="sidebar-user-email">${esc(currentUser?.email || '')}</span>
          </div>
          <a class="btn btn-sm btn-ghost" href="/" target="_blank" rel="noreferrer">View live site ↗</a>
          <button class="btn btn-sm btn-danger" type="button" id="admin-logout-btn">Sign out</button>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="topbar-left">
            <button class="btn btn-sm mobile-menu-btn" type="button" id="mobile-menu-open" aria-label="Open menu">☰</button>
            <h1 class="topbar-title" id="topbar-title">Overview</h1>
          </div>
          <div class="topbar-actions">
            <button class="btn btn-sm" type="button" id="topbar-theme-btn">
              ${getTheme() === 'light' ? '☾ Dark' : '☼ Light'}
            </button>
          </div>
        </header>
        <main class="content" id="admin-content"></main>
      </div>
    </div>
  `;

  const sidebar = root.querySelector('#admin-sidebar');
  const backdrop = root.querySelector('#drawer-backdrop');
  const closeDrawer = () => {
    sidebar.classList.remove('is-open');
    backdrop.classList.remove('is-open');
  };

  root.querySelector('#mobile-menu-open').addEventListener('click', () => {
    sidebar.classList.add('is-open');
    backdrop.classList.add('is-open');
  });
  root.querySelector('#sidebar-close').addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);

  root.querySelector('#topbar-theme-btn').addEventListener('click', (e) => {
    const next = toggleTheme();
    e.currentTarget.textContent = next === 'light' ? '☾ Dark' : '☼ Light';
  });

  root.querySelectorAll('[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeDrawer();
      navigate(btn.dataset.route);
    });
  });

  root.querySelector('#admin-logout-btn').addEventListener('click', async () => {
    await apiRequest('/api/auth/logout', { method: 'POST', suppressAuthRedirect: true }).catch(() => {});
    showToast('Signed out.');
    showLogin('');
  });
}

async function navigate(routeId) {
  const item = NAV_ITEMS.find((n) => n.id === routeId) || NAV_ITEMS[0];
  activeRoute = item.id;
  if (window.location.hash !== `#/${item.id}`) {
    window.history.replaceState(null, '', `#/${item.id}`);
  }

  root.querySelectorAll('[data-route]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.route === item.id);
  });

  const titleEl = root.querySelector('#topbar-title');
  if (titleEl) titleEl.textContent = item.label;

  const content = root.querySelector('#admin-content');
  if (!content) return;

  try {
    await item.render(content, {
      navigate,
      setUnreadCount,
      onUserUpdated(updated) {
        currentUser = updated;
        const nameEl = root.querySelector('#sidebar-user-name');
        const emailEl = root.querySelector('#sidebar-user-email');
        if (nameEl) nameEl.textContent = updated.name;
        if (emailEl) emailEl.textContent = updated.email;
      },
    });
  } catch (error) {
    if (error.status === 401) return;
    content.innerHTML = `
      <div class="alert alert-danger">
        <strong>Could not load ${esc(item.label)}:</strong> ${esc(error.message)}
      </div>
    `;
  }
}

window.addEventListener('hashchange', () => {
  if (!currentUser) return;
  const next = parseRouteFromHash();
  if (next !== activeRoute) navigate(next);
});

async function bootstrap() {
  try {
    const res = await apiRequest('/api/auth/me', { suppressAuthRedirect: true });
    if (res?.user?.role === 'admin') {
      currentUser = res.user;
      activeRoute = parseRouteFromHash();
      if (window.location.pathname === '/admin/login') {
        window.history.replaceState(null, '', `/admin#/${activeRoute}`);
      }
      renderShell();
      await navigate(activeRoute);
      return;
    }
    if (res?.user && res.user.role !== 'admin') {
      showLogin('Signed in as a recruiter account. Please sign in with an administrator account to access DevFolio Admin.');
      return;
    }
    showLogin('');
  } catch {
    showLogin('');
  }
}

bootstrap();
