const { v4: uuidv4 } = require('uuid');
const { logger } = require('~/utils');

/**
 * EngagementService - Manages Slido-like engagement (polls, Q&A, surveys)
 */
class EngagementService {
  /**
   * Create new poll
   * @param {Object} pollData - Poll details
   * @param {string} eventId - Event ID
   * @param {string} sessionId - Optional session ID
   * @param {string} creatorId - User creating poll
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Created poll
   */
  async createPoll(pollData, eventId, sessionId, creatorId, models) {
    try {
      const itemId = `PL-${Date.now()}-${uuidv4().substring(0, 8)}`;

      // Get or create event engagement document
      let engagement = await models.EventEngagement.findOne({ eventId });
      if (!engagement) {
        engagement = new models.EventEngagement({ eventId });
      }

      const poll = {
        itemId,
        itemType: 'poll',
        title: pollData.title,
        description: pollData.description,
        linkedSessionId: sessionId,
        status: 'draft',
        createdBy: creatorId,
        createdAt: new Date(),
        displaySettings: pollData.displaySettings || {
          showResults: false,
          allowAnonymous: true,
          displayMode: 'live',
          resultFormat: 'percentage',
        },
        pollConfig: {
          question: pollData.question,
          options: pollData.options.map((opt, idx) => ({
            id: `OPT-${idx}`,
            text: opt,
            order: idx,
            voteCount: 0,
            percentage: 0,
          })),
          allowMultiple: pollData.allowMultiple || false,
          randomizeOptions: pollData.randomizeOptions || false,
        },
        statistics: {
          totalResponses: 0,
          participationRate: 0,
          avgResponseTime: 0,
        },
        participants: [],
      };

      engagement.engagementItems.push(poll);
      engagement.totalPolls += 1;

      await engagement.save();

      logger.info(`Poll created`, { eventId, itemId, sessionId });

      return poll;
    } catch (error) {
      logger.error('Error creating poll', { error });
      throw new Error(`Poll creation failed: ${error.message}`);
    }
  }

  /**
   * Submit poll response
   * @param {string} pollId - Poll item ID
   * @param {string} optionId - Selected option ID
   * @param {string} attendeeId - Attendee ID
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Updated poll
   */
  async submitPollResponse(pollId, optionId, attendeeId, eventId, models) {
    try {
      const engagement = await models.EventEngagement.findOne({ eventId });
      if (!engagement) {
        throw new Error('Event engagement not found');
      }

      const poll = engagement.engagementItems.find(item => item.itemId === pollId);
      if (!poll) {
        throw new Error('Poll not found');
      }

      // Check if already voted
      const existingVote = poll.participants.find(
        p => p.attendeeId.toString() === attendeeId.toString()
      );

      if (existingVote) {
        throw new Error('You have already voted in this poll');
      }

      // Find and increment option
      const option = poll.pollConfig.options.find(o => o.id === optionId);
      if (!option) {
        throw new Error('Option not found');
      }

      option.voteCount += 1;

      // Add participant
      poll.participants.push({
        attendeeId,
        responseTime: new Date(),
        response: optionId,
      });

      // Update statistics
      poll.statistics.totalResponses = poll.participants.length;
      poll.statistics.avgResponseTime = poll.participants.reduce(
        (sum, p) => sum + (new Date() - p.responseTime),
        0
      ) / poll.participants.length;

      // Update percentages
      const total = poll.pollConfig.options.reduce((sum, o) => sum + o.voteCount, 0);
      poll.pollConfig.options.forEach(o => {
        o.percentage = total > 0 ? (o.voteCount / total) * 100 : 0;
      });

      // Recalculate participation
      const attendees = await models.EventAttendee.countDocuments({ eventId });
      poll.statistics.participationRate = (poll.participants.length / attendees) * 100;

      await engagement.save();

      // Emit WebSocket update for real-time results
      // TODO: WebSocket event

      logger.info(`Poll response submitted`, { pollId, attendeeId });

      return poll;
    } catch (error) {
      logger.error('Error submitting poll response', { error });
      throw new Error(`Poll submission failed: ${error.message}`);
    }
  }

