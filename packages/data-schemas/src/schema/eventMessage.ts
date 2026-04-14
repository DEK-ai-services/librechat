import { Schema } from 'mongoose';

/**
 * EventMessage Schema - Chat messages, discussions, and networking communications
 */
const eventMessageSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    messageId: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },
    sessionId: {
      type: Schema.Types.ObjectId,
      ref: 'EventSession',
      sparse: true,
      index: true,
    },
    messageType: {
      type: String,
      enum: ['session_chat', 'event_chat', 'networking', 'announcement', 'system'],
      required: true,
      index: true,
    },
    author: {
      attendeeId: {
        type: Schema.Types.ObjectId,
        ref: 'EventAttendee',
      },
      name: {
        type: String,
        required: true,
      },
      tierId: {
        type: String,
        enum: ['VIP', 'Regular', 'Support'],
      },
      company: String,
      avatar: String,
    },
    recipientType: {
      type: String,
      enum: ['public', 'speakers_only', 'tier_specific', 'direct', 'group'],
      default: 'public',
    },
    recipient: {
      attendeeId: Schema.Types.ObjectId,
      tierIds: [Schema.Types.ObjectId],
      groupId: String,
    },
    content: {
      text: {
        type: String,
        required: true,
      },
      media: [
        {
          type: String,
          url: String,
          fileName: String,
          fileSize: Number,
        },
      ],
      mentions: [String], // @mentions
      hashtags: [String],
    },
    engagement: {
      reactions: {
        type: Map,
        of: [Schema.Types.ObjectId], // emoji -> [attendeeIds]
        default: new Map(),
      },
      reactionCount: { type: Number, default: 0 },
      likes: { type: Number, default: 0 },
      replies: { type: Number, default: 0 },
      shares: { type: Number, default: 0 },
    },
    threading: {
      parentMessageId: Schema.Types.ObjectId,
      isReply: { type: Boolean, default: false },
      threadSize: { type: Number, default: 0 },
    },
    metadata: {
      isEdited: { type: Boolean, default: false },
      editedAt: Date,
      editHistory: [
        {
          content: String,
          editedAt: Date,
          editedBy: String,
        },
      ],
      isPinned: { type: Boolean, default: false },
      pinnedAt: Date,
      pinnedBy: Schema.Types.ObjectId,
    },
    moderation: {
      isFlagged: { type: Boolean, default: false },
      flagReason: String,
      isApproved: { type: Boolean, default: true },
      isDeleted: { type: Boolean, default: false },
      deletedAt: Date,
      deletedBy: Schema.Types.ObjectId,
      deleteReason: String,
    },
    sentiment: {
      score: Number, // -1 to 1
      classification: String, // positive, neutral, negative
    },
  },
  { timestamps: true },
);

// Indexes for efficient querying
eventMessageSchema.index({ eventId: 1, createdAt: -1 });
eventMessageSchema.index({ sessionId: 1, createdAt: -1 });
eventMessageSchema.index({ 'author.attendeeId': 1, eventId: 1 });
eventMessageSchema.index({ eventId: 1, messageType: 1 });
eventMessageSchema.index({ eventId: 1, 'metadata.isPinned': 1 });

export default eventMessageSchema;
