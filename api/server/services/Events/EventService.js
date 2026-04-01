const { logger } = require('~/utils');

/**
 * EventService - Core event management, registration, and capacity
 */
class EventService {
  /**
   * Create new event
   * @param {Object} eventData - Event details
   * @param {string} organizerId - Event organizer ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Created event
   */
  async createEvent(eventData, organizerId, models) {
    try {
      const event = new models.Event({
        ...eventData,
        organizerId,
        status: 'draft',
        registeredCount: 0,
        checkedInCount: 0,
      });

      await event.save();

      // Create default tiers for event
      const tiers = await this.createDefaultTiers(event._id, models);

      logger.info(`Event created successfully`, { eventId: event._id, organizerId });

      return { event, tiers };
    } catch (error) {
      logger.error('Error creating event', { error });
      throw new Error(`Event creation failed: ${error.message}`);
    }
  }

  /**
   * Create default tiers (VIP, Regular, Support)
   * @private
   */
  async createDefaultTiers(eventId, models) {
    const tiers = [
      {
        eventId,
        tierName: 'VIP',
        tierLevel: 3,
        price: 5000,
        registeredCount: 0,
        permissions: {
          canAccessSessions: true,
          canAccessNetworking: true,
          canPostPolls: true,
          canAnswerQA: true,
          canViewAllAttendees: true,
          canHostSessions: false,
          canChatAllAttendees: true,
          sessionAccessLevel: 'all',
        },
        badgeColor: '#FFD700',
        qrCodeFormat: 'premium',
      },
      {
        eventId,
        tierName: 'Regular',
        tierLevel: 2,
        price: 2000,
        registeredCount: 0,
        permissions: {
          canAccessSessions: true,
          canAccessNetworking: true,
          canPostPolls: false,
          canAnswerQA: false,
          canViewAllAttendees: false,
          canHostSessions: false,
          canChatAllAttendees: false,
          sessionAccessLevel: 'all',
        },
        badgeColor: '#C0C0C0',
        qrCodeFormat: 'standard',
      },
      {
        eventId,
        tierName: 'Support',
        tierLevel: 1,
        price: 500,
        registeredCount: 0,
        permissions: {
          canAccessSessions: true,
          canAccessNetworking: false,
          canPostPolls: false,
          canAnswerQA: false,
          canViewAllAttendees: false,
          canHostSessions: false,
          canChatAllAttendees: false,
          sessionAccessLevel: 'selected',
        },
        badgeColor: '#808080',
        qrCodeFormat: 'standard',
      },
    ];

    const createdTiers = await models.EventTier.insertMany(tiers);
    return createdTiers;
  }

  /**
   * Get event details with statistics
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Event with statistics
   */
  async getEventDetails(eventId, models) {
    try {
      const event = await models.Event.findById(eventId);
      if (!event) {
        throw new Error('Event not found');
      }

      // Get tiers
      const tiers = await models.EventTier.find({ eventId });

      // Get attendee counts by tier
      const tierStats = await Promise.all(
        tiers.map(async tier => ({
          ...tier.toObject(),
          registeredCount: await models.EventAttendee.countDocuments({
            tierId: tier._id,
            registrationStatus: 'confirmed',
          }),
        }))
      );

      // Get sessions
      const sessions = await models.EventSession.find({ eventId });

      // Get check-in stats
      const checkInStats = await models.CheckInLog.aggregate([
        { $match: { eventId, logType: 'event_checkin' } },
        {
          $group: {
            _id: '$dayNumber',
            count: { $sum: 1 },
          },
        },
      ]);

      return {
        event,
        tiers: tierStats,
        sessions,
        checkInStats,
        statistics: {
          totalRegistered: event.registeredCount,
          totalCheckedIn: event.checkedInCount,
          totalSessions: sessions.length,
          daysRemaining: this.calculateDaysRemaining(event.endDate),
        },
      };
    } catch (error) {
      logger.error('Error getting event details', { error, eventId });
      throw new Error(`Failed to get event details: ${error.message}`);
    }
  }

  /**
   * Register attendee for event
   * @param {Object} registrationData - Attendee details
   * @param {string} eventId - Event ID
   * @param {string} tierId - Tier ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Created attendee
   */
  async registerAttendee(registrationData, eventId, tierId, models) {
    try {
      // Verify event exists
      const event = await models.Event.findById(eventId);
      if (!event) {
        throw new Error('Event not found');
      }

      // Verify tier exists
      const tier = await models.EventTier.findById(tierId);
      if (!tier) {
        throw new Error('Tier not found');
      }

      // Check for duplicate registration
      const existing = await models.EventAttendee.findOne({
        eventId,
        email: registrationData.email.toLowerCase(),
      });

      if (existing) {
        throw new Error('Email already registered for this event');
      }

      // Check tier capacity
      if (tier.maxAttendees && tier.registeredCount >= tier.maxAttendees) {
        throw new Error('This tier has reached maximum capacity');
      }

      // Create attendee record
      const attendeeId = `ATT-${Date.now()}-${Math.random().toString(36).substring(7)}`;
      const attendee = new models.EventAttendee({
        eventId,
        tierId,
        attendeeId,
        email: registrationData.email.toLowerCase(),
        firstName: registrationData.firstName,
        lastName: registrationData.lastName,
        phone: registrationData.phone,
        company: registrationData.company,
        jobTitle: registrationData.jobTitle,
        industry: registrationData.industry,
        registrationStatus: 'confirmed',
        registeredAt: new Date(),
        registeredBy: registrationData.registeredBy || 'self',
        qrCode: {
          code: 'pending', // Will be generated by QRCodeService
          tier: tier.tierName,
          scannedCount: 0,
        },
        checkInStatus: {
          hasCheckedIn: false,
        },
        engagementScore: 0,
      });

      await attendee.save();

      // Update counters
      event.registeredCount += 1;
      tier.registeredCount += 1;
      await event.save();
      await tier.save();

      // Generate QR code
      const QRCodeService = require('./QRCodeService');
      const qrCode = await QRCodeService.generateQRCode(attendee, tier.tierName, eventId);

      attendee.qrCode = {
        code: qrCode.code,
        data: qrCode.dataUrl,
        tier: qrCode.tier,
        generatedAt: qrCode.generatedAt,
        scannedCount: 0,
      };

      await attendee.save();

      logger.info(`Attendee registered successfully`, {
        attendeeId: attendee._id,
        eventId,
        tierId,
      });

      return attendee;
    } catch (error) {
      logger.error('Error registering attendee', { error, eventId });
      throw new Error(`Registration failed: ${error.message}`);
    }
  }

