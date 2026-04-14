const QRCode = require('qrcode');
const crypto = require('crypto');
const { logger } = require('~/utils');

/**
 * QRCodeService - Generates and manages unique QR codes for event attendees
 * Each QR code is tiered (VIP, Regular, Support) and contains attendee information
 */
class QRCodeService {
  /**
   * Generate unique QR code for attendee
   * @param {Object} eventAttendee - EventAttendee document
   * @param {string} tier - Attendee tier (VIP, Regular, Support)
   * @param {string} eventId - Event ID
   * @returns {Promise<Object>} QR code data
   */
  async generateQRCode(eventAttendee, tier, eventId) {
    try {
      // Generate unique code combining timestamp, attendee id, and tier
      const uniqueCode = this.generateUniqueCode(
        eventAttendee._id.toString(),
        tier,
        eventId
      );

      // QR code data payload
      const qrData = {
        eventId,
        attendeeId: eventAttendee.attendeeId,
        tierId: eventAttendee.tierId,
        tier,
        email: eventAttendee.email,
        firstName: eventAttendee.firstName,
        lastName: eventAttendee.lastName,
        code: uniqueCode,
        generatedAt: new Date().toISOString(),
      };

      // Generate QR code image
      const qrImage = await QRCode.toDataURL(JSON.stringify(qrData), {
        errorCorrectionLevel: 'H',
        type: 'image/png',
        width: 300,
        margin: 1,
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      });

      // Also generate SVG version for printing
      const qrSVG = await QRCode.toString(JSON.stringify(qrData), {
        errorCorrectionLevel: 'H',
        type: 'svg',
        width: 300,
        margin: 1,
      });

      return {
        code: uniqueCode,
        tier,
        dataUrl: qrImage,
        svgString: qrSVG,
        qrData,
        generatedAt: new Date(),
        isValid: true,
      };
    } catch (error) {
      logger.error('Error generating QR code', { error, eventAttendee });
      throw new Error(`Failed to generate QR code: ${error.message}`);
    }
  }

  /**
   * Generate unique code with tier-specific format
   * @private
   */
  generateUniqueCode(attendeeId, tier, eventId) {
    const timestamp = Date.now().toString();
    const tierPrefix = tier.charAt(0).toUpperCase(); // V, R, S
    const eventHash = crypto
      .createHash('sha256')
      .update(eventId)
      .digest('hex')
      .substring(0, 6)
      .toUpperCase();
    const randomSuffix = crypto
      .randomBytes(4)
      .toString('hex')
      .toUpperCase()
      .substring(0, 8);

    return `${tierPrefix}${eventHash}${randomSuffix}`;
  }

  /**
   * Validate QR code and return attendee info
   * @param {string} qrCode - QR code to validate
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Attendee information if valid
   */
  async validateQRCode(qrCode, models) {
    try {
      // Parse QR code data
      const qrData = typeof qrCode === 'string' ? JSON.parse(qrCode) : qrCode;

      // Verify attendee exists
      const attendee = await models.EventAttendee.findOne({
        'qrCode.code': qrData.code,
        eventId: qrData.eventId,
      });

      if (!attendee) {
        return {
          isValid: false,
          error: 'QR code not found or invalid',
        };
      }

      // Verify tier matches
      if (attendee.qrCode.tier !== qrData.tier) {
        return {
          isValid: false,
          error: 'QR code tier mismatch',
        };
      }

      // Verify attendee is registered for event
      if (attendee.registrationStatus !== 'confirmed') {
        return {
          isValid: false,
          error: `Attendee registration status is ${attendee.registrationStatus}`,
        };
      }

      return {
        isValid: true,
        attendee,
        qrData,
      };
    } catch (error) {
      logger.error('Error validating QR code', { error });
      return {
        isValid: false,
        error: `Validation failed: ${error.message}`,
      };
    }
  }

