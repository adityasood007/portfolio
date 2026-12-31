import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { portfolioData } from '../server/data/portfolioData.js';
import { createFaceTracker, renderTrackingTick } from './tracker.js';
import { createBlinkController, drawCharacterBlink } from './blink.js';
import { initLeadForm } from './components/leadForm.js';

gsap.registerPlugin(ScrollTrigger);

const { profile, projects, skills, timeline } = portfolioData;
let reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const STARTUP_ANIMATION_FRAME_COUNT = 121;
const STARTUP_ANIMATION_FPS = 60;
const STARTUP_ANIMATION_COVER_FRAME = 13;
const frameProgress = document.getElementById('preloader-progress');
const frameCount = document.getElementById('preloader-count');
const frameProgressTrack = frameProgress.parentElement;
const preloader = document.getElementById('preloader');
const preloadNote = document.querySelector('.preloader-note');
const preloaderName = document.getElementById('preloader-name');
const startupCanvas = document.getElementById('startup-animation');
const startupContext = startupCanvas.getContext('2d', { alpha: true });
const skipIntroButton = document.getElementById('skip-intro');
let entranceState = 'loading';
let preloadAssetsLoaded = 0;
let preloadAssetsTotal = 0;
const hero = document.getElementById('hero');
const heroCanvas = document.getElementById('hero-canvas');
const heroContext = heroCanvas.getContext('2d', { alpha: true });
const contactCanvas = document.getElementById('contact-canvas');
const contactContext = contactCanvas ? contactCanvas.getContext('2d', { alpha: true }) : null;
const heroStory = document.querySelector('.hero-story');
const customCursor = document.querySelector('.custom-cursor');
const cursorDot = document.querySelector('.cursor-dot');
const cursorRing = document.querySelector('.cursor-ring');
const themeToggle = document.getElementById('theme-toggle');
const themeToggleIcon = themeToggle.querySelector('.theme-toggle-icon');
const themeToggleLabel = themeToggle.querySelector('.theme-toggle-label');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

function setTheme(theme, persist = false) {
  const isLight = theme === 'light';
  const nextTheme = isLight ? 'light' : 'dark';
  const actionLabel = isLight ? 'Switch to dark mode' : 'Switch to light mode';

  document.documentElement.dataset.theme = nextTheme;
  themeToggle.setAttribute('aria-label', actionLabel);
  themeToggle.setAttribute('aria-pressed', String(isLight));
  themeToggle.title = actionLabel;
  themeToggleIcon.textContent = isLight ? '☾' : '☼';
  themeToggleLabel.textContent = isLight ? 'Dark' : 'Light';
  themeColorMeta.content = isLight ? '#C38935' : '#140A2B';
  if (persist) {
    try {
      localStorage.setItem('portfolio-theme', nextTheme);
    } catch (error) {
      console.warn('Theme preference could not be saved:', error);
    }
  }
  window.dispatchEvent(new CustomEvent('portfolio-theme-change', { detail: { theme: nextTheme } }));
}

setTheme(document.documentElement.dataset.theme);
themeToggle.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light', true);
});

