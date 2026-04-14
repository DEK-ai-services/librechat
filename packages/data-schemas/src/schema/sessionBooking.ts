import { Schema } from 'mongoose';

/**
 * SessionBooking Schema - Tracks attendee bookings for sessions with capacity management
 */
const sessionBookingSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: 'EventSession',
      required: true,
      index: true,
    },
    attendeeId: {
      type: Schema.Types.ObjectId,
      ref: 'EventAttendee',
      required: true,
      index: true,
    },
    bookingId: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },
    bookingStatus: {
      type: String,
      enum: ['confirmed', 'waitlisted', 'cancelled', 'no_show'],
      default: 'confirmed',
      index: true,
    },
    bookingPosition: Number, // Position in line if waitlisted
    bookedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    cancelledAt: Date,
    cancellationReason: String,
    reminderSent: {
      type: Boolean,
      default: false,
    },
    reminderSentAt: Date,
    checkIn: {
      checkedInAt: Date,
      checkedInBy: String, // Email of staff member
      checkInDeviceId: String,
      ipAddress: String,
      notes: String,
    },
    checkOut: {
      checkedOutAt: Date,
      checkedOutBy: String,
      checkOutDeviceId: String,
      durationMinutes: Number,
      notes: String,
    },
    attendance: {
      status: {
        type: String,
        enum: ['attended', 'absent', 'partial'],
        default: null,
      },
      durationAttended: Number, // in minutes
      completionPercentage: Number, // 0-100
    },
    cdpPointsAwarded: {
      type: Number,
      default: 0,
    },
    cdpPointsClaimable: {
      type: Boolean,
      default: false,
    },
    feedback: {
      rating: {
        type: Number,
        min: 1,
        max: 5,
      },
      comment: String,
      submittedAt: Date,
      helpful: Number, // 0-100, helpful percentage
    },
    certificateIssued: {
      type: Boolean,
      default: false,
    },
    certificateUrl: String,
    badge: {
      type: String,
      default: null,
    },
  },
  { timestamps: true },
);

// Compound index for efficient querying
sessionBookingSchema.index({ eventId: 1, sessionId: 1, attendeeId: 1 }, { unique: true });
sessionBookingSchema.index({ eventId: 1, bookingStatus: 1 });
sessionBookingSchema.index({ sessionId: 1, 'checkIn.checkedInAt': 1 });
sessionBookingSchema.index({ attendeeId: 1, eventId: 1 });

export default sessionBookingSchema;
