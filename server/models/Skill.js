import mongoose from 'mongoose';

const skillItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    level: { type: Number, default: 80, min: 0, max: 100 },
    note: { type: String, trim: true, maxlength: 100, default: '' },
  },
  { _id: false }
);

const skillSchema = new mongoose.Schema(
  {
    domain: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 240, default: '' },
    items: { type: [skillItemSchema], default: [] },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

skillSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    index: String((this.order ?? 0) + 1).padStart(2, '0'),
    domain: this.domain,
    description: this.description || '',
    items: Array.isArray(this.items) ? this.items : [],
    order: this.order ?? 0,
    published: this.published !== false,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Skill = mongoose.model('Skill', skillSchema);
