const mongoose = require('mongoose');
const CateringInquiry = require('../models/CateringInquiry');
const Catering = require('../models/Catering');
const Notification = require('../models/Notification');
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const { calculateQuotation } = require('../utils/quotationCalculator');

const respondError = (res, status, message) => res.status(status).json({ success: false, message });
const isObjectId = (value) => mongoose.isValidObjectId(value);

const createInquiry = async (req, res, next) => {
  try {
    const {
      cateringId,
      venueId,
      eventType,
      eventDate,
      generalTimingSlot,
      eventSchedule,
      multiDaySchedule,
      tastingRequest,
      city,
      venueName,
      venueType,
      guestCount,
      totalGuestCount,
      mealTypes,
      foodPreference,
      cuisines,
      selectedPackage,
      liveCounters,
      specialFoodRequirements,
      dietaryRequirements,
      budgetPerPlate,
      totalBudget,
      customQuoteRequired,
      message,
      events,
      userName,
      userEmail,
      userPhone,
    } = req.body;

    if (!cateringId || !isObjectId(cateringId)) {
      return respondError(res, 400, 'Valid Catering ID is required.');
    }

    const catering = await Catering.findById(cateringId);
    if (!catering) return respondError(res, 404, 'Catering service not found.');

    const finalGuestCount = Number(guestCount || totalGuestCount || 100);

    let processedSchedule = [];
    if (Array.isArray(eventSchedule) && eventSchedule.length > 0) {
      processedSchedule = eventSchedule.map((item) => ({
        eventType: item.eventType || eventType || 'Wedding',
        eventDate: new Date(item.eventDate || eventDate),
        startTime: item.startTime || '',
        endTime: item.endTime || '',
        guestCount: Number(item.guestCount || finalGuestCount),
        mealTypes: Array.isArray(item.mealTypes) ? item.mealTypes : Array.isArray(mealTypes) ? mealTypes : [],
        foodPreference: item.foodPreference || foodPreference || '',
        cuisines: Array.isArray(item.cuisines) ? item.cuisines : Array.isArray(cuisines) ? cuisines : [],
        selectedPackage: item.selectedPackage || selectedPackage || '',
        liveCounters: Array.isArray(item.liveCounters) ? item.liveCounters : Array.isArray(liveCounters) ? liveCounters : [],
        notes: item.notes || '',
      }));
    } else if (Array.isArray(multiDaySchedule) && multiDaySchedule.length > 0) {
      processedSchedule = multiDaySchedule.map((day, idx) => {
        const mTypes = [];
        if (day.meals?.breakfast?.enabled) mTypes.push('Breakfast');
        if (day.meals?.lunch?.enabled) mTypes.push('Lunch');
        if (day.meals?.dinner?.enabled) mTypes.push('Dinner');
        return {
          eventType: `Day ${day.dayNumber || idx + 1} (${day.generalTimingSlot || 'Full Day'})`,
          eventDate: day.date ? new Date(day.date) : new Date(Date.now() + idx * 86400000),
          guestCount: Number(day.guestCount || finalGuestCount),
          mealTypes: mTypes.length ? mTypes : ['Lunch'],
          foodPreference: foodPreference || catering.dietaryType || 'Veg',
          cuisines: Array.isArray(cuisines) ? cuisines : catering.cuisines || [],
          notes: day.notes || '',
        };
      });
    } else {
      processedSchedule = [
        {
          eventType: eventType || 'Wedding',
          eventDate: eventDate ? new Date(eventDate) : new Date(),
          guestCount: finalGuestCount,
          mealTypes: Array.isArray(mealTypes) ? mealTypes : [],
          foodPreference: foodPreference || '',
          cuisines: Array.isArray(cuisines) ? cuisines : [],
          selectedPackage: selectedPackage || '',
          liveCounters: Array.isArray(liveCounters) ? liveCounters : [],
          notes: message || '',
        },
      ];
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
      return respondError(res, 401, 'Please log in to send a catering enquiry.');
    }

    const primaryEvent = processedSchedule[0];

    // Process tasting request if user requested one
    let parsedTasting = { status: 'none', requested: false };
    let initialStatus = 'pending';
    let tastingDateVal = undefined;
    let tastingStatusVal = undefined;

    if (tastingRequest && (tastingRequest.requested || tastingRequest.preferredDate)) {
      parsedTasting = {
        requested: true,
        preferredDate: tastingRequest.preferredDate ? new Date(tastingRequest.preferredDate) : undefined,
        preferredTime: tastingRequest.preferredTime || '',
        visitorCount: Number(tastingRequest.visitorCount || 2),
        message: tastingRequest.message || '',
        status: 'requested',
      };
      initialStatus = 'tasting_requested';
      tastingDateVal = parsedTasting.preferredDate;
      tastingStatusVal = 'pending';
    }

    const inquiry = await CateringInquiry.create({
      user: req.user.id,
      vendor: catering.vendor,
      venue: venueId || undefined,
      catering: cateringId,
      eventType: primaryEvent.eventType,
      eventDate: primaryEvent.eventDate,
      generalTimingSlot: generalTimingSlot || 'Full Day',
      eventSchedule: processedSchedule,
      multiDaySchedule: Array.isArray(multiDaySchedule) ? multiDaySchedule : [],
      tastingRequest: parsedTasting,
      city: city || '',
      venueName: venueName || '',
      venueType: venueType || '',
      guestCount: primaryEvent.guestCount,
      totalGuestCount: primaryEvent.guestCount,
      mealTypes: primaryEvent.mealTypes,
      foodPreference: primaryEvent.foodPreference,
      cuisines: primaryEvent.cuisines,
      selectedPackage: primaryEvent.selectedPackage,
      liveCounters: primaryEvent.liveCounters,
      specialFoodRequirements: specialFoodRequirements || '',
      dietaryRequirements: dietaryRequirements || '',
      budgetPerPlate: budgetPerPlate ? Number(budgetPerPlate) : undefined,
      totalBudget: totalBudget ? Number(totalBudget) : undefined,
      customQuoteRequired: Boolean(customQuoteRequired),
      message: message || '',
      events: events || [],
      userName: derivedName,
      userEmail: derivedEmail,
      userPhone: derivedPhone,
      status: initialStatus,
      tastingDate: tastingDateVal,
      tastingStatus: tastingStatusVal,
    });

    await Notification.create({
      recipient: catering.vendor,
      recipientRole: 'vendor',
      message: `New catering enquiry received from ${derivedName} for ${catering.companyName} (${processedSchedule.length} event${processedSchedule.length > 1 ? 's' : ''}${parsedTasting.requested ? ' with Food Tasting Request' : ''}).`,
    });

    return res.status(201).json({ success: true, message: 'Catering enquiry submitted successfully.', data: inquiry });
  } catch (error) {
    return next(error);
  }
};

