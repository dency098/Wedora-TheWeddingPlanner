const mongoose = require('mongoose');

const emailDispatchLogSchema = new mongoose.Schema(
  {
    dedupKey: { type: String, required: true, unique: true, trim: true },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    recipientRole: { type: String, enum: ['user', 'vendor', 'admin'], required: true },
    eventType: { type: String, required: true, trim: true },
    subject: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
    sentAt: { type: Date, default: null },
    errorMessage: { type: String, trim: true, default: '' },
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 },
  },
  { versionKey: false }
);

module.exports = mongoose.model('EmailDispatchLog', emailDispatchLogSchema);
