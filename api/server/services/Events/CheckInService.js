const { v4: uuidv4 } = require('uuid');
const { logger } = require('~/utils');

/**
 * CheckInService - Manages check-in/check-out for whole day and sessions
 * Handles CDP point calculation and attendance verification
 */
class CheckInService {
  /**
   * Check in attendee to event (whole day)
   * @param {Object} params - Check-in parameters
   * @returns {Promise<Object>} Check-in log entry
   */
  async checkInToEvent(params) {
    const {
      eventId,
      attendeeId,
      dayNumber,
      staffMemberId,
      staffEmail,
      deviceId,
      location,
      ipAddress,
      userAgent,
      models,
    } = params;

    try {
      // Verify attendee exists and is registered
      const attendee = await models.EventAttendee.findById(attendeeId);
      if (!attendee || attendee.registrationStatus !== 'confirmed') {
        throw new Error('Attendee not found or not registered');
      }

      // Check for duplicate check-in (prevent double check-in same day)
      const existingCheckIn = await models.CheckInLog.findOne({
        eventId,
        attendeeId,
        dayNumber,
        logType: 'event_checkin',
      });

      if (existingCheckIn) {
        return {
          success: false,
          error: 'Attendee already checked in for this day',
          existingCheckIn,
        };
      }

      // Create check-in log
      const logId = `EVT-${Date.now()}-${uuidv4().substring(0, 8)}`;
      const checkInLog = new models.CheckInLog({
        eventId,
        attendeeId,
        dayNumber,
        logType: 'event_checkin',
        logId,
        timestamp: new Date(),
        staffMember: {
          userId: staffMemberId,
          email: staffEmail,
        },
        checkInDevice: {
          deviceId,
          ipAddress,
          userAgent,
          location,
        },
        location: {
          ...location,
        },
        cdpPoints: {
          pointsEarned: 0, // Will be calculated at check-out
          hoursTracked: 0,
          qualifyingTime: false,
        },
      });

      await checkInLog.save();

      // Update attendee check-in status
      attendee.checkInStatus = {
        hasCheckedIn: true,
        checkInTime: new Date(),
        checkInDeviceId: deviceId,
      };

      await attendee.save();

      logger.info(`Event check-in successful`, {
        attendeeId,
        eventId,
        dayNumber,
      });

      return {
        success: true,
        checkInLog,
        attendee,
      };
    } catch (error) {
      logger.error('Event check-in error', { error, eventId, attendeeId });
      throw new Error(`Check-in failed: ${error.message}`);
    }
  }

  /**
   * Check out attendee from event (whole day)
   * @param {Object} params - Check-out parameters
   * @returns {Promise<Object>} Check-out log and CDP points
   */
  async checkOutFromEvent(params) {
    const {
      eventId,
      attendeeId,
      dayNumber,
      staffMemberId,
      staffEmail,
      deviceId,
      models,
    } = params;

    try {
      // Find check-in log
      const checkInLog = await models.CheckInLog.findOne({
        eventId,
        attendeeId,
        dayNumber,
        logType: 'event_checkin',
      });

      if (!checkInLog) {
        throw new Error('No check-in found for this attendee today');
      }

      // Calculate duration
      const durationMs = new Date() - new Date(checkInLog.timestamp);
      const durationMinutes = Math.floor(durationMs / 60000);
      const durationHours = durationMinutes / 60;

      // Get event for CDP settings
      const event = await models.Event.findById(eventId);
      if (!event) {
        throw new Error('Event not found');
      }

      // Calculate CDP points
      const cdpPointsEarned = Math.floor(durationHours * event.cdpPointsPerHour);
      const qualifyingTime = durationMinutes >= 60; // Minimum 1 hour for CDP

      // Create check-out log
      const checkOutLogId = `OUT-${Date.now()}-${uuidv4().substring(0, 8)}`;
      const checkOutLog = new models.CheckInLog({
        eventId,
        attendeeId,
        dayNumber,
        logType: 'event_checkout',
        logId: checkOutLogId,
        timestamp: new Date(),
        staffMember: {
          userId: staffMemberId,
          email: staffEmail,
        },
        checkInDevice: {
          deviceId,
        },
        cdpPoints: {
          pointsEarned: qualifyingTime ? cdpPointsEarned : 0,
          hoursTracked: durationHours,
          qualifyingTime,
        },
      });

      await checkOutLog.save();

      // Create or update CDP points if qualifying
      if (qualifyingTime && event.enableCDPTracking) {
        const cdpRecord = new models.CDPPoint({
          eventId,
          attendeeId,
          pointId: `CDP-${Date.now()}`,
          pointSource: 'session_attendance',
          pointsAwarded: {
            amount: cdpPointsEarned,
            currency: event.currency,
          },
          dayNumber,
          awardedAt: new Date(),
          fulfillment: {
            checkedIn: true,
            checkedOut: true,
            durationMinutes,
            engagementScore: 0,
            requirementsMet: true,
          },
          status: 'earned',
        });

        await cdpRecord.save();
      }

      // Update attendee
      const attendee = await models.EventAttendee.findById(attendeeId);
      attendee.checkInStatus.hasCheckedIn = false;
      await attendee.save();

      logger.info(`Event check-out successful`, {
        attendeeId,
        eventId,
        dayNumber,
        cdpPointsEarned,
      });

      return {
        success: true,
        checkOutLog,
        checkInLog,
        durationMinutes,
        cdpPointsEarned,
        qualifyingTime,
      };
    } catch (error) {
      logger.error('Event check-out error', { error, eventId, attendeeId });
      throw new Error(`Check-out failed: ${error.message}`);
    }
  }