const createTestEnquiry = async (req, res, next) => {
  try {
    const { cateringId } = req.body;
    if (!cateringId || !isObjectId(cateringId)) return respondError(res, 400, 'Valid Catering ID is required.');

    const catering = await Catering.findOne({ _id: cateringId, vendor: req.user.id });
    if (!catering) return respondError(res, 404, 'Catering service not found.');

    const dbUser = (await User.findById(req.user.id).lean()) || (await Vendor.findById(req.user.id).lean());

    const testInquiry = await CateringInquiry.create({
      user: req.user.id,
      vendor: catering.vendor,
      catering: catering._id,
      eventType: 'Test Food Tasting & Multi-Date Enquiry',
      eventDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      eventSchedule: [
        {
          eventType: 'Sangeet Night',
          eventDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          guestCount: 200,
          mealTypes: ['Dinner'],
          foodPreference: catering.dietaryType || 'Veg',
          cuisines: ['Gujarati', 'Punjabi'],
          notes: 'High energy live counters',
        },
        {
          eventType: 'Wedding Lunch',
          eventDate: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000),
          guestCount: 400,
          mealTypes: ['Lunch'],
          foodPreference: catering.dietaryType || 'Veg',
          cuisines: ['Traditional Thali'],
          notes: 'Sit-down traditional service',
        },
      ],
      city: catering.city || 'Surat',
      venueName: 'Test Tasting Venue',
      guestCount: 400,
      totalGuestCount: 400,
      mealTypes: ['Lunch', 'Dinner'],
      foodPreference: catering.dietaryType || 'Veg',
      cuisines: catering.cuisines || ['Gujarati', 'Punjabi'],
      selectedPackage: 'Premium Multi-Day Package Test',
      liveCounters: ['Dosa Counter', 'Chaat Counter'],
      budgetPerPlate: catering.pricePerPlate || 500,
      totalBudget: (catering.pricePerPlate || 500) * 400,
      message: 'This is a test food tasting enquiry generated for development testing.',
      userName: dbUser?.name || 'Test User',
      userEmail: dbUser?.email || 'test@example.com',
      userPhone: dbUser?.phone || '9999999999',
      isTest: true,
      status: 'pending',
    });

    await Notification.create({
      recipient: req.user.id,
      recipientRole: req.user.role,
      message: `[TEST] Test Food Enquiry created for ${catering.companyName}.`,
    });

    return res.status(201).json({
      success: true,
      message: 'Test food enquiry created successfully.',
      data: testInquiry,
    });
  } catch (error) {
    return next(error);
  }
};

