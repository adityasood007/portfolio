import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { portfolioData } from './portfolioData.js';

const MODULE_DIR = typeof import.meta?.url === 'string'
  ? path.dirname(fileURLToPath(import.meta.url))
  : process.cwd();
const IS_EPHEMERAL_FS = Boolean(
  process.env.NETLIFY
  || process.env.AWS_LAMBDA_FUNCTION_NAME
  || process.env.RENDER
  || process.env.K_SERVICE
  || process.env.NODE_ENV === 'production'
);
const RUNTIME_FILE = IS_EPHEMERAL_FS
  ? path.join('/tmp', 'runtime.json')
  : path.join(MODULE_DIR, 'runtime.json');

function createDefaultState() {
  const likes = {};
  for (const project of portfolioData.projects) {
    likes[project.id] = project.initialLikes;
  }
  return {
    visits: 128,
    likes,
    likedBySession: {},
    messages: [
      {
        id: 'welcome-msg',
        name: 'Academic Evaluator Demo',
        email: 'reviewer@university.edu',
        subject: 'Sample Persisted Inquiry',
        message:
          'This sample entry confirms the Node.js Express API persists contact form submissions in server/data/runtime.json. Submit the contact form to add your own live entry.',
        createdAt: '2026-12-20T10:30:00.000Z',
        isSample: true,
      },
    ],
  };
}

let writeQueue = Promise.resolve();

async function readState() {
  try {
    const raw = await fs.readFile(RUNTIME_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const defaults = createDefaultState();
    return {
      visits: typeof parsed.visits === 'number' ? parsed.visits : defaults.visits,
      likes: { ...defaults.likes, ...(parsed.likes || {}) },
      likedBySession: parsed.likedBySession || {},
      messages: Array.isArray(parsed.messages) ? parsed.messages : defaults.messages,
    };
  } catch {
    const initial = createDefaultState();
    try {
      await fs.writeFile(RUNTIME_FILE, JSON.stringify(initial, null, 2), 'utf8');
    } catch {
      // Read-only filesystem fallback — serve in-memory defaults without crashing /api/health.
    }
    return initial;
  }
}

function mutateState(mutator) {
  const next = writeQueue.then(async () => {
    const state = await readState();
    const result = await mutator(state);
    await fs.writeFile(RUNTIME_FILE, JSON.stringify(state, null, 2), 'utf8');
    return result;
  });
  writeQueue = next.catch(() => {});
  return next;
}

export async function getPortfolioSnapshot(sessionId = 'anon') {
  const state = await readState();
  const projects = portfolioData.projects.map((p) => {
    const likedList = Array.isArray(state.likedBySession[sessionId])
      ? state.likedBySession[sessionId]
      : [];
    return {
      ...p,
      likes: state.likes[p.id] ?? p.initialLikes,
      liked: likedList.includes(p.id),
    };
  });

  const totalLikes = Object.values(state.likes).reduce((sum, n) => sum + Number(n || 0), 0);

  return {
    profile: portfolioData.profile,
    projects,
    skills: portfolioData.skills,
    coursework: portfolioData.coursework,
    timeline: portfolioData.timeline,
    stats: {
      visits: state.visits,
      totalLikes,
      messageCount: state.messages.length,
      projectCount: portfolioData.projects.length,
    },
  };
}

export async function recordVisit() {
  return mutateState((state) => {
    state.visits += 1;
    return { visits: state.visits };
  });
}

export async function toggleProjectLike(projectId, sessionId = 'anon') {
  const exists = portfolioData.projects.some((p) => p.id === projectId);
  if (!exists) return null;

  return mutateState((state) => {
    const currentLikes = state.likes[projectId] ?? 0;
    const sessionLikes = new Set(
      Array.isArray(state.likedBySession[sessionId]) ? state.likedBySession[sessionId] : []
    );

    let liked;
    if (sessionLikes.has(projectId)) {
      sessionLikes.delete(projectId);
      state.likes[projectId] = Math.max(0, currentLikes - 1);
      liked = false;
    } else {
      sessionLikes.add(projectId);
      state.likes[projectId] = currentLikes + 1;
      liked = true;
    }

    state.likedBySession[sessionId] = [...sessionLikes];
    const totalLikes = Object.values(state.likes).reduce((sum, n) => sum + Number(n || 0), 0);

    return {
      projectId,
      likes: state.likes[projectId],
      liked,
      totalLikes,
    };
  });
}

export async function getMessages() {
  const state = await readState();
  return state.messages;
}

export async function saveMessage({ name, email, subject, message }) {
  return mutateState((state) => {
    const entry = {
      id: crypto.randomUUID(),
      name,
      email,
      subject,
      message,
      createdAt: new Date().toISOString(),
      isSample: false,
    };
    state.messages.unshift(entry);
    // Keep the most recent 100 entries for bounded disk usage
    if (state.messages.length > 100) {
      state.messages = state.messages.slice(0, 100);
    }
    return { entry, messageCount: state.messages.length };
  });
}

export async function getStats() {
  const state = await readState();
  const totalLikes = Object.values(state.likes).reduce((sum, n) => sum + Number(n || 0), 0);
  return {
    visits: state.visits,
    totalLikes,
    messageCount: state.messages.length,
    projectCount: portfolioData.projects.length,
  };
}
