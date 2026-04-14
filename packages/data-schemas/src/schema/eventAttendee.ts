import { Schema } from 'mongoose';

/**
 * EventAttendee Schema - Individual attendee registration with unique QR code
 * Tracks personal info, tier, QR code, and registration status
 */
const eventAttendeeSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    tierId: {
      type: Schema.Types.ObjectId,
      ref: 'EventTier',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      sparse: true,
      index: true,
    },
    attendeeId: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },
    firstName: {
      type: String,
      required: true,
    },
    lastName: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    phone: String,
    company: String,
    jobTitle: String,
    industry: String,
    country: String,
    personalInfo: {
      designation: String,
      website: String,
      linkedinUrl: String,
      bio: String,
      avatar: String,
    },
    registrationStatus: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'noshow'],
      default: 'pending',
      index: true,
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
    registeredBy: {
      type: String,
      enum: ['self', 'admin', 'bulk_import'],
      default: 'self',
    },
    qrCode: {
      code: {
        type: String,
        unique: true,
        required: true,
        index: true,
      },
      data: String, // Base64 encoded QR code image
      tier: {
        type: String,
        enum: ['VIP', 'Regular', 'Support'],
        required: true,
      },
      generatedAt: Date,
      scannedCount: {
        type: Number,
        default: 0,
      },
    },
    dietaryRestrictions: String,
    specialRequirements: String,
    customFields: {
      type: Map,
      of: String,
    },
    checkInStatus: {
      hasCheckedIn: { type: Boolean, default: false },
      checkInTime: Date,
      checkInDeviceId: String,
    },
    sessionBookings: [
      {
        sessionId: Schema.Types.ObjectId,
        bookingStatus: {
          type: String,
          enum: ['confirmed', 'waitlisted', 'cancelled'],
          default: 'confirmed',
        },
        bookedAt: Date,
        sessionStartTime: Date,
        notified: { type: Boolean, default: false },
      },
    ],
    badges: {
      type: Map,
      of: {
        name: String,
        icon: String,
        earnedAt: Date,
      },
    },
    engagementScore: {
      type: Number,
      default: 0,
    },
    notes: String,
    tags: [String],
  },
  { timestamps: true },
);

// Indexes for performance
eventAttendeeSchema.index({ eventId: 1, email: 1 });
eventAttendeeSchema.index({ eventId: 1, registrationStatus: 1 });
eventAttendeeSchema.index({ eventId: 1, 'checkInStatus.hasCheckedIn': 1 });

export default eventAttendeeSchema;
