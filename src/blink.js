const SOURCE_WIDTH = 1280;

const LEFT_EYE = {
  inner: [606.5, 289.5],
  topC1: [593, 261.0],
  topC2: [558, 261.0],
  outer: [541.5, 285.5],
  botC1: [593, 302.5],
  botC2: [558, 302.5],
  closedInner: [606.5, 290.9],
  closedC1: [592, 302.2],
  closedC2: [559, 302.0],
  closedOuter: [541.5, 287.7],
  lidTop: [100, 60, 38],
  lidMid: [130, 83, 50],
  lidLow: [106, 65, 39],
  lidHi: [156, 106, 64],
  hiX: 577.5,
  inkColor: 'rgb(20, 10, 6)',
};

const RIGHT_EYE = {
  inner: [665.0, 289.5],
  topC1: [678, 261.0],
  topC2: [715, 261.0],
  outer: [732.5, 286.0],
  botC1: [678, 302.5],
  botC2: [715, 302.5],
  closedInner: [665.0, 290.9],
  closedC1: [680, 302.2],
  closedC2: [714, 302.0],
  closedOuter: [732.5, 288.2],
  lidTop: [120, 74, 47],
  lidMid: [168, 118, 72],
  lidLow: [128, 80, 49],
  lidHi: [202, 152, 95],
  hiX: 707.0,
  inkColor: 'rgb(20, 10, 6)',
};

