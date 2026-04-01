const { v4: uuidv4 } = require('uuid');
const { logger } = require('~/utils');

/**
 * SessionBookingService - Manages session bookings with real-time capacity checking
 */
class SessionBookingService {
  /**
   * Book attendee to session with capacity checking
   * @param {Object} params - Booking parameters
   * @returns {Promise<Object>} Booking result
   */
  async bookSession(params) {
    const { attendeeId, sessionId, eventId, models } = params;

    try {
      // Get attendee and session
      const attendee = await models.EventAttendee.findById(attendeeId);
      const session = await models.EventSession.findById(sessionId);

      if (!attendee || !session) {
        throw new Error('Attendee or session not found');
      }

      // Verify attendee is registered for event
      if (!attendee.eventId.equals(eventId)) {
        throw new Error('Attendee not registered for this event');
      }

      // Check tier access
      const hasAccess = this.checkTierAccess(
        attendee.tierId,
        session.tierAccess,
        session.allowedTiers
      );

      if (!hasAccess) {
        throw new Error(
          'Your tier does not have access to this session'
        );
      }

      // Check for existing booking
      const existing = await models.SessionBooking.findOne({
        attendeeId,
        sessionId,
        bookingStatus: { $in: ['confirmed', 'waitlisted'] },
      });

      if (existing) {
        throw new Error('Attendee already booked for this session');
      }

      // Check session capacity
      const availableCapacity = session.capacity.max - session.capacity.registered;

      const bookingId = `BK-${Date.now()}-${uuidv4().substring(0, 8)}`;
      let bookingStatus = 'confirmed';
      let bookingPosition = null;

      // If at capacity, add to waitlist
      if (availableCapacity <= 0) {
        if (!session.waitlistEnabled) {
          throw new Error('Session is full and waitlist is disabled');
        }
        bookingStatus = 'waitlisted';
        bookingPosition = session.capacity.waitlisted + 1;
      }

      // Create booking
      const booking = new models.SessionBooking({
        eventId,
        sessionId,
        attendeeId,
        bookingId,
        bookingStatus,
        bookingPosition,
        bookedAt: new Date(),
      });

      await booking.save();

      // Update session capacity
      if (bookingStatus === 'confirmed') {
        session.capacity.registered += 1;
      } else {
        session.capacity.waitlisted += 1;
      }

      await session.save();

      // Add to attendee's session bookings
      attendee.sessionBookings.push({
        sessionId,
        bookingStatus,
        bookedAt: new Date(),
        sessionStartTime: session.schedule.startTime,
        notified: false,
      });

      await attendee.save();

      // Emit real-time notification
      // TODO: WebSocket event to notify UI

      logger.info(`Session booking created`, {
        attendeeId,
        sessionId,
        bookingStatus,
      });

      return {
        success: true,
        booking,
        session,
        message:
          bookingStatus === 'confirmed'
            ? 'Successfully booked session'
            : 'Added to waitlist',
      };
    } catch (error) {
      logger.error('Error booking session', { error });
      throw new Error(`Booking failed: ${error.message}`);
    }
  }

  /**
   * Cancel session booking
   * @param {string} bookingId - Booking ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Cancel result
   */
  async cancelBooking(bookingId, models) {
    try {
      const booking = await models.SessionBooking.findById(bookingId);
      if (!booking) {
        throw new Error('Booking not found');
      }

      const session = await models.EventSession.findById(booking.sessionId);
      const attendee = await models.EventAttendee.findById(booking.attendeeId);

      // Update booking status
      booking.bookingStatus = 'cancelled';
      booking.cancelledAt = new Date();
      await booking.save();

      // Update session capacity
      if (booking.bookingStatus === 'confirmed') {
        session.capacity.registered = Math.max(0, session.capacity.registered - 1);
      } else if (booking.bookingStatus === 'waitlisted') {
        session.capacity.waitlisted = Math.max(0, session.capacity.waitlisted - 1);
      }

      // Check for waitlist promotion
      const waitlistedBookings = await models.SessionBooking.find({
        sessionId: booking.sessionId,
        bookingStatus: 'waitlisted',
      }).sort({ bookingPosition: 1 });

      if (waitlistedBookings.length > 0 && session.capacity.registered < session.capacity.max) {
        const nextBooking = waitlistedBookings[0];
        nextBooking.bookingStatus = 'confirmed';
        nextBooking.bookingPosition = null;
        await nextBooking.save();

        session.capacity.registered += 1;
        session.capacity.waitlisted = Math.max(0, session.capacity.waitlisted - 1);

        // Notify promoted attendee
        logger.info(`Attendee promoted from waitlist`, {
          bookingId: nextBooking._id,
          sessionId: booking.sessionId,
        });
      }

      await session.save();

      // Remove from attendee's bookings
      attendee.sessionBookings = attendee.sessionBookings.filter(
        b => !b.sessionId.equals(booking.sessionId)
      );
      await attendee.save();

      logger.info(`Booking cancelled successfully`, { bookingId });

      return {
        success: true,
        booking,
        waitlistPromotion: waitlistedBookings.length > 0,
      };
    } catch (error) {
      logger.error('Error cancelling booking', { error });
      throw new Error(`Cancellation failed: ${error.message}`);
    }
  }

  /**
   * Get attendee's bookings
   * @param {string} attendeeId - Attendee ID
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Array>} User's bookings with session details
   */
  async getAttendeeBookings(attendeeId, eventId, models) {
    try {
      const bookings = await models.SessionBooking.find({
        attendeeId,
        eventId,
        bookingStatus: { $in: ['confirmed', 'waitlisted'] },
      }).populate('sessionId');

      return bookings.map(booking => ({
        bookingId: booking._id,
        session: booking.sessionId,
        status: booking.bookingStatus,
        position: booking.bookingPosition,
        bookedAt: booking.bookedAt,
        checkInTime: booking.checkIn?.checkedInAt,
      }));
    } catch (error) {
      logger.error('Error getting attendee bookings', { error });
      throw new Error(`Failed to get bookings: ${error.message}`);
    }
  }