function safeHref(url, fallback = '#') {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:'
      ? trimmed
      : fallback;
  } catch {
    return fallback;
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function projectPreview(project) {
  const projectId = project.slug || project.id;
  if (projectId === 'pulseboard') {
    return `
      <div class="ui-topline"><span>LIVE CLUSTERS</span><strong>99.9%</strong></div>
      <div class="ui-row"><span><i class="ui-status"></i>api-gateway</span><small>18 ms</small></div>
      <div class="ui-row"><span><i class="ui-status"></i>telemetry-ingest</span><small>24 ms</small></div>
      <div class="ui-row"><span><i class="ui-status"></i>event-stream</span><small>31 ms</small></div>
      <div class="ui-list-item"><span>Error budget</span><small>healthy</small></div>
      <div class="ui-progress"><span style="width: 86%"></span></div>
    `;
  }

  if (projectId === 'studyforge') {
    return `
      <div class="ui-topline"><span>DAILY MASTERY</span><strong>72%</strong></div>
      <div class="ui-list-item"><span>Distributed Systems</span><small>8 / 11</small></div>
      <div class="ui-progress"><span style="width: 72%"></span></div>
      <div class="ui-list-item"><span>Database Internals</span><small>5 / 8</small></div>
      <div class="ui-progress"><span style="width: 61%"></span></div>
      <div class="ui-list-item"><span>Next review</span><small>in 14 min</small></div>
    `;
  }

  if (projectId === 'chronos-kv') {
    return `
      <div class="ui-topline"><span>MEMTABLE / 09</span><strong>WAL</strong></div>
      <div class="kv-row"><span>user:041</span><strong>active</strong></div>
      <div class="kv-row"><span>session:12</span><strong>3.2 KB</strong></div>
      <div class="kv-row"><span>cache:hit</span><strong>0.98</strong></div>
      <div class="ui-list-item"><span>Compaction pass</span><small>stable</small></div>
      <div class="ui-progress"><span style="width: 64%"></span></div>
    `;
  }

  if (project.image) {
    return `<img src="${escapeHTML(safeHref(project.image, ''))}" alt="${escapeHTML(project.title)}" style="width:100%;height:100%;object-fit:cover;border-radius:10px" loading="lazy" />`;
  }

  const metrics = Array.isArray(project.metrics) ? project.metrics.slice(0, 3) : [];
  if (metrics.length > 0) {
    return `
      <div class="ui-topline"><span>${escapeHTML(project.category || 'PROJECT')}</span><strong>${escapeHTML(project.year || '')}</strong></div>
      ${metrics.map((m) => `<div class="kv-row"><span>${escapeHTML(m.label)}</span><strong>${escapeHTML(m.value)}</strong></div>`).join('')}
      <div class="ui-progress"><span style="width: 78%"></span></div>
    `;
  }

  const highlights = Array.isArray(project.architecture) ? project.architecture.slice(0, 3) : [];
  return `
    <div class="ui-topline"><span>${escapeHTML(project.category || 'PROJECT')}</span><strong>${escapeHTML(project.year || '')}</strong></div>
    ${highlights.map((h) => `<div class="ui-list-item"><span>${escapeHTML(h)}</span></div>`).join('') || `<div class="ui-list-item"><span>${escapeHTML(project.subtitle || project.title)}</span></div>`}
    <div class="ui-progress"><span style="width: 70%"></span></div>
  `;
}

function renderPortfolioContent(data) {
  const activeProfile = data?.profile || profile;
  const activeProjects = Array.isArray(data?.projects) ? data.projects : projects;
  const activeSkills = Array.isArray(data?.skills) ? data.skills : skills;
  const activeTimeline = Array.isArray(data?.timeline) ? data.timeline : timeline;
  const activeEducation = Array.isArray(data?.education)
    ? data.education
    : activeTimeline.filter((item) => item.type === 'Education');
  const activeExperience = Array.isArray(data?.experience)
    ? data.experience
    : activeTimeline.filter((item) => item.type === 'Experience');

  document.getElementById('hero-name').textContent = activeProfile.name || profile.name;
  if (preloaderName) preloaderName.textContent = activeProfile.name || profile.name;
  document.getElementById('hero-bio').textContent =
    activeProfile.heroBio
    || 'I build fast, reliable full-stack products and expressive interfaces with thoughtful motion.';

  const contactEmailEl = document.getElementById('contact-email');
  if (contactEmailEl && activeProfile.email) {
    contactEmailEl.textContent = activeProfile.email;
    contactEmailEl.href = `mailto:${activeProfile.email}`;
  }
  const footerNameEl = document.getElementById('footer-signature-name');
  if (footerNameEl && activeProfile.name) {
    const upper = activeProfile.name.toUpperCase();
    footerNameEl.textContent = upper;
    footerNameEl.setAttribute('aria-label', upper);
  }
  document.getElementById('year').textContent = new Date().getFullYear();

  const publishedProjects = activeProjects.filter((project) => project.published !== false);
  const featuredList = publishedProjects.filter((project) => project.featured);
  const displayProjects = (featuredList.length > 0 ? featuredList : publishedProjects).slice(0, 6);
  const totalCount = String(displayProjects.length).padStart(2, '0');

  document.getElementById('work-track').innerHTML = displayProjects
    .map((project, index) => {
      const firstSentence = (project.summary || '').split('.')[0];
      const summaryText = firstSentence ? `${firstSentence}.` : project.subtitle || '';
      const repoHref = project.repoUrl ? safeHref(project.repoUrl, '') : '';
      const liveHref = project.liveUrl ? safeHref(project.liveUrl, '') : '';
      return `
        <article class="project-card">
          <div class="project-copy">
            <div>
              <div class="project-meta">
                <span>${escapeHTML(project.category)}</span>
                <span>${escapeHTML(project.year)}</span>
              </div>
              <h3 class="project-title">${escapeHTML(project.title)}</h3>
              <p class="project-description">${escapeHTML(summaryText)}</p>
              <div class="project-stack">
                ${(project.stack || []).slice(0, 4).map((item) => `<span>${escapeHTML(item)}</span>`).join('')}
              </div>
            </div>
            <div>
              <div class="project-links">
                ${repoHref ? `<a href="${escapeHTML(repoHref)}" target="_blank" rel="noreferrer">Source ↗</a>` : ''}
                ${liveHref ? `<a href="${escapeHTML(liveHref)}" target="_blank" rel="noreferrer">Live project ↗</a>` : ''}
              </div>
              <div class="project-meta"><span>Role · ${escapeHTML(project.category)}</span><span>${String(index + 1).padStart(2, '0')} / ${totalCount}</span></div>
            </div>
          </div>
          <div class="project-ui" aria-label="${escapeHTML(project.title)} interface preview">
            ${projectPreview(project)}
          </div>
        </article>
      `;
    })
    .join('');

  document.getElementById('skills-rails').innerHTML = activeSkills
    .filter((skill) => skill.published !== false)
    .map((skill, index) => {
      const names = (skill.items || []).slice(0, 3).map((item) => item.name).join(' · ');
      return `
        <div class="skill-rail" data-direction="${index % 2 === 0 ? 'forward' : 'reverse'}">
          ${escapeHTML(skill.domain)}<span>${escapeHTML(names)}</span>
        </div>
      `;
    })
    .join('');

  document.getElementById('timeline-rows').innerHTML = activeEducation
    .filter((item) => item.published !== false)
    .map((item) => `
      <article class="timeline-row">
        <span class="timeline-period">${escapeHTML(item.period)}</span>
        <div class="timeline-marker-col" aria-hidden="true">
          <span class="timeline-marker"></span>
        </div>
        <div class="timeline-card">
          <h3 class="timeline-title">${escapeHTML(item.title)}</h3>
          <p class="timeline-organization">${escapeHTML(item.organization)}</p>
          <div class="timeline-meta">
            ${item.location ? `<span class="timeline-location">Location: ${escapeHTML(item.location)}</span>` : ''}
            ${item.detail ? `<span class="timeline-detail">${escapeHTML(item.detail)}</span>` : ''}
          </div>
        </div>
      </article>
    `)
    .join('');

  const publishedExp = activeExperience.filter((item) => item.published !== false);
  const existingExpSection = document.getElementById('experience-dynamic');
  if (publishedExp.length > 0) {
    const educationSection = document.getElementById('education');
    const expSection = existingExpSection || document.createElement('section');
    expSection.id = 'experience-dynamic';
    expSection.className = 'experience-section';
    expSection.setAttribute('data-surface', 'dark');
    expSection.setAttribute('aria-labelledby', 'experience-dynamic-title');
    expSection.innerHTML = `
      <div class="section-topline section-topline-dark">
        <span>Experience</span>
        <span>Career journey</span>
      </div>
      <div class="experience-header">
        <p class="section-kicker">Professional experience</p>
        <h2 id="experience-dynamic-title">Where I’ve built.</h2>
      </div>
      <div class="timeline">
        <span class="timeline-track" aria-hidden="true"></span>
        <div class="timeline-rows">
          ${publishedExp.map((item) => `
            <article class="timeline-row">
              <span class="timeline-period">${escapeHTML(item.period)}</span>
              <div class="timeline-marker-col" aria-hidden="true">
                <span class="timeline-marker"></span>
              </div>
              <div class="timeline-card">
                <h3 class="timeline-title">${escapeHTML(item.role || item.title)}</h3>
                <p class="timeline-organization">${escapeHTML(item.company || item.organization)}</p>
                <div class="timeline-meta">
                  ${item.location ? `<span class="timeline-location">Location: ${escapeHTML(item.location)}</span>` : ''}
                  ${item.summary ? `<span class="timeline-detail">${escapeHTML(item.summary)}</span>` : ''}
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    `;
    if (!existingExpSection && educationSection?.parentElement) {
      educationSection.parentElement.insertBefore(expSection, educationSection);
    }
  } else if (existingExpSection) {
    existingExpSection.remove();
  }

  const contactLinksEl = document.getElementById('contact-links');
  if (contactLinksEl) {
    contactLinksEl.innerHTML = [
      ['GitHub', activeProfile.github],
      ['LinkedIn', activeProfile.linkedin],
    ]
      .filter(([, url]) => Boolean(safeHref(url, '')))
      .map(([label, url]) => `<a href="${escapeHTML(safeHref(url))}" target="_blank" rel="noreferrer">${label} ↗</a>`)
      .join('');
  }
}

async function fetchLivePortfolio(timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch('/api/portfolio', { signal: controller.signal });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || !data.profile || !Array.isArray(data.projects)) return null;
    return data;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function recordSessionVisit() {
  try {
    if (sessionStorage.getItem('portfolio-visited') === '1') return;
    sessionStorage.setItem('portfolio-visited', '1');
  } catch {
    return;
  }
  fetch('/api/visit', { method: 'POST', keepalive: true }).catch(() => {});
}

renderPortfolioContent({ profile, projects, skills, timeline });

function updatePreloadProgress() {
  const percent = preloadAssetsTotal
    ? Math.min(100, Math.floor((preloadAssetsLoaded / preloadAssetsTotal) * 100))
    : 0;
  frameCount.textContent = `${percent}%`;
  frameProgress.style.width = `${percent}%`;
  frameProgressTrack.setAttribute('aria-valuenow', String(percent));
  frameProgressTrack.setAttribute('aria-valuetext', `${percent}% loaded`);
}

function markPreloadAsset() {
  preloadAssetsLoaded += 1;
  updatePreloadProgress();
}

function transitionEntranceState(nextState) {
  const transitions = {
    loading: ['intro', 'ready'],
    intro: ['ready'],
    ready: [],
  };

  if (!transitions[entranceState].includes(nextState)) {
    throw new Error(`Invalid entrance state transition: ${entranceState} → ${nextState}`);
  }

  entranceState = nextState;
  preloader.dataset.state = nextState;
  preloader.classList.toggle('is-intro', nextState === 'intro');

  if (nextState === 'intro') {
    document.body.classList.add('is-intro-active');
  }

  if (nextState === 'ready') {
    skipIntroButton.hidden = true;
    document.body.classList.remove('is-loading', 'is-intro-active');
    preloader.classList.add('is-done');
  }
}

const IS_MOBILE_DEVICE =
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
  || window.matchMedia('(max-width: 900px) and (pointer: coarse)').matches;
const MOBILE_STARTUP_MAX_WIDTH = IS_MOBILE_DEVICE ? 480 : 0;
const MOBILE_LRU_CACHE_SIZE = 24;
const MOBILE_LRU_MAX_IN_FLIGHT = 4;
const MOBILE_DECODE_WORKERS = IS_MOBILE_DEVICE ? 4 : 12;

async function decodeBitmap(blob, maxWidth = 0) {
  if (!maxWidth) {
    const bitmap = await createImageBitmap(blob);
    if (bitmap.width === 0 || bitmap.height === 0) {
      bitmap.close();
      throw new Error('Decoded image has no dimensions.');
    }
    return bitmap;
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(blob, { resizeWidth: maxWidth, resizeQuality: 'high' });
  } catch {
    bitmap = await createImageBitmap(blob);
  }
  if (bitmap.width === 0 || bitmap.height === 0) {
    bitmap.close();
    throw new Error('Decoded image has no dimensions.');
  }

  // Fallback downscale for iOS Safari versions that ignore resizeWidth on createImageBitmap.
  if (bitmap.width > maxWidth) {
    const targetWidth = maxWidth;
    const targetHeight = Math.max(1, Math.round((bitmap.height * maxWidth) / bitmap.width));
    const scratch = document.createElement('canvas');
    scratch.width = targetWidth;
    scratch.height = targetHeight;
    const ctx = scratch.getContext('2d', { alpha: false });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();
    const resized = await createImageBitmap(scratch);
    scratch.width = 0;
    scratch.height = 0;
    return resized;
  }

  return bitmap;
}

async function loadBitmap(path, maxWidth = 0) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Could not load image ${path}: ${response.status}`);
  }
  return decodeBitmap(await response.blob(), maxWidth);
}

const INITIAL_PRIORITY_FRAMES = 24;
const BACKGROUND_STREAM_WORKERS = IS_MOBILE_DEVICE ? 2 : 4;

function partitionPriorityFrames(frames, count = INITIAL_PRIORITY_FRAMES) {
  if (frames.length <= count) {
    return { priority: [...frames], remaining: [] };
  }
  const priorityIndices = new Set([0]);
  const step = frames.length / count;
  for (let i = 0; i < count; i += 1) {
    priorityIndices.add(Math.min(frames.length - 1, Math.floor(i * step)));
  }
  const priority = [];
  const remaining = [];
  frames.forEach((frame, idx) => {
    if (priorityIndices.has(idx)) priority.push(frame);
    else remaining.push(frame);
  });
  return { priority, remaining };
}

function getNearestLoadedBitmap(set, targetFrame) {
  const exact = set.frameBitmaps.get(targetFrame.file);
  if (exact) return { bitmap: exact, frame: targetFrame };
  if (!targetFrame || typeof targetFrame.angle !== 'number') {
    return { bitmap: set.centerBitmap, frame: set.centerFrame };
  }
  let bestFrame = set.centerFrame;
  let bestBitmap = set.centerBitmap;
  let bestDelta = Infinity;
  for (let i = 0; i < set.frames.length; i += 1) {
    const candidate = set.frames[i];
    const bitmap = set.frameBitmaps.get(candidate.file);
    if (!bitmap || typeof candidate.angle !== 'number') continue;
    const raw = Math.abs(candidate.angle - targetFrame.angle) % 360;
    const delta = Math.min(raw, 360 - raw);
    if (delta < bestDelta) {
      bestDelta = delta;
      bestFrame = candidate;
      bestBitmap = bitmap;
    }
  }
  return { bitmap: bestBitmap, frame: bestFrame };
}

async function preloadFrames(frames, resolvePath, onProgress, targetMap = new Map(), workerLimit = MOBILE_DECODE_WORKERS, isCancelled = null) {
  let nextIndex = 0;
  let finished = 0;
  const workerCount = Math.min(workerLimit, frames.length);

  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < frames.length) {
      if (isCancelled && isCancelled()) return;
      const currentIndex = nextIndex++;
      const frame = frames[currentIndex];
      if (targetMap.has(frame.file)) continue;
      const bitmap = await loadBitmap(resolvePath(frame.file), 0);
      if (isCancelled && isCancelled()) {
        bitmap.close();
        return;
      }
      targetMap.set(frame.file, bitmap);
      finished += 1;
      if (onProgress) onProgress(finished, frames.length);
    }
  });

  const results = await Promise.allSettled(workers);
  const failedWorker = results.find((result) => result.status === 'rejected');
  if (failedWorker) {
    throw failedWorker.reason;
  }
  return targetMap;
}

