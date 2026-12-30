import mongoose from 'mongoose';

const educationSchema = new mongoose.Schema(
  {
    period: { type: String, required: true, trim: true, maxlength: 60 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    organization: { type: String, required: true, trim: true, maxlength: 160 },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    detail: { type: String, trim: true, maxlength: 240, default: '' },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

educationSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    type: 'Education',
    period: this.period,
    title: this.title,
    organization: this.organization,
    location: this.location || '',
    detail: this.detail || '',
    order: this.order ?? 0,
    published: this.published !== false,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Education = mongoose.model('Education', educationSchema);
