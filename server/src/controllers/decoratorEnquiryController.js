const mongoose = require('mongoose');
const Decorator = require('../models/Decorator');
const DecoratorEnquiry = require('../models/DecoratorEnquiry');
const Notification = require('../models/Notification');
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const VenueBooking = require('../models/VenueBooking');
const { calculateQuotation } = require('../utils/quotationCalculator');
const {
  notifyEnquiryEvent,
  buildQuotationFinancials,
} = require('../utils/notificationEmailService');

const respondError = (res, status, message) => res.status(status).json({ success: false, message });
const isObjectId = (value) => mongoose.isValidObjectId(value);
const parseEventDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : parsed;
};
const isValidEventTime = (value) => !value || (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value));

const createEnquiry = async (req, res, next) => {
  try {
    const {
      decoratorId,
      decorator: decoratorBody,
      userName,
      userEmail,
      userPhone,
      eventType,
      eventDate,
      eventSchedule,
      city,
      venueName,
      venueType,
      guestCount,
      decorationsRequired,
      decorationRequirements,
      style,
      decorationStyle,
      budget,
      customBudget,
      message,
    } = req.body;

    const targetDecoratorId = decoratorId || decoratorBody;

    if (!targetDecoratorId || !isObjectId(targetDecoratorId)) {
      return respondError(res, 400, 'Valid decorator service is required.');
    }

    const decorator = await Decorator.findOne({ _id: targetDecoratorId, approvalStatus: 'approved', isActive: true });
    if (!decorator) return respondError(res, 404, 'Decorator service not found or not available.');

    const finalDecorationsRequired = Array.isArray(decorationsRequired)
      ? decorationsRequired
      : Array.isArray(decorationRequirements)
      ? decorationRequirements
      : [];

    const finalStyle = style || decorationStyle || '';

    const submittedSchedule = Array.isArray(eventSchedule) && eventSchedule.length > 0
      ? eventSchedule
      : [{ eventType, eventDate, guestCount, notes: message }];
    if (submittedSchedule.length > 20) {
      return respondError(res, 400, 'An enquiry can include no more than 20 event dates.');
    }
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const processedSchedule = [];
    for (const item of submittedSchedule) {
      const parsedDate = parseEventDate(item?.eventDate || eventDate);
      const guests = Number(item?.guestCount ?? guestCount);
      const startTime = item?.startTime || '';
      const endTime = item?.endTime || '';
      if (!parsedDate) return respondError(res, 400, 'Every decoration event needs a valid date in YYYY-MM-DD format.');
      if (parsedDate < today) return respondError(res, 400, 'Decoration event dates cannot be in the past.');
      if (!Number.isInteger(guests) || guests < 1) {
        return respondError(res, 400, 'Guest count must be a positive whole number for every event.');
      }
      if (!isValidEventTime(startTime) || !isValidEventTime(endTime)) {
        return respondError(res, 400, 'Event times must use a valid 24-hour time.');
      }
      if (startTime && endTime && startTime >= endTime) {
        return respondError(res, 400, 'End time must be later than start time for every event.');
      }
      const normalizedEventType = typeof item?.eventType === 'string' ? item.eventType.trim() : '';
      if (!normalizedEventType) return respondError(res, 400, 'Event type is required for every decoration event.');
      processedSchedule.push({
        eventType: normalizedEventType,
        eventDate: parsedDate,
        startTime,
        endTime,
        guestCount: guests,
        decorationsRequired: Array.isArray(item?.decorationsRequired) ? item.decorationsRequired : finalDecorationsRequired,
        style: item?.style || finalStyle,
        budget: item?.budget || budget || '',
        notes: typeof item?.notes === 'string' ? item.notes : '',
      });
    }
    if (typeof city !== 'string' || !city.trim()) {
      return respondError(res, 400, 'Event city is required.');
    }

    let derivedName = userName;
    let derivedEmail = userEmail;
    let derivedPhone = userPhone || '';

    if (req.user?.id) {
      const dbUser = (await User.findById(req.user.id).lean()) || (await Vendor.findById(req.user.id).lean());
      if (dbUser) {
        derivedName = dbUser.name || dbUser.businessName || derivedName;
        derivedEmail = dbUser.email || derivedEmail;
        derivedPhone = dbUser.phone || derivedPhone;
      }
    }

    if (!derivedName || !derivedEmail) {
      return respondError(res, 401, 'Please log in to send an enquiry.');
    }

    const primaryEvent = processedSchedule[0];

    const enquiry = await DecoratorEnquiry.create({
      user: req.user.id,
      vendor: decorator.vendor,
      decorator: decorator._id,
      eventType: primaryEvent.eventType,
      eventDate: primaryEvent.eventDate,
      eventSchedule: processedSchedule,
      city: city.trim(),
      venueName: venueName || '',
      venueType: venueType || '',
      guestCount: primaryEvent.guestCount,
      decorationsRequired: primaryEvent.decorationsRequired,
      style: primaryEvent.style,
      budget: budget || '',
      customBudget: customBudget ? Number(customBudget) : undefined,
      message: message || '',
      userName: derivedName,
      userEmail: derivedEmail,
      userPhone: derivedPhone,
      status: 'sent',
    });

    await Notification.create({
      recipient: decorator.vendor,
      recipientRole: 'vendor',
      message: `New wedding decoration enquiry received from ${derivedName} for ${decorator.businessName} (${processedSchedule.length} function${processedSchedule.length > 1 ? 's' : ''}).`,
    });

    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: decorator.businessName,
      serviceLocation: [decorator.area, decorator.city].filter(Boolean).join(', '),
      eventType: 'decorator_enquiry_created',
      category: 'Decoration Enquiry',
      title: 'New Decoration Enquiry Received',
      customerMessage: `Your wedding decoration enquiry for ${decorator.businessName} has been submitted (${processedSchedule.length} function${processedSchedule.length > 1 ? 's' : ''}).`,
      vendorMessage: `You received a new decoration enquiry from ${derivedName} for ${decorator.businessName} (${processedSchedule.length} function${processedSchedule.length > 1 ? 's' : ''}).`,
      adminMessage: `New decoration enquiry submitted by ${derivedName} for ${decorator.businessName}.`,
      statusLabel: 'Enquiry Sent',
      includeCustomer: true,
      includeVendor: true,
      includeAdmin: true,
      dedupPrefix: `decorator_enquiry_created:${enquiry._id}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Your decoration requirement has been sent successfully.',
      data: enquiry,
    });
  } catch (error) {
    return next(error);
  }
};

const getVendorEnquiries = async (req, res, next) => {
  try {
    const enquiries = await DecoratorEnquiry.find({ vendor: req.user.id })
      .populate('decorator', 'businessName city startingPrice coverImage')
      .populate('user', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, data: enquiries });
  } catch (error) {
    return next(error);
  }
};

const getUserEnquiries = async (req, res, next) => {
  try {
    const enquiries = await DecoratorEnquiry.find({ user: req.user.id })
      .populate('decorator', 'businessName city startingPrice coverImage contactNumber email')
      .populate('vendor', 'businessName name email phone')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, data: enquiries });
  } catch (error) {
    return next(error);
  }
};

const getEnquiryDetails = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const enquiry = await DecoratorEnquiry.findById(req.params.id)
      .populate('decorator')
      .populate('user', 'name email phone')
      .populate('vendor', 'businessName name email phone');

    if (!enquiry) return respondError(res, 404, 'Enquiry not found.');

    const userId = req.user.id.toString();
    const isOwnerUser = enquiry.user._id.toString() === userId;
    const isOwnerVendor = enquiry.vendor._id.toString() === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isOwnerUser && !isOwnerVendor && !isAdmin) {
      return respondError(res, 403, 'Access denied.');
    }

    if (isOwnerVendor && enquiry.status === 'sent') {
      enquiry.status = 'viewed';
      await enquiry.save();
    }

    return res.json({ success: true, data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const sendQuotation = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const {
      selectedPackage,
      pricingType,
      baseDecorationPrice,
      eventsBreakdown,
      additionalServiceCharges,
      tax,
      gstPercentage,
      discount,
      discountPercentage,
      advancePercentage,
      validUntil,
      paymentTerms,
      cancellationTerms,
      vendorNotes,
      termsAndConditions,
      availabilityStatus,
    } = req.body;

    const enquiry = await DecoratorEnquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('decorator', 'businessName');
    if (!enquiry) return respondError(res, 404, 'Decorator enquiry not found.');

    const calculated = calculateQuotation({
      baseVenuePrice: baseDecorationPrice || 0,
      eventsBreakdown,
      additionalServiceCharges,
      tax,
      gstPercentage,
      discount,
      discountPercentage,
      advancePercentage,
    });

    const finalTotal = calculated.totalEstimatedAmount || calculated.grandTotalAmount || calculated.finalPayableAmountAfterDiscount || calculated.estimatedTotal || 0;

    enquiry.quotation = {
      selectedPackage: selectedPackage || '',
      pricingType: pricingType || 'Custom Quote',
      baseDecorationPrice: calculated.baseVenuePrice,
      eventsBreakdown: calculated.eventsBreakdown,
      perEventTotal: calculated.perEventTotal,
      additionalServiceCharges: calculated.additionalServiceCharges,
      gstPercentage: calculated.gstPercentage,
      tax: calculated.tax,
      subtotal: calculated.subtotal,
      discount: calculated.discount,
      discountPercentage: calculated.discountPercentage,
      estimatedTotal: finalTotal,
      totalEstimatedAmount: finalTotal,
      grandTotalAmount: calculated.grandTotalAmount || finalTotal,
      finalPayableAmountAfterDiscount: calculated.finalPayableAmountAfterDiscount || finalTotal,
      advancePercentage: calculated.advancePercentage,
      advanceAmount: calculated.advanceAmount,
      remainingAmount: calculated.remainingAmount,
      validUntil: validUntil ? new Date(validUntil) : undefined,
      paymentTerms: paymentTerms || '30% Advance on booking',
      cancellationTerms: cancellationTerms || '',
      vendorNotes: vendorNotes || '',
      termsAndConditions: termsAndConditions || '',
      quotationStatus: 'sent',
      sentAt: new Date(),
    };

    enquiry.response = {
      availabilityStatus: availabilityStatus || 'available',
      estimatedPrice: finalTotal,
      vendorMessage: vendorNotes || 'Decoration quotation sent.',
      respondedAt: new Date(),
    };

    enquiry.status = 'quotation_sent';
    await enquiry.save();

    await Notification.create({
      recipient: enquiry.user,
      recipientRole: 'user',
      message: `${enquiry.decorator?.businessName || 'Decorator'} sent a formal quotation (Total: ₹${finalTotal.toLocaleString('en-IN')}).`,
    });

    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: enquiry.decorator?.businessName || 'Decorator',
      eventType: 'decorator_quotation_sent',
      category: 'Decoration Quotation',
      title: 'New Decoration Quotation Received',
      customerMessage: `${enquiry.decorator?.businessName || 'Your decorator'} sent you a formal quotation. Review package pricing and respond in Wedora.`,
      adminMessage: `Decoration quotation sent by ${enquiry.decorator?.businessName || 'Decorator'} (Total: ₹${finalTotal.toLocaleString('en-IN')}).`,
      statusLabel: 'Quotation Sent',
      financials: buildQuotationFinancials(enquiry.quotation, enquiry.guestCount),
      noteTitle: vendorNotes ? 'Vendor Notes' : '',
      noteText: vendorNotes,
      includeCustomer: true,
      includeAdmin: true,
    });

    return res.json({ success: true, message: 'Decoration quotation sent successfully.', data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const respondToQuotationUser = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { action, revisionNotes } = req.body;

    const enquiry = await DecoratorEnquiry.findOne({ _id: req.params.id, user: req.user.id }).populate('decorator', 'businessName');
    if (!enquiry) return respondError(res, 404, 'Decorator enquiry not found.');

    const newStatus = action === 'accept' ? 'accepted' : action === 'request_revision' ? 'revision_requested' : 'rejected';
    if (enquiry.quotation) {
      enquiry.quotation.quotationStatus = newStatus;
      enquiry.quotation.respondedAt = new Date();
      if (action === 'request_revision') enquiry.quotation.userRevisionNotes = revisionNotes || '';
    }
    enquiry.status = newStatus;

    // STEP 3: BOOKING CREATION ON ACCEPTANCE
    if (action === 'accept') {
      const q = enquiry.quotation || {};
      const total = Number(q.totalEstimatedAmount || q.estimatedTotal || q.grandTotalAmount || 0);
      const advAmt = Number(q.advanceAmount || Math.round(total * 0.3));
      const remAmt = Number(q.remainingAmount || Math.max(0, total - advAmt));

      let booking = await VenueBooking.findOne({ enquiryId: enquiry._id });
      if (!booking) {
        booking = await VenueBooking.create({
          user: enquiry.user,
          vendor: enquiry.vendor,
          serviceType: 'decorator',
          decorator: enquiry.decorator._id || enquiry.decorator,
          enquiryId: enquiry._id,
          eventDate: enquiry.eventDate,
          guestCount: enquiry.guestCount || 1,
          eventType: enquiry.eventType,
          eventSchedule: enquiry.eventSchedule || [],
          message: enquiry.message || '',
          estimatedPrice: total,
          status: 'accepted',
          quotationStatus: 'accepted',
          quotation: {
            baseVenuePrice: q.baseDecorationPrice || 0,
            eventsBreakdown: (q.eventsBreakdown || []).map((e) => ({
              eventType: e.eventType,
              eventDate: e.eventDate,
              guestCount: e.guestCount,
              charge: e.charge,
              notes: e.notes || '',
            })),
            perEventTotal: q.perEventTotal || 0,
            extraCharges: q.additionalServiceCharges || 0,
            additionalServiceCharges: q.additionalServiceCharges || 0,
            tax: q.tax || 0,
            subtotal: q.subtotal || 0,
            discount: q.discount || 0,
            estimatedTotal: total,
            totalEstimatedAmount: total,
            grandTotalAmount: q.grandTotalAmount || total,
            finalPayableAmountAfterDiscount: q.finalPayableAmountAfterDiscount || total,
            advancePercentage: q.advancePercentage || 30,
            advanceAmount: advAmt,
            remainingAmount: remAmt,
            validUntil: q.validUntil,
            paymentTerms: q.paymentTerms || '',
            cancellationTerms: q.cancellationTerms || '',
            vendorNotes: q.vendorNotes || '',
            termsAndConditions: q.termsAndConditions || '',
            quotationStatus: 'accepted',
            sentAt: q.sentAt || new Date(),
            respondedAt: new Date(),
          },
          lifecycleEvents: [
            {
              type: 'quotation_accepted',
              actorRole: 'user',
              actorId: req.user.id,
              message: 'Customer accepted quotation. Booking request initiated.',
              occurredAt: new Date(),
            },
          ],
        });
        enquiry.bookingId = booking._id;
      } else {
        booking.status = 'accepted';
        booking.quotationStatus = 'accepted';
        if (booking.quotation) {
          booking.quotation.quotationStatus = 'accepted';
          booking.quotation.respondedAt = new Date();
        }
        await booking.save();
      }
    } else if (action === 'reject') {
      if (enquiry.bookingId) {
        await VenueBooking.findByIdAndUpdate(enquiry.bookingId, {
          status: 'rejected',
          quotationStatus: 'rejected',
          $push: {
            lifecycleEvents: {
              type: 'quotation_rejected',
              actorRole: 'user',
              actorId: req.user.id,
              message: 'Customer declined quotation.',
              occurredAt: new Date(),
            },
          },
        });
      }
    }

    await enquiry.save();

    await Notification.create({
      recipient: enquiry.vendor,
      recipientRole: 'vendor',
      message: `Customer ${newStatus.replace('_', ' ')} your quotation for ${enquiry.decorator?.businessName || 'Decoration'}.`,
    });

    const decName = enquiry.decorator?.businessName || 'Decorator';
    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: decName,
      eventType: `decorator_quotation_${newStatus}`,
      category: 'Quotation Response',
      title: action === 'accept' ? 'Decoration Quotation Accepted' : action === 'request_revision' ? 'Decoration Quotation Revision Requested' : 'Decoration Quotation Rejected',
      customerMessage: `Your response (${newStatus.replace('_', ' ')}) for ${decName}'s quotation has been recorded.`,
      vendorMessage: `Customer ${newStatus.replace('_', ' ')} your quotation for ${decName}.`,
      adminMessage: `Customer ${newStatus.replace('_', ' ')} decoration quotation for ${decName}.`,
      statusLabel: newStatus,
      financials: buildQuotationFinancials(enquiry.quotation, enquiry.guestCount),
      noteTitle: action === 'request_revision' && revisionNotes ? 'Revision Notes' : '',
      noteText: action === 'request_revision' ? revisionNotes : '',
      includeCustomer: true,
      includeVendor: true,
      includeAdmin: true,
    });

    return res.json({ success: true, message: `Quotation ${newStatus.replace('_', ' ')}.`, data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const confirmBooking = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const enquiry = await DecoratorEnquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('decorator', 'businessName');
    if (!enquiry) return respondError(res, 404, 'Decorator enquiry not found.');

    if (!['accepted', 'quotation_sent'].includes(enquiry.status)) {
      return respondError(res, 400, `Cannot confirm enquiry with status: ${enquiry.status}`);
    }

    enquiry.status = 'confirmed';
    enquiry.confirmedAt = new Date();
    await enquiry.save();

    if (enquiry.bookingId) {
      await VenueBooking.findByIdAndUpdate(enquiry.bookingId, {
        status: 'confirmed',
        $push: {
          lifecycleEvents: {
            type: 'booking_confirmed',
            actorRole: 'vendor',
            actorId: req.user.id,
            message: 'Vendor confirmed the booking.',
            occurredAt: new Date(),
          },
        },
      });
    }

    const advAmt = enquiry.quotation?.advanceAmount || 0;
    await Notification.create({
      recipient: enquiry.user,
      recipientRole: 'user',
      message: `Your decoration booking with ${enquiry.decorator?.businessName || 'Decorator'} has been confirmed! Advance payment of ₹${advAmt.toLocaleString('en-IN')} is requested.`,
    });

    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: enquiry.decorator?.businessName || 'Decorator',
      eventType: 'decorator_booking_confirmed',
      category: 'Booking Confirmation',
      title: 'Decoration Booking Confirmed · Advance Requested',
      customerMessage: `Your decoration booking with ${enquiry.decorator?.businessName || 'your decorator'} has been confirmed! Please complete the advance payment of ₹${advAmt.toLocaleString('en-IN')}.`,
      adminMessage: `Vendor confirmed decoration booking for ${enquiry.decorator?.businessName || 'Decorator'}.`,
      statusLabel: 'Confirmed',
      financials: buildQuotationFinancials(enquiry.quotation, enquiry.guestCount),
      includeCustomer: true,
      includeAdmin: true,
    });

    return res.json({ success: true, message: 'Booking confirmed successfully. Advance payment notice sent to customer.', data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const rejectBookingVendor = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { rejectionReason = '' } = req.body;
    const enquiry = await DecoratorEnquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('decorator', 'businessName');
    if (!enquiry) return respondError(res, 404, 'Decorator enquiry not found.');

    const reason = rejectionReason.trim() || 'Vendor is unable to fulfill this booking on the requested dates.';
    enquiry.status = 'rejected';
    enquiry.vendorRejectionReason = reason;
    await enquiry.save();

    if (enquiry.bookingId) {
      await VenueBooking.findByIdAndUpdate(enquiry.bookingId, {
        status: 'rejected',
        vendorRejectionReason: reason,
        $push: {
          lifecycleEvents: {
            type: 'rejected_by_vendor',
            actorRole: 'vendor',
            actorId: req.user.id,
            message: reason,
            occurredAt: new Date(),
          },
        },
      });
    }

    await Notification.create({
      recipient: enquiry.user,
      recipientRole: 'user',
      message: `${enquiry.decorator?.businessName || 'Decorator'} could not accept your booking: ${reason}`,
    });

    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: enquiry.decorator?.businessName || 'Decorator',
      eventType: 'decorator_booking_rejected',
      category: 'Booking Update',
      title: 'Decoration Booking Declined',
      customerMessage: `${enquiry.decorator?.businessName || 'Decorator'} could not accept your booking request.`,
      adminMessage: `Vendor declined decoration booking for ${enquiry.decorator?.businessName || 'Decorator'}.`,
      statusLabel: 'Rejected',
      noteTitle: 'Reason',
      noteText: reason,
      includeCustomer: true,
      includeAdmin: true,
    });

    return res.json({ success: true, message: 'Booking request rejected.', data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const payAdvanceDeposit = async (req, res, next) => {
  return respondError(res, 410, 'Manual advance-payment recording is disabled. Use the verified Razorpay checkout.');
};

const updateBookingProgress = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { status } = req.body;
    if (!['in_progress', 'completed'].includes(status)) {
      return respondError(res, 400, 'Status must be in_progress or completed.');
    }

    const enquiry = await DecoratorEnquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('decorator', 'businessName');
    if (!enquiry) return respondError(res, 404, 'Enquiry not found.');

    enquiry.status = status;
    if (status === 'completed') enquiry.completedAt = new Date();
    await enquiry.save();

    if (enquiry.bookingId) {
      await VenueBooking.findByIdAndUpdate(enquiry.bookingId, {
        status,
        ...(status === 'completed' ? { completedAt: new Date() } : {}),
        $push: {
          lifecycleEvents: {
            type: `booking_${status}`,
            actorRole: 'vendor',
            actorId: req.user.id,
            message: `Vendor updated booking status to ${status}.`,
            occurredAt: new Date(),
          },
        },
      });
    }

    await Notification.create({
      recipient: enquiry.user,
      recipientRole: 'user',
      message: status === 'in_progress'
        ? `Decoration work for ${enquiry.decorator?.businessName || 'your event'} is now in progress.`
        : `Decoration work for ${enquiry.decorator?.businessName || 'your event'} has been marked as completed!`,
    });

    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: enquiry.decorator?.businessName || 'Decorator',
      eventType: `decorator_status_${status}`,
      category: 'Booking Status Update',
      title: status === 'in_progress' ? 'Decoration Work In Progress' : 'Decoration Booking Completed',
      customerMessage: status === 'in_progress'
        ? `Decoration setup with ${enquiry.decorator?.businessName || 'your decorator'} is now marked in progress.`
        : `Decoration work with ${enquiry.decorator?.businessName || 'your decorator'} has been marked as completed!`,
      statusLabel: status,
      includeCustomer: true,
    });

    return res.json({ success: true, message: `Status updated to ${status}.`, data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const completeBooking = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const enquiry = await DecoratorEnquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('decorator', 'businessName');
    if (!enquiry) return respondError(res, 404, 'Decorator enquiry not found.');

    if (!['confirmed', 'advance_paid', 'in_progress'].includes(enquiry.status)) {
      return respondError(res, 400, 'Only confirmed, active bookings can be marked as completed.');
    }

    enquiry.status = 'completed';
    enquiry.completedAt = new Date();
    await enquiry.save();

    if (enquiry.bookingId) {
      await VenueBooking.findByIdAndUpdate(enquiry.bookingId, {
        status: 'completed',
        completedAt: new Date(),
        $push: {
          lifecycleEvents: {
            type: 'booking_completed',
            actorRole: 'vendor',
            actorId: req.user.id,
            message: 'Booking completed successfully.',
            occurredAt: new Date(),
          },
        },
      });
    }

    await Notification.create({
      recipient: enquiry.user,
      recipientRole: 'user',
      message: `Event decoration with ${enquiry.decorator?.businessName || 'Decorator'} has been marked as completed. Thank you!`,
    });

    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: enquiry.decorator?.businessName || 'Decorator',
      eventType: 'decorator_booking_completed',
      category: 'Booking Completed',
      title: 'Event Decoration Completed',
      customerMessage: `Your decoration booking with ${enquiry.decorator?.businessName || 'Decorator'} has been completed. Thank you for celebrating with Wedora!`,
      adminMessage: `Decoration booking with ${enquiry.decorator?.businessName || 'Decorator'} completed.`,
      statusLabel: 'Completed',
      includeCustomer: true,
      includeAdmin: true,
    });

    return res.json({ success: true, message: 'Booking marked as completed.', data: enquiry });
  } catch (error) {
    return next(error);
  }
  
};

