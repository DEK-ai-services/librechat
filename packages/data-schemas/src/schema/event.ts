import { Schema } from 'mongoose';

const eventSchema = new Schema(
  {
    eventName: {
      type: String,
      required: true,
      index: true,
    },
    description: {
      type: String,
    },
    eventType: {
      type: String,
      enum: ['conference', 'workshop', 'meetup', 'expo', 'training'],
      default: 'conference',
    },
    organizerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    numberOfDays: {
      type: Number,
      default: 1,
    },
    expectedAttendees: {
      type: Number,
      default: 0,
    },
    maxAttendees: {
      type: Number,
    },
    registeredCount: {
      type: Number,
      default: 0,
    },
    checkedInCount: {
      type: Number,
      default: 0,
    },
    location: {
      country: { type: String },
      city: { type: String },
      venue: { type: String },
      address: { type: String },
      coordinates: {
        latitude: { type: Number },
        longitude: { type: Number },
      },
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'ongoing', 'completed', 'cancelled'],
      default: 'draft',
      index: true,
    },
    registrationRequired: {
      type: Boolean,
      default: true,
    },
    requireLogin: {
      type: Boolean,
      default: false,
    },
    allowAnonymous: {
      type: Boolean,
      default: false,
    },
    enableEngagement: {
      type: Boolean,
      default: true,
    },
    enableNetworking: {
      type: Boolean,
      default: true,
    },
    enableCDPTracking: {
      type: Boolean,
      default: false,
    },
    cdpPointsPerHour: {
      type: Number,
      default: 1,
    },
    logo: {
      type: String,
    },
    banner: {
      type: String,
    },
    currency: {
      type: String,
      default: 'CZK',
    },
    language: {
      type: [String],
      default: ['cs', 'en'],
    },
    tags: [String],
    settings: {
      allowMessaging: { type: Boolean, default: true },
      allowPolls: { type: Boolean, default: true },
      allowQA: { type: Boolean, default: true },
      showAttendeeList: { type: Boolean, default: true },
      showSchedule: { type: Boolean, default: true },
      requireEmailVerification: { type: Boolean, default: false },
      mainColor: { type: String, default: '#003366' },
      accentColor: { type: String, default: '#0066CC' },
    },
  },
  { timestamps: true },
);

// Indexes for performance
eventSchema.index({ organizerId: 1, status: 1 });
eventSchema.index({ startDate: 1, status: 1 });
eventSchema.index({ eventName: 'text', description: 'text' });

export default eventSchema;
