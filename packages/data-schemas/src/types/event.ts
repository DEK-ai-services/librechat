import type { Types } from 'mongoose';

export interface IEvent {
  _id?: Types.ObjectId;
  eventName: string;
  description?: string;
  eventType: 'conference' | 'workshop' | 'meetup' | 'expo' | 'training';
  organizerId: Types.ObjectId;
  startDate: Date;
  endDate: Date;
  numberOfDays: number;
  expectedAttendees: number;
  maxAttendees?: number;
  registeredCount: number;
  checkedInCount: number;
  location?: {
    country?: string;
    city?: string;
    venue?: string;
    address?: string;
    coordinates?: {
      latitude?: number;
      longitude?: number;
    };
  };
  status: 'draft' | 'published' | 'ongoing' | 'completed' | 'cancelled';
  registrationRequired: boolean;
  requireLogin: boolean;
  allowAnonymous: boolean;
  enableEngagement: boolean;
  enableNetworking: boolean;
  enableCDPTracking: boolean;
  cdpPointsPerHour: number;
  logo?: string;
  banner?: string;
  currency: string;
  language: string[];
  tags?: string[];
  settings: {
    allowMessaging: boolean;
    allowPolls: boolean;
    allowQA: boolean;
    showAttendeeList: boolean;
    showSchedule: boolean;
    requireEmailVerification: boolean;
    mainColor: string;
    accentColor: string;
  };
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IEventTier {
  _id?: Types.ObjectId;
  eventId: Types.ObjectId;
  tierName: 'VIP' | 'Regular' | 'Support';
  tierLevel: number;
  description?: string;
  price: number;
  currency: string;
  maxAttendees?: number;
  registeredCount: number;
  permissions: {
    canAccessSessions: boolean;
    canAccessNetworking: boolean;
    canPostPolls: boolean;
    canAnswerQA: boolean;
    canViewAllAttendees: boolean;
    canHostSessions: boolean;
    canChatAllAttendees: boolean;
    sessionAccessLevel: 'all' | 'tier_specific' | 'selected';
  };
  benefits?: string[];
  networkingFeatures: {
    canMessage: boolean;
    canScheduleMeeting: boolean;
    canViewProfiles: boolean;
  };
  supportServices: {
    emailSupport: boolean;
    chatSupport: boolean;
    phoneSupport: boolean;
    dedicatedManager: boolean;
  };
  qrCodeFormat: 'standard' | 'premium' | 'vip';
  badgeColor: string;
  customization?: {
    displayBadge: boolean;
    customField1?: string;
    customField2?: string;
  };
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IEventAttendee {
  _id?: Types.ObjectId;
  eventId: Types.ObjectId;
  tierId: Types.ObjectId;
  userId?: Types.ObjectId;
  attendeeId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  industry?: string;
  country?: string;
  personalInfo?: {
    designation?: string;
    website?: string;
    linkedinUrl?: string;
    bio?: string;
    avatar?: string;
  };
  registrationStatus: 'pending' | 'confirmed' | 'cancelled' | 'noshow';
  registeredAt: Date;
  registeredBy: 'self' | 'admin' | 'bulk_import';
  qrCode: {
    code: string;
    data?: string;
    tier: 'VIP' | 'Regular' | 'Support';
    generatedAt?: Date;
    scannedCount: number;
  };
  dietaryRestrictions?: string;
  specialRequirements?: string;
  customFields?: Map<string, string>;
  checkInStatus: {
    hasCheckedIn: boolean;
    checkInTime?: Date;
    checkInDeviceId?: string;
  };
  sessionBookings?: Array<{
    sessionId: Types.ObjectId;
    bookingStatus: 'confirmed' | 'waitlisted' | 'cancelled';
    bookedAt: Date;
    sessionStartTime?: Date;
    notified: boolean;
  }>;
  badges?: Map<string, { name: string; icon: string; earnedAt: Date }>;
  engagementScore: number;
  notes?: string;
  tags?: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IEventSession {
  _id?: Types.ObjectId;
  eventId: Types.ObjectId;
  sessionId: string;
  sessionType: 'workshop' | 'meeting' | 'education' | 'panel' | 'keynote' | 'breakout' | 'networking';
  title: string;
  description?: string;
  abstract?: string;
  location?: {
    room?: string;
    floor?: string;
    building?: string;
    capacity?: number;
  };
  schedule: {
    dayNumber: number;
    startTime: Date;
    endTime: Date;
    duration?: number;
  };
  speaker?: {
    id?: Types.ObjectId;
    name?: string;
    email?: string;
    title?: string;
    bio?: string;
    avatar?: string;
    company?: string;
  };
  capacity: {
    max: number;
    registered: number;
    waitlisted: number;
    checkedIn: number;
  };
  accessibility: {
    hasWifi: boolean;
    hasParking: boolean;
    isAccessible: boolean;
    wheelchairAccessible: boolean;
    hasASL: boolean;
    hasCaptions: boolean;
  };
  tierAccess: 'all' | 'vip_only' | 'vip_regular' | 'tier_specific';
  allowedTiers?: ('VIP' | 'Regular' | 'Support')[];
  requiresPreregistration: boolean;
  waitlistEnabled: boolean;
  allowsLateComers: boolean;
  sessionStatus: 'scheduled' | 'ongoing' | 'completed' | 'cancelled' | 'postponed';
  recordings?: Array<{ url: string; format?: string; uploadedAt?: Date; isPublic?: boolean }>;
  materials?: Array<{ title: string; url: string; type?: string; uploadedAt?: Date }>;
  engagement: {
    enablePolls: boolean;
    enableQA: boolean;
    enableChat: boolean;
    enableNetworking: boolean;
  };
  cdpPoints: {
    awardPoints: number;
    requireCheckIn: boolean;
    requireCheckOut: boolean;
    minimumDurationMinutes: number;
  };
  tags?: string[];
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ISessionBooking {
  _id?: Types.ObjectId;
  eventId: Types.ObjectId;
  sessionId: Types.ObjectId;
  attendeeId: Types.ObjectId;
  bookingId: string;
  bookingStatus: 'confirmed' | 'waitlisted' | 'cancelled' | 'no_show';
  bookingPosition?: number;
  bookedAt: Date;
  cancelledAt?: Date;
  cancellationReason?: string;
  reminderSent: boolean;
  reminderSentAt?: Date;
  checkIn?: {
    checkedInAt?: Date;
    checkedInBy?: string;
    checkInDeviceId?: string;
    ipAddress?: string;
    notes?: string;
  };
  checkOut?: {
    checkedOutAt?: Date;
    checkedOutBy?: string;
    checkOutDeviceId?: string;
    durationMinutes?: number;
    notes?: string;
  };
  attendance?: {
    status?: 'attended' | 'absent' | 'partial';
    durationAttended?: number;
    completionPercentage?: number;
  };
  cdpPointsAwarded: number;
  cdpPointsClaimable: boolean;
  feedback?: {
    rating?: number;
    comment?: string;
    submittedAt?: Date;
    helpful?: number;
  };
  certificateIssued: boolean;
  certificateUrl?: string;
  badge?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ICheckInLog {
  _id?: Types.ObjectId;
  eventId: Types.ObjectId;
  attendeeId: Types.ObjectId;
  sessionId?: Types.ObjectId;
  logType: 'event_checkin' | 'event_checkout' | 'session_checkin' | 'session_checkout';
  logId: string;
  dayNumber: number;
  timestamp: Date;
  qrCodeScanned?: {
    code?: string;
    isValid?: boolean;
    validationErrors?: string[];
  };
  staffMember?: {
    userId?: Types.ObjectId;
    name?: string;
    email?: string;
  };
  checkInDevice?: {
    deviceId?: string;
    deviceType?: string;
    location?: string;
    ipAddress?: string;
    userAgent?: string;
  };
  location?: {
    room?: string;
    floor?: string;
    building?: string;
    gps?: {
      latitude?: number;
      longitude?: number;
      accuracy?: number;
    };
  };
  sessionDetails?: {
    sessionTitle?: string;
    startTime?: Date;
    endTime?: Date;
    speaker?: string;
  };
  cdpPoints: {
    pointsEarned: number;
    hoursTracked: number;
    qualifyingTime: boolean;
    notes?: string;
  };
  verification?: {
    isVerified?: boolean;
    verifiedBy?: Types.ObjectId;
    verificationNotes?: string;
    verificationReason?: string;
  };
  anomalies?: {
    hasDoubleCheckIn?: boolean;
    checkInWithoutCheckOut?: boolean;
    timeGap?: number;
    flagged?: boolean;
    flagReason?: string;
  };
  metadata?: {
    userAgent?: string;
    referer?: string;
    mobileApp?: boolean;
    appVersion?: string;
  };
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IEventEngagement {
  _id?: Types.ObjectId;
  eventId: Types.ObjectId;
  engagementItems?: any[];
  totalPolls: number;
  totalQA: number;
  totalSurveys: number;
  totalParticipants: number;
  overallEngagementScore: number;
  hotTopics?: Array<{ topic: string; mentions: number; sentiment?: string }>;
  settings: {
    enablePolls: boolean;
    enableQA: boolean;
    enableSurveys: boolean;
    enableLiveVoting: boolean;
    requireLoginForEngagement: boolean;
    displayNamesInEngagement: boolean;
    allowDownloadResults: boolean;
    cdpPointsPerEngagement: number;
  };
  moderationSettings?: {
    autoModerate?: boolean;
    bannedWords?: string[];
    requireApproval?: boolean;
    allowReports?: boolean;
  };
  reports?: {
    totalReports?: number;
    flaggedContent?: Array<{ contentId: string; reportCount: number; reportedAt: Date }>;
  };
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IEventMessage {
  _id?: Types.ObjectId;
  eventId: Types.ObjectId;
  messageId: string;
  sessionId?: Types.ObjectId;
  messageType: 'session_chat' | 'event_chat' | 'networking' | 'announcement' | 'system';
  author: {
    attendeeId?: Types.ObjectId;
    name: string;
    tierId?: string;
    company?: string;
    avatar?: string;
  };
  recipientType: 'public' | 'speakers_only' | 'tier_specific' | 'direct' | 'group';
  recipient?: {
    attendeeId?: Types.ObjectId;
    tierIds?: Types.ObjectId[];
    groupId?: string;
  };
  content: {
    text: string;
    media?: Array<{ type: string; url: string; fileName?: string; fileSize?: number }>;
    mentions?: string[];
    hashtags?: string[];
  };
  engagement?: {
    reactions?: Map<string, Types.ObjectId[]>;
    reactionCount?: number;
    likes?: number;
    replies?: number;
    shares?: number;
  };
  threading?: {
    parentMessageId?: Types.ObjectId;
    isReply?: boolean;
    threadSize?: number;
  };
  metadata?: {
    isEdited?: boolean;
    editedAt?: Date;
    editHistory?: Array<{ content: string; editedAt: Date; editedBy: string }>;
    isPinned?: boolean;
    pinnedAt?: Date;
    pinnedBy?: Types.ObjectId;
  };
  moderation?: {
    isFlagged?: boolean;
    flagReason?: string;
    isApproved?: boolean;
    isDeleted?: boolean;
    deletedAt?: Date;
    deletedBy?: Types.ObjectId;
    deleteReason?: string;
  };
  sentiment?: {
    score?: number;
    classification?: string;
  };
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ICDPPoint {
  _id?: Types.ObjectId;
  eventId: Types.ObjectId;
  attendeeId: Types.ObjectId;
  pointId: string;
  pointSource: 'session_attendance' | 'workshop' | 'training' | 'engagement' | 'networking' | 'survey';
  sessionId?: Types.ObjectId;
  pointsAwarded: {
    amount: number;
    currency?: string;
  };
  awardedAt: Date;
  dayNumber: number;
  requirements: {
    requireCheckIn: boolean;
    requireCheckOut: boolean;
    minimumDurationMinutes: number;
    minimumEngagementScore: number;
  };
  fulfillment: {
    checkedIn: boolean;
    checkedOut: boolean;
    durationMinutes: number;
    engagementScore: number;
    requirementsMet: boolean;
  };
  status: 'pending' | 'earned' | 'claimed' | 'rejected' | 'cancelled';
  verification?: {
    verifiedBy?: Types.ObjectId;
    verificationNotes?: string;
    verificationDate?: Date;
  };
  claimProcess?: {
    claimed?: boolean;
    claimedAt?: Date;
    claimMethod?: 'automatic' | 'manual_claim' | 'admin_award';
    certificateIssued?: boolean;
    certificateUrl?: string;
    certificateId?: string;
  };
  metadata?: {
    sessionTitle?: string;
    speaker?: string;
    location?: string;
    notes?: string;
    tags?: string[];
  };
  auditTrail?: Array<{
    action: string;
    performedBy: Types.ObjectId;
    performedAt: Date;
    details: string;
  }>;
  createdAt?: Date;
  updatedAt?: Date;
}