const cancelEnquiry = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { reason } = req.body;

    const query = req.user.role === 'admin'
      ? { _id: req.params.id }
      : req.user.role === 'vendor'
      ? { _id: req.params.id, vendor: req.user.id }
      : { _id: req.params.id, user: req.user.id };

    const enquiry = await DecoratorEnquiry.findOne(query).populate('decorator', 'businessName');
    if (!enquiry) return respondError(res, 404, 'Decorator enquiry not found.');

    if (['completed', 'cancelled'].includes(enquiry.status)) {
      return respondError(res, 400, `Cannot cancel an enquiry that is already ${enquiry.status}.`);
    }

    enquiry.status = 'cancelled';
    enquiry.cancelledAt = new Date();
    enquiry.cancelledBy = req.user.role;
    enquiry.cancellationReason = reason ? String(reason).trim() : `Cancelled by ${req.user.role}`;
    await enquiry.save();

    const recipient = req.user.role === 'vendor' ? enquiry.user : enquiry.vendor;
    const recipientRole = req.user.role === 'vendor' ? 'user' : 'vendor';
    await Notification.create({
      recipient,
      recipientRole,
      message: `Decoration booking for ${enquiry.decorator?.businessName || 'Decorator'} was cancelled (${enquiry.cancellationReason}).`,
    });

    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: enquiry.decorator?.businessName || 'Decorator',
      eventType: 'decorator_booking_cancelled',
      category: 'Booking Cancelled',
      title: 'Decoration Enquiry Cancelled',
      customerMessage: `Decoration booking for ${enquiry.decorator?.businessName || 'Decorator'} was cancelled.`,
      vendorMessage: `Decoration booking for ${enquiry.decorator?.businessName || 'your studio'} was cancelled.`,
      adminMessage: `Decoration enquiry for ${enquiry.decorator?.businessName || 'Decorator'} was cancelled by ${req.user.role}.`,
      statusLabel: 'Cancelled',
      noteTitle: 'Cancellation Reason',
      noteText: enquiry.cancellationReason,
      includeCustomer: true,
      includeVendor: true,
      includeAdmin: true,
    });

    return res.json({ success: true, message: 'Enquiry has been cancelled.', data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const respondEnquiry = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { availabilityStatus, estimatedPrice, vendorMessage } = req.body;

    if (!['available', 'not_available', 'need_more_details'].includes(availabilityStatus)) {
      return respondError(res, 400, 'Select a valid availability status.');
    }

    const enquiry = await DecoratorEnquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('decorator', 'businessName');
    if (!enquiry) return respondError(res, 404, 'Enquiry not found.');

    enquiry.response = {
      availabilityStatus,
      estimatedPrice: estimatedPrice ? Number(estimatedPrice) : 0,
      vendorMessage: vendorMessage || '',
      respondedAt: new Date(),
    };
    enquiry.status = 'responded';
    await enquiry.save();

    await Notification.create({
      recipient: enquiry.user,
      recipientRole: 'user',
      message: `${enquiry.decorator.businessName} responded to your wedding decoration enquiry.`,
    });

    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: enquiry.decorator.businessName,
      eventType: 'decorator_enquiry_responded',
      category: 'Decoration Enquiry Update',
      title: 'Decorator Responded to Your Enquiry',
      customerMessage: `${enquiry.decorator.businessName} responded to your wedding decoration enquiry (${availabilityStatus.replace('_', ' ')}).`,
      statusLabel: availabilityStatus,
      financials: estimatedPrice ? { totalAmount: Number(estimatedPrice), guestCount: enquiry.guestCount } : null,
      noteTitle: vendorMessage ? 'Decorator Message' : '',
      noteText: vendorMessage,
      includeCustomer: true,
    });

    return res.json({ success: true, message: 'Response sent to customer successfully.', data: enquiry });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createEnquiry,
  getVendorEnquiries,
  getUserEnquiries,
  getEnquiryDetails,
  sendQuotation,
  respondToQuotationUser,
  confirmBooking,
  rejectBookingVendor,
  payAdvanceDeposit,
  updateBookingProgress,
  completeBooking,
  cancelEnquiry,
  respondEnquiry,
};
