const { v4: uuidv4 } = require('uuid');
const { logger } = require('~/utils');

/**
 * MessageService - Manages event messaging and discussions
 */
class MessageService {
  /**
   * Send message to event chat
   * @param {Object} params - Message parameters
   * @returns {Promise<Object>} Created message
   */
  async sendMessage(params) {
    const {
      eventId,
      sessionId,
      attendeeId,
      content,
      messageType = 'event_chat',
      recipientType = 'public',
      models,
    } = params;

    try {
      // Get attendee info
      const attendee = await models.EventAttendee.findById(attendeeId);
      if (!attendee) {
        throw new Error('Attendee not found');
      }

      const messageId = `MSG-${Date.now()}-${uuidv4().substring(0, 8)}`;

      const message = new models.EventMessage({
        eventId,
        sessionId,
        messageId,
        messageType,
        author: {
          attendeeId,
          name: `${attendee.firstName} ${attendee.lastName}`,
          tierId: attendee.tierId,
          company: attendee.company,
          avatar: attendee.personalInfo?.avatar,
        },
        recipientType,
        content: {
          text: content,
          media: [],
          mentions: this.extractMentions(content),
          hashtags: this.extractHashtags(content),
        },
        engagement: {
          reactions: new Map(),
          reactionCount: 0,
          likes: 0,
          replies: 0,
          shares: 0,
        },
        metadata: {
          isEdited: false,
        },
        moderation: {
          isApproved: true,
          isDeleted: false,
        },
      });

      await message.save();

      // Emit WebSocket event for real-time delivery
      // TODO: WebSocket event

      logger.info(`Message sent`, { messageId, attendeeId, eventId });

      return message;
    } catch (error) {
      logger.error('Error sending message', { error });
      throw new Error(`Message sending failed: ${error.message}`);
    }
  }

  /**
   * Get messages for event or session
   * @param {string} eventId - Event ID
   * @param {Object} options - Filter options
   * @param {Object} models - Mongoose models
   * @returns {Promise<Array>} Messages
   */
  async getMessages(eventId, options = {}, models) {
    try {
      const {
        sessionId = null,
        limit = 50,
        skip = 0,
        sortBy = 'createdAt',
      } = options;

      const query = {
        eventId,
        'moderation.isDeleted': false,
      };

      if (sessionId) {
        query.sessionId = sessionId;
      }

      const messages = await models.EventMessage.find(query)
        .sort({ [sortBy]: -1 })
        .skip(skip)
        .limit(limit);

      const total = await models.EventMessage.countDocuments(query);

      return {
        messages: messages.reverse(),
        total,
        hasMore: skip + messages.length < total,
      };
    } catch (error) {
      logger.error('Error getting messages', { error });
      throw new Error(`Failed to retrieve messages: ${error.message}`);
    }
  }

  /**
   * Edit message
   * @param {string} messageId - Message ID
   * @param {string} newContent - New content
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Updated message
   */
  async editMessage(messageId, newContent, models) {
    try {
      const message = await models.EventMessage.findOne({ messageId });
      if (!message) {
        throw new Error('Message not found');
      }

      // Track edit history
      if (!message.metadata.editHistory) {
        message.metadata.editHistory = [];
      }

      message.metadata.editHistory.push({
        content: message.content.text,
        editedAt: new Date(),
        editedBy: message.author.name,
      });

      message.content.text = newContent;
      message.metadata.isEdited = true;
      message.metadata.editedAt = new Date();

      await message.save();

      logger.info(`Message edited`, { messageId });

      return message;
    } catch (error) {
      logger.error('Error editing message', { error });
      throw new Error(`Message edit failed: ${error.message}`);
    }
  }

  /**
   * Delete message
   * @param {string} messageId - Message ID
   * @param {string} deletedById - User deleting message
   * @param {string} reason - Deletion reason
   * @param {Object} models - Mongoose models
   * @returns {Promise<boolean>} Success status
   */
  async deleteMessage(messageId, deletedById, reason, models) {
    try {
      const message = await models.EventMessage.findOne({ messageId });
      if (!message) {
        throw new Error('Message not found');
      }

      message.moderation.isDeleted = true;
      message.moderation.deletedAt = new Date();
      message.moderation.deletedBy = deletedById;
      message.moderation.deleteReason = reason;

      await message.save();

      logger.info(`Message deleted`, { messageId, reason });

      return true;
    } catch (error) {
      logger.error('Error deleting message', { error });
      throw new Error(`Message deletion failed: ${error.message}`);
    }
  }

