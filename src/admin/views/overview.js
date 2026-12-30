import { apiRequest, esc, formatBytes, formatDate } from '../api.js';

export async function renderOverviewView(container, { navigate, setUnreadCount }) {
  container.innerHTML = `<div class="card"><p style="margin:0">Loading dashboard overview…</p></div>`;
  const data = await apiRequest('/api/admin/overview');
  const { stats, cv, database, security, recentMessages, recentProjects } = data;
  setUnreadCount(stats.unreadMessages || 0);

  const alerts = [];
  if (security.usingDefaultJwtSecret) {
    alerts.push(`
      <div class="alert alert-warn">
        <strong>Security notice:</strong> <code>JWT_SECRET</code> is not configured in the server environment. Set a strong random secret in Netlify environment variables and redeploy.
      </div>
    `);
  }
  if (!security.adminEmailConfigured) {
    alerts.push(`
      <div class="alert alert-warn">
        <strong>Setup tip:</strong> <code>ADMIN_EMAIL</code> is not set in the environment. Existing admin login still works, and setting <code>ADMIN_EMAIL</code> documents the primary administrator account.
      </div>
    `);
  }

  const maxLikes = Math.max(1, ...recentProjects.map((p) => Number(p.likes || 0)));

  container.innerHTML = `
    ${alerts.join('')}

    <div class="stat-grid">
      <div class="stat-card">
        <span class="stat-label">Site Visits</span>
        <span class="stat-value">${esc(stats.visits)}</span>
        <span class="stat-meta">${esc(stats.totalLikes)} total project likes</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Projects</span>
        <span class="stat-value">${esc(stats.projectCount)}</span>
        <span class="stat-meta">${esc(stats.publishedProjects)} published · ${esc(stats.draftProjects)} draft</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Contact Messages</span>
        <span class="stat-value">${esc(stats.messageCount)}</span>
        <span class="stat-meta">${esc(stats.unreadMessages)} unread inquiry${stats.unreadMessages === 1 ? '' : 'ies'}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Recruiters &amp; CV</span>
        <span class="stat-value">${esc(stats.recruiterCount)}</span>
        <span class="stat-meta">Active CV: ${esc(cv.source === 'mongodb' ? 'Custom PDF' : 'Bundled PDF')}</span>
      </div>
    </div>

    <div class="two-col">
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Recent Projects</h2>
            <p class="card-sub">Content footprint across your live portfolio</p>
          </div>
          <button class="btn btn-sm btn-primary" type="button" data-go="projects">Manage projects</button>
        </div>
        ${recentProjects.length === 0
          ? `<div class="empty-state">No projects yet.</div>`
          : `
            <div class="mini-bars">
              ${recentProjects.map((p) => `
                <div class="mini-bar-row">
                  <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.title)}</span>
                  <div class="mini-bar-track">
                    <div class="mini-bar-fill" style="width:${Math.max(4, Math.round(((p.likes || 0) / maxLikes) * 100))}%"></div>
                  </div>
                  <span style="text-align:right;font-variant-numeric:tabular-nums">${esc(p.likes || 0)} ♥</span>
                </div>
              `).join('')}
            </div>
            <div class="tag-row" style="margin-top:16px">
              <span class="badge badge-gold">${esc(stats.skillDomains)} Skill domains</span>
              <span class="badge badge-gold">${esc(stats.experienceCount)} Experience</span>
              <span class="badge badge-gold">${esc(stats.educationCount)} Education</span>
              <span class="badge badge-gold">${esc(stats.mediaCount)} Media assets</span>
            </div>
          `}
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">System Health</h2>
            <p class="card-sub">Database, storage &amp; environment status</p>
          </div>
          <span class="badge ${database.connected ? 'badge-ok' : 'badge-danger'}">
            ${database.connected ? 'MongoDB Connected' : 'Disconnected'}
          </span>
        </div>
        <div class="list-stack" style="font-size:13px">
          <div style="display:flex;justify-content:space-between;gap:12px">
            <span style="opacity:0.82">Database</span>
            <strong>${esc(database.database || '—')}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;gap:12px">
            <span style="opacity:0.82">Environment</span>
            <strong>${esc(security.nodeEnv)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;gap:12px">
            <span style="opacity:0.82">Active CV</span>
            <strong>${esc(cv.filename || 'Aditya_Sood_CV.pdf')}${cv.sizeBytes ? ` (${esc(formatBytes(cv.sizeBytes))})` : ''}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;gap:12px">
            <span style="opacity:0.82">JWT Secret</span>
            <span class="badge ${security.usingDefaultJwtSecret ? 'badge-warn' : 'badge-ok'}">
              ${security.usingDefaultJwtSecret ? 'Fallback active' : 'Custom set'}
            </span>
          </div>
        </div>
        <div class="form-actions" style="justify-content:flex-start;margin-top:16px">
          <button class="btn btn-sm" type="button" data-go="cv">Replace CV</button>
          <button class="btn btn-sm" type="button" data-go="profile">Edit Profile</button>
          <button class="btn btn-sm" type="button" data-go="media">Upload Media</button>
        </div>
      </section>
    </div>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Recent Contact Messages</h2>
          <p class="card-sub">Latest inquiries submitted through your portfolio</p>
        </div>
        <button class="btn btn-sm" type="button" data-go="messages">Open inbox</button>
      </div>
      ${recentMessages.length === 0
        ? `<div class="empty-state">No contact messages yet.</div>`
        : `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Sender</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Received</th>
                </tr>
              </thead>
              <tbody>
                ${recentMessages.map((m) => `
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
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
    </section>
  `;

  container.querySelectorAll('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.go));
  });
}