async function preloadFrameBlobs(frames, resolvePath, onProgress, targetMap = new Map(), workerLimit = MOBILE_DECODE_WORKERS, isCancelled = null) {
  let nextIndex = 0;
  let finished = 0;
  const workerCount = Math.min(workerLimit, frames.length);

  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < frames.length) {
      if (isCancelled && isCancelled()) return;
      const currentIndex = nextIndex++;
      const frame = frames[currentIndex];
      if (targetMap.has(frame.file)) continue;
      const path = resolvePath(frame.file);
      const response = await fetch(path);
      if (!response.ok) {
        throw new Error(`Could not load image ${path}: ${response.status}`);
      }
      const blob = await response.blob();
      if (isCancelled && isCancelled()) return;
      targetMap.set(frame.file, blob);
      finished += 1;
      if (onProgress) onProgress(finished, frames.length);
    }
  });

  const results = await Promise.allSettled(workers);
  const failedWorker = results.find((result) => result.status === 'rejected');
  if (failedWorker) {
    throw failedWorker.reason;
  }
  return targetMap;
}

function createMobileFrameCache(
  blobs,
  centerBitmap,
  centerFrame,
  maxEntries = MOBILE_LRU_CACHE_SIZE,
  maxInFlight = MOBILE_LRU_MAX_IN_FLIGHT
) {
  const cache = new Map();
  const inFlight = new Set();
  const lastDrawnBySlot = new Map();
  const centerEntry = { bitmap: centerBitmap, frame: centerFrame };
  let disposed = false;

  function isProtected(entry) {
    for (const active of lastDrawnBySlot.values()) {
      if (active === entry) return true;
    }
    return false;
  }

  function evictIfNeeded() {
    if (cache.size <= maxEntries) return;
    for (const [key, entry] of cache) {
      if (cache.size <= maxEntries) break;
      if (isProtected(entry)) continue;
      cache.delete(key);
      entry.bitmap.close();
    }
  }

  function get(frame, slot = 'hero') {
    if (disposed || !frame) return null;
    const key = frame.file;
    if (cache.has(key)) {
      const entry = cache.get(key);
      cache.delete(key);
      cache.set(key, entry);
      lastDrawnBySlot.set(slot, entry);
      return entry;
    }

    if (!inFlight.has(key) && inFlight.size < maxInFlight && blobs.has(key)) {
      const blob = blobs.get(key);
      inFlight.add(key);
      decodeBitmap(blob, 0)
        .then((bitmap) => {
          inFlight.delete(key);
          if (disposed || cache.has(key)) {
            bitmap.close();
            return;
          }
          cache.set(key, { bitmap, frame });
          evictIfNeeded();
        })
        .catch(() => {
          inFlight.delete(key);
        });
    }

    return lastDrawnBySlot.get(slot) || centerEntry;
  }

  function close({ keepCenter = false } = {}) {
    disposed = true;
    cache.forEach((entry) => entry.bitmap.close());
    cache.clear();
    inFlight.clear();
    lastDrawnBySlot.clear();
    blobs.clear();
    if (!keepCenter) centerBitmap?.close();
  }

  return { get, close };
}

function startupFramePath(index) {
  const frameName = String(index).padStart(4, '0');
  return `/startup-animation/frame-${frameName}.webp`;
}

async function preloadStartupSequence() {
  const frameBitmaps = Array(STARTUP_ANIMATION_FRAME_COUNT);
  let nextIndex = 0;
  const workerCount = Math.min(IS_MOBILE_DEVICE ? 4 : 8, STARTUP_ANIMATION_FRAME_COUNT);

  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < STARTUP_ANIMATION_FRAME_COUNT) {
      const index = nextIndex++;
      frameBitmaps[index] = await loadBitmap(startupFramePath(index), MOBILE_STARTUP_MAX_WIDTH);
      markPreloadAsset();
    }
  });

  const results = await Promise.allSettled(workers);
  const failedWorker = results.find((result) => result.status === 'rejected');
  if (failedWorker) {
    frameBitmaps.forEach((bitmap) => bitmap?.close());
    throw failedWorker.reason;
  }

  return { frameBitmaps };
}

let startupCanvasCssWidth = 0;
let startupCanvasCssHeight = 0;
let startupCanvasPixelRatio = 1;

function drawStartupFrame(frameBitmap) {
  const width = Math.max(1, startupCanvas.clientWidth || window.innerWidth);
  const height = Math.max(1, startupCanvas.clientHeight || window.innerHeight);
  const pixelRatio = width < 960 ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  if (
    width !== startupCanvasCssWidth
    || height !== startupCanvasCssHeight
    || pixelRatio !== startupCanvasPixelRatio
  ) {
    startupCanvasCssWidth = width;
    startupCanvasCssHeight = height;
    startupCanvasPixelRatio = pixelRatio;
    startupCanvas.width = Math.round(width * pixelRatio);
    startupCanvas.height = Math.round(height * pixelRatio);
    startupContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    startupContext.imageSmoothingEnabled = true;
    startupContext.imageSmoothingQuality = 'medium';
  }

  startupContext.clearRect(0, 0, width, height);

  const stageScale = Math.max(width / frameBitmap.width, height / frameBitmap.height);
  const stageWidth = frameBitmap.width * stageScale;
  const stageHeight = frameBitmap.height * stageScale;
  const stageX = (width - stageWidth) / 2;
  const stageY = (height - stageHeight) / 2;
  startupContext.drawImage(frameBitmap, stageX, stageY, stageWidth, stageHeight);
}

function releaseStartupAssets(assets) {
  assets.frameBitmaps.forEach((bitmap) => bitmap?.close());
  assets.frameBitmaps.length = 0;
}

function updateStartupBrandText(elapsedMs) {
  if (!preloaderName) return;
  const frameProgress = (elapsedMs * STARTUP_ANIMATION_FPS) / 1000;

  let opacity = 0;
  let scale = 1;
  let blur = 0;

  if (frameProgress < 14) {
    opacity = 0;
  } else if (frameProgress < 24) {
    const t = Math.min(1, (frameProgress - 14) / 10);
    const eased = 1 - (1 - t) ** 3;
    opacity = Math.min(1, (frameProgress - 14) / 6);
    scale = 1.85 - 0.85 * eased;
    blur = (1 - eased) * 5;
  } else if (frameProgress <= 90) {
    const holdT = (frameProgress - 24) / (90 - 24);
    opacity = 1;
    scale = 1 + 0.03 * holdT;
    blur = 0;
  } else if (frameProgress < 96) {
    const t = Math.min(1, (frameProgress - 90) / 6);
    const eased = t * t;
    opacity = 1 - t;
    scale = 1.03 + 0.72 * eased;
    blur = eased * 5;
  } else {
    opacity = 0;
  }

  preloaderName.style.opacity = opacity.toFixed(3);
  preloaderName.style.transform = `scale(${scale.toFixed(4)})`;
  preloaderName.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
}

function playStartupAnimation(assets, onCover) {
  if (!assets || entranceState !== 'loading') return Promise.resolve();

  transitionEntranceState('intro');
  skipIntroButton.hidden = false;
  updateStartupBrandText(0);

  return new Promise((resolve) => {
    let startedAt = null;
    let lastFrame = -1;
    let releasedThrough = -1;
    let animationFrame = 0;
    let finished = false;
    let covered = false;
    let needsRedraw = false;

    function triggerCover() {
      if (covered) return;
      covered = true;
      if (onCover) onCover();
    }

    function finish(completedNaturally = false) {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(animationFrame);
      skipIntroButton.removeEventListener('click', handleSkip);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
      skipIntroButton.hidden = true;
      triggerCover();
      if (completedNaturally) {
        if (preloaderName) preloaderName.style.opacity = '0';
        startupContext.save();
        startupContext.setTransform(1, 0, 0, 1, 0, 0);
        startupContext.clearRect(0, 0, startupCanvas.width, startupCanvas.height);
        startupContext.restore();
      }
      releaseStartupAssets(assets);
      resolve();
    }

    function handleSkip() {
      finish(false);
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') finish(false);
    }

    function handleResize() {
      needsRedraw = true;
    }

    function tick(time) {
      if (finished) return;
      if (startedAt === null) startedAt = time;
      const elapsed = time - startedAt;
      const frameIndex = Math.min(
        STARTUP_ANIMATION_FRAME_COUNT - 1,
        Math.floor((elapsed * STARTUP_ANIMATION_FPS) / 1000)
      );

      updateStartupBrandText(elapsed);

      const bitmap = assets.frameBitmaps[frameIndex];
      if (bitmap && (frameIndex !== lastFrame || needsRedraw)) {
        drawStartupFrame(bitmap);
        lastFrame = frameIndex;
        needsRedraw = false;
        if (frameIndex >= STARTUP_ANIMATION_COVER_FRAME) {
          triggerCover();
        }
        while (releasedThrough + 1 < frameIndex) {
          releasedThrough += 1;
          assets.frameBitmaps[releasedThrough]?.close();
          assets.frameBitmaps[releasedThrough] = null;
        }
      }

      if (elapsed >= (STARTUP_ANIMATION_FRAME_COUNT / STARTUP_ANIMATION_FPS) * 1000) {
        finish(true);
        return;
      }
      animationFrame = window.requestAnimationFrame(tick);
    }

    skipIntroButton.addEventListener('click', handleSkip);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize, { passive: true });
    animationFrame = window.requestAnimationFrame(tick);
  });
}

function resizeCanvas(canvas, context) {
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const targetWidth = Math.round(width * pixelRatio);
  const targetHeight = Math.round(height * pixelRatio);

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  return { width, height };
}

let heroDissolveMask = null;

function drawDissolveEllipse(ctx, cx, cy, rx, ry, innerStop) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const grad = ctx.createRadialGradient(0, 0, innerStop, 0, 0, 1);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.48)');
  grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function getHeroDissolveMask() {
  if (heroDissolveMask) return heroDissolveMask;
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = 1280;
  maskCanvas.height = 720;
  const maskCtx = maskCanvas.getContext('2d');
  drawDissolveEllipse(maskCtx, 640, 265, 290, 275, 0.86);
  drawDissolveEllipse(maskCtx, 640, 720, 510, 375, 0.78);
  heroDissolveMask = maskCanvas;
  return heroDissolveMask;
}