  /**
   * Create Q&A session
   * @param {Object} qaConfig - Q&A configuration
   * @param {string} eventId - Event ID
   * @param {string} sessionId - Optional session ID
   * @param {string} creatorId - Creator ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Created Q&A
   */
  async createQASession(qaConfig, eventId, sessionId, creatorId, models) {
    try {
      const itemId = `QA-${Date.now()}-${uuidv4().substring(0, 8)}`;

      let engagement = await models.EventEngagement.findOne({ eventId });
      if (!engagement) {
        engagement = new models.EventEngagement({ eventId });
      }

      const qa = {
        itemId,
        itemType: 'qa',
        title: qaConfig.title,
        linkedSessionId: sessionId,
        status: 'published',
        createdBy: creatorId,
        createdAt: new Date(),
        displaySettings: {
          showResults: true,
          allowAnonymous: qaConfig.allowAnonymous !== false,
          displayMode: 'live',
          resultFormat: 'leaderboard',
        },
        qaConfig: {
          allowAnswers: qaConfig.allowAnswers !== false,
          upvotingEnabled: true,
          questionCount: 0,
          unansweredCount: 0,
        },
        statistics: {
          totalResponses: 0,
          participationRate: 0,
        },
        participants: [],
      };

      engagement.engagementItems.push(qa);
      engagement.totalQA += 1;

      await engagement.save();

      logger.info(`Q&A session created`, { eventId, itemId });

      return qa;
    } catch (error) {
      logger.error('Error creating Q&A session', { error });
      throw new Error(`Q&A creation failed: ${error.message}`);
    }
  }

  /**
   * Post question to Q&A
   * @param {string} qaId - Q&A item ID
   * @param {string} question - Question text
   * @param {string} attendeeId - Question author
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Posted question
   */
  async postQuestion(qaId, question, attendeeId, eventId, models) {
    try {
      const engagement = await models.EventEngagement.findOne({ eventId });
      if (!engagement) {
        throw new Error('Event engagement not found');
      }

      const qa = engagement.engagementItems.find(item => item.itemId === qaId);
      if (!qa) {
        throw new Error('Q&A session not found');
      }

      // Get attendee info
      const attendee = await models.EventAttendee.findById(attendeeId);

      const questionObj = {
        attendeeId,
        tierId: attendee.tierId,
        responseTime: new Date(),
        response: question,
      };

      qa.participants.push(questionObj);
      qa.qaConfig.questionCount += 1;
      qa.qaConfig.unansweredCount += 1;

      // Update statistics
      const totalAttendees = await models.EventAttendee.countDocuments({ eventId });
      qa.statistics.totalResponses = qa.participants.length;
      qa.statistics.participationRate = (qa.participants.length / totalAttendees) * 100;

      await engagement.save();

      logger.info(`Question posted`, { qaId, attendeeId });

      return {
        questionId: questionObj.id,
        question,
        askedBy: qa.displaySettings.allowAnonymous ? 'Anonymous' : attendee.firstName,
        postedAt: questionObj.responseTime,
      };
    } catch (error) {
      logger.error('Error posting question', { error });
      throw new Error(`Question posting failed: ${error.message}`);
    }
  }

  /**
   * Upvote question
   * @param {string} qaId - Q&A item ID
   * @param {number} questionIndex - Question index in participants array
   * @param {string} attendeeId - Voter ID
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Updated Q&A
   */
  async upvoteQuestion(qaId, questionIndex, attendeeId, eventId, models) {
    try {
      const engagement = await models.EventEngagement.findOne({ eventId });
      const qa = engagement.engagementItems.find(item => item.itemId === qaId);

      if (!qa || !qa.participants[questionIndex]) {
        throw new Error('Question not found');
      }

      const question = qa.participants[questionIndex];

      // Check if already voted
      if (!question.votes) {
        question.votes = [];
      }

      if (question.votes.includes(attendeeId.toString())) {
        throw new Error('You have already upvoted this question');
      }

      question.votes.push(attendeeId.toString());

      // Sort by votes
      qa.participants.sort((a, b) => (b.votes?.length || 0) - (a.votes?.length || 0));

      await engagement.save();

      logger.info(`Question upvoted`, { qaId, questionIndex });

      return { success: true, totalVotes: question.votes.length };
    } catch (error) {
      logger.error('Error upvoting question', { error });
      throw new Error(`Upvote failed: ${error.message}`);
    }
  }

  /**
   * Create survey
   * @param {Object} surveyData - Survey configuration
   * @param {string} eventId - Event ID
   * @param {string} creatorId - Creator ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Created survey
   */
  async createSurvey(surveyData, eventId, creatorId, models) {
    try {
      const itemId = `SUR-${Date.now()}-${uuidv4().substring(0, 8)}`;

      let engagement = await models.EventEngagement.findOne({ eventId });
      if (!engagement) {
        engagement = new models.EventEngagement({ eventId });
      }

      const survey = {
        itemId,
        itemType: 'survey',
        title: surveyData.title,
        description: surveyData.description,
        status: 'draft',
        createdBy: creatorId,
        createdAt: new Date(),
        displaySettings: {
          showResults: false,
          allowAnonymous: true,
          displayMode: 'hidden',
        },
        surveyConfig: {
          questions: surveyData.questions.map((q, idx) => ({
            id: `Q-${idx}`,
            question: q.question,
            type: q.type, // text, single_choice, multiple_choice, rating, scale
            required: q.required || false,
            options: q.options || [],
            order: idx,
          })),
          responseCount: 0,
        },
        participants: [],
      };

      engagement.engagementItems.push(survey);
      engagement.totalSurveys += 1;

      await engagement.save();

      logger.info(`Survey created`, { eventId, itemId });

      return survey;
    } catch (error) {
      logger.error('Error creating survey', { error });
      throw new Error(`Survey creation failed: ${error.message}`);
    }
  }

