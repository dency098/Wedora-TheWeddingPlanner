const mongoose = require('mongoose');

const responseSchema = new mongoose.Schema(
  {
    availabilityStatus: {
      type: String,
      enum: ['available', 'not_available', 'need_more_details'],
      required: true,
    },
    estimatedPrice: {
      type: Number,
      min: 0,
    },
    vendorMessage: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    eventAvailabilities: {
      type: [{
        eventIndex: { type: Number, required: true, min: 0 },
        eventType: { type: String, required: true, trim: true },
        eventDate: { type: Date, required: true },
        status: { type: String, enum: ['available', 'not_available', 'need_more_details'], required: true },
        reason: { type: String, trim: true, maxlength: 500, default: '' },
        alternativeDate: { type: Date },
      }],
      default: [],
    },
    respondedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const eventScheduleItemSchema = new mongoose.Schema(
  {
    dayNumber: { type: Number, default: 1 },
    eventType: { type: String, required: true },
    eventDate: { type: Date, required: true },
    timeSlot: { type: String, default: 'Full Day' },
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
    guestCount: { type: Number, required: true, min: 1 },
    city: { type: String, default: '' },
    venueName: { type: String, default: '' },
    requirements: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const quotationEventBreakdownSchema = new mongoose.Schema(
  {
    eventType: { type: String, default: '' },
    eventDate: { type: Date },
    timeSlot: { type: String, default: 'Full Day' },
    guestCount: { type: Number, default: 0 },
    charge: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const comprehensiveQuotationSchema = new mongoose.Schema(
  {
    quotationNumber: { type: String, trim: true },
    quotationDate: { type: Date, default: Date.now },
    validUntil: { type: Date },
    selectedEventDates: [
      {
        dayNumber: { type: Number },
        eventType: { type: String },
        eventDate: { type: Date },
        timeSlot: { type: String },
        charge: { type: Number, default: 0 },
      },
    ],
    baseVenuePrice: { type: Number, min: 0, default: 0 },
    additionalCustomizationCharges: { type: Number, min: 0, default: 0 },
    gstPercentage: { type: Number, min: 0, default: 18 },
    gstAmount: { type: Number, min: 0, default: 0 },
    grandTotalAmount: { type: Number, min: 0, default: 0 },
    advancePercentage: { type: Number, min: 0, max: 100, default: 30 },
    advanceAmount: { type: Number, min: 0, default: 0 },
    securityDeposit: { type: Number, min: 0, default: 0 },
    totalPayableAtBooking: { type: Number, min: 0, default: 0 },
    discountPercentage: { type: Number, min: 0, max: 100, default: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    finalPayableAmountAfterDiscount: { type: Number, min: 0, default: 0 },
    finalPayableAtBookingAfterDiscount: { type: Number, min: 0, default: 0 },
    paymentTerms: { type: String, trim: true, default: '' },
    cancellationTerms: { type: String, trim: true, default: '' },
    eventsBreakdown: [quotationEventBreakdownSchema],
    perEventTotal: { type: Number, min: 0, default: 0 },
    additionalServiceCharges: { type: Number, min: 0, default: 0 },
    cateringCharges: { type: Number, min: 0, default: 0 },
    decorationCharges: { type: Number, min: 0, default: 0 },
    tax: { type: Number, min: 0, default: 0 },
    subtotal: { type: Number, min: 0, default: 0 },
    discount: { type: Number, min: 0, default: 0 },
    totalEstimatedAmount: { type: Number, min: 0, default: 0 },
    estimatedTotal: { type: Number, min: 0, default: 0 },
    remainingAmount: { type: Number, min: 0, default: 0 },
    vendorNotes: { type: String, trim: true, default: '' },
    termsAndConditions: { type: String, trim: true, default: '' },
    quotationStatus: {
      type: String,
      enum: ['draft', 'sent', 'viewed', 'accepted', 'revision_requested', 'rejected', 'expired'],
      default: 'sent',
    },
    revisionNumber: { type: Number, min: 1, default: 1 },
    userRevisionNotes: { type: String, trim: true, default: '' },
    sentAt: { type: Date, default: Date.now },
    respondedAt: { type: Date },
  },
  { _id: false, timestamps: true }
);

const venueVisitSchema = new mongoose.Schema(
  {
    requested: { type: Boolean, default: true },
    preferredDate: { type: Date, required: true },
    preferredTime: { type: String, required: true, trim: true },
    visitorCount: { type: Number, required: true, min: 1, default: 2, validate: Number.isInteger },
    message: { type: String, trim: true, maxlength: 2000, default: '' },
    quotationRevision: { type: Number, min: 1, default: 1 },
    status: {
      type: String,
      enum: ['requested', 'proposed', 'accepted', 'rejected', 'completed'],
      required: true,
      default: 'requested',
    },
    proposedDate: { type: Date },
    proposedTime: { type: String, trim: true, default: '' },
    vendorMessage: { type: String, trim: true, maxlength: 2000, default: '' },
    userInterestConfirmed: { type: Boolean, default: false },
    userInterestConfirmedAt: { type: Date },
    userInterestNotes: { type: String, trim: true, maxlength: 1000, default: '' },
    reminderSentAt: { type: Date },
    reminderSentForDate: { type: Date },
    requestedAt: { type: Date, default: Date.now },
    respondedAt: { type: Date },
  },
  { _id: false }
);

const venueEnquirySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
      index: true,
    },
    venue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      required: true,
    },
    eventDate: {
      type: Date,
      required: true,
    },
    eventSchedule: [eventScheduleItemSchema],
    city: {
      type: String,
      required: true,
    },
    guestCount: {
      type: Number,
      required: true,
      min: 1,
    },
    venueName: {
      type: String,
      default: '',
    },
    preferredVenueType: {
      type: String,
      default: '',
    },
    budget: {
      type: String,
      default: '',
    },
    cateringRequired: {
      type: Boolean,
      default: false,
    },
    decorationRequired: {
      type: Boolean,
      default: false,
    },
    djRequired: {
      type: Boolean,
      default: false,
    },
    timeSlot: {
      type: String,
      default: 'Full Day',
    },
    numberOfRooms: {
      type: Number,
      min: 0,
      default: 0,
    },
    roomsNeeded: {
      type: Number,
      min: 0,
      default: 0,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: '',
    },
    userName: {
      type: String,
      required: true,
    },
    userEmail: {
      type: String,
      required: true,
    },
    userPhone: {
      type: String,
      default: '',
    },
    whatsappNumber: {
      type: String,
      default: '',
    },
    isTest: {
      type: Boolean,
      default: false,
      index: true,
    },
    status: {
      type: String,
      enum: [
        'pending',
        'responded',
        'visit_requested',
        'visit_scheduled',
        'visit_completed',
        'quotation_sent',
        'accepted',
        'revision_requested',
        'rejected',
        'confirmed',
        'advance_pending',
        'advance_paid',
        'in_progress',
        'completed',
        'cancelled',
        'closed',
      ],
      default: 'pending',
      index: true,
    },
    quotation: {
      type: comprehensiveQuotationSchema,
      default: undefined,
    },
    response: {
      type: responseSchema,
      default: undefined,
    },
    visit: {
      type: venueVisitSchema,
      default: undefined,
    },
    advancePaid: { type: Boolean, default: false },
    advancePaidAmount: { type: Number, default: 0 },
    advancePaidAt: { type: Date },
    paymentReference: { type: String, trim: true, default: '' },
    paymentMethod: { type: String, trim: true, default: '' },
    razorpayOrderId: { type: String, trim: true, default: '' },
    razorpayOrderAmount: { type: Number, min: 0 },
    razorpayPaymentId: { type: String, trim: true, default: '' },
    razorpayOrderLock: { type: String, trim: true, default: '' },
    razorpayOrderLockAt: { type: Date },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'VenueBooking' },
    vendorRejectionReason: { type: String, trim: true, default: '' },
    confirmedAt: { type: Date },
    completedAt: { type: Date },
    cancelledAt: { type: Date },
  },
  { timestamps: true }
);

venueEnquirySchema.index({ user: 1, createdAt: -1 });
venueEnquirySchema.index({ vendor: 1, status: 1 });

module.exports = mongoose.model('VenueEnquiry', venueEnquirySchema);