function drawHeroFrame(canvas, context, bitmap, frame, blinkProgress = 0) {
  const { width, height } = resizeCanvas(canvas, context);
  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const drawWidth = bitmap.width * scale;
  const drawHeight = bitmap.height * scale;
  const x = (width - drawWidth) / 2;
  const y = (height - drawHeight) / 2;
  context.clearRect(0, 0, width, height);
  context.drawImage(bitmap, x, y, drawWidth, drawHeight);
  if (blinkProgress > 0.005) {
    drawCharacterBlink(context, bitmap, blinkProgress, { mode: 'hero', x, y, scale });
  }
  context.save();
  context.globalCompositeOperation = 'destination-in';
  context.drawImage(getHeroDissolveMask(), x, y, drawWidth, drawHeight);
  context.restore();
}

function drawContactFrame(canvas, context, bitmap, frame, blinkProgress = 0) {
  const { width, height } = resizeCanvas(canvas, context);
  const [faceX, faceY, faceWidth, faceHeight] = frame.faceBox;
  const minCrop = 320 * (bitmap.width / 1280);
  const cropSize = Math.min(bitmap.width, bitmap.height, Math.max(minCrop, faceWidth * 2.05));
  const sourceX = Math.max(0, Math.min(bitmap.width - cropSize, faceX + faceWidth / 2 - cropSize / 2));
  const sourceY = Math.max(0, Math.min(bitmap.height - cropSize, faceY + faceHeight / 2 - cropSize / 2));
  context.clearRect(0, 0, width, height);
  context.drawImage(bitmap, sourceX, sourceY, cropSize, cropSize, 0, 0, width, height);
  if (blinkProgress > 0.005) {
    drawCharacterBlink(context, bitmap, blinkProgress, {
      mode: 'contact',
      width,
      sourceX,
      sourceY,
      cropSize,
    });
  }
}

function getHeroFaceGeometry(canvas, bitmap, frame) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const x = (width - bitmap.width * scale) / 2;
  const y = (height - bitmap.height * scale) / 2;
  const [faceX, faceY, faceWidth, faceHeight] = frame.faceBox;
  return {
    center: {
      x: x + frame.faceCenter[0] * scale,
      y: y + frame.faceCenter[1] * scale,
    },
    bounds: {
      left: x + faceX * scale,
      top: y + faceY * scale,
      right: x + (faceX + faceWidth) * scale,
      bottom: y + (faceY + faceHeight) * scale,
    },
  };
}

function getContactFaceGeometry(canvas, bitmap, frame) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const [faceX, faceY, faceWidth, faceHeight] = frame.faceBox;
  const minCrop = 320 * (bitmap.width / 1280);
  const cropSize = Math.min(bitmap.width, bitmap.height, Math.max(minCrop, faceWidth * 2.05));
  const sourceX = Math.max(0, Math.min(bitmap.width - cropSize, faceX + faceWidth / 2 - cropSize / 2));
  const sourceY = Math.max(0, Math.min(bitmap.height - cropSize, faceY + faceHeight / 2 - cropSize / 2));
  const scaleX = width / cropSize;
  const scaleY = height / cropSize;
  return {
    center: {
      x: (faceX + faceWidth / 2 - sourceX) * scaleX,
      y: (faceY + faceHeight / 2 - sourceY) * scaleY,
    },
    bounds: {
      left: (faceX - sourceX) * scaleX,
      top: (faceY - sourceY) * scaleY,
      right: (faceX + faceWidth - sourceX) * scaleX,
      bottom: (faceY + faceHeight - sourceY) * scaleY,
    },
  };
}

function pointerAngle(event, canvas, faceGeometry) {
  const bounds = canvas.getBoundingClientRect();
  const x = event.clientX - bounds.left;
  const y = event.clientY - bounds.top;
  const dx = x - faceGeometry.center.x;
  const dy = y - faceGeometry.center.y;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const radius = Math.hypot(dx, dy);
  const onFace =
    x >= faceGeometry.bounds.left &&
    x <= faceGeometry.bounds.right &&
    y >= faceGeometry.bounds.top &&
    y <= faceGeometry.bounds.bottom;
  return {
    angle: ((angle % 360) + 360) % 360,
    centered: onFace || radius < Math.min(bounds.width, bounds.height) * 0.12,
  };
}

function setCustomCursor() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches || reduceMotion) return;
  document.body.classList.add('has-custom-cursor');
  gsap.set([cursorDot, cursorRing], { x: -30, y: -30 });
  const dotX = gsap.quickTo(cursorDot, 'x', { duration: 0.1, ease: 'power3.out' });
  const dotY = gsap.quickTo(cursorDot, 'y', { duration: 0.1, ease: 'power3.out' });
  const ringX = gsap.quickTo(cursorRing, 'x', { duration: 0.28, ease: 'power3.out' });
  const ringY = gsap.quickTo(cursorRing, 'y', { duration: 0.28, ease: 'power3.out' });

  window.addEventListener('pointermove', (event) => {
    dotX(event.clientX);
    dotY(event.clientY);
    ringX(event.clientX);
    ringY(event.clientY);
  });
  document.addEventListener('pointerover', (event) => {
    if (event.target.closest('a, button, [data-cursor-hover]')) {
      cursorRing.classList.add('is-hovered');
    }
  });
  document.addEventListener('pointerout', (event) => {
    if (event.target.closest('a, button, [data-cursor-hover]')) {
      cursorRing.classList.remove('is-hovered');
    }
  });
}

function initResumeAuth() {
  const resumeLink = document.getElementById('resume-link');
  const dialog = document.getElementById('resume-auth-dialog');
  const form = document.getElementById('resume-auth-form');
  const title = document.getElementById('resume-auth-title');
  const description = document.getElementById('resume-auth-description');
  const feedback = document.getElementById('resume-auth-feedback');
  const submitButton = document.getElementById('resume-auth-submit');
  const nameField = document.getElementById('auth-name-field');
  const companyField = document.getElementById('auth-company-field');
  const nameInput = document.getElementById('auth-name');
  const emailInput = document.getElementById('auth-email');
  const passwordInput = document.getElementById('auth-password');
  const modeButtons = [...dialog.querySelectorAll('[data-auth-mode]')];
  let mode = 'login';
  let busy = false;

  function setFeedback(message = '', isError = false) {
    feedback.textContent = message;
    feedback.hidden = !message;
    feedback.classList.toggle('is-error', isError);
  }

  function setMode(nextMode) {
    mode = nextMode;
    const registering = mode === 'register';
    nameField.hidden = !registering;
    companyField.hidden = !registering;
    nameInput.required = registering;
    passwordInput.autocomplete = registering ? 'new-password' : 'current-password';
    title.textContent = registering ? 'Create resume access' : 'Log in to continue';
    description.textContent = registering
      ? 'Create an account to access the protected resume.'
      : 'Sign in or create an account to access the resume.';
    submitButton.textContent = registering ? 'Create account and download' : 'Log in and download';
    modeButtons.forEach((button) => {
      const active = button.dataset.authMode === mode;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    setFeedback();
  }

  function setBusy(isBusy) {
    busy = isBusy;
    submitButton.disabled = isBusy;
    modeButtons.forEach((button) => { button.disabled = isBusy; });
  }

  function openDialog(message = '', isError = false) {
    if (!dialog.open) dialog.showModal();
    setFeedback(message, isError);
    emailInput.focus({ preventScroll: true });
  }

  async function readAuthResponse(response) {
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`The authentication service returned an invalid response (${response.status}).`);
    }
    if (response.status === 503) {
      throw new Error('Resume authentication is temporarily unavailable. Please try again later.');
    }
    if (!response.ok) {
      throw new Error(payload.error || `Authentication failed (${response.status}).`);
    }
    return payload;
  }

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      setMode(button.dataset.authMode);
    });
  });

  dialog.querySelector('[data-auth-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    setFeedback();
    resumeLink.focus({ preventScroll: true });
  });

  resumeLink.addEventListener('click', async (event) => {
    event.preventDefault();
    if (busy) return;
    setMode('login');
    openDialog('Checking resume access…');
    setBusy(true);

    try {
      const response = await fetch('/api/auth/me', {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
      });
      if (response.status === 401) {
        setFeedback('Please log in or create an account to download the resume.');
        return;
      }
      await readAuthResponse(response);
      dialog.close();
      window.location.assign(resumeLink.href);
    } catch (error) {
      setFeedback(error.message || 'Could not verify resume access. Please try again.', true);
    } finally {
      setBusy(false);
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFeedback('Verifying your account…');

    const formData = new FormData(form);
    const credentials = {
      email: formData.get('email'),
      password: formData.get('password'),
    };
    const body = mode === 'register'
      ? {
        ...credentials,
        name: formData.get('name'),
        company: formData.get('company'),
      }
      : credentials;

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        credentials: 'same-origin',
        body: JSON.stringify(body),
      });
      await readAuthResponse(response);
      setFeedback('Access verified. Starting your download…');
      window.location.assign(resumeLink.href);
    } catch (error) {
      setFeedback(error.message || 'Authentication failed. Please try again.', true);
    } finally {
      setBusy(false);
    }
  });

  setMode(mode);
}