const EYES = [LEFT_EYE, RIGHT_EYE];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpPt(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

function evalCubic(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return [
    mt2 * mt * p0[0] + 3 * mt2 * t * p1[0] + 3 * mt * t2 * p2[0] + t2 * t * p3[0],
    mt2 * mt * p0[1] + 3 * mt2 * t * p1[1] + 3 * mt * t2 * p2[1] + t2 * t * p3[1],
  ];
}

function evalCubicTangent(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return [
    3 * mt * mt * (p1[0] - p0[0]) + 6 * mt * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
    3 * mt * mt * (p1[1] - p0[1]) + 6 * mt * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
  ];
}

function rgba(rgb, alpha = 1) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function drawTaperedLash(ctx, p0, c1, c2, p3, midThick, cornerThick, color) {
  const segments = 28;
  const upper = [];
  const lower = [];
  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    const pt = evalCubic(p0, c1, c2, p3, u);
    const tan = evalCubicTangent(p0, c1, c2, p3, u);
    const len = Math.hypot(tan[0], tan[1]) || 1;
    const nx = -tan[1] / len;
    const ny = tan[0] / len;
    const taper = Math.sin(u * Math.PI) ** 0.65;
    const half = (cornerThick + (midThick - cornerThick) * taper) * 0.5;
    upper.push([pt[0] + nx * half, pt[1] + ny * half]);
    lower.push([pt[0] - nx * half, pt[1] - ny * half]);
  }

  ctx.beginPath();
  ctx.moveTo(upper[0][0], upper[0][1]);
  for (let i = 1; i < upper.length; i += 1) {
    ctx.lineTo(upper[i][0], upper[i][1]);
  }
  for (let i = lower.length - 1; i >= 0; i -= 1) {
    ctx.lineTo(lower[i][0], lower[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawEyeBlink(ctx, eye, progress) {
  const drop = progress ** 0.9;
  const curInner = lerpPt(eye.inner, eye.closedInner, drop);
  const curC1 = lerpPt(eye.topC1, eye.closedC1, drop);
  const curC2 = lerpPt(eye.topC2, eye.closedC2, drop);
  const curOuter = lerpPt(eye.outer, eye.closedOuter, drop);

  const topInner = [eye.inner[0], eye.inner[1] - 0.5];
  const topC1 = [eye.topC1[0], eye.topC1[1] - 4.5];
  const topC2 = [eye.topC2[0], eye.topC2[1] - 4.5];
  const topOuter = [eye.outer[0], eye.outer[1] - 0.5];

  const padDown = 2.8 * (drop ** 0.55);
  const botEdgeY = lerp(266, 302, drop);

  ctx.save();
  // Clip cleanly to slightly enlarged open socket so corners never bleed outside.
  ctx.beginPath();
  ctx.moveTo(eye.inner[0], eye.inner[1] - 0.5);
  ctx.bezierCurveTo(
    eye.topC1[0], eye.topC1[1] - 4.8,
    eye.topC2[0], eye.topC2[1] - 4.8,
    eye.outer[0], eye.outer[1] - 0.5
  );
  ctx.bezierCurveTo(
    eye.botC2[0], eye.botC2[1] + 3.8,
    eye.botC1[0], eye.botC1[1] + 3.8,
    eye.inner[0], eye.inner[1] + 0.5
  );
  ctx.closePath();
  ctx.clip();

  // Descending eyelid polygon extending slightly past the moving lash line to hide the sclera rim.
  ctx.beginPath();
  ctx.moveTo(topInner[0], topInner[1]);
  ctx.bezierCurveTo(topC1[0], topC1[1], topC2[0], topC2[1], topOuter[0], topOuter[1]);
  ctx.lineTo(curOuter[0], curOuter[1] + padDown);
  ctx.bezierCurveTo(
    curC2[0], curC2[1] + padDown,
    curC1[0], curC1[1] + padDown,
    curInner[0], curInner[1] + padDown
  );
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 263, 0, botEdgeY);
  grad.addColorStop(0, rgba(eye.lidTop));
  grad.addColorStop(0.38, rgba(eye.lidMid));
  grad.addColorStop(0.76, rgba(eye.lidMid));
  grad.addColorStop(1, rgba(eye.lidLow));
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle eyeball dome highlight shifted slightly toward the warm key light.
  const hiY = lerp(266, 283, drop);
  const hiRadius = lerp(16, 28, drop);
  const dome = ctx.createRadialGradient(eye.hiX, hiY, 1, eye.hiX, hiY, hiRadius);
  const hiAlpha = 0.62 * (0.3 + 0.7 * drop);
  dome.addColorStop(0, rgba(eye.lidHi, hiAlpha));
  dome.addColorStop(0.55, rgba(eye.lidHi, hiAlpha * 0.35));
  dome.addColorStop(1, rgba(eye.lidHi, 0));
  ctx.fillStyle = dome;
  ctx.fill();

  // Softly blend upper eyelid boundary into the original crease shadow.
  ctx.beginPath();
  ctx.moveTo(topInner[0], topInner[1]);
  ctx.bezierCurveTo(topC1[0], topC1[1], topC2[0], topC2[1], topOuter[0], topOuter[1]);
  ctx.strokeStyle = rgba(eye.lidTop, 0.38);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();

  // Crisp tapered upper lash ink line matching the illustration stroke weight.
  const midThick = 4.9 - 1.1 * drop;
  drawTaperedLash(ctx, curInner, curC1, curC2, curOuter, midThick, 1.6, eye.inkColor);
}

export function drawCharacterBlink(ctx, bitmap, progress, transform) {
  if (!ctx || !bitmap || progress <= 0.005) return;
  const srcScale = bitmap.width / SOURCE_WIDTH;
  if (srcScale <= 0) return;

  ctx.save();
  if (transform.mode === 'contact') {
    const cropScale = transform.width / transform.cropSize;
    ctx.scale(cropScale * srcScale, cropScale * srcScale);
    ctx.translate(-transform.sourceX / srcScale, -transform.sourceY / srcScale);
  } else {
    ctx.translate(transform.x, transform.y);
    ctx.scale(transform.scale * srcScale, transform.scale * srcScale);
  }

  for (let i = 0; i < EYES.length; i += 1) {
    drawEyeBlink(ctx, EYES[i], progress);
  }
  ctx.restore();
}

export function createBlinkController({
  initialDelayMin = 0.85,
  initialDelayMax = 1.4,
  minInterval = 2.6,
  maxInterval = 5.4,
  doubleBlinkChance = 0.22,
} = {}) {
  const CLOSE_DURATION = 0.072;
  const HOLD_DURATION = 0.032;
  const OPEN_DURATION = 0.105;
  const DOUBLE_GAP_DURATION = 0.12;

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  let phase = 'waiting';
  let timer = randomBetween(initialDelayMin, initialDelayMax);
  let pendingDouble = false;
  let value = 0;

  function tick(deltaSeconds = 1 / 60) {
    const dt = Math.max(0, Math.min(deltaSeconds, 0.1));
    timer -= dt;

    if (phase === 'waiting') {
      value = 0;
      if (timer <= 0) {
        phase = 'closing';
        timer = CLOSE_DURATION;
        pendingDouble = Math.random() < doubleBlinkChance;
      }
      return value;
    }

    if (phase === 'closing') {
      const t = 1 - Math.max(0, timer) / CLOSE_DURATION;
      value = t ** 1.3;
      if (timer <= 0) {
        value = 1;
        phase = 'holding';
        timer = HOLD_DURATION;
      }
      return value;
    }

    if (phase === 'holding') {
      value = 1;
      if (timer <= 0) {
        phase = 'opening';
        timer = OPEN_DURATION;
      }
      return value;
    }

    if (phase === 'opening') {
      const t = 1 - Math.max(0, timer) / OPEN_DURATION;
      value = Math.max(0, (1 - t) ** 2.0);
      if (timer <= 0) {
        value = 0;
        if (pendingDouble) {
          pendingDouble = false;
          phase = 'double-gap';
          timer = DOUBLE_GAP_DURATION;
        } else {
          phase = 'waiting';
          timer = randomBetween(minInterval, maxInterval);
        }
      }
      return value;
    }

    if (phase === 'double-gap') {
      value = 0;
      if (timer <= 0) {
        phase = 'closing';
        timer = CLOSE_DURATION * 0.92;
      }
      return value;
    }

    return value;
  }

  function triggerSoon(delaySeconds = 0.5) {
    if (phase === 'waiting' && timer > delaySeconds) {
      timer = delaySeconds;
    }
  }

  function reset() {
    phase = 'waiting';
    timer = randomBetween(minInterval, maxInterval);
    pendingDouble = false;
    value = 0;
  }

  return {
    tick,
    triggerSoon,
    reset,
    get value() {
      return value;
    },
  };
}
