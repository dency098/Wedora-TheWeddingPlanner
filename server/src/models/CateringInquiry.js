const mongoose = require('mongoose');

const responseSchema = new mongoose.Schema(
  {
    availabilityStatus: {
      type: String,
      enum: ['available', 'not_available', 'need_more_details'],
    },
    estimatedPrice: { type: Number, min: 0 },
    pricePerPlate: { type: Number, min: 0 },
    suggestedPackage: { type: String, default: '' },
    vendorMessage: { type: String, trim: true, maxlength: 2000, default: '' },
    respondedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const eventScheduleItemSchema = new mongoose.Schema(
  {
    eventType: { type: String, required: true },
    eventDate: { type: Date, required: true },
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
    guestCount: { type: Number, required: true, min: 1 },
    mealTypes: { type: [String], default: [] },
    foodPreference: { type: String, default: '' },
    cuisines: { type: [String], default: [] },
    selectedPackage: { type: String, default: '' },
    liveCounters: { type: [String], default: [] },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const quotationEventBreakdownSchema = new mongoose.Schema(
  {
    eventType: { type: String, default: '' },
    eventDate: { type: Date },
    guestCount: { type: Number, default: 0 },
    pricePerPlate: { type: Number, default: 0, min: 0 },
    charge: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const cateringQuotationSchema = new mongoose.Schema(
  {
    basePackagePrice: { type: Number, min: 0 },
    eventsBreakdown: [quotationEventBreakdownSchema],
    perEventTotal: { type: Number, min: 0, default: 0 },
    customCharges: { type: Number, min: 0, default: 0 },
    customChargeDetails: { type: String, trim: true, maxlength: 1000, default: '' },
    tax: { type: Number, min: 0, default: 0 },
    subtotal: { type: Number, min: 0, default: 0 },
    discount: { type: Number, min: 0, default: 0 },
    estimatedTotal: { type: Number, min: 0 },
    advancePercentage: { type: Number, min: 0, max: 100, default: 30 },
    advanceAmount: { type: Number, min: 0, default: 0 },
    remainingAmount: { type: Number, min: 0, default: 0 },
    validUntil: { type: Date },
    paymentTerms: { type: String, trim: true, default: '' },
    vendorNotes: { type: String, trim: true, default: '' },
    termsAndConditions: { type: String, trim: true, default: '' },
    vendorMessage: { type: String, trim: true, maxlength: 1000, default: '' },
    quotationStatus: {
      type: String,
      enum: ['draft', 'sent', 'viewed', 'accepted', 'revision_requested', 'rejected', 'expired'],
      default: 'sent',
    },
    mealCategoryPrices: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    finalizedGuestCount: { type: Number, min: 0 },
    userRevisionNotes: { type: String, trim: true, default: '' },
    sentAt: { type: Date },
    respondedAt: { type: Date },
  },
  { _id: false, timestamps: true }
);

const mealSchema = new mongoose.Schema(
  {
    type: { type: String },
    timings: { type: String, trim: true, maxlength: 100 },
    menuSelection: { type: String, trim: true, maxlength: 1000 },
    customizationRequest: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    date: { type: Date },
    dayCount: { type: Number, default: 1, min: 1 },
    timing: { type: String, trim: true, maxlength: 100 },
    meals: [mealSchema],
  },
  { _id: false }
);

const customSubEventSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: '' },
    timeSlot: { type: String, trim: true, default: '' },
    requirements: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const dayMealItemSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    timeSlot: { type: String, trim: true, default: '' },
    preferences: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const dayScheduleSchema = new mongoose.Schema(
  {
    dayNumber: { type: Number, default: 1 },
    date: { type: Date },
    generalTimingSlot: { type: String, trim: true, default: 'Full Day' },
    meals: {
      breakfast: { type: dayMealItemSchema, default: () => ({}) },
      lunch: { type: dayMealItemSchema, default: () => ({}) },
      dinner: { type: dayMealItemSchema, default: () => ({}) },
    },
    customSubEvents: [customSubEventSchema],
    guestCount: { type: Number },
    notes: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const tastingRequestSchema = new mongoose.Schema(
  {
    requested: { type: Boolean, default: false },
    preferredDate: { type: Date },
    preferredTime: { type: String, trim: true, default: '' },
    visitorCount: { type: Number, default: 2 },
    message: { type: String, trim: true, default: '' },
    vendorResponseMessage: { type: String, trim: true, maxlength: 2000, default: '' },
    customMenuDetails: { type: String, trim: true, maxlength: 5000, default: '' },
    customMenuPdfs: [
      {
        category: { type: String, trim: true, default: 'Custom Menu' },
        title: { type: String, trim: true, default: '' },
        fileUrl: { type: String, trim: true, required: true },
        fileName: { type: String, trim: true, default: '' },
      },
    ],
    status: {
      type: String,
      enum: ['none', 'requested', 'accepted', 'rescheduled', 'tasting_ok', 'rejected'],
      default: 'none',
    },
    rescheduleDate: { type: Date },
    rescheduleTime: { type: String, trim: true, default: '' },
    rescheduleNote: { type: String, trim: true, default: '' },
    userTastingOk: { type: Boolean, default: false },
    vendorTastingOk: { type: Boolean, default: false },
    tastingOkAt: { type: Date },
    reminderSentAt: { type: Date },
    reminderSentForDate: { type: Date },
  },
  { _id: false }
);

const cateringInquirySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
    venue: { type: mongoose.Schema.Types.ObjectId, ref: 'Venue', index: true },
    catering: { type: mongoose.Schema.Types.ObjectId, ref: 'Catering', required: true, index: true },
    totalGuestCount: { type: Number },
    events: [eventSchema],
    eventSchedule: [eventScheduleItemSchema],
    multiDaySchedule: [dayScheduleSchema],
    tastingRequest: { type: tastingRequestSchema, default: () => ({ status: 'none' }) },
    
    // Catering Enquiry Fields
    eventType: { type: String, default: 'Wedding' },
    eventDate: { type: Date },
    generalTimingSlot: { type: String, trim: true, default: 'Full Day' },
    city: { type: String, default: '' },
    venueName: { type: String, default: '' },
    venueType: { type: String, default: '' },
    guestCount: { type: Number, default: 100 },
    mealTypes: { type: [String], default: [] },
    foodPreference: { type: String, default: '' },
    cuisines: { type: [String], default: [] },
    selectedPackage: { type: String, default: '' },
    liveCounters: { type: [String], default: [] },
    specialFoodRequirements: { type: String, default: '' },
    dietaryRequirements: { type: String, default: '' },
    budgetPerPlate: { type: Number },
    totalBudget: { type: Number },
    customQuoteRequired: { type: Boolean, default: false },
    message: { type: String, trim: true, maxlength: 3000, default: '' },
    userName: { type: String, default: '' },
    userEmail: { type: String, default: '' },
    userPhone: { type: String, default: '' },
    isTest: { type: Boolean, default: false, index: true },
    status: {
      type: String,
      enum: ['pending', 'responded', 'accepted', 'confirmed', 'completed', 'revision_requested', 'rejected', 'closed', 'tasting_requested', 'tasting_scheduled', 'tasting_ok', 'quotation_sent', 'advance_paid', 'cancelled'],
      default: 'pending',
      index: true,
    },
    tastingDate: { type: Date },
    tastingStatus: { type: String, enum: ['pending', 'confirmed', 'completed', 'rescheduled', 'tasting_ok'] },
    finalQuotationRequestedAt: { type: Date },
    cancellationReason: { type: String, trim: true, maxlength: 1000 },
    cancelledBy: { type: String, enum: ['user', 'vendor', 'admin'] },
    cancelledAt: { type: Date },
    completedAt: { type: Date },
    quotation: { type: cateringQuotationSchema, default: undefined },
    response: { type: responseSchema, default: undefined },
    advancePaid: { type: Boolean, default: false },
    advancePaidAmount: { type: Number, min: 0, default: 0 },
    advancePaidAt: { type: Date },
    paymentReference: { type: String, trim: true, default: '' },
    paymentMethod: { type: String, trim: true, default: '' },
    razorpayOrderId: { type: String, trim: true, default: '' },
    razorpayOrderAmount: { type: Number, min: 0 },
    razorpayPaymentId: { type: String, trim: true, default: '' },
    razorpayOrderLock: { type: String, trim: true, default: '' },
    razorpayOrderLockAt: { type: Date },
  },
  { timestamps: true }
);

cateringInquirySchema.index({ user: 1, createdAt: -1 });
cateringInquirySchema.index({ vendor: 1, status: 1 });

module.exports = mongoose.model('CateringInquiry', cateringInquirySchema);
