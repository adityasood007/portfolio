import { BUSINESS_WHATSAPP_NUMBER } from '../config/whatsapp.js';

export const NEED_OPTIONS = [
  {
    value: 'Website',
    label: 'Website',
    hint: 'Custom portfolio, landing page, or company site',
  },
  {
    value: 'Online Store',
    label: 'Online Store',
    hint: 'High-converting storefront with checkout & catalog',
  },
  {
    value: 'Redesign',
    label: 'Redesign',
    hint: 'Modernize design, UX, and performance',
  },
];

export const SIZE_OPTIONS = [
  {
    value: 'Small',
    label: 'Small',
    hint: 'Focused single-page or 1–3 screens',
  },
  {
    value: 'Medium',
    label: 'Medium',
    hint: 'Multi-page build with custom interactions',
  },
  {
    value: 'Large',
    label: 'Large',
    hint: 'Full-scale platform, CMS, or commerce',
  },
];

export const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+1', label: 'United States / Canada (+1)' },
  { code: '+44', label: 'United Kingdom (+44)' },
  { code: '+971', label: 'United Arab Emirates (+971)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+49', label: 'Germany (+49)' },
  { code: '+33', label: 'France (+33)' },
  { code: '+31', label: 'Netherlands (+31)' },
  { code: '+41', label: 'Switzerland (+41)' },
  { code: '+46', label: 'Sweden (+46)' },
  { code: '+34', label: 'Spain (+34)' },
  { code: '+39', label: 'Italy (+39)' },
  { code: '+353', label: 'Ireland (+353)' },
  { code: '+48', label: 'Poland (+48)' },
  { code: '+351', label: 'Portugal (+351)' },
  { code: '+81', label: 'Japan (+81)' },
  { code: '+82', label: 'South Korea (+82)' },
  { code: '+60', label: 'Malaysia (+60)' },
  { code: '+62', label: 'Indonesia (+62)' },
  { code: '+63', label: 'Philippines (+63)' },
  { code: '+66', label: 'Thailand (+66)' },
  { code: '+84', label: 'Vietnam (+84)' },
  { code: '+966', label: 'Saudi Arabia (+966)' },
  { code: '+974', label: 'Qatar (+974)' },
  { code: '+64', label: 'New Zealand (+64)' },
  { code: '+55', label: 'Brazil (+55)' },
  { code: '+52', label: 'Mexico (+52)' },
  { code: '+27', label: 'South Africa (+27)' },
];

export function normalizeDigits(value) {
  return String(value ?? '').replace(/\D/g, '');
}

export function validateWhatsAppNumber(countryCode, rawNumber) {
  const codeDigits = normalizeDigits(countryCode);
  const localDigits = normalizeDigits(rawNumber);

  if (!localDigits) {
    return {
      valid: false,
      error: 'Please enter your WhatsApp number (7–15 digits).',
    };
  }

  if (localDigits.length < 7) {
    return {
      valid: false,
      error: 'Please enter at least 7 digits for your WhatsApp number.',
    };
  }

  if (localDigits.length > 15) {
    return {
      valid: false,
      error: 'WhatsApp numbers can have at most 15 digits.',
    };
  }

  const combinedDigits = `${codeDigits}${localDigits}`;
  if (combinedDigits.length > 15) {
    return {
      valid: false,
      error: 'Total phone number with country code cannot exceed 15 digits.',
    };
  }

  return {
    valid: true,
    error: '',
    formatted: `${countryCode} ${localDigits}`,
    e164Digits: combinedDigits,
  };
}

export function buildWhatsAppMessage({ need, size, phoneNumber, pageUrl }) {
  return [
    'New lead from website',
    '',
    `Need: ${need}`,
    `Size: ${size}`,
    `WhatsApp: ${phoneNumber}`,
    `Page: ${pageUrl}`,
  ].join('\n');
}