  /**
   * Get sessions for event with availability
   * @param {string} eventId - Event ID
   * @param {Object} options - Filter options
   * @param {Object} models - Mongoose models
   * @returns {Promise<Array>} Sessions with capacity info
   */
  async getEventSessions(eventId, options = {}, models) {
    try {
      const query = { eventId };

      if (options.dayNumber) {
        query['schedule.dayNumber'] = options.dayNumber;
      }

      if (options.sessionType) {
        query.sessionType = options.sessionType;
      }

      const sessions = await models.EventSession.find(query).sort({
        'schedule.dayNumber': 1,
        'schedule.startTime': 1,
      });

      // Calculate available capacity for each session
      const sessionsWithCapacity = sessions.map(session => {
        const availableCapacity = session.capacity.max - session.capacity.registered;
        const availablePercentage = (availableCapacity / session.capacity.max) * 100;

        return {
          ...session.toObject(),
          availableCapacity,
          availablePercentage,
          isAtCapacity: availableCapacity === 0,
        };
      });

      return sessionsWithCapacity;
    } catch (error) {
      logger.error('Error fetching event sessions', { error, eventId });
      throw new Error(`Failed to fetch sessions: ${error.message}`);
    }
  }

  /**
   * Update event status
   * @param {string} eventId - Event ID
   * @param {string} status - New status
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Updated event
   */
  async updateEventStatus(eventId, status, models) {
    try {
      const validStatuses = ['draft', 'published', 'ongoing', 'completed', 'cancelled'];

      if (!validStatuses.includes(status)) {
        throw new Error(`Invalid status: ${status}`);
      }

      const event = await models.Event.findByIdAndUpdate(
        eventId,
        { status },
        { new: true }
      );

      logger.info(`Event status updated`, { eventId, status });

      return event;
    } catch (error) {
      logger.error('Error updating event status', { error, eventId });
      throw new Error(`Status update failed: ${error.message}`);
    }
  }

  /**
   * Get capacity summary for all sessions
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Capacity overview
   */
  async getCapacitySummary(eventId, models) {
    try {
      const sessions = await models.EventSession.find({ eventId });

      const summary = {
        totalCapacity: 0,
        totalRegistered: 0,
        totalCheckedIn: 0,
        sessions: [],
      };

      sessions.forEach(session => {
        summary.totalCapacity += session.capacity.max;
        summary.totalRegistered += session.capacity.registered;
        summary.totalCheckedIn += session.capacity.checkedIn;

        const available = session.capacity.max - session.capacity.registered;
        summary.sessions.push({
          sessionId: session._id,
          title: session.title,
          capacity: session.capacity.max,
          registered: session.capacity.registered,
          checkedIn: session.capacity.checkedIn,
          available,
          utilizationPercentage: (
            (session.capacity.registered / session.capacity.max) *
            100
          ).toFixed(2),
        });
      });

      summary.overallUtilization = (
        (summary.totalRegistered / summary.totalCapacity) *
        100
      ).toFixed(2);

      return summary;
    } catch (error) {
      logger.error('Error getting capacity summary', { error, eventId });
      throw new Error(`Failed to get capacity summary: ${error.message}`);
    }
  }

  /**
   * Calculate days remaining until event end
   * @private
   */
  calculateDaysRemaining(endDate) {
    const now = new Date();
    const timeDiff = endDate - now;
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
    return Math.max(0, daysDiff);
  }

  /**
   * Delete event (admin only)
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<boolean>} Deletion success
   */
  async deleteEvent(eventId, models) {
    try {
      // Delete all related data
      await Promise.all([
        models.EventTier.deleteMany({ eventId }),
        models.EventAttendee.deleteMany({ eventId }),
        models.EventSession.deleteMany({ eventId }),
        models.SessionBooking.deleteMany({ eventId }),
        models.CheckInLog.deleteMany({ eventId }),
        models.EventEngagement.deleteMany({ eventId }),
        models.EventMessage.deleteMany({ eventId }),
        models.CDPPoint.deleteMany({ eventId }),
      ]);

      // Delete event
      await models.Event.findByIdAndDelete(eventId);

      logger.info(`Event deleted successfully`, { eventId });

      return true;
    } catch (error) {
      logger.error('Error deleting event', { error, eventId });
      throw new Error(`Event deletion failed: ${error.message}`);
    }
  }
}

module.exports = new EventService();
