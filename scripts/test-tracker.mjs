import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  buildAngleLookup,
  createFaceTracker,
  renderTrackingTick,
  shortestAngleDelta,
} from '../src/tracker.js';

const manifest = JSON.parse(
  await readFile(new URL('../public/tracking/frames.json', import.meta.url), 'utf8')
);
const spokes = JSON.parse(
  await readFile(new URL('../public/tracking/spokes.json', import.meta.url), 'utf8')
);
const centerFrame = manifest.frames.find((frame) => frame.index === 0);
const circle = manifest.frames.filter((frame) => !frame.center);
const circlePosition = new Map(circle.map((frame, position) => [frame.index, position]));

assert.equal(manifest.frames.length, 240, 'all source frames must be included');
assert.equal(buildAngleLookup(manifest.frames).length, 720, 'lookup uses half-degree steps');
assert.equal(shortestAngleDelta(350, 10), 20);
assert.equal(shortestAngleDelta(10, 350), -20);

const tracker = createFaceTracker({
  frames: manifest.frames,
  centerFrame,
  spokes: spokes.sequences,
  initialAngle: 0,
});
tracker.setTarget(190, false);

const shownFrames = [];
const circularSteps = [];
let previousIndex = tracker.currentFrame.index;
for (let tick = 0; tick < 60; tick += 1) {
  const result = renderTrackingTick(tracker, 1 / 60);
  assert.ok(result.frame, `tick ${tick + 1} must draw one still`);
  assert.equal(result.centered, false);
  shownFrames.push(result.frame.index);

  const previousPosition = circlePosition.get(previousIndex);
  const currentPosition = circlePosition.get(result.frame.index);
  const rawStep = Math.abs(currentPosition - previousPosition);
  const circularStep = Math.min(rawStep, circle.length - rawStep);
  circularSteps.push(circularStep);
  previousIndex = result.frame.index;
}

assert.ok(Math.max(...circularSteps) <= 3, 'a fast turn advances at most three adjacent stills per tick');
assert.ok(circularSteps.some((step) => step > 0), 'the target turn must advance through frames');
console.log('Fixed 1/60 s render ticks; source frame shown (circular frame step):');
shownFrames.forEach((frame, index) => {
  console.log(`${String(index + 1).padStart(2, '0')}: ${String(frame).padStart(4, '0')} (${circularSteps[index]})`);
});

const spokeTracker = createFaceTracker({
  frames: manifest.frames,
  centerFrame,
  spokes: spokes.sequences,
  initialAngle: 0,
});
spokeTracker.setTarget(0, true);
assert.equal(renderTrackingTick(spokeTracker).centered, true);
spokeTracker.setTarget(315, false);
const outwardFrame = renderTrackingTick(spokeTracker).frame;
assert.ok(spokes.sequences.centerToUpperRight.includes(outwardFrame.file));
spokeTracker.setTarget(0, true);
const reversedFrame = renderTrackingTick(spokeTracker).frame;
assert.ok(spokes.sequences.upperRightToCenter.includes(reversedFrame.file));
console.log('Upper-right center spokes start and reverse in response to a changed target.');

// Also verify the 240-frame dark mode tracking set and 270° straight-above approach
const darkManifest = JSON.parse(
  await readFile(new URL('../public/tracking/dark/frames.json', import.meta.url), 'utf8')
);
const darkSpokes = JSON.parse(
  await readFile(new URL('../public/tracking/dark/spokes.json', import.meta.url), 'utf8')
);
assert.equal(darkManifest.frames.length, 240, 'dark mode must include all 240 original frames');
const darkCenter = darkManifest.frames.find((frame) => frame.index === 0);
const darkTracker = createFaceTracker({
  frames: darkManifest.frames,
  centerFrame: darkCenter,
  spokes: darkSpokes.sequences,
  spokeFps: darkSpokes.fps,
  initialAngle: 270,
});
darkTracker.setTarget(270, true);
const aboveSpokeFrame = renderTrackingTick(darkTracker).frame;
assert.ok(
  darkSpokes.sequences.upperRightToCenter.includes(aboveSpokeFrame.file),
  'approaching from directly above (270 deg) must trigger smooth spoke transition to center'
);
console.log('Dark mode 240-frame set and straight-above (270 deg) center transition verified.');
