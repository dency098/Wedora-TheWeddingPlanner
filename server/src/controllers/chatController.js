const mongoose = require('mongoose');
const ChatMessage = require('../models/ChatMessage');
const VenueEnquiry = require('../models/VenueEnquiry');
const VenueBooking = require('../models/VenueBooking');
const CateringInquiry = require('../models/CateringInquiry');
const DecoratorEnquiry = require('../models/DecoratorEnquiry');
const Notification = require('../models/Notification');
const { notifyChatMessageEvent } = require('../utils/notificationEmailService');

const respondError = (res, status, message) => res.status(status).json({ success: false, message });
const isObjectId = (value) => mongoose.isValidObjectId(value);

// In-memory SSE subscriber registry keyed by `${service_type}:${inquiry_id}`
const roomSubscribers = new Map();

const normalizeServiceType = (raw) => {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'venue') return 'venue';
  if (val === 'catering') return 'catering';
  if (val === 'decoration' || val === 'decorator') return 'decoration';
  return null;
};

const resolveInquiryParticipants = async (serviceType, inquiryId, requester) => {
  if (!isObjectId(inquiryId)) return { status: 400, error: 'Invalid inquiry ID.' };

  let record = null;
  if (serviceType === 'venue') {
    record =
      (await VenueEnquiry.findById(inquiryId).select('user vendor venueName').lean()) ||
      (await VenueBooking.findById(inquiryId).select('user vendor').lean());
  } else if (serviceType === 'catering') {
    record = await CateringInquiry.findById(inquiryId).select('user vendor').lean();
  } else if (serviceType === 'decoration') {
    record = await DecoratorEnquiry.findById(inquiryId).select('user vendor').lean();
  }

  if (!record) return { status: 404, error: 'Inquiry record not found.' };

  const userId = record.user?.toString();
  const vendorId = record.vendor?.toString();
  const requesterId = requester?.id?.toString();
  const role = requester?.role;

  if (role === 'user' && userId === requesterId) {
    return {
      ok: true,
      senderId: userId,
      senderRole: 'User',
      receiverId: vendorId,
      record,
    };
  }
  if (role === 'vendor' && vendorId === requesterId) {
    return {
      ok: true,
      senderId: vendorId,
      senderRole: 'Vendor',
      receiverId: userId,
      record,
    };
  }

  return { status: 403, error: 'You are not authorized to access this inquiry chat.' };
};

const emitRoomEvent = (serviceType, inquiryId, eventName, payload) => {
  const roomKey = `${serviceType}:${inquiryId}`;
  const subscribers = roomSubscribers.get(roomKey);
  if (!subscribers || subscribers.size === 0) return;

  const dataStr = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of subscribers) {
    try {
      res.write(dataStr);
    } catch {
      subscribers.delete(res);
    }
  }
};

const getInquiryMessages = async (req, res, next) => {
  try {
    const serviceType = normalizeServiceType(req.params.serviceType);
    if (!serviceType) return respondError(res, 400, 'Invalid service type.');

    const access = await resolveInquiryParticipants(serviceType, req.params.inquiryId, req.user);
    if (!access.ok) return respondError(res, access.status, access.error);

    const inquiryObjectId = new mongoose.Types.ObjectId(req.params.inquiryId);

    // Mark incoming unread messages as read for the current viewer
    const markResult = await ChatMessage.updateMany(
      {
        service_type: serviceType,
        inquiry_id: inquiryObjectId,
        receiver_id: new mongoose.Types.ObjectId(req.user.id),
        is_read: false,
      },
      { $set: { is_read: true } }
    );

    if (markResult.modifiedCount > 0) {
      emitRoomEvent(serviceType, req.params.inquiryId, 'messages_read', {
        readerId: req.user.id,
        service_type: serviceType,
        inquiry_id: req.params.inquiryId,
      });
    }

    const messages = await ChatMessage.find({
      service_type: serviceType,
      inquiry_id: inquiryObjectId,
    })
      .sort({ created_at: 1 })
      .lean();

    return res.json({ success: true, data: messages });
  } catch (error) {
    return next(error);
  }
};

