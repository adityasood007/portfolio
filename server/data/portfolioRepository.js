import { isDBConnected } from '../config/db.js';
import { portfolioData } from './portfolioData.js';
import { PortfolioProfile } from '../models/PortfolioProfile.js';
import { Project } from '../models/Project.js';
import { Skill } from '../models/Skill.js';
import { Experience } from '../models/Experience.js';
import { Education } from '../models/Education.js';
import { CvDocument } from '../models/CvDocument.js';
import { Message } from '../models/Message.js';
import { SiteState } from '../models/SiteState.js';
import {
  getPortfolioSnapshot as getFallbackSnapshot,
  recordVisit as recordFallbackVisit,
  toggleProjectLike as toggleFallbackLike,
  getStats as getFallbackStats,
} from './store.js';

let seedPromise = null;

export async function seedPortfolioIfEmpty() {
  if (!isDBConnected()) return false;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    const profileExists = await PortfolioProfile.exists({ key: 'primary' });
    if (!profileExists) {
      await PortfolioProfile.create({
        key: 'primary',
        name: portfolioData.profile.name,
        firstName: portfolioData.profile.firstName,
        lastName: portfolioData.profile.lastName,
        initials: portfolioData.profile.initials,
        role: portfolioData.profile.role,
        tagline: portfolioData.profile.tagline,
        heroBio: 'I build fast, reliable full-stack products and expressive interfaces with thoughtful motion.',
        statement: portfolioData.profile.statement,
        location: portfolioData.profile.location,
        availability: portfolioData.profile.availability,
        university: portfolioData.profile.university,
        email: portfolioData.profile.email,
        github: portfolioData.profile.github,
        linkedin: portfolioData.profile.linkedin,
        website: portfolioData.profile.website,
        bio: portfolioData.profile.bio,
        highlights: portfolioData.profile.highlights,
        coursework: portfolioData.coursework,
      });
    }

    const projectCount = await Project.countDocuments();
    if (projectCount === 0) {
      await Project.insertMany(
        portfolioData.projects.map((p, index) => ({
          slug: p.id,
          title: p.title,
          subtitle: p.subtitle || '',
          category: p.category || 'Full-Stack',
          year: p.year || '2026',
          featured: Boolean(p.featured),
          published: true,
          order: index,
          initialLikes: p.initialLikes || 0,
          likes: p.initialLikes || 0,
          image: p.image || '',
          accent: p.accent || '',
          summary: p.summary,
          challenge: p.challenge || '',
          solution: p.solution || '',
          metrics: p.metrics || [],
          stack: p.stack || [],
          architecture: p.architecture || [],
          repoUrl: p.repoUrl || '',
          liveUrl: p.liveUrl || '',
        }))
      );
    }

    const skillCount = await Skill.countDocuments();
    if (skillCount === 0) {
      await Skill.insertMany(
        portfolioData.skills.map((s, index) => ({
          domain: s.domain,
          description: s.description || '',
          items: s.items || [],
          order: index,
          published: true,
        }))
      );
    }

    const eduCount = await Education.countDocuments();
    if (eduCount === 0) {
      const eduItems = portfolioData.timeline.filter((item) => item.type === 'Education');
      if (eduItems.length > 0) {
        await Education.insertMany(
          eduItems.map((e, index) => ({
            period: e.period,
            title: e.title,
            organization: e.organization,
            location: e.location || '',
            detail: e.detail || '',
            order: index,
            published: true,
          }))
        );
      }
    }

    const siteExists = await SiteState.exists({ key: 'global' });
    if (!siteExists) {
      await SiteState.create({ key: 'global', visits: 128 });
    }

    return true;
  })()
    .catch((err) => {
      console.warn('[Seed] Portfolio seed skipped or failed:', err?.message || err);
      return false;
    })
    .finally(() => {
      seedPromise = null;
    });

  return seedPromise;
}

