const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema(
  {
    service_type: {
      type: String,
      enum: ['venue', 'catering', 'decoration'],
      required: true,
      index: true,
    },
    inquiry_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    sender_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    sender_role: {
      type: String,
      enum: ['User', 'Vendor'],
      required: true,
    },
    receiver_id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    is_read: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

chatMessageSchema.index({ service_type: 1, inquiry_id: 1, created_at: 1 });
chatMessageSchema.index({ receiver_id: 1, is_read: 1, service_type: 1, inquiry_id: 1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
