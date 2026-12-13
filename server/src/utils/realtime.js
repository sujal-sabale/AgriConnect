import { Notification } from '../models/CommunityModels.js';

export function serializeNotification(doc) {
  const o = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    ...o,
    id: String(o._id),
    text: o.text || o.message || o.title || 'New update',
    time: o.time || 'Just now',
  };
}

export async function createAndEmitNotification(app, payload) {
  try {
    const doc = await Notification.create({
      userId: payload.userId || null,
      targetRole: payload.targetRole || '',
      fromId: payload.fromId ? String(payload.fromId) : '',
      fromName: payload.fromName || '',
      fromRole: payload.fromRole || '',
      type: payload.type || 'alert',
      title: payload.title || '',
      text: payload.text || 'New notification',
      time: payload.time || 'Just now',
      read: false,
    });

    const serialized = serializeNotification(doc);
    const io = app?.get?.('io');
    if (io) {
      if (payload.userId) {
        io.to(`user:${String(payload.userId)}`).emit('notification:new', serialized);
      } else if (payload.targetRole) {
        io.to(`role:${payload.targetRole}`).emit('notification:new', serialized);
      } else {
        io.emit('notification:new', serialized);
      }
    }
    return serialized;
  } catch {
    return null;
  }
}

export function emitSocketEvent(app, roomOrBroadcast, eventName, payload) {
  const io = app?.get?.('io');
  if (!io) return;
  if (Array.isArray(roomOrBroadcast)) {
    roomOrBroadcast.forEach((room) => {
      if (room) io.to(room).emit(eventName, payload);
    });
  } else if (roomOrBroadcast) {
    io.to(roomOrBroadcast).emit(eventName, payload);
  } else {
    io.emit(eventName, payload);
  }
}
