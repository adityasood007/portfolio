import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CV_BYTES,
  MAX_IMAGE_BYTES,
  detectImageMime,
  isPdfBuffer,
  isSafeUrl,
  isValidObjectId,
  slugify,
  validateCvUpload,
  validateEducationInput,
  validateExperienceInput,
  validateMediaUpload,
  validateMessageUpdate,
  validatePasswordChange,
  validateProfileInput,
  validateProjectInput,
  validateSkillInput,
} from '../server/utils/validators.js';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const TINY_PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'ascii');
const TINY_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const TINY_GIF = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00', 'binary');
const TINY_WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(4)]);

test('isSafeUrl blocks dangerous protocols and accepts safe URLs', () => {
  assert.equal(isSafeUrl('https://adityasood.in'), true);
  assert.equal(isSafeUrl('http://localhost:3001/test'), true);
  assert.equal(isSafeUrl('/api/media/abc/file'), true);
  assert.equal(isSafeUrl('//evil.example/x'), false);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeUrl('https://github.com/adityasood', { allowRelative: false }), true);
  assert.equal(isSafeUrl('/relative', { allowRelative: false }), false);
});

test('slugify and isValidObjectId', () => {
  assert.equal(slugify('Hello, World! 2026'), 'hello-world-2026');
  assert.equal(isValidObjectId('507f1f77bcf86cd799439011'), true);
  assert.equal(isValidObjectId('not-an-id'), false);
  assert.equal(isValidObjectId('123456789012'), false);
});

test('validateProfileInput validates email, URLs, and highlights', () => {
  const ok = validateProfileInput({
    name: 'Aditya Sood',
    email: 'aditya@adityasood.in',
    github: 'https://github.com/adityasood007',
    linkedin: 'https://linkedin.com/in/adityasood',
    highlights: [{ label: 'Projects', value: 12, suffix: '+', decimals: 0 }, { label: '', value: 5 }],
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.data.highlights.length, 1);

  const bad = validateProfileInput({
    name: 'A',
    email: 'not-email',
    github: 'javascript:alert(1)',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.github);
});

test('validateProjectInput covers full create and partial update', () => {
  const created = validateProjectInput({
    title: 'DevFolio Admin',
    summary: 'Full-stack admin dashboard built for portfolio management.',
    stack: 'Node.js, Express, MongoDB',
    image: '/api/media/507f1f77bcf86cd799439011/file',
    liveUrl: 'https://adityasood.in',
    featured: true,
    published: true,
  });
  assert.equal(created.valid, true);
  assert.equal(created.data.slug, 'devfolio-admin');
  assert.deepEqual(created.data.stack, ['Node.js', 'Express', 'MongoDB']);

  const partial = validateProjectInput({ published: false }, { partial: true });
  assert.equal(partial.valid, true);
  assert.equal(partial.data.published, false);
  assert.equal(partial.data.title, undefined);

  const bad = validateProjectInput({
    title: 'X',
    slug: 'BAD SLUG!',
    summary: 'short',
    repoUrl: 'ftp://example.com',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title && bad.errors.slug && bad.errors.summary && bad.errors.repoUrl);
});

test('validateSkillInput clamps proficiency and requires items', () => {
  const ok = validateSkillInput({
    domain: 'Backend',
    items: [{ name: 'Node.js', level: 150, note: 'APIs' }],
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.data.items[0].level, 100);

  const bad = validateSkillInput({ domain: 'B', items: [] });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.domain && bad.errors.items);
});

test('validateExperienceInput and validateEducationInput validate required fields', () => {
  assert.equal(validateExperienceInput({ role: 'Engineer', company: 'Acme', period: '2025' }).valid, true);
  assert.equal(validateExperienceInput({ role: 'E', company: '', period: '' }).valid, false);

  assert.equal(validateEducationInput({ period: '2024 – PRESENT', title: 'MSc CS', organization: 'IU' }).valid, true);
  assert.equal(validateEducationInput({ period: '', title: 'M', organization: '' }).valid, false);
});

test('validateMessageUpdate checks status enum', () => {
  const ok = validateMessageUpdate({ status: 'read', notes: 'Replied via email' });
  assert.equal(ok.valid, true);
  assert.ok(ok.data.readAt instanceof Date);

  const unread = validateMessageUpdate({ status: 'unread' });
  assert.equal(unread.data.readAt, null);

  assert.equal(validateMessageUpdate({ status: 'deleted' }).valid, false);
});

test('validateCvUpload verifies genuine PDF magic bytes and size limit', () => {
  assert.equal(isPdfBuffer(TINY_PDF), true);
  assert.equal(isPdfBuffer(TINY_PNG), false);

  const ok = validateCvUpload({
    filename: '../Aditya Resume.pdf',
    data: `data:application/pdf;base64,${TINY_PDF.toString('base64')}`,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.data.filename, 'Aditya Resume.pdf');

  const spoofed = validateCvUpload({ filename: 'fake.pdf', data: TINY_PNG.toString('base64') });
  assert.equal(spoofed.valid, false);

  const oversized = Buffer.concat([Buffer.from('%PDF-1.4'), Buffer.alloc(MAX_CV_BYTES + 10)]);
  assert.equal(validateCvUpload({ filename: 'big.pdf', data: oversized.toString('base64') }).valid, false);
});

test('validateMediaUpload verifies image magic bytes and rejects SVG/text', () => {
  assert.equal(detectImageMime(TINY_PNG), 'image/png');
  assert.equal(detectImageMime(TINY_JPEG), 'image/jpeg');
  assert.equal(detectImageMime(TINY_GIF), 'image/gif');
  assert.equal(detectImageMime(TINY_WEBP), 'image/webp');
  assert.equal(detectImageMime(Buffer.from('<svg onload="alert(1)"></svg>')), null);

  const ok = validateMediaUpload({ filename: 'shot.png', data: TINY_PNG.toString('base64') });
  assert.equal(ok.valid, true);
  assert.equal(ok.data.mimeType, 'image/png');

  const svg = validateMediaUpload({
    filename: 'xss.svg',
    data: Buffer.from('<svg onload="alert(1)"></svg>').toString('base64'),
  });
  assert.equal(svg.valid, false);

  const tooBig = Buffer.concat([TINY_PNG, Buffer.alloc(MAX_IMAGE_BYTES + 10)]);
  assert.equal(validateMediaUpload({ filename: 'big.png', data: tooBig.toString('base64') }).valid, false);
});

test('validatePasswordChange enforces length and distinctness', () => {
  assert.equal(validatePasswordChange({ currentPassword: 'old', newPassword: 'short' }).valid, false);
  assert.equal(validatePasswordChange({ currentPassword: 'password123', newPassword: 'password123' }).valid, false);
  assert.equal(validatePasswordChange({ currentPassword: 'password123', newPassword: 'newPassword456!' }).valid, true);
});
