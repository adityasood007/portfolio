import mongoose from 'mongoose';

const cvDocumentSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true, trim: true, maxlength: 160 },
    mimeType: { type: String, required: true, enum: ['application/pdf'], default: 'application/pdf' },
    sizeBytes: { type: Number, required: true, min: 1 },
    data: { type: Buffer, required: true, select: false },
    isActive: { type: Boolean, default: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false }
);

cvDocumentSchema.methods.toMetaJSON = function toMetaJSON() {
  return {
    id: this._id.toString(),
    filename: this.filename,
    mimeType: this.mimeType,
    sizeBytes: this.sizeBytes,
    isActive: Boolean(this.isActive),
    uploadedBy: this.uploadedBy ? this.uploadedBy.toString() : null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    source: 'mongodb',
  };
};

export const CvDocument = mongoose.model('CvDocument', cvDocumentSchema);
