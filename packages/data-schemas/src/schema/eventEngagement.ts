import { Schema } from 'mongoose';

/**
 * EventEngagement Schema - Slido-like features including polls, Q&A, surveys, voting
 */
const engagementItemSchema = new Schema({
  itemId: {
    type: String,
    required: true,
  },
  itemType: {
    type: String,
    enum: ['poll', 'qa', 'survey', 'word_cloud', 'ranking', 'matching'],
    required: true,
  },
  title: String,
  description: String,
  linkedSessionId: {
    type: Schema.Types.ObjectId,
    ref: 'EventSession',
    sparse: true,
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'active', 'closed', 'archived'],
    default: 'draft',
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  publishedAt: Date,
  closedAt: Date,
  displaySettings: {
    showResults: { type: Boolean, default: false },
    allowAnonymous: { type: Boolean, default: true },
    displayMode: {
      type: String,
      enum: ['live', 'delayed', 'hidden'],
      default: 'live',
    },
    resultFormat: {
      type: String,
      enum: ['percentage', 'count', 'chart', 'leaderboard'],
      default: 'percentage',
    },
  },
  pollConfig: {
    question: String,
    options: [
      {
        id: String,
        text: String,
        order: Number,
        voteCount: { type: Number, default: 0 },
        percentage: { type: Number, default: 0 },
      },
    ],
    allowMultiple: { type: Boolean, default: false },
    randomizeOptions: { type: Boolean, default: false },
  },
  qaConfig: {
    allowAnswers: { type: Boolean, default: true },
    upvotingEnabled: { type: Boolean, default: true },
    questionCount: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
  },
  surveyConfig: {
    questions: [
      {
        id: String,
        question: String,
        type: String, // text, single_choice, multiple_choice, rating, scale
        required: Boolean,
        options: [String],
        order: Number,
      },
    ],
    responseCount: { type: Number, default: 0 },
  },
  wordCloudConfig: {
    prompt: String,
    minWordLength: { type: Number, default: 3 },
    maxWords: { type: Number, default: 100 },
    uniqueWordsCount: { type: Number, default: 0 },
  },
  statistics: {
    totalResponses: { type: Number, default: 0 },
    participationRate: { type: Number, default: 0 },
    avgResponseTime: { type: Number, default: 0 }, // seconds
    topResponse: String,
    sentiment: String, // positive, neutral, negative
  },
  participants: [
    {
      attendeeId: Schema.Types.ObjectId,
      tierId: Schema.Types.ObjectId,
      responseTime: Date,
      response: Schema.Types.Mixed,
    },
  ],
}, { _id: false });

const eventEngagementSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    engagementItems: [engagementItemSchema],
    totalPolls: { type: Number, default: 0 },
    totalQA: { type: Number, default: 0 },
    totalSurveys: { type: Number, default: 0 },
    totalParticipants: { type: Number, default: 0 },
    overallEngagementScore: { type: Number, default: 0 },
    hotTopics: [
      {
        topic: String,
        mentions: Number,
        sentiment: String,
      },
    ],
    settings: {
      enablePolls: { type: Boolean, default: true },
      enableQA: { type: Boolean, default: true },
      enableSurveys: { type: Boolean, default: true },
      enableLiveVoting: { type: Boolean, default: true },
      requireLoginForEngagement: { type: Boolean, default: false },
      displayNamesInEngagement: { type: Boolean, default: false },
      allowDownloadResults: { type: Boolean, default: true },
      cdpPointsPerEngagement: { type: Number, default: 0 },
    },
    moderationSettings: {
      autoModerate: { type: Boolean, default: false },
      bannedWords: [String],
      requireApproval: { type: Boolean, default: false },
      allowReports: { type: Boolean, default: true },
    },
    reports: {
      totalReports: { type: Number, default: 0 },
      flaggedContent: [
        {
          contentId: String,
          reportCount: Number,
          reportedAt: Date,
        },
      ],
    },
  },
  { timestamps: true },
);

// Indexes
eventEngagementSchema.index({ eventId: 1 });
eventEngagementSchema.index({ eventId: 1, 'engagementItems.status': 1 });

export default eventEngagementSchema;
