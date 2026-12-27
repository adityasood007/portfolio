import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { portfolioData } from '../server/data/portfolioData.js';
import { createFaceTracker, renderTrackingTick } from './tracker.js';

gsap.registerPlugin(ScrollTrigger);

const { profile, projects, skills, timeline } = portfolioData;
let reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const STARTUP_ANIMATION_FRAME_COUNT = 61;
const STARTUP_ANIMATION_FPS = 30;
const STARTUP_ANIMATION_BACKGROUND = '#140A2B';
const STARTUP_ANIMATION_GOLD = '#C38935';
const frameProgress = document.getElementById('preloader-progress');
const frameCount = document.getElementById('preloader-count');
const frameProgressTrack = frameProgress.parentElement;
const preloader = document.getElementById('preloader');
const preloadNote = document.querySelector('.preloader-note');
const startupCanvas = document.getElementById('startup-animation');
const startupContext = startupCanvas.getContext('2d', { alpha: false });
const skipIntroButton = document.getElementById('skip-intro');
let entranceState = 'loading';
let preloadAssetsLoaded = 0;
let preloadAssetsTotal = 0;
const hero = document.getElementById('hero');
const heroCanvas = document.getElementById('hero-canvas');
const heroContext = heroCanvas.getContext('2d', { alpha: true });
const contactCanvas = document.getElementById('contact-canvas');
const contactContext = contactCanvas.getContext('2d', { alpha: true });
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

document.getElementById('hero-name').textContent = profile.name;
document.getElementById('menu-mark-name').textContent = profile.name;
document.getElementById('hero-bio').textContent =
  'I build fast, reliable full-stack products and expressive interfaces with thoughtful motion.';
document.getElementById('contact-email').textContent = profile.email;
document.getElementById('contact-email').href = `mailto:${profile.email}`;
document.getElementById('year').textContent = new Date().getFullYear();

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function projectPreview(projectId) {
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

  return `
    <div class="ui-topline"><span>MEMTABLE / 09</span><strong>WAL</strong></div>
    <div class="kv-row"><span>user:041</span><strong>active</strong></div>
    <div class="kv-row"><span>session:12</span><strong>3.2 KB</strong></div>
    <div class="kv-row"><span>cache:hit</span><strong>0.98</strong></div>
    <div class="ui-list-item"><span>Compaction pass</span><small>stable</small></div>
    <div class="ui-progress"><span style="width: 64%"></span></div>
  `;
}

document.getElementById('work-track').innerHTML = projects
  .filter((project) => ['pulseboard', 'studyforge', 'chronos-kv'].includes(project.id))
  .map((project, index) => `
    <article class="project-card">
      <div class="project-copy">
        <div>
          <div class="project-meta">
            <span>${escapeHTML(project.category)}</span>
            <span>${escapeHTML(project.year)}</span>
          </div>
          <h3 class="project-title">${escapeHTML(project.title)}</h3>
          <p class="project-description">${escapeHTML(project.summary.split('.')[0] + '.')}</p>
          <div class="project-stack">
            ${project.stack.slice(0, 4).map((item) => `<span>${escapeHTML(item)}</span>`).join('')}
          </div>
        </div>
        <div>
          <div class="project-links">
            <a href="${escapeHTML(project.repoUrl)}" target="_blank" rel="noreferrer">Source ↗</a>
            <a href="${escapeHTML(project.liveUrl)}" target="_blank" rel="noreferrer">Live project ↗</a>
          </div>
          <div class="project-meta"><span>Role · ${escapeHTML(project.category)}</span><span>0${index + 1} / 03</span></div>
        </div>
      </div>
      <div class="project-ui" aria-label="${escapeHTML(project.title)} interface preview">
        ${projectPreview(project.id)}
      </div>
    </article>
  `)
  .join('');