function initAnimations() {
  if (reduceMotion) {
    gsap.set('.statement-word', { opacity: 1 });
    gsap.set('.timeline-row', { opacity: 1, y: 0 });
    gsap.set('.timeline-progress', { height: '100%' });
    if (document.querySelector('.contact-portrait-wrap')) {
      gsap.set('.contact-portrait-wrap', { opacity: 1, scale: 1, y: 0 });
    }
    gsap.set('.footer-signature-tagline, .footer-signature-box, .footer-signature-name', {
      opacity: 1,
      y: 0,
      scaleX: 1,
      scaleY: 1,
    });
    gsap.set('.skill-rail', { x: 0 });
    gsap.set('#work-track', { x: 0 });
    return;
  }

  const heroStory = document.querySelector('.hero-story');
  const heroName = document.getElementById('hero-name');
  const menuMark = document.querySelector('.menu-mark');
  const fadingHeroCopy = [
    document.querySelector('.hero-coordinate'),
    document.querySelector('.hero-eyebrow'),
    document.querySelector('.hero-bio'),
    document.querySelector('.hero-actions'),
  ];
  let nameHandoffGeometry;

  function measureNameHandoff() {
    const originalTransform = heroName.style.transform;
    let sourceRect;
    let sourceTextRect;
    heroName.style.transform = 'none';
    try {
      sourceRect = heroName.getBoundingClientRect();
      const textRange = document.createRange();
      textRange.selectNodeContents(heroName);
      sourceTextRect = textRange.getBoundingClientRect();
    } finally {
      heroName.style.transform = originalTransform;
    }

    const targetRect = menuMark.getBoundingClientRect();
    const scale = Math.min(
      targetRect.width / sourceTextRect.width,
      targetRect.height / sourceTextRect.height
    );
    nameHandoffGeometry = {
      x: targetRect.left - sourceRect.left - (sourceTextRect.left - sourceRect.left) * scale,
      y: targetRect.top - sourceRect.top - (sourceTextRect.top - sourceRect.top) * scale,
      scale,
    };
  }

  gsap.set(heroName, { transformOrigin: 'left top' });
  measureNameHandoff();

  const nameHandoff = gsap.timeline({
    scrollTrigger: {
      trigger: heroStory,
      start: 'top top',
      end: () => `+=${Math.round(window.innerHeight * 0.62)}`,
      scrub: 0.6,
      invalidateOnRefresh: true,
      onRefreshInit: measureNameHandoff,
    },
  });
  nameHandoff.to(heroName, {
    x: () => nameHandoffGeometry.x,
    y: () => nameHandoffGeometry.y,
    scale: () => nameHandoffGeometry.scale,
    duration: 1,
    ease: 'none',
  }, 0);
  nameHandoff.to(fadingHeroCopy, { autoAlpha: 0, duration: 0.22, ease: 'none' }, 0);
  nameHandoff.to(heroName, { opacity: 0, duration: 0.24, ease: 'none' }, 0.62);

  gsap.to('.statement-word', {
    opacity: 1,
    stagger: 0.1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.hero-story',
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
    },
  });

  gsap.utils.toArray('.skill-rail').forEach((rail, index) => {
    const direction = rail.dataset.direction === 'forward' ? -1 : 1;
    gsap.fromTo(
      rail,
      { x: direction * window.innerWidth * 0.12 },
      {
        x: direction * -window.innerWidth * 0.12,
        ease: 'none',
        scrollTrigger: {
          trigger: '.skills-section',
          start: 'top 92%',
          end: 'bottom top',
          scrub: 1,
        },
      }
    );
  });

  const workSection = document.querySelector('.work-section');
  const workStage = document.querySelector('.work-stage');
  const workTrack = document.getElementById('work-track');
  const workProgress = document.getElementById('work-progress');
  gsap.to(workTrack, {
    x: () => -(workTrack.scrollWidth - window.innerWidth),
    ease: 'none',
    scrollTrigger: {
      trigger: workSection,
      start: 'top top',
      end: () => `+=${Math.max(1, workTrack.scrollWidth - window.innerWidth)}`,
      pin: workStage,
      scrub: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        workProgress.style.width = `${self.progress * 100}%`;
      },
    },
  });

  gsap.to('#timeline-progress', {
    height: '100%',
    ease: 'none',
    scrollTrigger: {
      trigger: '#timeline',
      start: 'top 72%',
      end: 'bottom 70%',
      scrub: true,
    },
  });

  gsap.utils.toArray('.timeline-row').forEach((row) => {
    gsap.to(row, {
      opacity: 1,
      y: 0,
      duration: 0.65,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: row,
        start: 'top 84%',
        toggleActions: 'play none none reverse',
      },
    });
  });

  if (document.querySelector('.contact-portrait-wrap')) {
    gsap.fromTo(
      '.contact-portrait-wrap',
      { opacity: 0, scale: 0.72, y: 30 },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: 0.9,
        ease: 'elastic.out(1, 0.68)',
        scrollTrigger: { trigger: '.contact-section', start: 'top 70%' },
      }
    );
  }

  const footerSig = document.getElementById('footer-signature');
  const footerSigBox = document.getElementById('footer-signature-box');
  const footerSigName = document.getElementById('footer-signature-name');
  if (footerSig && footerSigBox && footerSigName) {
    gsap.fromTo(
      '.footer-signature-tagline',
      { opacity: 0, y: 18 },
      {
        opacity: 1,
        y: 0,
        duration: 0.65,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: footerSig,
          start: 'top 92%',
          toggleActions: 'play none none reverse',
        },
      }
    );

    gsap.fromTo(
      footerSigBox,
      { scaleX: 0.86, opacity: 0.25 },
      {
        scaleX: 1,
        opacity: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: footerSig,
          start: 'top 96%',
          end: 'bottom bottom',
          scrub: 0.6,
        },
      }
    );

    gsap.fromTo(
      footerSigName,
      { scaleX: 0.78, scaleY: 1.32, y: 26, opacity: 0 },
      {
        scaleX: 1,
        scaleY: 1,
        y: 0,
        opacity: 1,
        duration: 0.95,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: footerSig,
          start: 'top 90%',
          toggleActions: 'play none none reverse',
        },
      }
    );
  }

  gsap.utils.toArray('[data-surface]').forEach((section) => {
    ScrollTrigger.create({
      trigger: section,
      start: 'top 50%',
      end: 'bottom 50%',
      onEnter: () => document.body.setAttribute('data-surface', section.dataset.surface),
      onEnterBack: () => document.body.setAttribute('data-surface', section.dataset.surface),
    });
  });

  window.addEventListener('resize', () => ScrollTrigger.refresh(), { passive: true });
}

const TRACKING_CONFIGS = {
  dark: {
    manifestUrl: '/tracking/dark/frames.json',
    spokesUrl: '/tracking/dark/spokes.json',
    centerUrl: '/tracking/dark/center.webp',
    expectedFrames: 240,
    resolvePath: (file) => file,
  },
  light: {
    manifestUrl: '/tracking/frames.json',
    spokesUrl: '/tracking/spokes.json',
    centerUrl: '/tracking/center.webp',
    expectedFrames: 240,
    resolvePath: (file) => file,
  },
};

async function loadTrackingSet(theme, onAssetLoaded = null, reuseCenterBitmap = null) {
  const config = TRACKING_CONFIGS[theme === 'light' ? 'light' : 'dark'];
  const [manifestResponse, spokesResponse] = await Promise.all([
    fetch(config.manifestUrl),
    fetch(config.spokesUrl),
  ]);
  if (!manifestResponse.ok || !spokesResponse.ok) {
    throw new Error(`Could not load ${theme} portrait tracking manifests.`);
  }

  const [manifest, spokesManifest] = await Promise.all([
    manifestResponse.json(),
    spokesResponse.json(),
  ]);
  if (onAssetLoaded) {
    onAssetLoaded();
    onAssetLoaded();
  }
  const frames = manifest.frames;
  if (frames.length !== config.expectedFrames) {
    throw new Error(`Expected ${config.expectedFrames} portrait frames for ${theme}, received ${frames.length}.`);
  }

  const centerPromise = reuseCenterBitmap
    ? Promise.resolve(reuseCenterBitmap).then((bitmap) => {
      if (onAssetLoaded) onAssetLoaded();
      return bitmap;
    })
    : loadBitmap(config.centerUrl, 0).then((bitmap) => {
      if (onAssetLoaded) onAssetLoaded();
      return bitmap;
    });

  const { priority: priorityFrames, remaining: remainingFrames } = partitionPriorityFrames(
    frames,
    INITIAL_PRIORITY_FRAMES
  );
  const frameStore = new Map();
  let cancelled = false;
  const isCancelled = () => cancelled;

  const [framesResult, centerResult] = await Promise.allSettled([
    IS_MOBILE_DEVICE
      ? preloadFrameBlobs(priorityFrames, config.resolvePath, onAssetLoaded, frameStore, MOBILE_DECODE_WORKERS, isCancelled)
      : preloadFrames(priorityFrames, config.resolvePath, onAssetLoaded, frameStore, MOBILE_DECODE_WORKERS, isCancelled),
    centerPromise,
  ]);
  if (framesResult.status === 'rejected' || centerResult.status === 'rejected') {
    cancelled = true;
    if (IS_MOBILE_DEVICE) {
      frameStore.clear();
    } else {
      frameStore.forEach((bitmap) => bitmap.close());
      frameStore.clear();
    }
    if (centerResult.status === 'fulfilled' && centerResult.value !== reuseCenterBitmap) {
      centerResult.value.close();
    }
    throw framesResult.status === 'rejected' ? framesResult.reason : centerResult.reason;
  }

  const centerBitmap = centerResult.value;
  const scaleX = manifest.width ? centerBitmap.width / manifest.width : 1;
  const scaleY = manifest.height ? centerBitmap.height / manifest.height : 1;
  const scaledFrames = scaleX === 1 && scaleY === 1
    ? frames
    : frames.map((frame) => ({
      ...frame,
      faceBox: [
        frame.faceBox[0] * scaleX,
        frame.faceBox[1] * scaleY,
        frame.faceBox[2] * scaleX,
        frame.faceBox[3] * scaleY,
      ],
      faceCenter: [
        frame.faceCenter[0] * scaleX,
        frame.faceCenter[1] * scaleY,
      ],
    }));
  const centerFrame = scaledFrames.find((frame) => frame.index === 0);
  if (!centerFrame) {
    cancelled = true;
    if (IS_MOBILE_DEVICE) {
      frameStore.clear();
    } else {
      frameStore.forEach((bitmap) => bitmap.close());
      frameStore.clear();
    }
    centerBitmap.close();
    throw new Error(`The ${theme} tracking set has no camera-facing center frame.`);
  }

  const frameBitmaps = IS_MOBILE_DEVICE ? null : frameStore;
  const frameCache = IS_MOBILE_DEVICE
    ? createMobileFrameCache(frameStore, centerBitmap, centerFrame)
    : null;

  const startBackgroundStream = () => {
    if (cancelled || remainingFrames.length === 0) return;
    const streamPromise = IS_MOBILE_DEVICE
      ? preloadFrameBlobs(remainingFrames, config.resolvePath, null, frameStore, BACKGROUND_STREAM_WORKERS, isCancelled)
      : preloadFrames(remainingFrames, config.resolvePath, null, frameStore, BACKGROUND_STREAM_WORKERS, isCancelled);
    streamPromise.catch((error) => {
      if (!cancelled) {
        console.warn(`Background tracking frame stream warning (${theme}):`, error);
      }
    });
  };

  const spokeFps = spokesManifest.fps || 40;
  const heroTracker = createFaceTracker({
    frames: scaledFrames,
    centerFrame,
    spokes: spokesManifest.sequences,
    spokeFps,
    initialAngle: 0,
  });
  const contactTracker = createFaceTracker({
    frames: scaledFrames,
    centerFrame,
    spokes: spokesManifest.sequences,
    spokeFps,
    initialAngle: 0,
  });
  if (reduceMotion) heroTracker.setTarget(0, true);
  contactTracker.setTarget(0, true);

  return {
    frames: scaledFrames,
    frameBitmaps,
    frameCache,
    centerBitmap,
    centerFrame,
    heroTracker,
    contactTracker,
    startBackgroundStream,
    cancelBackground: () => {
      cancelled = true;
    },
  };
}

