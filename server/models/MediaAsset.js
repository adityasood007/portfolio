import mongoose from 'mongoose';

const mediaAssetSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true, maxlength: 160 },
    label: { type: String, trim: true, maxlength: 120, default: '' },
    alt: { type: String, trim: true, maxlength: 200, default: '' },
    mimeType: {
      type: String,
      required: true,
      enum: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
    },
    sizeBytes: { type: Number, required: true, min: 1 },
    data: { type: Buffer, required: true, select: false },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

mediaAssetSchema.methods.toMetaJSON = function toMetaJSON() {
  const id = this._id.toString();
  return {
    id,
    filename: this.filename,
    label: this.label || this.filename,
    alt: this.alt || '',
    mimeType: this.mimeType,
    sizeBytes: this.sizeBytes,
    url: `/api/media/${id}/file`,
    uploadedBy: this.uploadedBy ? this.uploadedBy.toString() : null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const MediaAsset = mongoose.model('MediaAsset', mediaAssetSchema);