const sendInquiryMessage = async (req, res, next) => {
  try {
    const serviceType = normalizeServiceType(req.params.serviceType);
    if (!serviceType) return respondError(res, 400, 'Invalid service type.');

    const access = await resolveInquiryParticipants(serviceType, req.params.inquiryId, req.user);
    if (!access.ok) return respondError(res, access.status, access.error);

    const rawText = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!rawText) return respondError(res, 400, 'Message cannot be empty.');
    if (rawText.length > 2000) return respondError(res, 400, 'Message must be 2,000 characters or fewer.');

    const created = await ChatMessage.create({
      service_type: serviceType,
      inquiry_id: req.params.inquiryId,
      sender_id: access.senderId,
      sender_role: access.senderRole,
      receiver_id: access.receiverId,
      message: rawText,
      is_read: false,
    });

    const messageObj = created.toObject();
    emitRoomEvent(serviceType, req.params.inquiryId, 'new_message', messageObj);

    const serviceLabel = serviceType === 'venue' ? 'Venue' : serviceType === 'catering' ? 'Catering' : 'Decoration';
    await Notification.create({
      recipient: access.receiverId,
      recipientRole: access.senderRole === 'User' ? 'vendor' : 'user',
      relatedServiceType: serviceType,
      relatedEnquiryId: req.params.inquiryId,
      type: 'chat_message',
      message: `New ${serviceLabel} chat message from ${access.senderRole === 'User' ? 'Client' : 'Vendor'}: "${rawText.slice(0, 80)}${rawText.length > 80 ? '…' : ''}"`,
    });

    await notifyChatMessageEvent({
      serviceType,
      inquiryId: req.params.inquiryId,
      senderRole: access.senderRole,
      receiverId: access.receiverId,
      messagePreview: rawText.slice(0, 280),
    });

    return res.status(201).json({ success: true, data: messageObj });
  } catch (error) {
    return next(error);
  }
};

const markInquiryMessagesRead = async (req, res, next) => {
  try {
    const serviceType = normalizeServiceType(req.params.serviceType);
    if (!serviceType) return respondError(res, 400, 'Invalid service type.');

    const access = await resolveInquiryParticipants(serviceType, req.params.inquiryId, req.user);
    if (!access.ok) return respondError(res, access.status, access.error);

    const result = await ChatMessage.updateMany(
      {
        service_type: serviceType,
        inquiry_id: req.params.inquiryId,
        receiver_id: req.user.id,
        is_read: false,
      },
      { $set: { is_read: true } }
    );

    if (result.modifiedCount > 0) {
      emitRoomEvent(serviceType, req.params.inquiryId, 'messages_read', {
        readerId: req.user.id,
        service_type: serviceType,
        inquiry_id: req.params.inquiryId,
      });
    }

    return res.json({ success: true, modifiedCount: result.modifiedCount || 0 });
  } catch (error) {
    return next(error);
  }
};

const getUnreadCounts = async (req, res, next) => {
  try {
    const match = {
      receiver_id: new mongoose.Types.ObjectId(req.user.id),
      is_read: false,
    };
    const requestedType = req.query.serviceType ? normalizeServiceType(req.query.serviceType) : null;
    if (requestedType) {
      match.service_type = requestedType;
    }

    const grouped = await ChatMessage.aggregate([
      { $match: match },
      {
        $group: {
          _id: { service_type: '$service_type', inquiry_id: '$inquiry_id' },
          count: { $sum: 1 },
        },
      },
    ]);

    const counts = {};
    let totalUnread = 0;
    for (const row of grouped) {
      const key = `${row._id.service_type}:${row._id.inquiry_id.toString()}`;
      counts[key] = row.count;
      counts[row._id.inquiry_id.toString()] = (counts[row._id.inquiry_id.toString()] || 0) + row.count;
      totalUnread += row.count;
    }

    return res.json({ success: true, data: { counts, totalUnread } });
  } catch (error) {
    return next(error);
  }
};

const streamInquiryChat = async (req, res, next) => {
  try {
    const serviceType = normalizeServiceType(req.params.serviceType);
    if (!serviceType) return respondError(res, 400, 'Invalid service type.');

    const access = await resolveInquiryParticipants(serviceType, req.params.inquiryId, req.user);
    if (!access.ok) return respondError(res, access.status, access.error);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const roomKey = `${serviceType}:${req.params.inquiryId}`;
    if (!roomSubscribers.has(roomKey)) {
      roomSubscribers.set(roomKey, new Set());
    }
    const subscribers = roomSubscribers.get(roomKey);
    subscribers.add(res);

    res.write(`event: connected\ndata: ${JSON.stringify({ roomKey })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      subscribers.delete(res);
      if (subscribers.size === 0) {
        roomSubscribers.delete(roomKey);
      }
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getInquiryMessages,
  sendInquiryMessage,
  markInquiryMessagesRead,
  getUnreadCounts,
  streamInquiryChat,
};
