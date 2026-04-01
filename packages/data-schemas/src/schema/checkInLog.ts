import { Schema } from 'mongoose';

/**
 * CheckInLog Schema - Detailed tracking of check-in/check-out for whole day and sessions
 * Used for CDP point calculation and attendance verification
 */
const checkInLogSchema = new Schema(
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
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: 'EventSession',
      sparse: true,
      index: true,
    },
    logType: {
      type: String,
      enum: ['event_checkin', 'event_checkout', 'session_checkin', 'session_checkout'],
      required: true,
      index: true,
    },
    logId: {
      type: String,
      unique: true,
      required: true,
    },
    dayNumber: {
      type: Number,
      required: true,
      index: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
    qrCodeScanned: {
      code: String,
      isValid: Boolean,
      validationErrors: [String],
    },
    staffMember: {
      userId: Schema.Types.ObjectId,
      name: String,
      email: String,
    },
    checkInDevice: {
      deviceId: String,
      deviceType: String,
      location: String,
      ipAddress: String,
      userAgent: String,
    },
    location: {
      room: String,
      floor: String,
      building: String,
      gps: {
        latitude: Number,
        longitude: Number,
        accuracy: Number,
      },
    },
    sessionDetails: {
      sessionTitle: String,
      startTime: Date,
      endTime: Date,
      speaker: String,
    },
    cdpPoints: {
      pointsEarned: { type: Number, default: 0 },
      hoursTracked: { type: Number, default: 0 },
      qualifyingTime: { type: Boolean, default: false },
      notes: String,
    },
    verification: {
      isVerified: { type: Boolean, default: false },
      verifiedBy: Schema.Types.ObjectId,
      verificationNotes: String,
      verificationReason: String,
    },
    anomalies: {
      hasDoubleCheckIn: { type: Boolean, default: false },
      checkInWithoutCheckOut: { type: Boolean, default: false },
      timeGap: Number, // minutes since last check-in
      flagged: { type: Boolean, default: false },
      flagReason: String,
    },
    metadata: {
      userAgent: String,
      referer: String,
      mobileApp: { type: Boolean, default: false },
      appVersion: String,
    },
  },
  { timestamps: true },
);

// Indexes for performance and reporting
checkInLogSchema.index({ eventId: 1, attendeeId: 1, dayNumber: 1 });
checkInLogSchema.index({ eventId: 1, timestamp: 1 });
checkInLogSchema.index({ eventId: 1, 'sessionDetails.startTime': 1 });
checkInLogSchema.index({ sessionId: 1, logType: 1 });
checkInLogSchema.index({ attendeeId: 1, eventId: 1, logType: 1 });

export default checkInLogSchema;
