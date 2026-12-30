export const LOOKUP_STEP_DEGREES = 0.5;
const LOOKUP_SIZE = 360 / LOOKUP_STEP_DEGREES;
const SPOKE_PAIRS = {
  centerToUpperRight: 'upperRightToCenter',
  upperRightToCenter: 'centerToUpperRight',
  centerToUpperLeft: 'upperLeftToCenter',
  upperLeftToCenter: 'centerToUpperLeft',
};

export function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

export function shortestAngleDelta(from, to) {
  return ((normalizeAngle(to) - normalizeAngle(from) + 540) % 360) - 180;
}

export function renderTrackingTick(tracker, deltaSeconds = 1 / 60) {
  return tracker.tick(deltaSeconds);
}

function angularDistance(a, b) {
  return Math.abs(shortestAngleDelta(a, b));
}

export function buildAngleLookup(frames) {
  const directionalFrames = frames.filter((frame) => !frame.center);
  if (directionalFrames.length === 0) {
    throw new Error('Cannot build the gaze lookup without directional frames.');
  }

  return Array.from({ length: LOOKUP_SIZE }, (_, step) => {
    const angle = step * LOOKUP_STEP_DEGREES;
    return directionalFrames.reduce((closest, frame) =>
      angularDistance(frame.angle, angle) < angularDistance(closest.angle, angle)
        ? frame
        : closest
    );
  });
}

function isUpperRight(angle) {
  return angle >= 270 && angle < 360;
}

function isUpperLeft(angle) {
  return angle > 180 && angle < 270;
}