document.getElementById('skills-rails').innerHTML = skills
  .map((skill, index) => {
    const names = skill.items.slice(0, 3).map((item) => item.name).join(' · ');
    return `
      <div class="skill-rail" data-direction="${index % 2 === 0 ? 'forward' : 'reverse'}">
        ${escapeHTML(skill.domain)}<span>${escapeHTML(names)}</span>
      </div>
    `;
  })
  .join('');

document.getElementById('timeline-rows').innerHTML = timeline
  .filter((item) => item.type === 'Education')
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
          <span class="timeline-location">Location: ${escapeHTML(item.location)}</span>
          ${item.detail ? `<span class="timeline-detail">${escapeHTML(item.detail)}</span>` : ''}
        </div>
      </div>
    </article>
  `)
  .join('');

document.getElementById('contact-links').innerHTML = [
  ['GitHub', profile.github],
  ['LinkedIn', profile.linkedin],
].map(([label, url]) => `
  <a href="${escapeHTML(url)}" target="_blank" rel="noreferrer">${label} ↗</a>
`).join('');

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

  if (nextState === 'ready') {
    skipIntroButton.hidden = true;
    document.body.classList.remove('is-loading');
    preloader.classList.add('is-done');
  }
}

async function loadBitmap(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Could not load image ${path}: ${response.status}`);
  }
  const bitmap = await createImageBitmap(await response.blob());
  if (bitmap.width === 0 || bitmap.height === 0) {
    bitmap.close();
    throw new Error(`Decoded image has no dimensions: ${path}`);
  }
  return bitmap;
}

async function preloadFrames(frames, resolvePath, onProgress) {
  const loaded = new Map();
  let nextIndex = 0;
  let finished = 0;
  const workerCount = Math.min(12, frames.length);

  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < frames.length) {
      const currentIndex = nextIndex++;
      const frame = frames[currentIndex];
      loaded.set(frame.file, await loadBitmap(resolvePath(frame.file)));
      finished += 1;
      if (onProgress) onProgress(finished, frames.length);
    }
  });

  const results = await Promise.allSettled(workers);
  const failedWorker = results.find((result) => result.status === 'rejected');
  if (failedWorker) {
    loaded.forEach((bitmap) => bitmap.close());
    throw failedWorker.reason;
  }
  return loaded;
}

function startupFramePath(variant, index) {
  const frameName = String(index).padStart(4, '0');
  return `/startup-animation/${variant}/frame-${frameName}.webp`;
}

async function preloadStartupSequence(variant) {
  const frameBlobs = Array(STARTUP_ANIMATION_FRAME_COUNT);
  const frameBitmaps = new Map();
  let nextIndex = 0;
  const workerCount = Math.min(4, STARTUP_ANIMATION_FRAME_COUNT);

  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < STARTUP_ANIMATION_FRAME_COUNT) {
      const index = nextIndex++;
      const path = startupFramePath(variant, index);
      const response = await fetch(path);
      if (!response.ok) throw new Error(`Could not load intro frame ${path}: ${response.status}`);
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob);
      if (bitmap.width === 0 || bitmap.height === 0) {
        bitmap.close();
        throw new Error(`Decoded intro frame has no dimensions: ${path}`);
      }
      frameBlobs[index] = blob;
      if (index < 2) frameBitmaps.set(index, bitmap);
      else bitmap.close();
      markPreloadAsset();
    }
  });

  const results = await Promise.allSettled(workers);
  const failedWorker = results.find((result) => result.status === 'rejected');
  if (failedWorker) {
    frameBitmaps.forEach((bitmap) => bitmap.close());
    throw failedWorker.reason;
  }

  let logoBitmap;
  try {
    const originalLogo = await loadBitmap('/images/aditya-sood-mark.png');
    const tintedLogo = await tintLogo(originalLogo);
    logoBitmap = tintedLogo.bitmap;
    markPreloadAsset();
    return {
      variant,
      frameBlobs,
      frameBitmaps,
      logoBitmap,
      logoBounds: tintedLogo.bounds,
    };
  } catch (error) {
    frameBitmaps.forEach((bitmap) => bitmap.close());
    if (logoBitmap) logoBitmap.close();
    throw error;
  }
}