const getVendorInquiries = async (req, res, next) => {
  try {
    const inquiries = await CateringInquiry.find({ vendor: req.user.id })
      .populate('user', 'name email phone')
      .populate('venue', 'venueName')
      .populate('catering', 'companyName pricePerPlate coverImage')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ success: true, data: inquiries });
  } catch (error) {
    return next(error);
  }
};

const getUserInquiries = async (req, res, next) => {
  try {
    const inquiries = await CateringInquiry.find({ user: req.user.id })
      .populate('vendor', 'businessName name email phone')
      .populate('venue', 'venueName')
      .populate('catering', 'companyName pricePerPlate coverImage')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ success: true, data: inquiries });
  } catch (error) {
    return next(error);
  }
};

const getAdminInquiries = async (req, res, next) => {
  try {
    const inquiries = await CateringInquiry.find()
      .populate('user', 'name email')
      .populate('vendor', 'businessName')
      .populate('catering', 'companyName')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ success: true, data: inquiries });
  } catch (error) {
    return next(error);
  }
};

const respondEnquiry = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid inquiry ID.');
    const { availabilityStatus, estimatedPrice, pricePerPlate, suggestedPackage, vendorMessage } = req.body;

    const inquiry = await CateringInquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('catering', 'companyName');
    if (!inquiry) return respondError(res, 404, 'Catering enquiry not found.');

    inquiry.response = {
      availabilityStatus: availabilityStatus || 'available',
      estimatedPrice: estimatedPrice ? Number(estimatedPrice) : 0,
      pricePerPlate: pricePerPlate ? Number(pricePerPlate) : 0,
      suggestedPackage: suggestedPackage || '',
      vendorMessage: vendorMessage || '',
      respondedAt: new Date(),
    };
    inquiry.status = 'responded';
    await inquiry.save();

    await Notification.create({
      recipient: inquiry.user,
      recipientRole: 'user',
      message: `${inquiry.catering?.companyName || 'Caterer'} responded to your catering enquiry.`,
    });

    return res.json({ success: true, message: 'Catering response sent successfully.', data: inquiry });
  } catch (error) {
    return next(error);
  }
};

const sendQuotation = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid inquiry ID.');
    const {
      basePackagePrice,
      eventsBreakdown,
      mealCategoryPrices,
      finalizedGuestCount,
      customCharges,
      customChargeDetails,
      tax,
      discount,
      advancePercentage,
      validUntil,
      paymentTerms,
      vendorNotes,
      termsAndConditions,
      vendorMessage,
    } = req.body;

    const inquiry = await CateringInquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('catering', 'companyName');
    if (!inquiry) return respondError(res, 404, 'Catering enquiry not found.');

    let effectiveBase = Number(basePackagePrice || 0);
    if (mealCategoryPrices && typeof mealCategoryPrices === 'object') {
      if (Array.isArray(mealCategoryPrices) && mealCategoryPrices.length > 0) {
        const categorySum = mealCategoryPrices.reduce((sum, item) => sum + Number(item.total || (Number(item.pricePerPlate || 0) * Number(item.guestCount || finalizedGuestCount || 100))), 0);
        if (categorySum > 0) effectiveBase = categorySum;
      } else if (!Array.isArray(mealCategoryPrices)) {
        const perPlateTotal = Object.values(mealCategoryPrices).reduce((sum, val) => sum + Number(val || 0), 0);
        const count = Number(finalizedGuestCount || inquiry.guestCount || 100);
        if (perPlateTotal > 0) effectiveBase = perPlateTotal * count;
      }
    }

    const calculated = calculateQuotation({
      baseVenuePrice: effectiveBase,
      eventsBreakdown,
      additionalServiceCharges: customCharges || 0,
      tax,
      discount,
      advancePercentage,
    });

    inquiry.quotation = {
      basePackagePrice: calculated.baseVenuePrice,
      eventsBreakdown: calculated.eventsBreakdown,
      perEventTotal: calculated.perEventTotal,
      mealCategoryPrices: mealCategoryPrices || {},
      finalizedGuestCount: finalizedGuestCount ? Number(finalizedGuestCount) : inquiry.guestCount,
      customCharges: calculated.additionalServiceCharges,
      customChargeDetails: customChargeDetails || '',
      tax: calculated.tax,
      subtotal: calculated.subtotal,
      discount: calculated.discount,
      estimatedTotal: calculated.totalEstimatedAmount,
      advancePercentage: calculated.advancePercentage,
      advanceAmount: calculated.advanceAmount,
      remainingAmount: calculated.remainingAmount,
      validUntil: validUntil ? new Date(validUntil) : undefined,
      paymentTerms: paymentTerms || '30% Advance on confirmation',
      vendorNotes: vendorNotes || vendorMessage || '',
      termsAndConditions: termsAndConditions || '',
      vendorMessage: vendorMessage || '',
      quotationStatus: 'sent',
      sentAt: new Date(),
    };
    inquiry.status = 'quotation_sent';
    await inquiry.save();

    await Notification.create({
      recipient: inquiry.user,
      recipientRole: 'user',
      message: `${inquiry.catering?.companyName || 'Caterer'} sent a formal quotation (Total: ₹${calculated.totalEstimatedAmount.toLocaleString('en-IN')}).`,
    });

    return res.json({ success: true, message: 'Catering quotation sent successfully.', data: inquiry });
  } catch (error) {
    return next(error);
  }
};

