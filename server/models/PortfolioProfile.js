import mongoose from 'mongoose';

const highlightSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 60 },
    value: { type: Number, required: true },
    suffix: { type: String, trim: true, maxlength: 12, default: '' },
    decimals: { type: Number, default: 0, min: 0, max: 3 },
  },
  { _id: false }
);

const portfolioProfileSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, required: true, default: 'primary' },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    firstName: { type: String, trim: true, maxlength: 40, default: '' },
    lastName: { type: String, trim: true, maxlength: 40, default: '' },
    initials: { type: String, trim: true, maxlength: 6, default: '' },
    role: { type: String, trim: true, maxlength: 100, default: '' },
    tagline: { type: String, trim: true, maxlength: 400, default: '' },
    heroBio: { type: String, trim: true, maxlength: 260, default: '' },
    statement: { type: String, trim: true, maxlength: 500, default: '' },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    availability: { type: String, trim: true, maxlength: 120, default: '' },
    university: { type: String, trim: true, maxlength: 140, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 120, default: '' },
    github: { type: String, trim: true, maxlength: 240, default: '' },
    linkedin: { type: String, trim: true, maxlength: 240, default: '' },
    website: { type: String, trim: true, maxlength: 240, default: '' },
    bio: { type: [String], default: [] },
    highlights: { type: [highlightSchema], default: [] },
    coursework: { type: [String], default: [] },
  },
  { timestamps: true, versionKey: false }
);

portfolioProfileSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    firstName: this.firstName || '',
    lastName: this.lastName || '',
    initials: this.initials || '',
    role: this.role || '',
    tagline: this.tagline || '',
    heroBio: this.heroBio || this.tagline || '',
    statement: this.statement || '',
    location: this.location || '',
    availability: this.availability || '',
    university: this.university || '',
    email: this.email || '',
    github: this.github || '',
    linkedin: this.linkedin || '',
    website: this.website || '',
    bio: Array.isArray(this.bio) ? this.bio : [],
    highlights: Array.isArray(this.highlights) ? this.highlights : [],
    coursework: Array.isArray(this.coursework) ? this.coursework : [],
    updatedAt: this.updatedAt,
  };
};

export const PortfolioProfile = mongoose.model('PortfolioProfile', portfolioProfileSchema);