  /**
   * Add reaction to message
   * @param {string} messageId - Message ID
   * @param {string} emoji - Emoji reaction
   * @param {string} attendeeId - User reacting
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Updated message
   */
  async addReaction(messageId, emoji, attendeeId, models) {
    try {
      const message = await models.EventMessage.findOne({ messageId });
      if (!message) {
        throw new Error('Message not found');
      }

      if (!message.engagement.reactions) {
        message.engagement.reactions = new Map();
      }

      const reactions = message.engagement.reactions;

      if (!reactions.has(emoji)) {
        reactions.set(emoji, []);
      }

      const emojiReactors = reactions.get(emoji);

      if (emojiReactors.includes(attendeeId.toString())) {
        // Remove reaction
        const index = emojiReactors.indexOf(attendeeId.toString());
        emojiReactors.splice(index, 1);
      } else {
        // Add reaction
        emojiReactors.push(attendeeId.toString());
      }

      message.engagement.reactionCount = Array.from(reactions.values()).reduce(
        (sum, arr) => sum + arr.length,
        0
      );

      await message.save();

      logger.info(`Reaction added`, { messageId, emoji });

      return message;
    } catch (error) {
      logger.error('Error adding reaction', { error });
      throw new Error(`Reaction failed: ${error.message}`);
    }
  }

  /**
   * Pin message
   * @param {string} messageId - Message ID
   * @param {string} pinnedById - User pinning
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Updated message
   */
  async pinMessage(messageId, pinnedById, models) {
    try {
      const message = await models.EventMessage.findOne({ messageId });
      if (!message) {
        throw new Error('Message not found');
      }

      message.metadata.isPinned = true;
      message.metadata.pinnedAt = new Date();
      message.metadata.pinnedBy = pinnedById;

      await message.save();

      logger.info(`Message pinned`, { messageId });

      return message;
    } catch (error) {
      logger.error('Error pinning message', { error });
      throw new Error(`Pin failed: ${error.message}`);
    }
  }

  /**
   * Get pinned messages
   * @param {string} eventId - Event ID
   * @param {string} sessionId - Optional session ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Array>} Pinned messages
   */
  async getPinnedMessages(eventId, sessionId, models) {
    try {
      const query = {
        eventId,
        'metadata.isPinned': true,
        'moderation.isDeleted': false,
      };

      if (sessionId) {
        query.sessionId = sessionId;
      }

      const messages = await models.EventMessage.find(query).sort({
        'metadata.pinnedAt': -1,
      });

      return messages;
    } catch (error) {
      logger.error('Error getting pinned messages', { error });
      throw new Error(`Failed to get pinned messages: ${error.message}`);
    }
  }

  /**
   * Moderate message (flag, approve, reject)
   * @param {string} messageId - Message ID
   * @param {string} action - moderate action
   * @param {string} reason - Moderation reason
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Moderated message
   */
  async moderateMessage(messageId, action, reason, models) {
    try {
      const message = await models.EventMessage.findOne({ messageId });
      if (!message) {
        throw new Error('Message not found');
      }

      if (action === 'flag') {
        message.moderation.isFlagged = true;
        message.moderation.flagReason = reason;
      } else if (action === 'approve') {
        message.moderation.isFlagged = false;
        message.moderation.isApproved = true;
      } else if (action === 'reject') {
        message.moderation.isApproved = false;
      }

      await message.save();

      logger.info(`Message moderated`, { messageId, action });

      return message;
    } catch (error) {
      logger.error('Error moderating message', { error });
      throw new Error(`Moderation failed: ${error.message}`);
    }
  }

  /**
   * Extract mentions from message
   * @private
   */
  extractMentions(content) {
    const mentionRegex = /@(\w+)/g;
    const matches = content.match(mentionRegex);
    return matches ? matches.map(m => m.substring(1)) : [];
  }

  /**
   * Extract hashtags from message
   * @private
   */
  extractHashtags(content) {
    const hashtagRegex = /#(\w+)/g;
    const matches = content.match(hashtagRegex);
    return matches ? matches.map(m => m.substring(1)) : [];
  }

  /**
   * Get message analytics
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Message statistics
   */
  async getMessageAnalytics(eventId, models) {
    try {
      const messages = await models.EventMessage.find({ eventId });

      const stats = {
        totalMessages: messages.length,
        messagesByType: {},
        topContributors: {},
        avgMessagesPerAttendee: 0,
        mostReactedMessages: [],
        commonHashtags: {},
      };

      // Count by message type
      messages.forEach(msg => {
        stats.messagesByType[msg.messageType] =
          (stats.messagesByType[msg.messageType] || 0) + 1;

        // Track contributors
        const author = msg.author.name;
        stats.topContributors[author] = (stats.topContributors[author] || 0) + 1;

        // Track hashtags
        msg.content.hashtags?.forEach(tag => {
          stats.commonHashtags[tag] = (stats.commonHashtags[tag] || 0) + 1;
        });
      });

      // Get top contributors
      stats.topContributors = Object.entries(stats.topContributors)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);

      // Get most reacted messages
      stats.mostReactedMessages = messages
        .sort((a, b) => b.engagement.reactionCount - a.engagement.reactionCount)
        .slice(0, 5);

      // Sort hashtags
      stats.commonHashtags = Object.entries(stats.commonHashtags)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);

      return stats;
    } catch (error) {
      logger.error('Error getting message analytics', { error });
      throw new Error(`Analytics failed: ${error.message}`);
    }
  }
}

module.exports = new MessageService();
