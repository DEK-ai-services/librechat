import { Schema } from 'mongoose';

/**
 * EventSession Schema - Workshops, meetings, educational sessions with capacity
 * Each session can have different capacities, speakers, and scheduling
 */
const eventSessionSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    sessionId: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },
    sessionType: {
      type: String,
      enum: ['workshop', 'meeting', 'education', 'panel', 'keynote', 'breakout', 'networking'],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      index: true,
    },
    description: String,
    abstract: String,
    location: {
      room: String,
      floor: String,
      building: String,
      capacity: Number,
    },
    schedule: {
      dayNumber: {
        type: Number,
        required: true,
        index: true,
      },
      startTime: {
        type: Date,
        required: true,
        index: true,
      },
      endTime: {
        type: Date,
        required: true,
      },
      duration: Number, // in minutes
    },
    speaker: {
      id: Schema.Types.ObjectId,
      name: String,
      email: String,
      title: String,
      bio: String,
      avatar: String,
      company: String,
    },
    capacity: {
      max: {
        type: Number,
        required: true,
      },
      registered: {
        type: Number,
        default: 0,
      },
      waitlisted: {
        type: Number,
        default: 0,
      },
      checkedIn: {
        type: Number,
        default: 0,
      },
    },
    accessibility: {
      hasWifi: { type: Boolean, default: true },
      hasParking: { type: Boolean, default: false },
      isAccessible: { type: Boolean, default: true },
      wheelchairAccessible: { type: Boolean, default: true },
      hasASL: { type: Boolean, default: false },
      hasCaptions: { type: Boolean, default: false },
    },
    tierAccess: {
      type: String,
      enum: ['all', 'vip_only', 'vip_regular', 'tier_specific'],
      default: 'all',
    },
    allowedTiers: [
      {
        type: String,
        enum: ['VIP', 'Regular', 'Support'],
      },
    ],
    requiresPreregistration: {
      type: Boolean,
      default: true,
    },
    waitlistEnabled: {
      type: Boolean,
      default: true,
    },
    allowsLateComers: {
      type: Boolean,
      default: false,
    },
    sessionStatus: {
      type: String,
      enum: ['scheduled', 'ongoing', 'completed', 'cancelled', 'postponed'],
      default: 'scheduled',
      index: true,
    },
    recordings: [
      {
        url: String,
        format: String,
        uploadedAt: Date,
        isPublic: Boolean,
      },
    ],
    materials: [
      {
        title: String,
        url: String,
        type: String,
        uploadedAt: Date,
      },
    ],
    engagement: {
      enablePolls: { type: Boolean, default: true },
      enableQA: { type: Boolean, default: true },
      enableChat: { type: Boolean, default: true },
      enableNetworking: { type: Boolean, default: false },
    },
    cdpPoints: {
      awardPoints: { type: Number, default: 0 },
      requireCheckIn: { type: Boolean, default: true },
      requireCheckOut: { type: Boolean, default: false },
      minimumDurationMinutes: { type: Number, default: 0 },
    },
    tags: [String],
    notes: String,
  },
  { timestamps: true },
);

// Indexes for performance
eventSessionSchema.index({ eventId: 1, 'schedule.dayNumber': 1, 'schedule.startTime': 1 });
eventSessionSchema.index({ eventId: 1, sessionType: 1 });
eventSessionSchema.index({ eventId: 1, sessionStatus: 1 });

export default eventSessionSchema;