const vendorTastingAction = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid inquiry ID.');
    const { action, rescheduleDate, rescheduleTime, rescheduleNote } = req.body;

    const inquiry = await CateringInquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('catering', 'companyName');
    if (!inquiry) return respondError(res, 404, 'Catering enquiry not found.');

    if (!inquiry.tastingRequest) {
      inquiry.tastingRequest = { requested: true, status: 'requested' };
    }

    if (action === 'accept') {
      inquiry.tastingRequest.status = 'accepted';
      inquiry.tastingStatus = 'confirmed';
      inquiry.status = 'tasting_scheduled';
      if (inquiry.tastingRequest.preferredDate) {
        inquiry.tastingDate = inquiry.tastingRequest.preferredDate;
      }
      await inquiry.save();

      await Notification.create({
        recipient: inquiry.user,
        recipientRole: 'user',
        message: `${inquiry.catering?.companyName || 'Caterer'} accepted your food tasting request!`,
      });

      return res.json({ success: true, message: 'Food tasting request accepted.', data: inquiry });
    } else if (action === 'reschedule') {
      if (!rescheduleDate) return respondError(res, 400, 'Please provide a reschedule date.');
      inquiry.tastingRequest.status = 'rescheduled';
      inquiry.tastingRequest.rescheduleDate = new Date(rescheduleDate);
      inquiry.tastingRequest.rescheduleTime = rescheduleTime || '';
      inquiry.tastingRequest.rescheduleNote = rescheduleNote || '';
      inquiry.tastingDate = new Date(rescheduleDate);
      inquiry.tastingStatus = 'rescheduled';
      await inquiry.save();

      await Notification.create({
        recipient: inquiry.user,
        recipientRole: 'user',
        message: `${inquiry.catering?.companyName || 'Caterer'} proposed rescheduling your food tasting session to ${new Date(rescheduleDate).toLocaleDateString()} ${rescheduleTime || ''}.`,
      });

      return res.json({ success: true, message: 'Reschedule request sent to customer.', data: inquiry });
    } else if (action === 'reject') {
      inquiry.tastingRequest.status = 'rejected';
      inquiry.tastingStatus = 'rejected';
      await inquiry.save();

      await Notification.create({
        recipient: inquiry.user,
        recipientRole: 'user',
        message: `${inquiry.catering?.companyName || 'Caterer'} cannot accommodate the requested tasting date.`,
      });

      return res.json({ success: true, message: 'Tasting request declined.', data: inquiry });
    }

    return respondError(res, 400, 'Invalid tasting action.');
  } catch (error) {
    return next(error);
  }
};

const userTastingAction = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid inquiry ID.');
    const { action } = req.body;

    const inquiry = await CateringInquiry.findOne({ _id: req.params.id, user: req.user.id }).populate('catering', 'companyName');
    if (!inquiry) return respondError(res, 404, 'Catering enquiry not found.');

    if (action === 'accept' && inquiry.tastingRequest?.rescheduleDate) {
      inquiry.tastingRequest.preferredDate = inquiry.tastingRequest.rescheduleDate;
      inquiry.tastingRequest.preferredTime = inquiry.tastingRequest.rescheduleTime;
      inquiry.tastingDate = inquiry.tastingRequest.rescheduleDate;
      inquiry.tastingRequest.status = 'accepted';
      inquiry.tastingStatus = 'confirmed';
      inquiry.status = 'tasting_scheduled';
      await inquiry.save();

      await Notification.create({
        recipient: inquiry.vendor,
        recipientRole: 'vendor',
        message: `Customer accepted the rescheduled food tasting on ${new Date(inquiry.tastingDate).toLocaleDateString()} ${inquiry.tastingRequest.preferredTime || ''}.`,
      });

      return res.json({ success: true, message: 'Rescheduled tasting accepted and confirmed.', data: inquiry });
    } else if (action === 'reject') {
      inquiry.tastingRequest.status = 'rejected';
      inquiry.tastingStatus = 'rejected';
      await inquiry.save();

      return res.json({ success: true, message: 'Rescheduled tasting declined.', data: inquiry });
    }

    return respondError(res, 400, 'Invalid user tasting action.');
  } catch (error) {
    return next(error);
  }
};

