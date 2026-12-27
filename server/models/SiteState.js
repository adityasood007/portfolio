import mongoose from 'mongoose';

const siteStateSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      required: true,
      default: 'global',
    },
    visits: {
      type: Number,
      default: 128,
    },
    likes: {
      type: Map,
      of: Number,
      default: {},
    },
    likedBySession: {
      type: Map,
      of: [String],
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const SiteState = mongoose.model('SiteState', siteStateSchema);
