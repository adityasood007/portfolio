import mongoose from 'mongoose';

const metricSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 40 },
    value: { type: String, required: true, trim: true, maxlength: 40 },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase letters, numbers, and hyphens.'],
    },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    subtitle: { type: String, trim: true, maxlength: 200, default: '' },
    category: { type: String, trim: true, maxlength: 50, default: 'Full-Stack' },
    year: { type: String, trim: true, maxlength: 12, default: () => String(new Date().getFullYear()) },
    featured: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    initialLikes: { type: Number, default: 0, min: 0 },
    likes: { type: Number, default: 0, min: 0 },
    image: { type: String, trim: true, maxlength: 300, default: '' },
    accent: { type: String, trim: true, maxlength: 120, default: '' },
    summary: { type: String, required: true, trim: true, maxlength: 1000 },
    challenge: { type: String, trim: true, maxlength: 1000, default: '' },
    solution: { type: String, trim: true, maxlength: 1000, default: '' },
    metrics: { type: [metricSchema], default: [] },
    stack: { type: [String], default: [] },
    architecture: { type: [String], default: [] },
    repoUrl: { type: String, trim: true, maxlength: 300, default: '' },
    liveUrl: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true, versionKey: false }
);

projectSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    _id: this._id.toString(),
    id: this.slug,
    slug: this.slug,
    index: String(this.order + 1).padStart(2, '0'),
    title: this.title,
    subtitle: this.subtitle || '',
    category: this.category || 'Full-Stack',
    year: this.year || '',
    featured: Boolean(this.featured),
    published: this.published !== false,
    order: this.order ?? 0,
    initialLikes: this.initialLikes ?? 0,
    likes: this.likes ?? this.initialLikes ?? 0,
    image: this.image || null,
    accent: this.accent || '',
    summary: this.summary,
    challenge: this.challenge || '',
    solution: this.solution || '',
    metrics: Array.isArray(this.metrics) ? this.metrics : [],
    stack: Array.isArray(this.stack) ? this.stack : [],
    architecture: Array.isArray(this.architecture) ? this.architecture : [],
    repoUrl: this.repoUrl || '',
    liveUrl: this.liveUrl || '',
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Project = mongoose.model('Project', projectSchema);
