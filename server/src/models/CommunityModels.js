import mongoose from 'mongoose';

const postSchema = new mongoose.Schema(
  {
    author: { type: String, required: true },
    authorId: { type: String, default: '' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    authorRole: { type: String, default: 'farmer' },
    isSeller: { type: Boolean, default: false },
    verified: { type: Boolean, default: false },
    initials: { type: String, default: 'AG' },
    location: { type: String, default: 'India' },
    meta: { type: String, default: 'Just now' },
    groupId: { type: String, default: null },
    category: { type: String, default: 'Tips & Advice' },
    prefix: { type: String, default: '' },
    title: { type: String, default: '' },
    price: { type: String, default: null },
    description: { type: String, default: '' },
    hashtags: { type: [String], default: [] },
    mediaUrl: { type: String, default: null },
    mediaType: { type: String, default: 'image' },
    document: { type: mongoose.Schema.Types.Mixed, default: null },
    poll: { type: mongoose.Schema.Types.Mixed, default: null },
    offer: { type: mongoose.Schema.Types.Mixed, default: null },
    expertReply: { type: mongoose.Schema.Types.Mixed, default: null },
    repostedFrom: { type: mongoose.Schema.Types.Mixed, default: null },
    likes: { type: Number, default: 0 },
    likedBy: { type: [String], default: [] },
    reposts: { type: Number, default: 0 },
    repostedBy: { type: [String], default: [] },
    commentsCount: { type: Number, default: 0 },
    commentList: { type: [mongoose.Schema.Types.Mixed], default: [] },
    edited: { type: Boolean, default: false },
    createdAtLabel: { type: String, default: 'Just now' },
  },
  { timestamps: true }
);

const groupSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, default: 'Regional & Crop' },
    description: { type: String, default: '' },
    memberCount: { type: Number, default: 1 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const userSocialSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    following: { type: [String], default: [] },
    connections: { type: [String], default: [] },
    pendingSent: { type: [String], default: [] },
    blockedIds: { type: [String], default: [] },
    joinedGroups: { type: [String], default: [] },
    savedPosts: { type: [String], default: [] },
    hiddenPostIds: { type: [String], default: [] },
    reports: { type: [mongoose.Schema.Types.Mixed], default: [] },
    unreadMessageThreads: { type: mongoose.Schema.Types.Mixed, default: {} },
    notifPrefs: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        interactions: true,
        connections: true,
        messages: true,
        alerts: true,
      },
    },
  },
  { timestamps: true }
);

const messageItemSchema = new mongoose.Schema(
  {
    senderName: { type: String, required: true },
    senderId: { type: String, default: '' },
    text: { type: String, default: '' },
    attachment: { type: mongoose.Schema.Types.Mixed, default: null },
    time: { type: String, default: '' },
  },
  { _id: true, timestamps: true }
);

const conversationSchema = new mongoose.Schema(
  {
    participants: { type: [String], default: [] },
    participantDetails: { type: [mongoose.Schema.Types.Mixed], default: [] },
    participantName: { type: String, default: '' },
    participantRole: { type: String, default: 'farmer' },
    lastMessage: { type: String, default: '' },
    messages: { type: [messageItemSchema], default: [] },
  },
  { timestamps: true }
);

const notificationSchema = new mongoose.Schema(
  {
    recipientName: { type: String, default: '' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    targetRole: { type: String, default: '' },
    fromId: { type: String, default: '' },
    fromName: { type: String, default: '' },
    fromRole: { type: String, default: '' },
    title: { type: String, default: '' },
    text: { type: String, required: true },
    type: { type: String, default: 'alert' },
    time: { type: String, default: 'Just now' },
    read: { type: Boolean, default: false },
    resolved: { type: Boolean, default: false },
    accepted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Post = mongoose.model('Post', postSchema);
export const Group = mongoose.model('Group', groupSchema);
export const UserSocial = mongoose.model('UserSocial', userSocialSchema);
export const Conversation = mongoose.model('Conversation', conversationSchema);
export const Notification = mongoose.model('Notification', notificationSchema);