  /**
   * Check in attendee to specific session
   * @param {Object} params - Session check-in parameters
   * @returns {Promise<Object>} Check-in log
   */
  async checkInToSession(params) {
    const {
      eventId,
      sessionId,
      bookingId,
      attendeeId,
      staffMemberId,
      staffEmail,
      deviceId,
      location,
      models,
    } = params;

    try {
      // Find and update booking
      const booking = await models.SessionBooking.findById(bookingId);
      if (!booking) {
        throw new Error('Booking not found');
      }

      // Check for duplicate check-in
      if (booking.checkIn?.checkedInAt) {
        throw new Error('Attendee already checked in to this session');
      }

      // Create check-in log
      const logId = `SES-${Date.now()}-${uuidv4().substring(0, 8)}`;
      const checkInLog = new models.CheckInLog({
        eventId,
        sessionId,
        attendeeId,
        logType: 'session_checkin',
        logId,
        timestamp: new Date(),
        staffMember: {
          userId: staffMemberId,
          email: staffEmail,
        },
        checkInDevice: {
          deviceId,
        },
        location,
      });

      await checkInLog.save();

      // Update booking
      booking.checkIn = {
        checkedInAt: new Date(),
        checkedInBy: staffEmail,
        checkInDeviceId: deviceId,
        notes: `Checked in at ${location.room}`,
      };

      await booking.save();

      // Increment session capacity
      const session = await models.EventSession.findById(sessionId);
      session.capacity.checkedIn += 1;
      await session.save();

      logger.info(`Session check-in successful`, {
        attendeeId,
        sessionId,
        eventId,
      });

      return {
        success: true,
        checkInLog,
        booking,
      };
    } catch (error) {
      logger.error('Session check-in error', { error });
      throw new Error(`Session check-in failed: ${error.message}`);
    }
  }

  /**
   * Check out attendee from session and calculate CDP points
   * @param {Object} params - Session check-out parameters
   * @returns {Promise<Object>} Check-out details with CDP points
   */
  async checkOutFromSession(params) {
    const {
      eventId,
      sessionId,
      bookingId,
      attendeeId,
      staffMemberId,
      staffEmail,
      deviceId,
      models,
    } = params;

    try {
      // Find booking and session
      const booking = await models.SessionBooking.findById(bookingId);
      const session = await models.EventSession.findById(sessionId);

      if (!booking || !session) {
        throw new Error('Booking or session not found');
      }

      if (!booking.checkIn?.checkedInAt) {
        throw new Error('Attendee not checked in to this session');
      }

      // Calculate session duration
      const durationMs = new Date() - new Date(booking.checkIn.checkedInAt);
      const durationMinutes = Math.floor(durationMs / 60000);

      // Determine CDP point eligibility
      const minDuration = session.cdpPoints.minimumDurationMinutes || 0;
      const qualifyingTime = durationMinutes >= minDuration;
      const cdpPointsAwarded = qualifyingTime ? session.cdpPoints.awardPoints : 0;

      // Create check-out log
      const logId = `OUT-${Date.now()}-${uuidv4().substring(0, 8)}`;
      const checkOutLog = new models.CheckInLog({
        eventId,
        sessionId,
        attendeeId,
        logType: 'session_checkout',
        logId,
        timestamp: new Date(),
        staffMember: {
          userId: staffMemberId,
          email: staffEmail,
        },
        checkInDevice: {
          deviceId,
        },
        cdpPoints: {
          pointsEarned: cdpPointsAwarded,
          hoursTracked: durationMinutes / 60,
          qualifyingTime,
        },
      });

      await checkOutLog.save();

      // Update booking
      booking.checkOut = {
        checkedOutAt: new Date(),
        checkedOutBy: staffEmail,
        checkOutDeviceId: deviceId,
        durationMinutes,
        notes: `Attended session for ${durationMinutes} minutes`,
      };

      booking.attendance = {
        status: 'attended',
        durationAttended: durationMinutes,
        completionPercentage: Math.min(
          100,
          Math.round((durationMinutes / (session.schedule.duration || 60)) * 100)
        ),
      };

      booking.cdpPointsAwarded = cdpPointsAwarded;
      booking.cdpPointsClaimable = qualifyingTime;

      await booking.save();

      // Create CDP point record if qualifying
      if (qualifyingTime) {
        const event = await models.Event.findById(eventId);
        const cdpRecord = new models.CDPPoint({
          eventId,
          attendeeId,
          pointId: `CDP-${Date.now()}`,
          pointSource: 'session_attendance',
          sessionId,
          pointsAwarded: {
            amount: cdpPointsAwarded,
            currency: event.currency,
          },
          dayNumber: session.schedule.dayNumber,
          awardedAt: new Date(),
          fulfillment: {
            checkedIn: true,
            checkedOut: true,
            durationMinutes,
            requirementsMet: true,
          },
          status: 'earned',
          metadata: {
            sessionTitle: session.title,
            speaker: session.speaker?.name,
            location: session.location?.room,
          },
        });

        await cdpRecord.save();
      }

      // Decrement checked-in count
      session.capacity.checkedIn = Math.max(0, session.capacity.checkedIn - 1);
      await session.save();

      logger.info(`Session check-out successful`, {
        attendeeId,
        sessionId,
        durationMinutes,
        cdpPointsAwarded,
      });

      return {
        success: true,
        checkOutLog,
        booking,
        durationMinutes,
        cdpPointsAwarded,
        qualifyingTime,
      };
    } catch (error) {
      logger.error('Session check-out error', { error });
      throw new Error(`Session check-out failed: ${error.message}`);
    }
  }

