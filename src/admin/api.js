export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]);
}

export function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (!n) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export function showToast(message, variant = 'ok') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${variant === 'error' ? 'is-error' : 'is-ok'}`;
  el.textContent = message;
  root.appendChild(el);
  window.setTimeout(() => {
    el.remove();
  }, variant === 'error' ? 4800 : 3200);
}

let onUnauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorizedHandler = fn;
}

export async function apiRequest(path, { method = 'GET', body = undefined, suppressAuthRedirect = false } = {}) {
  const headers = {};
  const init = {
    method,
    credentials: 'include',
    headers,
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const response = await fetch(path, init);
  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null);
  }

  if (!response.ok) {
    if (response.status === 401 && !suppressAuthRedirect && onUnauthorizedHandler) {
      onUnauthorizedHandler(payload?.error || 'Session expired.');
    }
    const err = new Error(payload?.error || `Request failed (${response.status})`);
    err.status = response.status;
    err.errors = payload?.errors || null;
    throw err;
  }
  return payload;
}

export function openModal({ title, bodyHtml, narrow = false, onMount }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-panel ${narrow ? 'is-narrow' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-header">
        <h3 class="modal-title">${esc(title)}</h3>
        <button class="btn btn-sm btn-ghost" type="button" data-modal-close aria-label="Close">Close</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
    </div>
  `;

  function close() {
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
  }
  function onKey(event) {
    if (event.key === 'Escape') close();
  }

  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop || event.target.closest('[data-modal-close]')) {
      close();
    }
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(backdrop);

  if (onMount) onMount(backdrop, close);
  return close;
}

export function confirmAction({ title = 'Confirm deletion', message, confirmLabel = 'Delete' }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val, close) => {
      if (settled) return;
      settled = true;
      close();
      resolve(val);
    };
    const close = openModal({
      title,
      narrow: true,
      bodyHtml: `
        <p style="margin:0 0 18px;font-size:14px;line-height:1.5">${esc(message)}</p>
        <div class="form-actions">
          <button class="btn btn-ghost" type="button" data-cancel>Cancel</button>
          <button class="btn btn-danger" type="button" data-confirm>${esc(confirmLabel)}</button>
        </div>
      `,
      onMount(backdrop, doClose) {
        backdrop.querySelector('[data-cancel]').addEventListener('click', () => finish(false, doClose));
        backdrop.querySelector('[data-confirm]').addEventListener('click', () => finish(true, doClose));
        backdrop.addEventListener('click', (event) => {
          if (event.target === backdrop || event.target.closest('[data-modal-close]')) {
            if (!settled) {
              settled = true;
              resolve(false);
            }
          }
        });
      },
    });
    return close;
  });
}

export function showFieldErrors(form, errors) {
  form.querySelectorAll('.field-error').forEach((el) => el.remove());
  if (!errors) return;
  for (const [key, msg] of Object.entries(errors)) {
    const input = form.querySelector(`[name="${key}"]`);
    if (!input) continue;
    const err = document.createElement('span');
    err.className = 'field-error';
    err.textContent = msg;
    input.closest('.field')?.appendChild(err);
  }
}
