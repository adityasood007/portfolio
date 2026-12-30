import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },
    subject: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'Portfolio Inquiry',
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isSample: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['unread', 'read', 'archived'],
      default: 'unread',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

messageSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    subject: this.subject,
    message: this.message,
    userId: this.userId ? this.userId.toString() : null,
    isSample: Boolean(this.isSample),
    status: this.status || 'unread',
    notes: this.notes || '',
    readAt: this.readAt || null,
    createdAt: this.createdAt,
  };
};

export const Message = mongoose.model('Message', messageSchema);
