import { apiRequest, esc, showFieldErrors, showToast } from '../api.js';

export async function renderProfileView(container) {
  container.innerHTML = `<div class="card"><p style="margin:0">Loading profile…</p></div>`;
  const res = await apiRequest('/api/admin/profile');
  const profile = res.profile;
  const highlights = Array.isArray(profile.highlights) ? profile.highlights.map((h) => ({ ...h })) : [];

  container.innerHTML = `
    <form id="profile-form" class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Public Profile &amp; Branding</h2>
          <p class="card-sub">Changes update your public hero name, bio, social links, and contact details automatically.</p>
        </div>
        <button class="btn btn-primary" type="submit" id="save-profile-btn">Save profile</button>
      </div>

      <div class="field-grid">
        <div class="field">
          <label for="pf-name">Full name *</label>
          <input class="input" id="pf-name" name="name" required maxlength="80" value="${esc(profile.name)}" />
        </div>
        <div class="field">
          <label for="pf-role">Primary role</label>
          <input class="input" id="pf-role" name="role" maxlength="100" value="${esc(profile.role)}" />
        </div>
        <div class="field">
          <label for="pf-initials">Initials</label>
          <input class="input" id="pf-initials" name="initials" maxlength="6" value="${esc(profile.initials)}" />
        </div>
        <div class="field">
          <label for="pf-email">Public email</label>
          <input class="input" id="pf-email" name="email" type="email" maxlength="120" value="${esc(profile.email)}" />
        </div>
        <div class="field is-full">
          <label for="pf-hero-bio">Hero short bio</label>
          <textarea class="textarea" id="pf-hero-bio" name="heroBio" maxlength="260" style="min-height:68px">${esc(profile.heroBio || '')}</textarea>
        </div>
        <div class="field is-full">
          <label for="pf-tagline">Extended tagline</label>
          <textarea class="textarea" id="pf-tagline" name="tagline" maxlength="400" style="min-height:76px">${esc(profile.tagline || '')}</textarea>
        </div>
        <div class="field is-full">
          <label for="pf-statement">About statement</label>
          <textarea class="textarea" id="pf-statement" name="statement" maxlength="500" style="min-height:76px">${esc(profile.statement || '')}</textarea>
        </div>
        <div class="field">
          <label for="pf-location">Location</label>
          <input class="input" id="pf-location" name="location" maxlength="100" value="${esc(profile.location || '')}" />
        </div>
        <div class="field">
          <label for="pf-availability">Availability</label>
          <input class="input" id="pf-availability" name="availability" maxlength="120" value="${esc(profile.availability || '')}" />
        </div>
        <div class="field">
          <label for="pf-github">GitHub URL</label>
          <input class="input" id="pf-github" name="github" type="url" maxlength="240" value="${esc(profile.github || '')}" />
        </div>
        <div class="field">
          <label for="pf-linkedin">LinkedIn URL</label>
          <input class="input" id="pf-linkedin" name="linkedin" type="url" maxlength="240" value="${esc(profile.linkedin || '')}" />
        </div>
        <div class="field is-full">
          <label for="pf-website">Website URL</label>
          <input class="input" id="pf-website" name="website" type="url" maxlength="240" value="${esc(profile.website || '')}" />
        </div>
        <div class="field is-full">
          <label for="pf-bio">Bio paragraphs <small>(one per line)</small></label>
          <textarea class="textarea" id="pf-bio" name="bio">${esc((profile.bio || []).join('\n'))}</textarea>
        </div>
        <div class="field is-full">
          <label for="pf-coursework">Coursework <small>(comma-separated)</small></label>
          <input class="input" id="pf-coursework" name="coursework" value="${esc((profile.coursework || []).join(', '))}" />
        </div>
        <div class="field is-full">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="field-label">Profile highlights</span>
            <button class="btn btn-sm" type="button" id="add-hl-btn">+ Add highlight</button>
          </div>
          <div class="nested-rows" id="pf-highlights"></div>
        </div>
      </div>

      <div class="form-actions">
        <button class="btn btn-primary" type="submit">Save profile</button>
      </div>
    </form>
  `;

  const form = container.querySelector('#profile-form');
  const hlRoot = container.querySelector('#pf-highlights');

  function renderHighlights() {
    hlRoot.innerHTML = highlights.map((h, i) => `
      <div class="nested-row-highlight">
        <input class="input" data-hl-label placeholder="Label" value="${esc(h.label || '')}" />
        <input class="input" data-hl-value type="number" step="any" placeholder="Value" value="${esc(h.value ?? '')}" />
        <input class="input" data-hl-suffix placeholder="Suffix" value="${esc(h.suffix || '')}" />
        <input class="input" data-hl-dec type="number" min="0" max="3" placeholder="Dec" value="${esc(h.decimals ?? 0)}" />
        <button class="btn btn-sm btn-danger" type="button" data-hl-del="${i}">Remove</button>
      </div>
    `).join('');
    hlRoot.querySelectorAll('[data-hl-label]').forEach((el, i) => {
      el.addEventListener('input', () => { highlights[i].label = el.value; });
    });
    hlRoot.querySelectorAll('[data-hl-value]').forEach((el, i) => {
      el.addEventListener('input', () => { highlights[i].value = Number(el.value); });
    });
    hlRoot.querySelectorAll('[data-hl-suffix]').forEach((el, i) => {
      el.addEventListener('input', () => { highlights[i].suffix = el.value; });
    });
    hlRoot.querySelectorAll('[data-hl-dec]').forEach((el, i) => {
      el.addEventListener('input', () => { highlights[i].decimals = Number(el.value) || 0; });
    });
    hlRoot.querySelectorAll('[data-hl-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        highlights.splice(Number(btn.dataset.hlDel), 1);
        renderHighlights();
      });
    });
  }
  renderHighlights();

  container.querySelector('#add-hl-btn').addEventListener('click', () => {
    if (highlights.length < 8) {
      highlights.push({ label: '', value: 0, suffix: '', decimals: 0 });
      renderHighlights();
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const btns = form.querySelectorAll('button[type="submit"]');
    btns.forEach((b) => { b.disabled = true; });
    try {
      await apiRequest('/api/admin/profile', {
        method: 'PUT',
        body: {
          name: form.name.value.trim(),
          role: form.role.value.trim(),
          initials: form.initials.value.trim(),
          email: form.email.value.trim(),
          heroBio: form.heroBio.value.trim(),
          tagline: form.tagline.value.trim(),
          statement: form.statement.value.trim(),
          location: form.location.value.trim(),
          availability: form.availability.value.trim(),
          github: form.github.value.trim(),
          linkedin: form.linkedin.value.trim(),
          website: form.website.value.trim(),
          bio: form.bio.value,
          coursework: form.coursework.value,
          highlights,
        },
      });
      showFieldErrors(form, null);
      showToast('Profile saved and live.');
    } catch (error) {
      showFieldErrors(form, error.errors);
      showToast(error.message, 'error');
    } finally {
      btns.forEach((b) => { b.disabled = false; });
    }
  });
}
