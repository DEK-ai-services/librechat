import { Schema } from 'mongoose';

/**
 * EventTier Schema - Defines VIP, Regular, Support tiers with different access levels
 * Each tier can have different permissions, pricing, and access to sessions
 */
const eventTierSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    tierName: {
      type: String,
      enum: ['VIP', 'Regular', 'Support'],
      required: true,
    },
    tierLevel: {
      type: Number,
      default: 1,
    },
    description: String,
    price: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      default: 'CZK',
    },
    maxAttendees: Number,
    registeredCount: {
      type: Number,
      default: 0,
    },
    permissions: {
      canAccessSessions: { type: Boolean, default: true },
      canAccessNetworking: { type: Boolean, default: true },
      canPostPolls: { type: Boolean, default: false },
      canAnswerQA: { type: Boolean, default: false },
      canViewAllAttendees: { type: Boolean, default: false },
      canHostSessions: { type: Boolean, default: false },
      canChatAllAttendees: { type: Boolean, default: false },
      sessionAccessLevel: {
        type: String,
        enum: ['all', 'tier_specific', 'selected'],
        default: 'all',
      },
    },
    benefits: [String],
    networkingFeatures: {
      canMessage: { type: Boolean, default: true },
      canScheduleMeeting: { type: Boolean, default: false },
      canViewProfiles: { type: Boolean, default: true },
    },
    supportServices: {
      emailSupport: { type: Boolean, default: true },
      chatSupport: { type: Boolean, default: false },
      phoneSupport: { type: Boolean, default: false },
      dedicatedManager: { type: Boolean, default: false },
    },
    qrCodeFormat: {
      type: String,
      enum: ['standard', 'premium', 'vip'],
      default: 'standard',
    },
    badgeColor: {
      type: String,
      default: '#999999',
    },
    customization: {
      displayBadge: { type: Boolean, default: true },
      customField1: String,
      customField2: String,
    },
  },
  { timestamps: true },
);

eventTierSchema.index({ eventId: 1, tierName: 1 }, { unique: true });

export default eventTierSchema;
