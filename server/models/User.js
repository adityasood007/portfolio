import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required.'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters.'],
      maxlength: [80, 'Name must be at most 80 characters.'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [120, 'Email must be at most 120 characters.'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address.'],
    },
    company: {
      type: String,
      trim: true,
      maxlength: [100, 'Company name must be at most 100 characters.'],
      default: '',
    },
    role: {
      type: String,
      enum: ['recruiter', 'hiring_manager', 'evaluator', 'visitor', 'admin'],
      default: 'recruiter',
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    loginCount: {
      type: Number,
      default: 1,
      min: 0,
    },
    lastLoginAt: {
      type: Date,
      default: Date.now,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    company: this.company || '',
    role: this.role,
    loginCount: this.loginCount,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