  /**
   * Generate bulk QR codes for event attendees
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Array>} Generated QR codes
   */
  async generateBulkQRCodes(eventId, models) {
    try {
      const attendees = await models.EventAttendee.find({
        eventId,
        registrationStatus: { $in: ['confirmed', 'pending'] },
      }).populate('tierId');

      const qrCodes = [];
      for (const attendee of attendees) {
        // Skip if QR code already generated
        if (attendee.qrCode && attendee.qrCode.code) {
          continue;
        }

        const qrCode = await this.generateQRCode(
          attendee,
          attendee.tierId.tierName,
          eventId
        );

        // Save QR code to attendee
        attendee.qrCode = {
          code: qrCode.code,
          data: qrCode.dataUrl,
          tier: qrCode.tier,
          generatedAt: qrCode.generatedAt,
          scannedCount: 0,
        };

        await attendee.save();
        qrCodes.push({ attendeeId: attendee._id, qrCode });
      }

      logger.info(`Generated ${qrCodes.length} QR codes for event ${eventId}`);
      return qrCodes;
    } catch (error) {
      logger.error('Error generating bulk QR codes', { error, eventId });
      throw new Error(`Bulk QR code generation failed: ${error.message}`);
    }
  }

  /**
   * Track QR code scan
   * @param {string} qrCode - QR code scanned
   * @param {Object} models - Mongoose models
   */
  async trackQRScan(qrCode, models) {
    try {
      const validation = await this.validateQRCode(qrCode, models);

      if (!validation.isValid) {
        return validation;
      }

      // Increment scan count
      validation.attendee.qrCode.scannedCount += 1;
      await validation.attendee.save();

      return {
        isValid: true,
        attendee: validation.attendee,
        scannedAt: new Date(),
      };
    } catch (error) {
      logger.error('Error tracking QR scan', { error });
      throw new Error(`QR scan tracking failed: ${error.message}`);
    }
  }

  /**
   * Regenerate QR code if corrupted
   * @param {string} attendeeId - Attendee ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} New QR code
   */
  async regenerateQRCode(attendeeId, models) {
    try {
      const attendee = await models.EventAttendee.findById(attendeeId).populate('tierId');

      if (!attendee) {
        throw new Error('Attendee not found');
      }

      const newQRCode = await this.generateQRCode(
        attendee,
        attendee.tierId.tierName,
        attendee.eventId
      );

      attendee.qrCode = {
        code: newQRCode.code,
        data: newQRCode.dataUrl,
        tier: newQRCode.tier,
        generatedAt: newQRCode.generatedAt,
        scannedCount: 0,
      };

      await attendee.save();

      logger.info(`Regenerated QR code for attendee ${attendeeId}`);

      return newQRCode;
    } catch (error) {
      logger.error('Error regenerating QR code', { error, attendeeId });
      throw new Error(`QR code regeneration failed: ${error.message}`);
    }
  }

  /**
   * Export QR codes for batch printing
   * @param {string} eventId - Event ID
   * @param {string} format - Export format (pdf, csv, png)
   * @param {Object} models - Mongoose models
   * @returns {Promise<Buffer>} Exported data
   */
  async exportQRCodes(eventId, format = 'png', models) {
    try {
      const attendees = await models.EventAttendee.find({
        eventId,
        'qrCode.code': { $exists: true },
      });

      if (format === 'csv') {
        return this.generateCSVExport(attendees);
      } else if (format === 'png') {
        return this.generatePNGExport(attendees);
      } else {
        throw new Error(`Unsupported export format: ${format}`);
      }
    } catch (error) {
      logger.error('Error exporting QR codes', { error, eventId });
      throw new Error(`QR code export failed: ${error.message}`);
    }
  }

  /**
   * Generate CSV export with QR code URLs
   * @private
   */
  generateCSVExport(attendees) {
    const headers = ['Attendee ID', 'Name', 'Email', 'Tier', 'QR Code', 'Generated At'];
    const rows = attendees.map(attendee => [
      attendee.attendeeId,
      `${attendee.firstName} ${attendee.lastName}`,
      attendee.email,
      attendee.qrCode.tier,
      attendee.qrCode.data,
      attendee.qrCode.generatedAt,
    ]);

    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

    return Buffer.from(csv);
  }

  /**
   * Generate PNG export for printing
   * @private
   */
  async generatePNGExport(attendees) {
    // This would integrate with a PDF library like jsPDF or puppeteer
    // for now, return placeholder
    logger.warn('PNG export not fully implemented');
    return Buffer.from('PNG export placeholder');
  }
}

module.exports = new QRCodeService();