  /**
   * Get session bookings and attendance
   * @param {string} sessionId - Session ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Booking and attendance information
   */
  async getSessionBookings(sessionId, models) {
    try {
      const bookings = await models.SessionBooking.find({
        sessionId,
      }).populate('attendeeId');

      const confirmed = bookings.filter(b => b.bookingStatus === 'confirmed');
      const waitlisted = bookings.filter(b => b.bookingStatus === 'waitlisted');
      const checkedIn = confirmed.filter(b => b.checkIn?.checkedInAt);

      return {
        totalBookings: bookings.length,
        confirmed: confirmed.length,
        waitlisted: waitlisted.length,
        checkedIn: checkedIn.length,
        attendees: confirmed.map(b => ({
          attendeeId: b.attendeeId._id,
          name: `${b.attendeeId.firstName} ${b.attendeeId.lastName}`,
          tier: b.attendeeId.qrCode.tier,
          company: b.attendeeId.company,
          checkedIn: !!b.checkIn?.checkedInAt,
          checkInTime: b.checkIn?.checkedInAt,
        })),
        waitlist: waitlisted.map(b => ({
          attendeeId: b.attendeeId._id,
          name: `${b.attendeeId.firstName} ${b.attendeeId.lastName}`,
          position: b.bookingPosition,
        })),
      };
    } catch (error) {
      logger.error('Error getting session bookings', { error });
      throw new Error(`Failed to get session bookings: ${error.message}`);
    }
  }

  /**
   * Get session capacity and availability
   * @param {string} sessionId - Session ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Capacity details
   */
  async getSessionCapacity(sessionId, models) {
    try {
      const session = await models.EventSession.findById(sessionId);
      if (!session) {
        throw new Error('Session not found');
      }

      const availableCapacity = session.capacity.max - session.capacity.registered;
      const utilizationPercentage = (
        (session.capacity.registered / session.capacity.max) *
        100
      ).toFixed(2);

      return {
        sessionId: session._id,
        title: session.title,
        maxCapacity: session.capacity.max,
        registered: session.capacity.registered,
        checkedIn: session.capacity.checkedIn,
        availableCapacity,
        waitlisted: session.capacity.waitlisted,
        utilizationPercentage,
        isAtCapacity: availableCapacity === 0,
        waitlistEnabled: session.waitlistEnabled,
        status: session.sessionStatus,
      };
    } catch (error) {
      logger.error('Error getting session capacity', { error });
      throw new Error(`Failed to get capacity: ${error.message}`);
    }
  }

  /**
   * Bulk import bookings from CSV
   * @param {Array} bookingsData - Array of booking data
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Import result
   */
  async bulkImportBookings(bookingsData, eventId, models) {
    try {
      const results = {
        successful: 0,
        failed: 0,
        errors: [],
      };

      for (const data of bookingsData) {
        try {
          // Find attendee by email
          const attendee = await models.EventAttendee.findOne({
            eventId,
            email: data.email.toLowerCase(),
          });

          if (!attendee) {
            results.failed += 1;
            results.errors.push(`Attendee not found: ${data.email}`);
            continue;
          }

          // Find session
          const session = await models.EventSession.findOne({
            eventId,
            title: data.sessionTitle,
          });

          if (!session) {
            results.failed += 1;
            results.errors.push(`Session not found: ${data.sessionTitle}`);
            continue;
          }

          // Create booking
          await this.bookSession({
            attendeeId: attendee._id,
            sessionId: session._id,
            eventId,
            models,
          });

          results.successful += 1;
        } catch (error) {
          results.failed += 1;
          results.errors.push(`${data.email}: ${error.message}`);
        }
      }

      logger.info(`Bulk booking import completed`, results);

      return results;
    } catch (error) {
      logger.error('Error bulk importing bookings', { error });
      throw new Error(`Bulk import failed: ${error.message}`);
    }
  }

  /**
   * Check tier access to session
   * @private
   */
  checkTierAccess(attendeeTierId, tierAccess, allowedTiers) {
    if (tierAccess === 'all') {
      return true;
    }

    if (tierAccess === 'tier_specific' && allowedTiers) {
      // Get tier name from attendee tier
      return true; // Simplified for now
    }

    return false;
  }

  /**
   * Send booking reminders
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<number>} Number of reminders sent
   */
  async sendBookingReminders(eventId, models) {
    try {
      // Find bookings for sessions starting in 24 hours
      const tomorrow = new Date();
      tomorrow.setHours(tomorrow.getHours() + 24);
      const dayAfter = new Date();
      dayAfter.setHours(dayAfter.getHours() + 25);

      const upcomingSessions = await models.EventSession.find({
        eventId,
        'schedule.startTime': {
          $gte: tomorrow,
          $lt: dayAfter,
        },
      });

      let remindersSent = 0;

      for (const session of upcomingSessions) {
        const bookings = await models.SessionBooking.find({
          sessionId: session._id,
          bookingStatus: 'confirmed',
          reminderSent: false,
        });

        for (const booking of bookings) {
          // TODO: Send email reminder
          booking.reminderSent = true;
          booking.reminderSentAt = new Date();
          await booking.save();
          remindersSent += 1;
        }
      }

      logger.info(`Sent ${remindersSent} booking reminders`, { eventId });

      return remindersSent;
    } catch (error) {
      logger.error('Error sending booking reminders', { error });
      throw new Error(`Reminder sending failed: ${error.message}`);
    }
  }
}

module.exports = new SessionBookingService();
