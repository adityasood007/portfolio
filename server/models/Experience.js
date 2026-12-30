import mongoose from 'mongoose';

const experienceSchema = new mongoose.Schema(
  {
    role: { type: String, required: true, trim: true, maxlength: 120 },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    period: { type: String, required: true, trim: true, maxlength: 60 },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    summary: { type: String, trim: true, maxlength: 600, default: '' },
    highlights: { type: [String], default: [] },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

experienceSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    type: 'Experience',
    role: this.role,
    title: this.role,
    company: this.company,
    organization: this.company,
    period: this.period,
    location: this.location || '',
    summary: this.summary || '',
    detail: this.summary || '',
    highlights: Array.isArray(this.highlights) ? this.highlights : [],
    order: this.order ?? 0,
    published: this.published !== false,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Experience = mongoose.model('Experience', experienceSchema);