const markTastingOk = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid inquiry ID.');
    const userId = req.user.id;
    const isVendor = req.user.role === 'vendor';

    const filter = isVendor
      ? { _id: req.params.id, vendor: userId }
      : { _id: req.params.id, user: userId };

    const inquiry = await CateringInquiry.findOne(filter).populate('catering', 'companyName');
    if (!inquiry) return respondError(res, 404, 'Catering enquiry not found.');

    if (!inquiry.tastingRequest) {
      inquiry.tastingRequest = { requested: true, status: 'accepted' };
    }

    if (isVendor) {
      inquiry.tastingRequest.vendorTastingOk = true;
    } else {
      inquiry.tastingRequest.userTastingOk = true;
    }

    if (inquiry.tastingRequest.vendorTastingOk && inquiry.tastingRequest.userTastingOk) {
      inquiry.tastingRequest.status = 'tasting_ok';
      inquiry.tastingStatus = 'tasting_ok';
      inquiry.tastingRequest.tastingOkAt = new Date();
      inquiry.status = 'tasting_ok';
    } else {
      inquiry.tastingStatus = 'tasting_ok';
      if (inquiry.status === 'tasting_scheduled' || inquiry.status === 'pending') {
        inquiry.status = 'tasting_ok';
      }
    }

    await inquiry.save();

    const recipient = isVendor ? inquiry.user : inquiry.vendor;
    const recipientRole = isVendor ? 'user' : 'vendor';
    const senderTitle = isVendor ? (inquiry.catering?.companyName || 'Caterer') : 'Customer';

    await Notification.create({
      recipient,
      recipientRole,
      message: `${senderTitle} confirmed "Testing OK" for the catering session!`,
    });

    return res.json({
      success: true,
      message: 'Testing OK status confirmed.',
      data: inquiry,
      bothOk: inquiry.tastingRequest.vendorTastingOk && inquiry.tastingRequest.userTastingOk,
    });
  } catch (error) {
    return next(error);
  }
};

const requestVendorCateringTasting = async (req, res, next) => {
  req.body.action = 'reschedule';
  req.body.rescheduleDate = req.body.tastingDate;
  return vendorTastingAction(req, res, next);
};

const confirmUserCateringTasting = async (req, res, next) => {
  req.body.action = 'accept';
  return userTastingAction(req, res, next);
};

const updateInquiryStatus = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid inquiry ID.');
    const { status, reason, action, revisionNotes } = req.body;

    const inquiry = await CateringInquiry.findOne({ _id: req.params.id, user: req.user.id }).populate('catering', 'companyName');
    if (!inquiry) return respondError(res, 404, 'Inquiry not found.');

    const targetStatus = status || (action === 'accept' ? 'accepted' : action === 'request_revision' ? 'revision_requested' : action === 'reject' ? 'rejected' : 'pending');

    inquiry.status = targetStatus;
    if (inquiry.quotation) {
      inquiry.quotation.quotationStatus = targetStatus;
      inquiry.quotation.respondedAt = new Date();
      if (action === 'request_revision') inquiry.quotation.userRevisionNotes = revisionNotes || '';
    }

    if (targetStatus === 'cancelled') {
      inquiry.cancelledBy = 'user';
      inquiry.cancellationReason = reason;
      inquiry.cancelledAt = new Date();
    }

    await inquiry.save();

    await Notification.create({
      recipient: inquiry.vendor,
      recipientRole: 'vendor',
      message: `User updated status to ${targetStatus.replace('_', ' ')} for ${inquiry.catering?.companyName || 'Catering'} enquiry.`,
    });

    return res.json({ success: true, message: `Inquiry ${targetStatus} successfully.`, data: inquiry });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createInquiry,
  createTestEnquiry,
  getVendorInquiries,
  getUserInquiries,
  getAdminInquiries,
  respondEnquiry,
  sendQuotation,
  vendorTastingAction,
  userTastingAction,
  markTastingOk,
  requestVendorCateringTasting,
  confirmUserCateringTasting,
  updateInquiryStatus,
};
