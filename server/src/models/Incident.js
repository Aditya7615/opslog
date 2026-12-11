import mongoose from 'mongoose';

export const INCIDENT_STATUSES = ['investigating', 'identified', 'monitoring', 'resolved'];
export const INCIDENT_SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

const timelineEntrySchema = new mongoose.Schema(
  {
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    serviceName: { type: String, required: true, trim: true, index: true },
    severity: { type: String, enum: INCIDENT_SEVERITIES, default: 'P3', index: true },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'investigating',
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    timeline: [timelineEntrySchema],
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Dashboard reads are almost always "active incidents for a severity, newest first".
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });

export default mongoose.model('Incident', incidentSchema);