export function buildWhatsAppUrl({
  businessNumber = BUSINESS_WHATSAPP_NUMBER,
  need,
  size,
  phoneNumber,
  pageUrl,
}) {
  const recipient = normalizeDigits(businessNumber);
  const text = encodeURIComponent(
    buildWhatsAppMessage({ need, size, phoneNumber, pageUrl })
  );
  return recipient ? `https://wa.me/${recipient}?text=${text}` : `https://wa.me/?text=${text}`;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

function renderOptions(options, groupName, selectedValue) {
  return options
    .map((option) => {
      const selected = selectedValue === option.value;
      return `
        <button
          type="button"
          class="lead-option${selected ? ' is-selected' : ''}"
          data-choice="${escapeHTML(groupName)}"
          data-value="${escapeHTML(option.value)}"
          aria-pressed="${String(selected)}"
          data-cursor-hover
        >
          <span class="lead-option-text">
            <strong>${escapeHTML(option.label)}</strong>
            <small>${escapeHTML(option.hint)}</small>
          </span>
          <span class="lead-option-arrow" aria-hidden="true">→</span>
        </button>
      `;
    })
    .join('');
}

export function initLeadForm(container, { onReturnToPortfolio, businessNumber = BUSINESS_WHATSAPP_NUMBER } = {}) {
  if (!container) return null;

  const state = {
    step: 1,
    need: '',
    size: '',
    countryCode: '+91',
    phone: '',
    isTransitioning: false,
    isSubmitting: false,
    whatsappUrl: '',
  };

  let advanceTimer = null;
  let slideTimer = null;

  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  container.innerHTML = `
    <div class="lead-card" role="region" aria-labelledby="lead-form-region-title">
      <h2 class="sr-only" id="lead-form-region-title">Project inquiry form</h2>

      <div class="lead-progress" role="group" aria-label="Form progress">
        <div class="lead-progress-meta">
          <span class="lead-step-label" id="lead-step-label">Step 1 of 3</span>
          <span class="lead-step-hint" id="lead-step-hint">Project scope</span>
        </div>
        <div class="lead-progress-bars" aria-hidden="true">
          <span class="lead-progress-bar is-current" data-progress-step="1"></span>
          <span class="lead-progress-bar is-upcoming" data-progress-step="2"></span>
          <span class="lead-progress-bar is-upcoming" data-progress-step="3"></span>
        </div>
      </div>

      <div class="lead-viewport" id="lead-viewport">
        <section class="lead-step is-active" data-step="1" aria-labelledby="lead-q1">
          <h3 class="lead-question" id="lead-q1" tabindex="-1">What do you need?</h3>
          <p class="lead-subtext">Choose an option below to get started.</p>
          <div class="lead-options" role="group" aria-labelledby="lead-q1">
            ${renderOptions(NEED_OPTIONS, 'need', state.need)}
          </div>
        </section>

        <section class="lead-step" data-step="2" aria-labelledby="lead-q2" aria-hidden="true" hidden>
          <h3 class="lead-question" id="lead-q2" tabindex="-1">How big is the project?</h3>
          <p class="lead-subtext">An estimate is plenty—we’ll refine the details together.</p>
          <div class="lead-options" role="group" aria-labelledby="lead-q2">
            ${renderOptions(SIZE_OPTIONS, 'size', state.size)}
          </div>
          <div class="lead-nav-row">
            <button type="button" class="lead-back-btn" data-back-to="1" data-cursor-hover>
              <span aria-hidden="true">←</span> Back
            </button>
          </div>
        </section>

        <section class="lead-step" data-step="3" aria-labelledby="lead-q3" aria-hidden="true" hidden>
          <h3 class="lead-question" id="lead-q3" tabindex="-1">What’s your WhatsApp number?</h3>
          <p class="lead-subtext">We’ll reach out directly on WhatsApp with your project summary.</p>
          <form class="lead-phone-form" id="lead-phone-form" novalidate>
            <div class="lead-phone-fields">
              <div class="lead-field lead-field-code">
                <label class="lead-label" for="lead-country-code">Country code</label>
                <select class="lead-select" id="lead-country-code" name="countryCode">
                  ${COUNTRY_CODES.map(
                    ({ code, label }) =>
                      `<option value="${escapeHTML(code)}"${code === '+91' ? ' selected' : ''}>${escapeHTML(label)}</option>`
                  ).join('')}
                </select>
              </div>
              <div class="lead-field lead-field-number">
                <label class="lead-label" for="lead-phone">Phone number</label>
                <input
                  class="lead-input"
                  id="lead-phone"
                  name="phone"
                  type="tel"
                  inputmode="tel"
                  autocomplete="tel-national"
                  placeholder="98765 43210"
                  aria-describedby="lead-phone-help lead-phone-error"
                  aria-invalid="false"
                  required
                />
              </div>
            </div>
            <p class="lead-input-help" id="lead-phone-help">Enter 7–15 digits without the country code.</p>
            <p class="lead-error" id="lead-phone-error" role="alert" aria-live="polite" hidden></p>
            <div class="lead-actions-row">
              <button type="button" class="lead-back-btn" data-back-to="2" data-cursor-hover>
                <span aria-hidden="true">←</span> Back
              </button>
              <button type="submit" class="lead-submit-btn" id="lead-submit-btn" data-cursor-hover>
                Continue on WhatsApp <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        </section>

        <section class="lead-step lead-success" data-step="4" aria-labelledby="lead-q4" aria-hidden="true" hidden>
          <div class="lead-check-wrap" aria-hidden="true">
            <svg class="lead-check-svg" viewBox="0 0 56 56" width="56" height="56" fill="none">
              <circle class="lead-check-circle" cx="28" cy="28" r="25" stroke="currentColor" stroke-width="2.5" />
              <path class="lead-check-tick" d="M17 28.5l7.5 7.5 14.5-15.5" stroke="currentColor" stroke-width="3"
                stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
          <h3 class="lead-question lead-success-title" id="lead-q4" tabindex="-1">Done!</h3>
          <p class="lead-subtext lead-success-desc">We’ll message you shortly.</p>
          <div class="lead-summary" id="lead-summary"></div>
          <div class="lead-success-actions">
            <a
              class="lead-whatsapp-link"
              id="lead-whatsapp-fallback"
              href="https://wa.me/"
              target="_blank"
              rel="noopener noreferrer"
              data-cursor-hover
            >
              Open WhatsApp chat <span aria-hidden="true">↗</span>
            </a>
            <button type="button" class="lead-return-btn" id="lead-return-btn" data-cursor-hover>
              Return to portfolio
            </button>
          </div>
        </section>
      </div>
    </div>
  `;

  const stepEls = new Map(
    [...container.querySelectorAll('.lead-step')].map((el) => [Number(el.dataset.step), el])
  );
  const progressBars = [...container.querySelectorAll('[data-progress-step]')];
  const stepLabel = container.querySelector('#lead-step-label');
  const stepHint = container.querySelector('#lead-step-hint');
  const countrySelect = container.querySelector('#lead-country-code');
  const phoneInput = container.querySelector('#lead-phone');
  const phoneError = container.querySelector('#lead-phone-error');
  const phoneForm = container.querySelector('#lead-phone-form');
  const submitBtn = container.querySelector('#lead-submit-btn');
  const summaryEl = container.querySelector('#lead-summary');
  const whatsappFallback = container.querySelector('#lead-whatsapp-fallback');
  const returnBtn = container.querySelector('#lead-return-btn');

  const STEP_HINTS = {
    1: 'What you need',
    2: 'Project size',
    3: 'WhatsApp contact',
    4: 'Inquiry ready',
  };

  function syncProgressUI(step) {
    if (step <= 3) {
      stepLabel.textContent = `Step ${step} of 3`;
    } else {
      stepLabel.textContent = 'Completed';
    }
    stepHint.textContent = STEP_HINTS[step] || '';

    progressBars.forEach((bar) => {
      const barStep = Number(bar.dataset.progressStep);
      bar.classList.remove('is-current', 'is-completed', 'is-upcoming');
      if (step === 4 || barStep < step) {
        bar.classList.add('is-completed');
      } else if (barStep === step) {
        bar.classList.add('is-current');
      } else {
        bar.classList.add('is-upcoming');
      }
    });
  }

  function setError(message = '') {
    phoneError.textContent = message;
    phoneError.hidden = !message;
    phoneInput.setAttribute('aria-invalid', String(Boolean(message)));
  }

  function syncSelectedButtons() {
    container.querySelectorAll('[data-choice="need"]').forEach((btn) => {
      const active = btn.dataset.value === state.need;
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    container.querySelectorAll('[data-choice="size"]').forEach((btn) => {
      const active = btn.dataset.value === state.size;
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function focusStep(step) {
    if (step === 3) {
      phoneInput.focus({ preventScroll: true });
      return;
    }
    const heading = stepEls.get(step)?.querySelector('.lead-question');
    heading?.focus({ preventScroll: true });
  }

  function goToStep(nextStep, direction = 'forward') {
    if (nextStep === state.step || state.isTransitioning) return;
    const currentEl = stepEls.get(state.step);
    const nextEl = stepEls.get(nextStep);
    if (!currentEl || !nextEl) return;

    window.clearTimeout(slideTimer);
    state.isTransitioning = true;
    state.step = nextStep;
    syncProgressUI(nextStep);

    const reduced = prefersReducedMotion();
    if (reduced) {
      currentEl.classList.remove('is-active', 'is-entering-from-right', 'is-entering-from-left', 'is-leaving-left', 'is-leaving-right');
      currentEl.setAttribute('aria-hidden', 'true');
      currentEl.hidden = true;

      nextEl.hidden = false;
      nextEl.setAttribute('aria-hidden', 'false');
      nextEl.classList.add('is-active');
      state.isTransitioning = false;
      focusStep(nextStep);
      return;
    }

    const enterClass = direction === 'backward' ? 'is-entering-from-left' : 'is-entering-from-right';
    const leaveClass = direction === 'backward' ? 'is-leaving-right' : 'is-leaving-left';

    nextEl.hidden = false;
    nextEl.setAttribute('aria-hidden', 'false');
    nextEl.classList.remove('is-leaving-left', 'is-leaving-right', 'is-entering-from-left', 'is-entering-from-right');
    nextEl.classList.add(enterClass);

    // Force style flush so the browser animates from the off-screen start position.
    void nextEl.offsetWidth;

    currentEl.classList.remove('is-active');
    currentEl.classList.add(leaveClass);
    currentEl.setAttribute('aria-hidden', 'true');

    nextEl.classList.remove(enterClass);
    nextEl.classList.add('is-active');

    slideTimer = window.setTimeout(() => {
      currentEl.hidden = true;
      currentEl.classList.remove(leaveClass);
      state.isTransitioning = false;
      focusStep(nextStep);
    }, 320);
  }

  function resetForm() {
    window.clearTimeout(advanceTimer);
    window.clearTimeout(slideTimer);
    state.need = '';
    state.size = '';
    state.phone = '';
    state.countryCode = '+91';
    state.isTransitioning = false;
    state.isSubmitting = false;
    state.whatsappUrl = '';
    countrySelect.value = '+91';
    phoneInput.value = '';
    submitBtn.disabled = false;
    setError('');
    syncSelectedButtons();

    stepEls.forEach((el, stepNum) => {
      el.classList.remove('is-active', 'is-entering-from-right', 'is-entering-from-left', 'is-leaving-left', 'is-leaving-right');
      const isFirst = stepNum === 1;
      el.hidden = !isFirst;
      el.setAttribute('aria-hidden', String(!isFirst));
      if (isFirst) el.classList.add('is-active');
    });
    state.step = 1;
    syncProgressUI(1);
  }

  container.addEventListener('click', (event) => {
    const choiceBtn = event.target.closest('[data-choice]');
    if (choiceBtn) {
      if (state.isTransitioning || state.isSubmitting) return;
      const group = choiceBtn.dataset.choice;
      const value = choiceBtn.dataset.value;

      if (group === 'need' && state.step === 1) {
        state.need = value;
        syncSelectedButtons();
        window.clearTimeout(advanceTimer);
        advanceTimer = window.setTimeout(
          () => goToStep(2, 'forward'),
          prefersReducedMotion() ? 0 : 180
        );
      } else if (group === 'size' && state.step === 2) {
        state.size = value;
        syncSelectedButtons();
        window.clearTimeout(advanceTimer);
        advanceTimer = window.setTimeout(
          () => goToStep(3, 'forward'),
          prefersReducedMotion() ? 0 : 180
        );
      }
      return;
    }

    const backBtn = event.target.closest('[data-back-to]');
    if (backBtn) {
      if (state.isTransitioning || state.isSubmitting) return;
      window.clearTimeout(advanceTimer);
      setError('');
      const targetStep = Number(backBtn.dataset.backTo);
      if (targetStep >= 1 && targetStep < state.step) {
        goToStep(targetStep, 'backward');
      }
    }
  });

  countrySelect.addEventListener('change', () => {
    state.countryCode = countrySelect.value;
    if (phoneError.textContent) {
      const check = validateWhatsAppNumber(state.countryCode, phoneInput.value);
      if (check.valid) setError('');
    }
  });

  phoneInput.addEventListener('input', () => {
    state.phone = phoneInput.value;
    if (phoneError.textContent) {
      const check = validateWhatsAppNumber(state.countryCode, phoneInput.value);
      if (check.valid) setError('');
    }
  });

  phoneForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (state.isSubmitting || state.isTransitioning || state.step !== 3) return;

    const result = validateWhatsAppNumber(countrySelect.value, phoneInput.value);
    if (!result.valid) {
      setError(result.error);
      phoneInput.focus({ preventScroll: true });
      return;
    }

    setError('');
    state.isSubmitting = true;
    submitBtn.disabled = true;

    const whatsappUrl = buildWhatsAppUrl({
      businessNumber,
      need: state.need,
      size: state.size,
      phoneNumber: result.formatted,
      pageUrl: window.location.href,
    });
    state.whatsappUrl = whatsappUrl;
    whatsappFallback.href = whatsappUrl;

    summaryEl.innerHTML = `
      <span><strong>Need:</strong> ${escapeHTML(state.need)}</span>
      <span><strong>Size:</strong> ${escapeHTML(state.size)}</span>
      <span><strong>WhatsApp:</strong> ${escapeHTML(result.formatted)}</span>
    `;

    try {
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    } catch (error) {
      console.warn('Could not open WhatsApp window automatically:', error);
    }

    goToStep(4, 'forward');
  });

  returnBtn.addEventListener('click', () => {
    if (typeof onReturnToPortfolio === 'function') {
      onReturnToPortfolio();
    } else {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
    window.setTimeout(resetForm, 500);
  });

  syncProgressUI(1);

  return {
    resetForm,
    getState: () => ({ ...state }),
  };
}
