import { Schema } from 'mongoose';

/**
 * CDPPoint Schema - Tracks Continuing Development Points earned by attendees
 * Used for professional education certification and CPD tracking
 */
const cdpPointSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    attendeeId: {
      type: Schema.Types.ObjectId,
      ref: 'EventAttendee',
      required: true,
      index: true,
    },
    pointId: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },
    pointSource: {
      type: String,
      enum: ['session_attendance', 'workshop', 'training', 'engagement', 'networking', 'survey'],
      required: true,
      index: true,
    },
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: 'EventSession',
      sparse: true,
    },
    pointsAwarded: {
      amount: {
        type: Number,
        required: true,
      },
      currency: String,
    },
    awardedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    dayNumber: {
      type: Number,
      required: true,
    },
    requirements: {
      requireCheckIn: { type: Boolean, default: true },
      requireCheckOut: { type: Boolean, default: false },
      minimumDurationMinutes: { type: Number, default: 0 },
      minimumEngagementScore: { type: Number, default: 0 },
    },
    fulfillment: {
      checkedIn: { type: Boolean, default: false },
      checkedOut: { type: Boolean, default: false },
      durationMinutes: { type: Number, default: 0 },
      engagementScore: { type: Number, default: 0 },
      requirementsMet: { type: Boolean, default: false },
    },
    status: {
      type: String,
      enum: ['pending', 'earned', 'claimed', 'rejected', 'cancelled'],
      default: 'pending',
      index: true,
    },
    verification: {
      verifiedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
      verificationNotes: String,
      verificationDate: Date,
    },
    claimProcess: {
      claimed: { type: Boolean, default: false },
      claimedAt: Date,
      claimMethod: {
        type: String,
        enum: ['automatic', 'manual_claim', 'admin_award'],
        default: 'automatic',
      },
      certificateIssued: { type: Boolean, default: false },
      certificateUrl: String,
      certificateId: String,
    },
    metadata: {
      sessionTitle: String,
      speaker: String,
      location: String,
      notes: String,
      tags: [String],
    },
    auditTrail: [
      {
        action: String,
        performedBy: Schema.Types.ObjectId,
        performedAt: Date,
        details: String,
      },
    ],
  },
  { timestamps: true },
);

// Indexes for reporting and analytics
cdpPointSchema.index({ attendeeId: 1, eventId: 1, status: 1 });
cdpPointSchema.index({ eventId: 1, pointSource: 1, awardedAt: 1 });
cdpPointSchema.index({ attendeeId: 1, status: 1 });

export default cdpPointSchema;