async function tintLogo(originalBitmap) {
  const canvas = document.createElement('canvas');
  canvas.width = originalBitmap.width;
  canvas.height = originalBitmap.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(originalBitmap, 0, 0);
  originalBitmap.close();
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = STARTUP_ANIMATION_GOLD;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'source-over';

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let left = canvas.width;
  let top = canvas.height;
  let right = 0;
  let bottom = 0;
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      if (data[(y * canvas.width + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + 1);
      bottom = Math.max(bottom, y + 1);
    }
  }
  if (right <= left || bottom <= top) {
    throw new Error('The AS logo image is fully transparent.');
  }

  return {
    bitmap: await createImageBitmap(canvas),
    bounds: { x: left, y: top, width: right - left, height: bottom - top },
  };
}

function getStartupLogoMotion(frameIndex) {
  if (frameIndex < 8) return { widthRatio: 0, opacity: 0 };
  if (frameIndex === 8) return { widthRatio: 0.6, opacity: 1 };
  if (frameIndex === 9 || frameIndex === 46) return { widthRatio: 0.48, opacity: 1 };
  if (frameIndex <= 45) return { widthRatio: 0.08, opacity: 1 };
  if (frameIndex === 47) return { widthRatio: 0.6, opacity: 1 };
  return {
    widthRatio: 0.6,
    opacity: Math.max(
      0,
      1 - (frameIndex - 47) / (STARTUP_ANIMATION_FRAME_COUNT - 1 - 47)
    ),
  };
}

function drawStartupFrame(frameBitmap, frameIndex, assets) {
  const width = Math.max(1, startupCanvas.clientWidth);
  const height = Math.max(1, startupCanvas.clientHeight);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const targetWidth = Math.round(width * pixelRatio);
  const targetHeight = Math.round(height * pixelRatio);
  if (startupCanvas.width !== targetWidth || startupCanvas.height !== targetHeight) {
    startupCanvas.width = targetWidth;
    startupCanvas.height = targetHeight;
  }

  startupContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  startupContext.imageSmoothingEnabled = true;
  startupContext.imageSmoothingQuality = 'high';
  startupContext.fillStyle = STARTUP_ANIMATION_BACKGROUND;
  startupContext.fillRect(0, 0, width, height);

  const stageScale = Math.min(width / frameBitmap.width, height / frameBitmap.height);
  const stageWidth = frameBitmap.width * stageScale;
  const stageHeight = frameBitmap.height * stageScale;
  const stageX = (width - stageWidth) / 2;
  const stageY = (height - stageHeight) / 2;
  startupContext.drawImage(frameBitmap, stageX, stageY, stageWidth, stageHeight);

  const { widthRatio, opacity } = getStartupLogoMotion(frameIndex);
  if (widthRatio === 0 || opacity === 0) return;

  const { x, y, width: logoSourceWidth, height: logoSourceHeight } = assets.logoBounds;
  const logoWidth = stageWidth * widthRatio;
  const logoHeight = logoWidth * (logoSourceHeight / logoSourceWidth);
  startupContext.globalAlpha = opacity;
  startupContext.drawImage(
    assets.logoBitmap,
    x,
    y,
    logoSourceWidth,
    logoSourceHeight,
    stageX + (stageWidth - logoWidth) / 2,
    stageY + (stageHeight - logoHeight) / 2,
    logoWidth,
    logoHeight
  );
  startupContext.globalAlpha = 1;
}

function releaseStartupAssets(assets, cachedFrames) {
  cachedFrames.forEach((bitmap) => bitmap.close());
  cachedFrames.clear();
  assets.frameBitmaps.forEach((bitmap) => bitmap.close());
  assets.frameBitmaps.clear();
  assets.logoBitmap.close();
  assets.frameBlobs.length = 0;
}