function portfolioSignature(data) {
  const tl = Array.isArray(data?.timeline) ? data.timeline : [];
  const edu = Array.isArray(data?.education) ? data.education : tl.filter((item) => item.type === 'Education');
  const exp = Array.isArray(data?.experience) ? data.experience : tl.filter((item) => item.type === 'Experience');
  try {
    return JSON.stringify({
      profile: data?.profile || null,
      projects: (data?.projects || []).map((p) => [p.id || p.slug, p.title, p.year, p.featured, p.published, p.summary]),
      skills: (data?.skills || []).map((s) => [s.domain, s.published, (s.items || []).map((i) => i.name)]),
      education: edu.map((e) => [e.period, e.title, e.organization, e.location, e.detail, e.published]),
      experience: exp.map((e) => [e.period, e.role || e.title, e.company || e.organization, e.location, e.summary, e.published]),
    });
  } catch {
    return '';
  }
}

async function start() {
  reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const initialTheme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  const alternateTheme = initialTheme === 'light' ? 'dark' : 'light';
  const initialSignature = portfolioSignature({ profile, projects, skills, timeline });
  let animationsInitialized = false;

  preloadAssetsLoaded = 0;
  preloadAssetsTotal = Math.min(INITIAL_PRIORITY_FRAMES, TRACKING_CONFIGS[initialTheme].expectedFrames)
    + 3
    + 3
    + (reduceMotion ? 0 : STARTUP_ANIMATION_FRAME_COUNT);
  updatePreloadProgress();

  const initialTrackingPromise = loadTrackingSet(initialTheme, markPreloadAsset);
  // Never block the preloader on Render's API (avoids 20-30s cold-start freeze).
  fetchLivePortfolio(12000).then((liveData) => {
    if (!liveData) return;
    if (portfolioSignature(liveData) === initialSignature) return;
    renderPortfolioContent(liveData);
    if (animationsInitialized) {
      gsap.set('.timeline-row', { opacity: 1, y: 0 });
      gsap.set('.skill-rail', { x: 0 });
      ScrollTrigger.refresh();
    }
  });
  recordSessionVisit();

  const fontPromise = Promise.allSettled([
    document.fonts.load('400 16px "Geist Variable"'),
    document.fonts.load('700 48px "Geist Variable"'),
    document.fonts.load('400 16px "Dancing Script"'),
  ]).then((results) => {
    results.forEach((result) => {
      if (result.status === 'rejected') {
        console.warn('A portfolio font could not be preloaded; the CSS fallback will be used:', result.reason);
      }
      markPreloadAsset();
    });
  });
  const startupAssetsPromise = reduceMotion
    ? Promise.resolve(null)
    : preloadStartupSequence().catch((error) => {
      preloadNote.textContent = 'The intro could not be prepared. Opening your portfolio…';
      console.error('Could not preload the startup animation:', error);
      return null;
    });

  const [trackingResult, startupResult, fontsResult] = await Promise.allSettled([
    initialTrackingPromise,
    startupAssetsPromise,
    fontPromise,
  ]);
  const startupAssets = startupResult.status === 'fulfilled' ? startupResult.value : null;
  if (trackingResult.status === 'rejected' || fontsResult.status === 'rejected') {
    if (startupAssets) releaseStartupAssets(startupAssets);
    throw trackingResult.status === 'rejected' ? trackingResult.reason : fontsResult.reason;
  }

  const initialSet = trackingResult.value;
  initialSet.startBackgroundStream();
  let activeSet = initialSet;
  let activeThemeName = initialTheme;
  let pendingTheme = null;
  const trackingSets = { [initialTheme]: activeSet };
  const themePromises = {};
  const previewCenters = { [initialTheme]: initialSet.centerBitmap };
  const previewPromises = {};

  function releaseTrackingSet(set, { keepCenter = false } = {}) {
    if (!set) return;
    set.cancelBackground?.();
    if (set.frameCache) {
      set.frameCache.close({ keepCenter });
      return;
    }
    set.frameBitmaps?.forEach((bitmap) => bitmap?.close());
    set.frameBitmaps?.clear();
    if (!keepCenter) set.centerBitmap?.close();
  }

  function ensurePreviewCenter(theme) {
    if (previewCenters[theme]) return Promise.resolve(previewCenters[theme]);
    if (!previewPromises[theme]) {
      previewPromises[theme] = loadBitmap(TRACKING_CONFIGS[theme].centerUrl, 0)
        .then((bitmap) => {
          if (previewCenters[theme]) {
            bitmap.close();
            return previewCenters[theme];
          }
          previewCenters[theme] = bitmap;
          return bitmap;
        })
        .catch((error) => {
          console.warn(`Could not preload ${theme} preview center frame:`, error);
          delete previewPromises[theme];
          return null;
        });
    }
    return previewPromises[theme];
  }

  function ensureTrackingLoaded(theme) {
    if (trackingSets[theme]) return Promise.resolve(trackingSets[theme]);
    if (!themePromises[theme]) {
      themePromises[theme] = loadTrackingSet(theme, null, previewCenters[theme] || null)
        .then((set) => {
          previewCenters[theme] = set.centerBitmap;
          trackingSets[theme] = set;
          set.startBackgroundStream();
          return set;
        })
        .catch((error) => {
          console.warn(`Background preload for ${theme} tracking set failed:`, error);
          delete themePromises[theme];
          return null;
        });
    }
    return themePromises[theme];
  }

  let heroHasPointer = false;
  let contactHasPointer = false;
  let heroPointerTarget = { angle: 0, centered: false };
  let contactPointerTarget = { angle: 0, centered: true };
  let heroScrollActive = false;
  let idleAngle = 300;
  let idleHoldingCenter = true;
  let idleHoldTimer = 2.6;
  let idleOrbitElapsed = 0;
  let heroWasCentered = false;
  const heroBlink = createBlinkController({
    initialDelayMin: 0.85,
    initialDelayMax: 1.35,
    minInterval: 2.8,
    maxInterval: 5.4,
    doubleBlinkChance: 0.22,
  });
  const contactBlink = createBlinkController({
    initialDelayMin: 1.2,
    initialDelayMax: 2.4,
    minInterval: 2.6,
    maxInterval: 5.6,
    doubleBlinkChance: 0.2,
  });

  function drawHero(result, blinkProgress = 0) {
    if (pendingTheme && previewCenters[pendingTheme]) {
      drawHeroFrame(heroCanvas, heroContext, previewCenters[pendingTheme], activeSet.centerFrame, blinkProgress);
      return;
    }
    if (result.centered) {
      drawHeroFrame(heroCanvas, heroContext, activeSet.centerBitmap, activeSet.centerFrame, blinkProgress);
      return;
    }
    const frame = result.frame;
    if (activeSet.frameCache) {
      const entry = activeSet.frameCache.get(frame, 'hero');
      if (!entry) return;
      drawHeroFrame(heroCanvas, heroContext, entry.bitmap, entry.frame);
      return;
    }
    const entry = getNearestLoadedBitmap(activeSet, frame);
    drawHeroFrame(heroCanvas, heroContext, entry.bitmap, entry.frame);
  }

  function drawContact(result, blinkProgress = 0) {
    if (!contactCanvas || !contactContext) return;
    if (pendingTheme && previewCenters[pendingTheme]) {
      drawContactFrame(contactCanvas, contactContext, previewCenters[pendingTheme], activeSet.centerFrame, blinkProgress);
      return;
    }
    if (result.centered) {
      drawContactFrame(contactCanvas, contactContext, activeSet.centerBitmap, activeSet.centerFrame, blinkProgress);
      return;
    }
    const frame = result.frame;
    if (activeSet.frameCache) {
      const entry = activeSet.frameCache.get(frame, 'contact');
      if (!entry) return;
      drawContactFrame(contactCanvas, contactContext, entry.bitmap, entry.frame);
      return;
    }
    const entry = getNearestLoadedBitmap(activeSet, frame);
    drawContactFrame(contactCanvas, contactContext, entry.bitmap, entry.frame);
  }

  window.addEventListener('portfolio-theme-change', async (event) => {
    const nextTheme = event.detail?.theme === 'light' ? 'light' : 'dark';
    if (nextTheme === activeThemeName && trackingSets[nextTheme]) {
      pendingTheme = null;
      if (reduceMotion) {
        drawHero({ frame: activeSet.centerFrame, centered: true });
        drawContact({ frame: activeSet.centerFrame, centered: true });
      }
      return;
    }

    if (trackingSets[nextTheme]) {
      pendingTheme = null;
    } else {
      pendingTheme = nextTheme;
      ensurePreviewCenter(nextTheme).then((bitmap) => {
        if (reduceMotion && bitmap && pendingTheme === nextTheme && document.documentElement.dataset.theme === nextTheme) {
          drawHero({ frame: activeSet.centerFrame, centered: true });
          drawContact({ frame: activeSet.centerFrame, centered: true });
        }
      });
    }

    const nextSet = await ensureTrackingLoaded(nextTheme);
    if (!nextSet) {
      if (document.documentElement.dataset.theme === nextTheme) pendingTheme = null;
      return;
    }
    if (document.documentElement.dataset.theme !== nextTheme) {
      if (IS_MOBILE_DEVICE && nextSet !== activeSet) {
        previewCenters[nextTheme] = nextSet.centerBitmap;
        releaseTrackingSet(nextSet, { keepCenter: true });
        delete trackingSets[nextTheme];
        delete themePromises[nextTheme];
      }
      return;
    }

    const prevTheme = activeThemeName;
    const prevSet = activeSet;
    if (prevSet !== nextSet) {
      nextSet.heroTracker.syncState(prevSet.heroTracker.currentAngle, prevSet.heroTracker.isCentered);
      nextSet.contactTracker.syncState(prevSet.contactTracker.currentAngle, prevSet.contactTracker.isCentered);
    }

    pendingTheme = null;
    activeThemeName = nextTheme;
    activeSet = nextSet;
    if (IS_MOBILE_DEVICE && prevTheme !== nextTheme && prevSet !== nextSet) {
      previewCenters[prevTheme] = prevSet.centerBitmap;
      releaseTrackingSet(prevSet, { keepCenter: true });
      delete trackingSets[prevTheme];
      delete themePromises[prevTheme];
    }
    if (heroHasPointer && !heroScrollActive) {
      activeSet.heroTracker.setTarget(heroPointerTarget.angle, heroPointerTarget.centered);
    }
    if (reduceMotion) {
      drawHero({ frame: activeSet.centerFrame, centered: true });
      drawContact({ frame: activeSet.centerFrame, centered: true });
    }
  });

  hero.addEventListener('pointermove', (event) => {
    heroHasPointer = true;
    heroPointerTarget = pointerAngle(
      event,
      heroCanvas,
      getHeroFaceGeometry(heroCanvas, activeSet.centerBitmap, activeSet.centerFrame)
    );
    if (!heroScrollActive) {
      activeSet.heroTracker.setTarget(heroPointerTarget.angle, heroPointerTarget.centered);
    }
  });

  const contactWrap = document.querySelector('.contact-portrait-wrap');
  if (contactWrap && contactCanvas) {
    contactWrap.addEventListener('pointermove', (event) => {
      contactHasPointer = true;
      contactPointerTarget = pointerAngle(
        event,
        contactCanvas,
        getContactFaceGeometry(contactCanvas, activeSet.centerBitmap, activeSet.centerFrame)
      );
      activeSet.contactTracker.setTarget(contactPointerTarget.angle, contactPointerTarget.centered);
    });
    contactWrap.addEventListener('pointerleave', () => {
      contactHasPointer = false;
      contactPointerTarget = { angle: 0, centered: true };
      activeSet.contactTracker.setTarget(0, true);
    });
  }

  function updateScrollTracking() {
    const bounds = heroStory.getBoundingClientRect();
    heroScrollActive = bounds.top < -1 && bounds.bottom > window.innerHeight;
  }
  window.addEventListener('scroll', updateScrollTracking, { passive: true });
  updateScrollTracking();

  const lenis = reduceMotion
    ? null
    : new Lenis({
      duration: 1.1,
      smoothWheel: true,
      syncTouch: false,
    });
  if (lenis) {
    lenis.stop();
    lenis.on('scroll', () => {
      ScrollTrigger.update();
      updateScrollTracking();
    });
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  function createPageTransitionController(lenis, closeDrawer, onScrollSync) {
    const overlay = document.getElementById('page-transition');
    const panel = document.getElementById('page-transition-panel');
    const brandName = document.getElementById('page-transition-name');
    const navLinks = [...document.querySelectorAll('.menu-link, [data-drawer-link]')];
    const SAFETY_TIMEOUT_MS = 2500;

    let state = 'idle';
    let activeRunId = 0;
    let recoveryTimer = null;
    let holdCall = null;

    function setState(nextState) {
      state = nextState;
      overlay.dataset.state = nextState;
    }

    function syncActiveTheme() {
      overlay.dataset.theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    }

    function syncActiveLinks(hash) {
      navLinks.forEach((link) => {
        link.classList.toggle('is-active', link.getAttribute('href') === hash);
      });
    }

    function resolveDestinationY(target, hash) {
      if (!target || hash === '#hero') return 0;
      if (hash === '#about') {
        return heroStory.offsetTop + hero.offsetHeight;
      }
      return Math.max(0, target.getBoundingClientRect().top + window.scrollY);
    }

    function scrollToTargetImmediate(target, hash) {
      const targetY = resolveDestinationY(target, hash);
      if (lenis) {
        lenis.scrollTo(targetY, { immediate: true, force: true });
      } else {
        window.scrollTo({ top: targetY, left: 0, behavior: 'auto' });
      }
      if (onScrollSync) onScrollSync();
      ScrollTrigger.update();
    }

    function waitForPaint() {
      return new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
    }

    function ensureFullViewportCover() {
      const rect = panel.getBoundingClientRect();
      const coversViewport =
        rect.top <= 1 &&
        rect.left <= 1 &&
        rect.right >= window.innerWidth - 1 &&
        rect.bottom >= window.innerHeight - 1;
      if (!coversViewport) {
        gsap.set(panel, { x: 0, y: 0, yPercent: 0, opacity: 1 });
      }
    }

    function clearTimersAndTweens() {
      if (recoveryTimer !== null) {
        window.clearTimeout(recoveryTimer);
        recoveryTimer = null;
      }
      if (holdCall) {
        holdCall.kill();
        holdCall = null;
      }
      gsap.killTweensOf([panel, brandName]);
    }

    function cleanupOverlay() {
      clearTimersAndTweens();
      overlay.classList.remove('is-active');
      setState('idle');
      gsap.set(panel, { x: 0, y: 0, yPercent: 100, opacity: 1 });
      gsap.set(brandName, { x: 0, y: 20, opacity: 0 });
      if (lenis) lenis.start();
    }

    function navigateTo(hash, { updateHistory = true } = {}) {
      if (state !== 'idle' || entranceState !== 'ready') return;
      const normalizedHash = hash && hash.startsWith('#') ? hash : '#hero';
      const target = document.querySelector(normalizedHash);
      if (!target) return;

      const runId = ++activeRunId;
      const isCurrentRun = () => runId === activeRunId;
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      clearTimersAndTweens();
      syncActiveTheme();
      setState('covering');
      overlay.classList.add('is-active');
      closeDrawer();
      if (lenis) lenis.stop();

      // Safety recovery so the overlay can never remain stuck if callbacks are interrupted.
      recoveryTimer = window.setTimeout(() => {
        if (!isCurrentRun() || state === 'idle') return;
        console.warn('Page transition recovery triggered; resetting overlay.');
        scrollToTargetImmediate(target, normalizedHash);
        syncActiveLinks(normalizedHash);
        cleanupOverlay();
      }, SAFETY_TIMEOUT_MS);

      const performSwitch = () => {
        if (!isCurrentRun()) return;
        setState('switching');
        try {
          if (updateHistory && window.location.hash !== normalizedHash) {
            history.pushState(null, '', normalizedHash);
          }
          scrollToTargetImmediate(target, normalizedHash);
          syncActiveLinks(normalizedHash);
        } catch (error) {
          console.error('Page transition destination switch failed:', error);
          cleanupOverlay();
          return;
        }

        waitForPaint().then(() => {
          if (!isCurrentRun() || state !== 'switching') return;
          setState('revealing');

          if (prefersReduced) {
            gsap.to(panel, {
              opacity: 0,
              duration: 0.16,
              ease: 'power1.in',
              onComplete: () => {
                if (isCurrentRun()) cleanupOverlay();
              },
            });
            return;
          }

          // Stage E: Destination reveal (350 ms continuous upward sweep)
          gsap.to(brandName, {
            y: -16,
            opacity: 0,
            duration: 0.16,
            ease: 'power2.in',
          });
          gsap.to(panel, {
            yPercent: -100,
            duration: 0.35,
            delay: 0.04,
            ease: 'power3.inOut',
            onComplete: () => {
              if (isCurrentRun()) cleanupOverlay();
            },
          });
        });
      };

      try {
        if (prefersReduced) {
          gsap.set(panel, { x: 0, y: 0, yPercent: 0, opacity: 0 });
          gsap.set(brandName, { x: 0, y: 0, opacity: 1 });
          gsap.to(panel, {
            opacity: 1,
            duration: 0.14,
            ease: 'power1.out',
            onComplete: () => {
              if (!isCurrentRun()) return;
              setState('covered');
              holdCall = gsap.delayedCall(0.08, performSwitch);
            },
          });
          return;
        }

        // Stage B: Full-screen cover (300 ms) with fully opaque panel
        gsap.set(panel, { x: 0, y: 0, yPercent: 100, opacity: 1 });
        gsap.set(brandName, { x: 0, y: 20, opacity: 0 });

        gsap.to(panel, {
          yPercent: 0,
          duration: 0.3,
          ease: 'power3.inOut',
          onComplete: () => {
            if (!isCurrentRun()) return;
            ensureFullViewportCover();
            setState('covered');

            // Stage C: Brand reveal (200 ms) only after cover completes
            gsap.to(brandName, {
              y: 0,
              opacity: 1,
              duration: 0.2,
              ease: 'power3.out',
              onComplete: () => {
                if (!isCurrentRun()) return;
                // Stage D: Brief brand hold (150 ms) before switching destination
                holdCall = gsap.delayedCall(0.15, performSwitch);
              },
            });
          },
        });
      } catch (error) {
        console.error('Page transition failed:', error);
        scrollToTargetImmediate(target, normalizedHash);
        cleanupOverlay();
      }
    }

    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href^="#"]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href === '#') return;
      const target = document.querySelector(href);
      if (!target) return;
      event.preventDefault();
      navigateTo(href, { updateHistory: true });
    });

    window.addEventListener('popstate', () => {
      const hash = window.location.hash || '#hero';
      navigateTo(hash, { updateHistory: false });
    });

    // Initialize strictly via GSAP so no CSS transform conflicts occur.
    syncActiveTheme();
    gsap.set(panel, { x: 0, y: 0, yPercent: 100, opacity: 1 });
    gsap.set(brandName, { x: 0, y: 20, opacity: 0 });

    return {
      navigateTo,
      syncActiveLinks,
      scrollToTargetImmediate,
      isBusy: () => state !== 'idle',
    };
  }

  function initNavigationDrawer(isTransitionBusy) {
    const toggle = document.getElementById('menu-toggle');
    const drawer = document.getElementById('nav-drawer');
    const closeButton = document.getElementById('nav-drawer-close');
    const drawerLinks = [...drawer.querySelectorAll('[data-drawer-link]')];
    const closeTriggers = [...drawer.querySelectorAll('[data-drawer-close]')];
    const resumeTrigger = document.getElementById('drawer-resume-trigger');
    const resumeLink = document.getElementById('resume-link');
    let isOpen = false;

    function setDrawerOpen(nextOpen, restoreFocus = false) {
      if (isOpen === nextOpen) return;
      isOpen = nextOpen;
      drawer.classList.toggle('is-open', isOpen);
      drawer.setAttribute('aria-hidden', String(!isOpen));
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');

      if (isOpen) {
        if (!reduceMotion) {
          gsap.fromTo(
            drawerLinks,
            { opacity: 0, x: 18 },
            { opacity: 1, x: 0, duration: 0.36, stagger: 0.045, ease: 'power3.out', delay: 0.1 }
          );
        }
        closeButton.focus({ preventScroll: true });
      } else if (restoreFocus) {
        toggle.focus({ preventScroll: true });
      }
    }

    toggle.addEventListener('click', () => setDrawerOpen(!isOpen, isOpen));
    closeTriggers.forEach((trigger) => {
      trigger.addEventListener('click', () => setDrawerOpen(false, true));
    });

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen) {
        setDrawerOpen(false, true);
      }
    });

    resumeTrigger.addEventListener('click', () => {
      setDrawerOpen(false);
      resumeLink.click();
    });

    const sections = drawerLinks
      .map((link) => ({
        href: link.getAttribute('href'),
        link,
        section: document.querySelector(link.getAttribute('href')),
      }))
      .filter((entry) => entry.section);

    if ('IntersectionObserver' in window && sections.length > 0) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (isTransitionBusy && isTransitionBusy()) return;
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const activeHref = `#${entry.target.id}`;
            document.querySelectorAll('.menu-link, [data-drawer-link]').forEach((link) => {
              link.classList.toggle('is-active', link.getAttribute('href') === activeHref);
            });
          });
        },
        { rootMargin: '-40% 0px -45% 0px' }
      );
      sections.forEach(({ section }) => observer.observe(section));
    }

    return {
      close: () => setDrawerOpen(false),
    };
  }

  let pageTransition = null;
  const drawerController = initNavigationDrawer(() => (pageTransition ? pageTransition.isBusy() : false));
  pageTransition = createPageTransitionController(lenis, drawerController.close, updateScrollTracking);

  const leadFormRoot = document.getElementById('lead-form-root');
  if (leadFormRoot) {
    initLeadForm(leadFormRoot, {
      onReturnToPortfolio: () => pageTransition.navigateTo('#hero'),
    });
  }

  const redrawStatic = () => {
    drawHero({ frame: activeSet.centerFrame, centered: true });
    drawContact({ frame: activeSet.centerFrame, centered: true });
  };

  let lastTime = 0;
  let renderLoopStarted = false;
  function render(time) {
    const dt = lastTime === 0 ? 1 / 60 : Math.min((time - lastTime) / 1000, 1 / 30);
    lastTime = time;

    if (heroScrollActive) {
      idleHoldingCenter = false;
      activeSet.heroTracker.setTarget(90, false);
    } else if (heroHasPointer) {
      activeSet.heroTracker.setTarget(heroPointerTarget.angle, heroPointerTarget.centered);
    } else if (idleHoldingCenter) {
      idleHoldTimer -= dt;
      activeSet.heroTracker.setTarget(300, true);
      if (idleHoldTimer <= 0) {
        idleHoldingCenter = false;
        idleAngle = 300;
        idleOrbitElapsed = 0;
        activeSet.heroTracker.setTarget(idleAngle, false);
      }
    } else {
      idleAngle = (idleAngle + 18 * dt) % 360;
      idleOrbitElapsed += dt;
      if (idleOrbitElapsed >= 20) {
        idleHoldingCenter = true;
        idleHoldTimer = 2.4;
        activeSet.heroTracker.setTarget(300, true);
      } else {
        activeSet.heroTracker.setTarget(idleAngle, false);
      }
    }

    if (contactCanvas) {
      if (!contactHasPointer) {
        activeSet.contactTracker.setTarget(0, true);
      }

      const contactResult = renderTrackingTick(activeSet.contactTracker, dt);
      const contactPreviewing = Boolean(pendingTheme && previewCenters[pendingTheme]);
      const contactCanBlink = contactResult.centered || contactPreviewing;
      let contactBlinkProgress = 0;
      if (contactCanBlink) {
        contactBlinkProgress = contactBlink.tick(dt);
      } else if (contactBlink.value > 0) {
        contactBlink.reset();
      }
      drawContact(contactResult, contactBlinkProgress);
    }

    const heroResult = renderTrackingTick(activeSet.heroTracker, dt);
    const heroPreviewing = Boolean(pendingTheme && previewCenters[pendingTheme]);
    const heroCanBlink = heroResult.centered || heroPreviewing;
    if (heroCanBlink && !heroWasCentered) {
      heroBlink.triggerSoon(0.65);
    } else if (!heroCanBlink && heroBlink.value > 0) {
      heroBlink.reset();
    }
    heroWasCentered = heroCanBlink;
    const heroBlinkProgress = heroCanBlink ? heroBlink.tick(dt) : 0;
    drawHero(heroResult, heroBlinkProgress);
    requestAnimationFrame(render);
  }

  // Prepare static homepage layout & portraits before the intro starts so playback has zero layout/render contention.
  initAnimations();
  animationsInitialized = true;
  drawHero({ frame: activeSet.centerFrame, centered: reduceMotion });
  drawContact({ frame: activeSet.centerFrame, centered: true });

  if (window.location.hash && window.location.hash !== '#hero') {
    const initialTarget = document.querySelector(window.location.hash);
    if (initialTarget) {
      pageTransition.scrollToTargetImmediate(initialTarget, window.location.hash);
      pageTransition.syncActiveLinks(window.location.hash);
    }
  }

  document.addEventListener('fullscreenchange', () => {
    ScrollTrigger.refresh();
    if (reduceMotion) redrawStatic();
  });

  if (reduceMotion) {
    window.addEventListener('resize', redrawStatic, { passive: true });
  }

  if (startupAssets) {
    preloadNote.textContent = 'Everything is ready. Starting the intro…';
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    await playStartupAnimation(startupAssets, () => {
      preloader.classList.add('is-covered');
      document.body.classList.remove('is-loading');
    });
  } else if (reduceMotion) {
    preloadNote.textContent = 'Opening your portfolio…';
  }

  document.body.classList.remove('is-loading');
  transitionEntranceState('ready');
  setCustomCursor();
  if (lenis) lenis.start();
  if (!reduceMotion && !renderLoopStarted) {
    renderLoopStarted = true;
    requestAnimationFrame(render);
  }
  ScrollTrigger.refresh();
  if (IS_MOBILE_DEVICE) {
    ensurePreviewCenter(alternateTheme);
  } else {
    ensureTrackingLoaded(alternateTheme);
  }
}