  /**
   * Get attendance report for event
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Attendance statistics
   */
  async getAttendanceReport(eventId, models) {
    try {
      const checkInLogs = await models.CheckInLog.find({
        eventId,
        logType: { $in: ['event_checkin', 'event_checkout'] },
      });

      const attendees = await models.EventAttendee.find({ eventId });

      const stats = {
        totalRegistered: attendees.length,
        totalCheckedIn: new Set(
          checkInLogs
            .filter(log => log.logType === 'event_checkin')
            .map(log => log.attendeeId.toString())
        ).size,
        totalCheckedOut: new Set(
          checkInLogs
            .filter(log => log.logType === 'event_checkout')
            .map(log => log.attendeeId.toString())
        ).size,
        checkInRate: 0,
        averageSessionDuration: 0,
        totalCDPPointsAwarded: 0,
      };

      stats.checkInRate = (stats.totalCheckedIn / stats.totalRegistered) * 100;

      // Calculate average duration
      const durations = checkInLogs
        .filter(log => log.cdpPoints?.hoursTracked)
        .map(log => log.cdpPoints.hoursTracked);

      if (durations.length > 0) {
        stats.averageSessionDuration =
          durations.reduce((a, b) => a + b) / durations.length;
      }

      // Calculate total CDP points
      const cdpPoints = await models.CDPPoint.find({
        eventId,
        status: { $in: ['earned', 'claimed'] },
      });

      stats.totalCDPPointsAwarded = cdpPoints.reduce(
        (sum, point) => sum + point.pointsAwarded.amount,
        0
      );

      return stats;
    } catch (error) {
      logger.error('Error generating attendance report', { error, eventId });
      throw new Error(`Attendance report failed: ${error.message}`);
    }
  }

  /**
   * Detect and flag attendance anomalies
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Array>} Flagged anomalies
   */
  async detectAnomalies(eventId, models) {
    try {
      const checkInLogs = await models.CheckInLog.find({ eventId });
      const anomalies = [];

      // Group logs by attendee
      const logsByAttendee = {};
      checkInLogs.forEach(log => {
        const id = log.attendeeId.toString();
        if (!logsByAttendee[id]) {
          logsByAttendee[id] = [];
        }
        logsByAttendee[id].push(log);
      });

      // Check for anomalies
      for (const [attendeeId, logs] of Object.entries(logsByAttendee)) {
        const sorted = logs.sort((a, b) => a.timestamp - b.timestamp);

        for (let i = 0; i < sorted.length - 1; i++) {
          const current = sorted[i];
          const next = sorted[i + 1];

          // Double check-in
          if (
            current.logType === 'event_checkin' &&
            next.logType === 'event_checkin' &&
            next.timestamp - current.timestamp < 60000 // Within 1 minute
          ) {
            anomalies.push({
              attendeeId,
              type: 'double_checkin',
              timestamp: next.timestamp,
              details: 'Two check-ins within 1 minute',
            });
          }

          // Large time gap
          if (
            current.logType === 'event_checkin' &&
            next.logType === 'event_checkout'
          ) {
            const gap = (next.timestamp - current.timestamp) / 1000 / 3600;
            if (gap > 10) {
              anomalies.push({
                attendeeId,
                type: 'unusual_duration',
                timestamp: next.timestamp,
                details: `Check-in duration: ${gap.toFixed(1)} hours`,
              });
            }
          }
        }
      }

      // Update flagged logs
      for (const anomaly of anomalies) {
        await models.CheckInLog.updateMany(
          { attendeeId: anomaly.attendeeId, logType: 'event_checkin' },
          {
            'anomalies.flagged': true,
            'anomalies.flagReason': anomaly.details,
          }
        );
      }

      logger.info(`Detected ${anomalies.length} attendance anomalies`, { eventId });

      return anomalies;
    } catch (error) {
      logger.error('Error detecting anomalies', { error, eventId });
      throw new Error(`Anomaly detection failed: ${error.message}`);
    }
  }
}

module.exports = new CheckInService();