  /**
   * Submit survey response
   * @param {string} surveyId - Survey item ID
   * @param {Object} responses - Survey responses
   * @param {string} attendeeId - Respondent ID
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<boolean>} Success status
   */
  async submitSurveyResponse(surveyId, responses, attendeeId, eventId, models) {
    try {
      const engagement = await models.EventEngagement.findOne({ eventId });
      const survey = engagement.engagementItems.find(item => item.itemId === surveyId);

      if (!survey) {
        throw new Error('Survey not found');
      }

      // Validate responses
      for (const question of survey.surveyConfig.questions) {
        if (question.required && !responses[question.id]) {
          throw new Error(`Question "${question.question}" is required`);
        }
      }

      // Add response
      survey.participants.push({
        attendeeId,
        responseTime: new Date(),
        response: responses,
      });

      survey.surveyConfig.responseCount = survey.participants.length;

      await engagement.save();

      logger.info(`Survey response submitted`, { surveyId, attendeeId });

      return true;
    } catch (error) {
      logger.error('Error submitting survey response', { error });
      throw new Error(`Survey submission failed: ${error.message}`);
    }
  }

  /**
   * Get engagement statistics for event
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Engagement stats
   */
  async getEngagementStats(eventId, models) {
    try {
      const engagement = await models.EventEngagement.findOne({ eventId });
      if (!engagement) {
        return {
          totalParticipants: 0,
          overallEngagementScore: 0,
          polls: { total: 0, responses: 0 },
          qa: { total: 0, questions: 0 },
          surveys: { total: 0, responses: 0 },
        };
      }

      const stats = {
        totalParticipants: engagement.totalParticipants,
        overallEngagementScore: engagement.overallEngagementScore,
        polls: {
          total: engagement.totalPolls,
          responses: engagement.engagementItems
            .filter(item => item.itemType === 'poll')
            .reduce((sum, poll) => sum + poll.statistics.totalResponses, 0),
        },
        qa: {
          total: engagement.totalQA,
          questions: engagement.engagementItems
            .filter(item => item.itemType === 'qa')
            .reduce((sum, qa) => sum + qa.qaConfig.questionCount, 0),
        },
        surveys: {
          total: engagement.totalSurveys,
          responses: engagement.engagementItems
            .filter(item => item.itemType === 'survey')
            .reduce((sum, survey) => sum + survey.surveyConfig.responseCount, 0),
        },
        topicTrends: engagement.hotTopics || [],
      };

      return stats;
    } catch (error) {
      logger.error('Error getting engagement stats', { error });
      throw new Error(`Engagement stats failed: ${error.message}`);
    }
  }

  /**
   * Publish engagement item (make it live)
   * @param {string} itemId - Item ID (poll, QA, survey)
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Updated item
   */
  async publishItem(itemId, eventId, models) {
    try {
      const engagement = await models.EventEngagement.findOne({ eventId });
      const item = engagement.engagementItems.find(i => i.itemId === itemId);

      if (!item) {
        throw new Error('Item not found');
      }

      item.status = 'active';
      item.publishedAt = new Date();

      await engagement.save();

      logger.info(`Engagement item published`, { itemId });

      return item;
    } catch (error) {
      logger.error('Error publishing engagement item', { error });
      throw new Error(`Publishing failed: ${error.message}`);
    }
  }

  /**
   * Close engagement item
   * @param {string} itemId - Item ID
   * @param {string} eventId - Event ID
   * @param {Object} models - Mongoose models
   * @returns {Promise<Object>} Closed item
   */
  async closeItem(itemId, eventId, models) {
    try {
      const engagement = await models.EventEngagement.findOne({ eventId });
      const item = engagement.engagementItems.find(i => i.itemId === itemId);

      if (!item) {
        throw new Error('Item not found');
      }

      item.status = 'closed';
      item.closedAt = new Date();

      await engagement.save();

      logger.info(`Engagement item closed`, { itemId });

      return item;
    } catch (error) {
      logger.error('Error closing engagement item', { error });
      throw new Error(`Closing failed: ${error.message}`);
    }
  }
}

module.exports = new EngagementService();
