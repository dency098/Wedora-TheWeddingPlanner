const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['user', 'vendor', 'admin'],
      default: 'user',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    whatsappNumber: {
      type: String,
      trim: true,
      default: '',
    },
    savedAddress: {
      street: { type: String, default: '', trim: true },
      area: { type: String, default: '', trim: true },
      city: { type: String, default: '', trim: true },
      pincode: { type: String, default: '', trim: true },
      fullAddress: { type: String, default: '', trim: true },
      coordinates: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