function playStartupAnimation(assets) {
  if (!assets || entranceState !== 'loading') return Promise.resolve();

  transitionEntranceState('intro');
  skipIntroButton.hidden = false;

  return new Promise((resolve) => {
    const frameCache = new Map(assets.frameBitmaps);
    assets.frameBitmaps.clear();
    const pendingFrames = new Set();
    let startedAt = null;
    let lastFrame = -1;
    let animationFrame = 0;
    let finished = false;

    function finish() {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(animationFrame);
      skipIntroButton.removeEventListener('click', finish);
      window.removeEventListener('keydown', handleKeyDown);
      skipIntroButton.hidden = true;
      releaseStartupAssets(assets, frameCache);
      resolve();
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') finish();
    }

    function queueFrame(index) {
      if (
        index >= STARTUP_ANIMATION_FRAME_COUNT
        || frameCache.has(index)
        || pendingFrames.has(index)
      ) return;

      pendingFrames.add(index);
      createImageBitmap(assets.frameBlobs[index])
        .then((bitmap) => {
          pendingFrames.delete(index);
          if (finished) {
            bitmap.close();
            return;
          }
          frameCache.set(index, bitmap);
        })
        .catch((error) => {
          pendingFrames.delete(index);
          console.error(`Could not decode intro frame ${index}:`, error);
          finish();
        });
    }

    function tick(time) {
      if (finished) return;
      if (startedAt === null) startedAt = time;
      const elapsed = time - startedAt;
      const frameIndex = Math.min(
        STARTUP_ANIMATION_FRAME_COUNT - 1,
        Math.floor((elapsed * STARTUP_ANIMATION_FPS) / 1000)
      );

      queueFrame(frameIndex);
      queueFrame(frameIndex + 1);
      queueFrame(frameIndex + 2);

      const bitmap = frameCache.get(frameIndex);
      if (bitmap && frameIndex !== lastFrame) {
        drawStartupFrame(bitmap, frameIndex, assets);
        lastFrame = frameIndex;
        for (const [index, cachedBitmap] of frameCache) {
          if (index < frameIndex) {
            cachedBitmap.close();
            frameCache.delete(index);
          }
        }
      }

      if (elapsed >= (STARTUP_ANIMATION_FRAME_COUNT / STARTUP_ANIMATION_FPS) * 1000) {
        finish();
        return;
      }
      animationFrame = window.requestAnimationFrame(tick);
    }

    skipIntroButton.addEventListener('click', finish);
    window.addEventListener('keydown', handleKeyDown);
    queueFrame(2);
    queueFrame(3);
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

function drawHeroFrame(canvas, context, bitmap, frame) {
  const { width, height } = resizeCanvas(canvas, context);
  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const drawWidth = bitmap.width * scale;
  const drawHeight = bitmap.height * scale;
  const x = (width - drawWidth) / 2;
  const y = (height - drawHeight) / 2;
  context.clearRect(0, 0, width, height);
  context.drawImage(bitmap, x, y, drawWidth, drawHeight);
}

function drawContactFrame(canvas, context, bitmap, frame) {
  const { width, height } = resizeCanvas(canvas, context);
  const [faceX, faceY, faceWidth, faceHeight] = frame.faceBox;
  const cropSize = Math.min(bitmap.width, bitmap.height, Math.max(320, faceWidth * 2.05));
  const sourceX = Math.max(0, Math.min(bitmap.width - cropSize, faceX + faceWidth / 2 - cropSize / 2));
  const sourceY = Math.max(0, Math.min(bitmap.height - cropSize, faceY + faceHeight / 2 - cropSize / 2));
  context.clearRect(0, 0, width, height);
  context.drawImage(bitmap, sourceX, sourceY, cropSize, cropSize, 0, 0, width, height);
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
  const cropSize = Math.min(bitmap.width, bitmap.height, Math.max(320, faceWidth * 2.05));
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
    gsap.set('.contact-portrait-wrap', { opacity: 1, scale: 1, y: 0 });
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
  const menuMarkInitials = menuMark.querySelector('.menu-mark-initials');
  const menuMarkName = document.getElementById('menu-mark-name');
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

    const targetRect = menuMarkName.getBoundingClientRect();
    const scale = Math.min(
      targetRect.width / sourceTextRect.width,
      targetRect.height / sourceTextRect.height
    );
    nameHandoffGeometry = {
      x: targetRect.left - sourceRect.left - (sourceTextRect.left - sourceRect.left) * scale,
      y: targetRect.top - sourceRect.top - (sourceTextRect.top - sourceRect.top) * scale,
      scale,
      markWidth: targetRect.width,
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
  nameHandoff.to(menuMark, {
    width: () => nameHandoffGeometry.markWidth,
    duration: 1,
    ease: 'none',
  }, 0);
  nameHandoff.to(fadingHeroCopy, { autoAlpha: 0, duration: 0.22, ease: 'none' }, 0);
  nameHandoff.to(menuMarkInitials, { opacity: 0, duration: 0.2, ease: 'none' }, 0.45);
  nameHandoff.to(menuMarkName, { opacity: 1, duration: 0.18, ease: 'none' }, 0.68);
  nameHandoff.to(heroName, { opacity: 0, duration: 0.08, ease: 'none' }, 0.92);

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

async function loadTrackingSet(theme, onAssetLoaded = null) {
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

  const [framesResult, centerResult] = await Promise.allSettled([
    preloadFrames(frames, config.resolvePath, onAssetLoaded),
    loadBitmap(config.centerUrl).then((bitmap) => {
      if (onAssetLoaded) onAssetLoaded();
      return bitmap;
    }),
  ]);
  if (framesResult.status === 'rejected' || centerResult.status === 'rejected') {
    if (framesResult.status === 'fulfilled') {
      framesResult.value.forEach((bitmap) => bitmap.close());
    }
    if (centerResult.status === 'fulfilled') centerResult.value.close();
    throw framesResult.status === 'rejected' ? framesResult.reason : centerResult.reason;
  }

  const frameBitmaps = framesResult.value;
  const centerBitmap = centerResult.value;
  const centerFrame = frames.find((frame) => frame.index === 0);
  if (!centerFrame) throw new Error(`The ${theme} tracking set has no camera-facing center frame.`);

  const spokeFps = spokesManifest.fps || 40;
  const heroTracker = createFaceTracker({
    frames,
    centerFrame,
    spokes: spokesManifest.sequences,
    spokeFps,
    initialAngle: 0,
  });
  const contactTracker = createFaceTracker({
    frames,
    centerFrame,
    spokes: spokesManifest.sequences,
    spokeFps,
    initialAngle: 0,
  });
  if (reduceMotion) heroTracker.setTarget(0, true);
  contactTracker.setTarget(0, true);

  return {
    frames,
    frameBitmaps,
    centerBitmap,
    centerFrame,
    heroTracker,
    contactTracker,
  };
}

async function start() {
  reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const initialTheme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  const alternateTheme = initialTheme === 'light' ? 'dark' : 'light';
  preloadAssetsLoaded = 0;
  preloadAssetsTotal = TRACKING_CONFIGS[initialTheme].expectedFrames
    + 3
    + 2
    + (reduceMotion ? 0 : STARTUP_ANIMATION_FRAME_COUNT + 1);
  updatePreloadProgress();

  const initialTrackingPromise = loadTrackingSet(initialTheme, markPreloadAsset);
  const fontPromise = Promise.allSettled([
    document.fonts.load('400 16px "Geist Variable"'),
    document.fonts.load('400 16px "Dancing Script"'),
  ]).then((results) => {
    results.forEach((result) => {
      if (result.status === 'rejected') {
        console.warn('A portfolio font could not be preloaded; the CSS fallback will be used:', result.reason);
      }
      markPreloadAsset();
    });
  });
  const startupVariant = window.matchMedia('(max-width: 620px)').matches ? 'mobile' : 'desktop';
  const startupAssetsPromise = reduceMotion
    ? Promise.resolve(null)
    : preloadStartupSequence(startupVariant).catch((error) => {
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
    if (startupAssets) releaseStartupAssets(startupAssets, new Map());
    throw trackingResult.status === 'rejected' ? trackingResult.reason : fontsResult.reason;
  }

  const initialSet = trackingResult.value;
  let activeSet = initialSet;
  const trackingSets = { [initialTheme]: activeSet };
  const alternatePromise = loadTrackingSet(alternateTheme)
    .then((set) => {
      trackingSets[alternateTheme] = set;
      return set;
    })
    .catch((error) => {
      console.warn(`Background preload for ${alternateTheme} tracking set failed:`, error);
      return null;
    });

  if (startupAssets) {
    preloadNote.textContent = 'Everything is ready. Starting the intro…';
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    await playStartupAnimation(startupAssets);
  } else if (reduceMotion) {
    preloadNote.textContent = 'Opening your portfolio…';
  }

  let heroHasPointer = false;
  let contactHasPointer = false;
  let heroPointerTarget = { angle: 0, centered: false };
  let contactPointerTarget = { angle: 0, centered: true };
  let heroScrollActive = false;
  let idleAngle = 0;

  function drawHero(result) {
    const frame = result.centered ? activeSet.centerFrame : result.frame;
    const image = result.centered ? activeSet.centerBitmap : activeSet.frameBitmaps.get(frame.file);
    if (!image) throw new Error(`The decoded portrait frame is missing: ${frame.file}`);
    drawHeroFrame(heroCanvas, heroContext, image, frame);
  }

  function drawContact(result) {
    const frame = result.centered ? activeSet.centerFrame : result.frame;
    const image = result.centered ? activeSet.centerBitmap : activeSet.frameBitmaps.get(frame.file);
    if (!image) throw new Error(`The decoded contact frame is missing: ${frame.file}`);
    drawContactFrame(contactCanvas, contactContext, image, frame);
  }

  window.addEventListener('portfolio-theme-change', async (event) => {
    const nextTheme = event.detail?.theme === 'light' ? 'light' : 'dark';
    const nextSet = trackingSets[nextTheme] || (await alternatePromise);
    if (!nextSet || document.documentElement.dataset.theme !== nextTheme) return;
    activeSet = nextSet;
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

  setCustomCursor();
  let pageTransition = null;
  const drawerController = initNavigationDrawer(() => (pageTransition ? pageTransition.isBusy() : false));
  pageTransition = createPageTransitionController(lenis, drawerController.close, updateScrollTracking);
  initAnimations();
  drawHero({ frame: activeSet.centerFrame, centered: reduceMotion });
  drawContact({ frame: activeSet.centerFrame, centered: true });
  transitionEntranceState('ready');

  if (window.location.hash && window.location.hash !== '#hero') {
    const initialTarget = document.querySelector(window.location.hash);
    if (initialTarget) {
      pageTransition.scrollToTargetImmediate(initialTarget, window.location.hash);
      pageTransition.syncActiveLinks(window.location.hash);
    }
  }

  const redrawStatic = () => {
    drawHero({ frame: activeSet.centerFrame, centered: true });
    drawContact({ frame: activeSet.centerFrame, centered: true });
  };
  document.addEventListener('fullscreenchange', () => {
    ScrollTrigger.refresh();
    if (reduceMotion) redrawStatic();
  });

  if (reduceMotion) {
    window.addEventListener('resize', redrawStatic, { passive: true });
    return;
  }

  let lastTime = 0;
  function render(time) {
    const dt = lastTime === 0 ? 1 / 60 : Math.min((time - lastTime) / 1000, 1 / 30);
    lastTime = time;

    if (heroScrollActive) {
      activeSet.heroTracker.setTarget(90, false);
    } else if (heroHasPointer) {
      activeSet.heroTracker.setTarget(heroPointerTarget.angle, heroPointerTarget.centered);
    } else {
      idleAngle = (idleAngle + 18 * dt) % 360;
      activeSet.heroTracker.setTarget(idleAngle, false);
    }

    if (!contactHasPointer) {
      activeSet.contactTracker.setTarget(0, true);
    }

    const heroResult = renderTrackingTick(activeSet.heroTracker, dt);
    const contactResult = renderTrackingTick(activeSet.contactTracker, dt);
    drawHero(heroResult);
    drawContact(contactResult);
    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
  ScrollTrigger.refresh();
}

function initMusicPlayer() {
  const player = document.getElementById('music-player');
  const toggleBtn = document.getElementById('music-toggle');
  const panel = document.getElementById('music-panel');
  const closeBtn = document.getElementById('music-close');
  const playBtn = document.getElementById('music-play-btn');
  const seekInput = document.getElementById('music-seek');
  const currentTimeEl = document.getElementById('music-current-time');
  const durationEl = document.getElementById('music-duration');
  const muteBtn = document.getElementById('music-mute-btn');
  const volumeInput = document.getElementById('music-volume');
  const statusEl = document.getElementById('music-status');
  const titleEl = document.getElementById('music-title');
  const artistEl = document.getElementById('music-artist');

  if (!player || !toggleBtn || !panel || !playBtn) return;

  const MUSIC_TRACK = {
    title: 'Bring Me Back Whole',
    artist: 'ADITYA SOOD',
    sources: [
      '/music/bring-me-back-whole.mp3',
      '/music/bring-me-back-whole.wav',
    ],
  };

  titleEl.textContent = MUSIC_TRACK.title;
  artistEl.textContent = MUSIC_TRACK.artist;

  const audio = new Audio();
  audio.preload = 'metadata';
  audio.volume = Number(volumeInput.value) || 0.8;

  let sourceIndex = 0;
  let isOpen = false;
  let isSeeking = false;
  let lastVolume = audio.volume > 0 ? audio.volume : 0.8;
  let playbackUnavailable = false;

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const whole = Math.floor(seconds);
    const mins = Math.floor(whole / 60);
    const secs = whole % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }

  function setStatus(message = '') {
    statusEl.textContent = message;
    statusEl.hidden = !message;
  }

  function setSliderFill(input, percent) {
    const clamped = Math.max(0, Math.min(100, percent));
    input.style.setProperty('--slider-pct', `${clamped}%`);
  }

  function syncPlayState(isPlaying) {
    player.dataset.playing = String(isPlaying);
    playBtn.setAttribute('aria-pressed', String(isPlaying));
    playBtn.setAttribute(
      'aria-label',
      isPlaying ? `Pause ${MUSIC_TRACK.title}` : `Play ${MUSIC_TRACK.title}`
    );
  }

  function syncVolumeUI() {
    const muted = audio.muted || audio.volume === 0;
    muteBtn.classList.toggle('is-muted', muted);
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
    const displayVol = audio.muted ? 0 : audio.volume;
    volumeInput.value = String(displayVol);
    setSliderFill(volumeInput, displayVol * 100);
  }

  function syncProgressUI() {
    if (isSeeking) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    currentTimeEl.textContent = formatTime(current);
    durationEl.textContent = formatTime(duration);
    const percent = duration > 0 ? (current / duration) * 100 : 0;
    seekInput.value = String(percent);
    setSliderFill(seekInput, percent);
  }

  function loadCurrentSource() {
    playbackUnavailable = false;
    setStatus('');
    audio.src = MUSIC_TRACK.sources[sourceIndex];
    audio.load();
  }

  function setOpen(nextOpen, restoreFocus = false) {
    if (isOpen === nextOpen) return;
    isOpen = nextOpen;
    player.dataset.open = String(isOpen);
    panel.setAttribute('aria-hidden', String(!isOpen));
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    toggleBtn.setAttribute('aria-label', isOpen ? 'Close music player' : 'Open music player');
    if (isOpen) {
      playBtn.focus({ preventScroll: true });
    } else if (restoreFocus) {
      toggleBtn.focus({ preventScroll: true });
    }
  }

  audio.addEventListener('loadedmetadata', () => {
    playbackUnavailable = false;
    setStatus('');
    syncProgressUI();
  });

  audio.addEventListener('durationchange', syncProgressUI);
  audio.addEventListener('timeupdate', syncProgressUI);
  audio.addEventListener('play', () => syncPlayState(true));
  audio.addEventListener('pause', () => syncPlayState(false));
  audio.addEventListener('volumechange', syncVolumeUI);

  audio.addEventListener('ended', () => {
    audio.currentTime = 0;
    syncPlayState(false);
    syncProgressUI();
  });

  audio.addEventListener('error', () => {
    if (sourceIndex < MUSIC_TRACK.sources.length - 1) {
      sourceIndex += 1;
      loadCurrentSource();
      return;
    }
    playbackUnavailable = true;
    syncPlayState(false);
    setStatus('Audio unavailable. Place bring-me-back-whole.wav or .mp3 in public/music/.');
  });

  toggleBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    setOpen(!isOpen, isOpen);
  });

  closeBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    setOpen(false, true);
  });

  panel.addEventListener('click', (event) => {
    event.stopPropagation();
  });

  document.addEventListener('click', (event) => {
    if (isOpen && !player.contains(event.target)) {
      setOpen(false);
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen) {
      setOpen(false, true);
    }
  });

  playBtn.addEventListener('click', async () => {
    if (playbackUnavailable) {
      sourceIndex = 0;
      loadCurrentSource();
    }
    if (!audio.paused) {
      audio.pause();
      return;
    }
    try {
      setStatus('');
      await audio.play();
    } catch (error) {
      syncPlayState(false);
      setStatus(
        error?.name === 'NotAllowedError'
          ? 'Playback blocked by browser. Click play again.'
          : 'Unable to play this track right now.'
      );
    }
  });

  seekInput.addEventListener('input', () => {
    isSeeking = true;
    const percent = Number(seekInput.value) || 0;
    setSliderFill(seekInput, percent);
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    if (duration > 0) {
      currentTimeEl.textContent = formatTime((percent / 100) * duration);
    }
  });

  const commitSeek = () => {
    if (!isSeeking) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const percent = Number(seekInput.value) || 0;
    if (duration > 0) {
      audio.currentTime = (percent / 100) * duration;
    }
    isSeeking = false;
    syncProgressUI();
  };

  seekInput.addEventListener('change', commitSeek);
  seekInput.addEventListener('pointerup', commitSeek);

  volumeInput.addEventListener('input', () => {
    const nextVolume = Number(volumeInput.value);
    audio.volume = nextVolume;
    audio.muted = nextVolume === 0;
    if (nextVolume > 0) lastVolume = nextVolume;
    syncVolumeUI();
  });

  muteBtn.addEventListener('click', () => {
    if (audio.muted || audio.volume === 0) {
      audio.muted = false;
      audio.volume = lastVolume > 0 ? lastVolume : 0.8;
    } else {
      lastVolume = audio.volume;
      audio.muted = true;
    }
    syncVolumeUI();
  });

  syncVolumeUI();
  syncPlayState(false);
  loadCurrentSource();
}

initResumeAuth();
initMusicPlayer();

start().catch((error) => {
  frameCount.textContent = 'Load failed';
  frameProgressTrack.setAttribute('aria-valuetext', 'Loading failed');
  preloadNote.textContent = 'The portrait frames could not be decoded. Refresh to try again.';
  console.error('Portfolio initialization failed:', error);
});