initResumeAuth();

function initLogoModeMenu() {
  const trigger = document.getElementById('as-logo-trigger');
  const menu = document.getElementById('as-logo-menu');
  const wrap = trigger?.closest('.menu-mark-wrap');
  if (!trigger || !menu || !wrap) return;

  const items = [...menu.querySelectorAll('[role="menuitem"]')];

  function setOpen(nextOpen, { restoreFocus = false } = {}) {
    menu.classList.toggle('is-open', nextOpen);
    menu.setAttribute('aria-hidden', String(!nextOpen));
    trigger.setAttribute('aria-expanded', String(nextOpen));
    if (restoreFocus) trigger.focus();
  }

  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    const isOpen = menu.classList.contains('is-open');
    setOpen(!isOpen);
  });

  menu.addEventListener('click', (event) => {
    const link = event.target.closest('a[role="menuitem"]');
    if (!link) return;
    setOpen(false);
    if (link.hasAttribute('data-mode-visitor') && window.location.pathname === '/' && !window.location.hash) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  document.addEventListener('click', (event) => {
    if (!menu.classList.contains('is-open')) return;
    if (!wrap.contains(event.target)) {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!menu.classList.contains('is-open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false, { restoreFocus: true });
    }
  });

  items.forEach((item, index) => {
    item.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        items[(index + 1) % items.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        items[(index - 1 + items.length) % items.length]?.focus();
      }
    });
  });
}

initLogoModeMenu();

start().catch((error) => {
  frameCount.textContent = 'Load failed';
  frameProgressTrack.setAttribute('aria-valuetext', 'Loading failed');
  preloadNote.textContent = 'The portrait frames could not be decoded. Refresh to try again.';
  console.error('Portfolio initialization failed:', error);
});
