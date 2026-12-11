import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80, unique: true },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    ownerTeam: { type: String, trim: true, maxlength: 80, default: 'Platform' },
    tier: { type: String, enum: ['tier-1', 'tier-2', 'tier-3'], default: 'tier-2' },
  },
  { timestamps: true }
);

export default mongoose.model('Service', serviceSchema);