export async function getLivePortfolioSnapshot(sessionId = 'anon') {
  if (!isDBConnected()) {
    const fallback = await getFallbackSnapshot(sessionId);
    return {
      ...fallback,
      experience: [],
      education: fallback.timeline.filter((t) => t.type === 'Education'),
      hasCustomCv: false,
      source: 'file',
    };
  }

  await seedPortfolioIfEmpty();

  const [profileDoc, projectDocs, skillDocs, expDocs, eduDocs, siteState, messageCount, activeCv] =
    await Promise.all([
      PortfolioProfile.findOne({ key: 'primary' }),
      Project.find({ published: true }).sort({ order: 1, createdAt: 1 }),
      Skill.find({ published: true }).sort({ order: 1, createdAt: 1 }),
      Experience.find({ published: true }).sort({ order: 1, createdAt: -1 }),
      Education.find({ published: true }).sort({ order: 1, createdAt: -1 }),
      SiteState.findOne({ key: 'global' }),
      Message.countDocuments(),
      CvDocument.exists({ isActive: true }),
    ]);

  const likedBySession = siteState?.likedBySession?.get?.(sessionId) || [];
  const projects = projectDocs.map((doc) => {
    const json = doc.toSafeJSON();
    return {
      ...json,
      liked: likedBySession.includes(json.slug),
    };
  });
  const totalLikes = projects.reduce((sum, p) => sum + Number(p.likes || 0), 0);
  const experience = expDocs.map((d) => d.toSafeJSON());
  const education = eduDocs.map((d) => d.toSafeJSON());
  const profileJson = profileDoc ? profileDoc.toSafeJSON() : portfolioData.profile;

  return {
    profile: profileJson,
    projects,
    skills: skillDocs.map((d) => d.toSafeJSON()),
    coursework: profileJson.coursework || portfolioData.coursework,
    experience,
    education,
    timeline: [...experience, ...education],
    hasCustomCv: Boolean(activeCv),
    stats: {
      visits: siteState?.visits ?? 128,
      totalLikes,
      messageCount,
      projectCount: projects.length,
    },
    source: 'mongodb',
  };
}

export async function recordLiveVisit() {
  if (!isDBConnected()) return recordFallbackVisit();
  const doc = await SiteState.findOneAndUpdate(
    { key: 'global' },
    { $inc: { visits: 1 } },
    { new: true, upsert: true }
  );
  return { visits: doc.visits };
}

export async function toggleLiveProjectLike(projectId, sessionId = 'anon') {
  if (!isDBConnected()) return toggleFallbackLike(projectId, sessionId);
  await seedPortfolioIfEmpty();

  const project = await Project.findOne({ slug: projectId });
  if (!project) return null;

  const site = (await SiteState.findOne({ key: 'global' })) || (await SiteState.create({ key: 'global', visits: 128 }));
  const currentSessionLikes = new Set(site.likedBySession.get(sessionId) || []);

  let liked;
  if (currentSessionLikes.has(project.slug)) {
    currentSessionLikes.delete(project.slug);
    project.likes = Math.max(0, (project.likes || 0) - 1);
    liked = false;
  } else {
    currentSessionLikes.add(project.slug);
    project.likes = (project.likes || 0) + 1;
    liked = true;
  }

  site.likedBySession.set(sessionId, [...currentSessionLikes]);
  await Promise.all([project.save(), site.save()]);

  const allProjects = await Project.find({}, 'likes');
  const totalLikes = allProjects.reduce((sum, p) => sum + Number(p.likes || 0), 0);

  return {
    projectId: project.slug,
    likes: project.likes,
    liked,
    totalLikes,
  };
}

export async function getLiveStats() {
  if (!isDBConnected()) return getFallbackStats();
  await seedPortfolioIfEmpty();
  const [site, projects, messageCount] = await Promise.all([
    SiteState.findOne({ key: 'global' }),
    Project.find({ published: true }, 'likes'),
    Message.countDocuments(),
  ]);
  const totalLikes = projects.reduce((sum, p) => sum + Number(p.likes || 0), 0);
  return {
    visits: site?.visits ?? 128,
    totalLikes,
    messageCount,
    projectCount: projects.length,
  };
}
