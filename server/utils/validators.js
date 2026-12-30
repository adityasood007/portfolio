import mongoose from 'mongoose';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
export const MAX_CV_BYTES = 4 * 1024 * 1024; // 4 MB raw PDF (~5.3 MB base64 JSON, safe under Netlify 6 MB limit)
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB raw image (~4 MB base64 JSON)

export function cleanString(value, max = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

export function cleanStringArray(value, { maxItems = 20, maxItemLength = 240 } = {}) {
  if (Array.isArray(value)) {
    return value
      .map((item) => cleanString(String(item ?? ''), maxItemLength))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  if (typeof value === 'string') {
    return value
      .split(/\r?\n|,/)
      .map((item) => item.trim().slice(0, maxItemLength))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  return [];
}

export function cleanLines(value, { maxItems = 20, maxItemLength = 400 } = {}) {
  if (Array.isArray(value)) {
    return value
      .map((item) => cleanString(String(item ?? ''), maxItemLength))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  if (typeof value === 'string') {
    return value
      .split(/\r?\n/)
      .map((item) => item.trim().slice(0, maxItemLength))
      .filter(Boolean)
      .slice(0, maxItems);
  }
  return [];
}

export function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function isSafeUrl(value, { allowRelative = true, allowEmpty = true } = {}) {
  if (!value) return allowEmpty;
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return allowEmpty;
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !/[\s<>"]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

export function sanitizeFilename(name, fallback = 'upload') {
  const leaf = String(name ?? fallback).split(/[/\\]/).pop() || fallback;
  const base = leaf
    .replace(/[^a-zA-Z0-9._ -]/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 120);
  return base || fallback;
}

export function decodeBase64Payload(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const stripped = raw.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=]+$/.test(stripped)) return null;
  const buffer = Buffer.from(stripped, 'base64');
  return buffer.length > 0 ? buffer : null;
}

export function isPdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

export function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // GIF: GIF87a / GIF89a
  const gif = buffer.subarray(0, 6).toString('ascii');
  if (gif === 'GIF87a' || gif === 'GIF89a') {
    return 'image/gif';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function validateProfileInput(body = {}) {
  const errors = {};
  const name = cleanString(body.name, 80);
  if (name.length < 2) errors.name = 'Name must be at least 2 characters.';

  const email = cleanString(body.email, 120).toLowerCase();
  if (email && !EMAIL_REGEX.test(email)) errors.email = 'Please provide a valid email address.';

  for (const field of ['github', 'linkedin', 'website']) {
    const val = cleanString(body[field], 240);
    if (val && !isSafeUrl(val, { allowRelative: false, allowEmpty: true })) {
      errors[field] = 'Must be a valid http(s) URL.';
    }
  }

  const highlights = Array.isArray(body.highlights)
    ? body.highlights
      .map((item) => ({
        label: cleanString(item?.label, 60),
        value: Number(item?.value),
        suffix: cleanString(item?.suffix, 12),
        decimals: Math.max(0, Math.min(3, Math.trunc(Number(item?.decimals) || 0))),
      }))
      .filter((item) => item.label && Number.isFinite(item.value))
      .slice(0, 8)
    : [];

  if (Object.keys(errors).length > 0) return { valid: false, errors };

  return {
    valid: true,
    data: {
      name,
      firstName: cleanString(body.firstName, 40) || name.split(/\s+/)[0] || '',
      lastName: cleanString(body.lastName, 40) || name.split(/\s+/).slice(1).join(' ') || '',
      initials: cleanString(body.initials, 6).toUpperCase(),
      role: cleanString(body.role, 100),
      tagline: cleanString(body.tagline, 400),
      heroBio: cleanString(body.heroBio, 260),
      statement: cleanString(body.statement, 500),
      location: cleanString(body.location, 100),
      availability: cleanString(body.availability, 120),
      university: cleanString(body.university, 140),
      email,
      github: cleanString(body.github, 240),
      linkedin: cleanString(body.linkedin, 240),
      website: cleanString(body.website, 240),
      bio: cleanLines(body.bio, { maxItems: 8, maxItemLength: 600 }),
      highlights,
      coursework: cleanStringArray(body.coursework, { maxItems: 24, maxItemLength: 80 }),
    },
  };
}

export function validateProjectInput(body = {}, { partial = false } = {}) {
  const errors = {};
  const data = {};

  if (!partial || body.title !== undefined) {
    const title = cleanString(body.title, 100);
    if (title.length < 2) errors.title = 'Project title must be at least 2 characters.';
    data.title = title;
  }

  if (!partial || body.slug !== undefined) {
    const rawSlug = cleanString(body.slug, 80) || slugify(body.title);
    if (!rawSlug || !SLUG_REGEX.test(rawSlug)) {
      errors.slug = 'Slug must contain lowercase letters, numbers, and hyphens only.';
    }
    data.slug = rawSlug;
  }

  if (!partial || body.summary !== undefined) {
    const summary = cleanString(body.summary, 1000);
    if (summary.length < 10) errors.summary = 'Summary must be at least 10 characters.';
    data.summary = summary;
  }

  for (const [key, max] of [
    ['subtitle', 200],
    ['category', 50],
    ['year', 12],
    ['challenge', 1000],
    ['solution', 1000],
    ['accent', 120],
  ]) {
    if (!partial || body[key] !== undefined) {
      data[key] = cleanString(body[key], max);
    }
  }

  for (const urlField of ['image', 'repoUrl', 'liveUrl']) {
    if (!partial || body[urlField] !== undefined) {
      const value = cleanString(body[urlField], 300);
      if (value && !isSafeUrl(value, { allowRelative: urlField === 'image', allowEmpty: true })) {
        errors[urlField] = urlField === 'image'
          ? 'Image must be an http(s) URL or a relative /path.'
          : 'Must be a valid http(s) URL.';
      }
      data[urlField] = value;
    }
  }

  if (!partial || body.stack !== undefined) {
    data.stack = cleanStringArray(body.stack, { maxItems: 20, maxItemLength: 40 });
  }
  if (!partial || body.architecture !== undefined) {
    data.architecture = cleanLines(body.architecture, { maxItems: 12, maxItemLength: 240 });
  }
  if (!partial || body.metrics !== undefined) {
    data.metrics = Array.isArray(body.metrics)
      ? body.metrics
        .map((m) => ({
          label: cleanString(m?.label, 40),
          value: cleanString(m?.value, 40),
        }))
        .filter((m) => m.label && m.value)
        .slice(0, 6)
      : [];
  }

  if (body.featured !== undefined) data.featured = Boolean(body.featured);
  else if (!partial) data.featured = false;

  if (body.published !== undefined) data.published = Boolean(body.published);
  else if (!partial) data.published = true;

  if (body.order !== undefined) {
    const order = Number(body.order);
    if (!Number.isFinite(order) || order < 0 || order > 10000) {
      errors.order = 'Order must be a number between 0 and 10000.';
    } else {
      data.order = Math.trunc(order);
    }
  }

  if (body.initialLikes !== undefined) {
    const likes = Number(body.initialLikes);
    if (Number.isFinite(likes) && likes >= 0) data.initialLikes = Math.trunc(likes);
  }

  if (Object.keys(errors).length > 0) return { valid: false, errors };
  return { valid: true, data };
}

export function validateSkillInput(body = {}) {
  const errors = {};
  const domain = cleanString(body.domain, 60);
  if (domain.length < 2) errors.domain = 'Domain name must be at least 2 characters.';

  const items = Array.isArray(body.items)
    ? body.items
      .map((item) => ({
        name: cleanString(item?.name, 60),
        level: Math.max(0, Math.min(100, Math.round(Number(item?.level ?? 80) || 0))),
        note: cleanString(item?.note, 100),
      }))
      .filter((item) => item.name)
      .slice(0, 30)
    : [];

  if (items.length === 0) errors.items = 'Add at least one skill item.';

  const order = body.order !== undefined ? Math.max(0, Math.trunc(Number(body.order) || 0)) : undefined;

  if (Object.keys(errors).length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: {
      domain,
      description: cleanString(body.description, 240),
      items,
      published: body.published !== undefined ? Boolean(body.published) : true,
      ...(order !== undefined ? { order } : {}),
    },
  };
}

export function validateExperienceInput(body = {}) {
  const errors = {};
  const role = cleanString(body.role, 120);
  const company = cleanString(body.company, 120);
  const period = cleanString(body.period, 60);
  if (role.length < 2) errors.role = 'Role/title is required (at least 2 characters).';
  if (company.length < 2) errors.company = 'Company/organization is required.';
  if (period.length < 2) errors.period = 'Period is required (e.g. 2024 – PRESENT).';

  const order = body.order !== undefined ? Math.max(0, Math.trunc(Number(body.order) || 0)) : undefined;

  if (Object.keys(errors).length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: {
      role,
      company,
      period,
      location: cleanString(body.location, 100),
      summary: cleanString(body.summary, 600),
      highlights: cleanLines(body.highlights, { maxItems: 10, maxItemLength: 240 }),
      published: body.published !== undefined ? Boolean(body.published) : true,
      ...(order !== undefined ? { order } : {}),
    },
  };
}

export function validateEducationInput(body = {}) {
  const errors = {};
  const period = cleanString(body.period, 60);
  const title = cleanString(body.title, 160);
  const organization = cleanString(body.organization, 160);
  if (period.length < 2) errors.period = 'Period is required (e.g. 2024 – PRESENT).';
  if (title.length < 2) errors.title = 'Qualification/degree title is required.';
  if (organization.length < 2) errors.organization = 'Institution name is required.';

  const order = body.order !== undefined ? Math.max(0, Math.trunc(Number(body.order) || 0)) : undefined;

  if (Object.keys(errors).length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: {
      period,
      title,
      organization,
      location: cleanString(body.location, 100),
      detail: cleanString(body.detail, 240),
      published: body.published !== undefined ? Boolean(body.published) : true,
      ...(order !== undefined ? { order } : {}),
    },
  };
}

export function validateMessageUpdate(body = {}) {
  const errors = {};
  const data = {};
  if (body.status !== undefined) {
    if (!['unread', 'read', 'archived'].includes(body.status)) {
      errors.status = 'Status must be unread, read, or archived.';
    } else {
      data.status = body.status;
      data.readAt = body.status === 'unread' ? null : new Date();
    }
  }
  if (body.notes !== undefined) {
    data.notes = cleanString(body.notes, 1000);
  }
  if (Object.keys(errors).length > 0) return { valid: false, errors };
  return { valid: true, data };
}

export function validateCvUpload(body = {}) {
  const filename = sanitizeFilename(body.filename || 'Aditya_Sood_CV.pdf', 'Aditya_Sood_CV.pdf');
  const safeFilename = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  const buffer = decodeBase64Payload(body.data);
  if (!buffer) return { valid: false, error: 'Invalid or empty file payload.' };
  if (buffer.length > MAX_CV_BYTES) {
    return { valid: false, error: `PDF exceeds the ${Math.round(MAX_CV_BYTES / 1024 / 1024)} MB upload limit.` };
  }
  if (!isPdfBuffer(buffer)) {
    return { valid: false, error: 'Only genuine PDF documents (%PDF-) are accepted.' };
  }
  return {
    valid: true,
    data: {
      filename: safeFilename,
      mimeType: 'application/pdf',
      sizeBytes: buffer.length,
      data: buffer,
    },
  };
}

export function validateMediaUpload(body = {}) {
  const filename = sanitizeFilename(body.filename || 'asset', 'asset');
  const buffer = decodeBase64Payload(body.data);
  if (!buffer) return { valid: false, error: 'Invalid or empty image payload.' };
  if (buffer.length > MAX_IMAGE_BYTES) {
    return { valid: false, error: `Image exceeds the ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)} MB upload limit.` };
  }
  const detectedMime = detectImageMime(buffer);
  if (!detectedMime || !ALLOWED_IMAGE_TYPES.has(detectedMime)) {
    return { valid: false, error: 'Only PNG, JPEG, WebP, and GIF images are accepted.' };
  }
  return {
    valid: true,
    data: {
      filename,
      label: cleanString(body.label, 120) || filename,
      alt: cleanString(body.alt, 200),
      mimeType: detectedMime,
      sizeBytes: buffer.length,
      data: buffer,
    },
  };
}

export function validatePasswordChange(body = {}) {
  const errors = {};
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (!currentPassword) errors.currentPassword = 'Enter your current password.';
  if (newPassword.length < 8) errors.newPassword = 'New password must be at least 8 characters.';
  if (newPassword && currentPassword && newPassword === currentPassword) {
    errors.newPassword = 'New password must be different from your current password.';
  }
  if (Object.keys(errors).length > 0) return { valid: false, errors };
  return { valid: true, data: { currentPassword, newPassword } };
}