export function createFaceTracker({
  frames,
  centerFrame,
  spokes = {},
  spokeFps = 40,
  initialAngle = 0,
  maxTurnSpeed = 420,
  maxFrameStep = 3,
  easingPer60HzTick = 0.16,
}) {
  if (!centerFrame || !Array.isArray(frames) || frames.length === 0) {
    throw new Error('Face tracking requires frame metadata and a center frame.');
  }

  const lookup = buildAngleLookup(frames);
  const directionalFrames = frames.filter((frame) => !frame.center);
  const directionalPosition = new Map(
    directionalFrames.map((frame, position) => [frame.index, position])
  );
  const frameByFile = new Map(frames.map((frame) => [frame.file, frame]));
  const spokeFrames = Object.fromEntries(
    Object.entries(spokes).map(([key, files]) => [
      key,
      files.map((file) => {
        const frame = frameByFile.get(file);
        if (!frame) throw new Error(`Spoke frame is missing from frames.json: ${file}`);
        return frame;
      }),
    ])
  );

  let currentAngle = normalizeAngle(initialAngle);
  let targetAngle = currentAngle;
  let centerTarget = false;
  let currentFrame = lookup[Math.round(currentAngle / LOOKUP_STEP_DEGREES) % LOOKUP_SIZE];
  let circlePosition = directionalPosition.get(currentFrame.index);
  let activeSpoke = null;

  function getNearestFrame(angle) {
    const lookupIndex = Math.round(normalizeAngle(angle) / LOOKUP_STEP_DEGREES) % LOOKUP_SIZE;
    return lookup[lookupIndex];
  }

  function beginSpoke(key, currentFile = null) {
    const sequence = spokeFrames[key];
    if (!sequence?.length) return false;
    const matchingPosition = currentFile
      ? sequence.findIndex((frame) => frame.file === currentFile)
      : -1;
    activeSpoke = {
      key,
      sequence,
      position: matchingPosition >= 0 ? matchingPosition : 0,
      elapsed: 0,
    };
    currentFrame = sequence[activeSpoke.position];
    const nextPosition = directionalPosition.get(currentFrame.index);
    if (nextPosition !== undefined) circlePosition = nextPosition;
    return true;
  }

  function changeSpokeDirection(nextCentered) {
    if (!activeSpoke) return;
    const pairedKey = SPOKE_PAIRS[activeSpoke.key];
    const pairedSequence = spokeFrames[pairedKey];
    if (!pairedSequence) {
      activeSpoke = null;
      return;
    }

    const matchingPosition = pairedSequence.findIndex(
      (frame) => frame.file === currentFrame.file
    );
    if (matchingPosition < 0) {
      activeSpoke = null;
      return;
    }

    activeSpoke = {
      key: pairedKey,
      sequence: pairedSequence,
      position: matchingPosition,
      elapsed: 0,
    };
    centerTarget = nextCentered;
  }

  function setTarget(angle, centered = false) {
    targetAngle = normalizeAngle(angle);
    if (centered === centerTarget) return;

    if (activeSpoke) {
      changeSpokeDirection(centered);
      centerTarget = centered;
      return;
    }

    if (centered) {
      if (isUpperRight(currentAngle)) beginSpoke('upperRightToCenter', currentFrame.file);
      else if (isUpperLeft(currentAngle)) beginSpoke('upperLeftToCenter', currentFrame.file);
    } else if (centerTarget && isUpperRight(targetAngle)) {
      beginSpoke('centerToUpperRight');
    } else if (centerTarget && isUpperLeft(targetAngle)) {
      beginSpoke('centerToUpperLeft');
    }
    centerTarget = centered;
  }

  function tick(deltaSeconds = 1 / 60) {
    const dt = Math.max(0, Math.min(deltaSeconds, 0.1));

    if (activeSpoke) {
      activeSpoke.elapsed += dt;
      const stepDuration = 1 / spokeFps;
      while (activeSpoke && activeSpoke.elapsed >= stepDuration) {
        activeSpoke.elapsed -= stepDuration;
        const nextPosition = activeSpoke.position + 1;
        if (nextPosition >= activeSpoke.sequence.length) {
          activeSpoke = null;
          if (centerTarget) return { frame: centerFrame, centered: true };
          break;
        }
        activeSpoke.position = nextPosition;
        currentFrame = activeSpoke.sequence[nextPosition];
        const framePosition = directionalPosition.get(currentFrame.index);
        if (framePosition !== undefined) circlePosition = framePosition;
      }
      if (activeSpoke) return { frame: currentFrame, centered: false };
    }

    if (centerTarget) return { frame: centerFrame, centered: true };

    const difference = shortestAngleDelta(currentAngle, targetAngle);
    const ease = 1 - (1 - easingPer60HzTick) ** (dt * 60);
    const easedDifference = difference * ease;
    const maximumStep = maxTurnSpeed * dt;
    const angleStep = Math.max(-maximumStep, Math.min(maximumStep, easedDifference));
    currentAngle = normalizeAngle(currentAngle + angleStep);

    const desiredFrame = getNearestFrame(currentAngle);
    const desiredPosition = directionalPosition.get(desiredFrame.index);
    if (desiredPosition !== undefined) {
      const direction = Math.sign(angleStep);
      let frameDifference = desiredPosition - circlePosition;
      const count = directionalFrames.length;
      if (direction > 0 && frameDifference < 0) frameDifference += count;
      else if (direction < 0 && frameDifference > 0) frameDifference -= count;
      else if (direction === 0) {
        if (frameDifference > count / 2) frameDifference -= count;
        if (frameDifference < -count / 2) frameDifference += count;
      }

      const frameStep = Math.max(-maxFrameStep, Math.min(maxFrameStep, frameDifference));
      circlePosition = (circlePosition + frameStep + count) % count;
      currentFrame = directionalFrames[Math.round(circlePosition)];
    }

    return { frame: currentFrame, centered: false };
  }

  function syncState(angle, centered = false) {
    activeSpoke = null;
    currentAngle = normalizeAngle(angle);
    targetAngle = currentAngle;
    centerTarget = centered;
    currentFrame = getNearestFrame(currentAngle);
    const framePosition = directionalPosition.get(currentFrame.index);
    if (framePosition !== undefined) circlePosition = framePosition;
  }

  return {
    tick,
    setTarget,
    syncState,
    get currentAngle() {
      return currentAngle;
    },
    get currentFrame() {
      return currentFrame;
    },
    get isCentered() {
      return centerTarget;
    },
  };
}
