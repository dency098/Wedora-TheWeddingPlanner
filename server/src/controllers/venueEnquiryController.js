const mongoose = require('mongoose');
const Venue = require('../models/Venue');
const VenueEnquiry = require('../models/VenueEnquiry');
const VenueBooking = require('../models/VenueBooking');
const Notification = require('../models/Notification');
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const { calculateQuotation } = require('../utils/quotationCalculator');
const {
  notifyEnquiryEvent,
  buildQuotationFinancials,
  formatDate: formatEmailDate,
} = require('../utils/notificationEmailService');

const respondError = (res, status, message) => res.status(status).json({ success: false, message });
const isObjectId = (value) => mongoose.isValidObjectId(value);
const normalizeDateOnly = (dateValue) => {
  const date = dateValue instanceof Date ? new Date(dateValue) : new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};
const toIsoDate = (dateValue) => {
  const normalized = normalizeDateOnly(dateValue);
  return normalized ? normalized.toISOString().slice(0, 10) : '';
};
const parseTimeMinutes = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^\d{1,2}:\d{2}$/.test(trimmed)) return null;
  const [hours, minutes] = trimmed.split(':').map(Number);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
};
const parseDateOnly = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : parsed;
};
const isValidMoney = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0;
};
const isValidTime = (value) => parseTimeMinutes(value) !== null;
const isFutureVisit = (date, time) => {
  if (!date || !isValidTime(time)) return false;
  const visit = new Date(`${date}T${time}:00`);
  return visit > new Date();
};

const createEnquiry = async (req, res, next) => {
  try {
    const {
      venueId,
      venue: venueBody,
      eventType,
      eventDate,
      eventSchedule,
      city,
      guestCount,
      venueName,
      preferredVenueType,
      budget,
      cateringRequired,
      decorationRequired,
      djRequired,
      roomsNeeded,
      numberOfRooms,
      message,
      userName,
      userEmail,
      userPhone,
      whatsappNumber,
      timeSlot,
      visitRequest,
    } = req.body;

    const targetVenueId = venueId || venueBody;
    if (!targetVenueId || !isObjectId(targetVenueId)) return respondError(res, 400, 'Valid venue is required.');

    const venueObj = await Venue.findOne({ _id: targetVenueId });
    if (!venueObj) return respondError(res, 404, 'Venue not found or not currently available.');
    if (venueObj.approvalStatus !== 'approved' || !venueObj.isActive) {
      return respondError(res, 409, 'This venue is not currently accepting enquiries.');
    }

    let processedSchedule = [];
    if (Array.isArray(eventSchedule) && eventSchedule.length > 0) {
      processedSchedule = eventSchedule.map((item, index) => {
        const rawDate = item?.eventDate || eventDate;
        const parsedDate = rawDate ? new Date(rawDate) : null;
        const guestValue = Number(item?.guestCount ?? guestCount ?? 100);
        const startMinutes = parseTimeMinutes(item?.startTime || '');
        const endMinutes = parseTimeMinutes(item?.endTime || '');
        return {
          dayNumber: index + 1,
          eventType: item?.eventType || eventType || 'Wedding',
          eventDate: parsedDate,
          timeSlot: item?.timeSlot || timeSlot || 'Full Day',
          startTime: item?.startTime || '',
          endTime: item?.endTime || '',
          guestCount: guestValue,
          city: item?.city || city || venueObj.city || '',
          venueName: item?.venueName || venueName || venueObj.venueName,
          requirements: item?.requirements || '',
          notes: item?.notes || '',
          _index: index,
          _startMinutes: startMinutes,
          _endMinutes: endMinutes,
        };
      });
    } else {
      if (!eventType || !eventDate || !city || !guestCount) {
        return respondError(res, 400, 'Event type, event date, city, and guest count are required.');
      }
      processedSchedule = [{
        dayNumber: 1,
        eventType,
        eventDate: new Date(eventDate),
        timeSlot: timeSlot || 'Full Day',
        startTime: '',
        endTime: '',
        guestCount: Number(guestCount),
        city,
        venueName: venueName || venueObj.venueName,
        requirements: '',
        notes: message || '',
        _index: 0,
        _startMinutes: null,
        _endMinutes: null,
      }];
    }

    if (processedSchedule.length === 0) {
      return respondError(res, 400, 'At least one event is required for a venue enquiry.');
    }

    const seenEvents = new Map();
    const today = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()));

    for (const eventItem of processedSchedule) {
      if (!eventItem.eventType || !String(eventItem.eventType).trim()) {
        return respondError(res, 400, `Event type is required for every event.`);
      }
      if (!eventItem.eventDate || Number.isNaN(eventItem.eventDate.getTime())) {
        return respondError(res, 400, 'Please select a date for every event.');
      }
      const eventDateValue = normalizeDateOnly(eventItem.eventDate);
      if (!eventDateValue) {
        return respondError(res, 400, 'Please select a valid date for every event.');
      }
      if (eventDateValue < today) {
        return respondError(res, 400, `${toIsoDate(eventDateValue)} is in the past. Please select a future date.`);
      }
      if (!Number.isInteger(eventItem.guestCount) || eventItem.guestCount < 1) {
        return respondError(res, 400, `Guest count for ${eventItem.eventType} must be a positive integer.`);
      }
      const maxAllowedGuests = Math.min(venueObj.maximumGuests || Number.MAX_SAFE_INTEGER, venueObj.seatingCapacity || Number.MAX_SAFE_INTEGER);
      if (eventItem.guestCount > maxAllowedGuests) {
        return respondError(res, 400, `Guest count exceeds this venue's maximum capacity.`);
      }
      if (eventItem._startMinutes !== null && eventItem._endMinutes !== null && eventItem._startMinutes >= eventItem._endMinutes) {
        return respondError(res, 400, `End time must be after the start time for ${eventItem.eventType}.`);
      }

      const eventSignature = `${eventItem.eventType.trim()}|${toIsoDate(eventDateValue)}|${eventItem.startTime || ''}|${eventItem.endTime || ''}`;
      if (seenEvents.has(eventSignature)) {
        return respondError(res, 400, `Duplicate event entry detected for ${eventItem.eventType} on ${toIsoDate(eventDateValue)}. Please edit or remove the duplicate.`);
      }
      seenEvents.set(eventSignature, true);

      const isBlocked = (venueObj.blockedDates || []).some((blockedDate) => {
        const normalizedBlocked = normalizeDateOnly(blockedDate);
        return normalizedBlocked && normalizedBlocked.getTime() === eventDateValue.getTime();
      });
      if (isBlocked) {
        return respondError(res, 400, `${toIsoDate(eventDateValue)} is unavailable. Please select another date.`);
      }

      const hasAcceptedBooking = await VenueBooking.exists({
        venue: venueObj._id,
        eventDate: {
          $gte: new Date(Date.UTC(eventDateValue.getUTCFullYear(), eventDateValue.getUTCMonth(), eventDateValue.getUTCDate())),
          $lt: new Date(Date.UTC(eventDateValue.getUTCFullYear(), eventDateValue.getUTCMonth(), eventDateValue.getUTCDate() + 1)),
        },
        status: { $in: ['accepted', 'confirmed'] },
      });
      if (hasAcceptedBooking) {
        return respondError(res, 400, `${toIsoDate(eventDateValue)} is unavailable. Please select another date.`);
      }
    }

    const primaryEvent = processedSchedule[0];

    // Derive user details
    let derivedName = userName;
    let derivedEmail = userEmail;
    let derivedPhone = userPhone || '';
    let derivedWhatsapp = whatsappNumber || '';

    if (req.user?.id) {
      const dbUser = (await User.findById(req.user.id).lean()) || (await Vendor.findById(req.user.id).lean());
      if (dbUser) {
        derivedName = dbUser.name || dbUser.businessName || derivedName;
        derivedEmail = dbUser.email || derivedEmail;
        derivedPhone = dbUser.phone || derivedPhone;
        derivedWhatsapp = dbUser.whatsappNumber || dbUser.phone || derivedWhatsapp;
      }
    }

    if (!derivedName || !derivedEmail) {
      return respondError(res, 401, 'Please log in to send a venue enquiry.');
    }

    const roomsCount = roomsNeeded !== undefined ? Number(roomsNeeded) : (numberOfRooms ? Number(numberOfRooms) : 0);

    let initialVisit;
    if (visitRequest && visitRequest.requested) {
      const rawVisitDate = typeof visitRequest.preferredDate === 'string' ? visitRequest.preferredDate.slice(0, 10) : '';
      const parsedVisitDate = parseDateOnly(rawVisitDate);
      const visitTime = String(visitRequest.preferredTime || '').trim();
      const visitors = Number(visitRequest.visitorCount || 2);
      if (!parsedVisitDate || !isFutureVisit(rawVisitDate, visitTime)) {
        return respondError(res, 400, 'Please choose a valid future Venue Visit date and time.');
      }
      if (!Number.isInteger(visitors) || visitors < 1) {
        return respondError(res, 400, 'Visit visitor count must be a positive whole number.');
      }
      initialVisit = {
        requested: true,
        preferredDate: parsedVisitDate,
        preferredTime: visitTime,
        visitorCount: visitors,
        message: typeof visitRequest.message === 'string' ? visitRequest.message.trim() : '',
        quotationRevision: 1,
        status: 'requested',
        requestedAt: new Date(),
      };
    }

    const enquiry = await VenueEnquiry.create({
      user: req.user.id,
      vendor: venueObj.vendor,
      venue: venueObj._id,
      eventType: primaryEvent.eventType,
      eventDate: primaryEvent.eventDate,
      timeSlot: primaryEvent.timeSlot || timeSlot || 'Full Day',
      eventSchedule: processedSchedule.map(({ _index, _startMinutes, _endMinutes, ...cleanItem }) => cleanItem),
      city: primaryEvent.city || city || venueObj.city,
      guestCount: primaryEvent.guestCount,
      venueName: venueName || venueObj.venueName,
      preferredVenueType: preferredVenueType || venueObj.venueType,
      budget: budget || '',
      cateringRequired: Boolean(cateringRequired),
      decorationRequired: Boolean(decorationRequired),
      djRequired: Boolean(djRequired),
      numberOfRooms: roomsCount,
      roomsNeeded: roomsCount,
      message: message || '',
      userName: derivedName,
      userEmail: derivedEmail,
      userPhone: derivedPhone,
      whatsappNumber: derivedWhatsapp || derivedPhone,
      ...(initialVisit ? { visit: initialVisit } : {}),
      status: initialVisit ? 'visit_requested' : 'pending',
    });

    // Notify vendor
    await Notification.create({
      recipient: venueObj.vendor,
      recipientRole: 'vendor',
      relatedServiceType: 'venue',
      relatedEnquiryId: enquiry._id,
      message: `New venue enquiry received from ${derivedName} for ${venueObj.venueName} (${processedSchedule.length} function${processedSchedule.length > 1 ? 's' : ''})${initialVisit ? ` with a Venue Visit request on ${toIsoDate(initialVisit.preferredDate)} at ${initialVisit.preferredTime}` : ''}.`,
    });

    await notifyEnquiryEvent({
      serviceType: 'venue',
      record: enquiry,
      serviceName: venueObj.venueName,
      serviceLocation: [venueObj.area, venueObj.city, venueObj.state].filter(Boolean).join(', '),
      eventType: initialVisit ? 'venue_enquiry_with_visit' : 'venue_enquiry_created',
      category: initialVisit ? 'Venue Enquiry & Visit Request' : 'Venue Enquiry',
      title: initialVisit ? 'New Venue Enquiry & Visit Request Received' : 'New Venue Enquiry Received',
      customerMessage: `Your venue enquiry for ${venueObj.venueName} has been submitted${initialVisit ? ` along with a visit request for ${formatEmailDate(initialVisit.preferredDate)} at ${initialVisit.preferredTime}` : ''}.`,
      vendorMessage: `You received a new venue enquiry from ${derivedName} for ${venueObj.venueName} (${processedSchedule.length} function${processedSchedule.length > 1 ? 's' : ''}).`,
      adminMessage: `New venue enquiry submitted by ${derivedName} for ${venueObj.venueName}.`,
      statusLabel: initialVisit ? 'Visit Requested' : 'Enquiry Pending',
      extraDetails: initialVisit
        ? [
            { label: 'Requested Visit Date', value: formatEmailDate(initialVisit.preferredDate) },
            { label: 'Requested Visit Time', value: initialVisit.preferredTime },
          ]
        : [],
      noteTitle: message ? 'Customer Enquiry Message' : '',
      noteText: message,
      includeCustomer: true,
      includeVendor: true,
      includeAdmin: true,
      dedupPrefix: `venue_enquiry_created:${enquiry._id}`,
    });

    return res.status(201).json({
      success: true,
      message: 'Your venue requirement enquiry has been sent successfully.',
      data: enquiry,
    });
  } catch (error) {
    return next(error);
  }
};

const createTestEnquiry = async (req, res, next) => {
  try {
    const { venueId } = req.body;
    let venueObj;
    if (venueId && isObjectId(venueId)) {
      venueObj = await Venue.findOne({ _id: venueId, vendor: req.user.id });
    }
    if (!venueObj) {
      venueObj = await Venue.findOne({ vendor: req.user.id });
    }
    if (!venueObj) return respondError(res, 404, 'No venue listing found for your account. Please create a venue first.');

    const dbUser = (await User.findById(req.user.id).lean()) || (await Vendor.findById(req.user.id).lean());

    const date1 = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    const date2 = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);

    const testSchedule = [
      {
        eventType: 'Sangeet & Mehendi',
        eventDate: date1,
        guestCount: 200,
        city: venueObj.city || 'Surat',
        venueName: venueObj.venueName,
        requirements: 'Evening Sangeet Stage & Catering',
        notes: 'Test Sangeet function',
      },
      {
        eventType: 'Wedding Ceremony',
        eventDate: date2,
        guestCount: 400,
        city: venueObj.city || 'Surat',
        venueName: venueObj.venueName,
        requirements: 'Morning Wedding Mandap & Lunch Buffet',
        notes: 'Test Main Wedding Ceremony',
      },
    ];

    const testEnquiry = await VenueEnquiry.create({
      user: req.user.id,
      vendor: venueObj.vendor,
      venue: venueObj._id,
      eventType: 'Multi-Day Wedding',
      eventDate: date1,
      eventSchedule: testSchedule,
      city: venueObj.city || 'Surat',
      guestCount: 400,
      venueName: venueObj.venueName,
      preferredVenueType: venueObj.venueType,
      budget: '₹2,50,000 – ₹5,00,000',
      cateringRequired: true,
      decorationRequired: true,
      djRequired: true,
      numberOfRooms: 10,
      message: 'This is a test multi-date wedding enquiry.',
      userName: dbUser?.name || dbUser?.businessName || 'Test Customer',
      userEmail: dbUser?.email || 'testcustomer@example.com',
      userPhone: dbUser?.phone || '9876543210',
      isTest: true,
      status: 'pending',
    });

    return res.status(201).json({ success: true, message: 'Test venue enquiry created.', data: testEnquiry });
  } catch (error) {
    return next(error);
  }
};

const mapVenueItem = (item) => {
  const isBooking = Boolean(item.isBookingRecord);
  
  let schedule = Array.isArray(item.eventSchedule) ? item.eventSchedule : [];
  if (!schedule || schedule.length === 0) {
    schedule = [
      {
        eventType: item.eventType || 'Wedding',
        eventDate: item.eventDate,
        startTime: item.startTime || '',
        endTime: item.endTime || '',
        guestCount: item.guestCount || 0,
        city: item.city || item.venue?.city || '',
        venueName: item.venueName || item.venue?.venueName || '',
        requirements: item.requirements || '',
        notes: item.message || '',
      },
    ];
  } else {
    schedule = schedule.map((entry) => ({
      ...entry,
      startTime: entry.startTime || '',
      endTime: entry.endTime || '',
      requirements: entry.requirements || '',
      notes: entry.notes || '',
    }));
  }

  return {
    _id: item._id,
    isBookingRecord: isBooking,
    user: item.user,
    vendor: item.vendor,
    venue: item.venue,
    venueName: item.venueName || item.venue?.venueName || 'Venue Listing',
    city: item.city || item.venue?.city || '',
    eventType: item.eventType || 'Wedding',
    eventDate: item.eventDate,
    eventSchedule: schedule,
    guestCount: item.guestCount || 0,
    budget: item.budget || (item.estimatedPrice ? `₹${item.estimatedPrice}` : ''),
    numberOfRooms: item.numberOfRooms || 0,
    cateringRequired: Boolean(item.cateringRequired),
    decorationRequired: Boolean(item.decorationRequired),
    djRequired: Boolean(item.djRequired),
    message: item.message || '',
    userName: item.userName || item.user?.name || (item.user?.firstName ? `${item.user.firstName || ''} ${item.user.lastName || ''}`.trim() : 'Customer'),
    userEmail: item.userEmail || item.user?.email || '',
    userPhone: item.userPhone || item.user?.phone || item.user?.phoneNumber || '',
    status: item.status,
    quotation: item.quotation || (item.response?.estimatedPrice ? {
      baseVenuePrice: item.response.estimatedPrice,
      totalEstimatedAmount: item.response.estimatedPrice,
      advanceAmount: Math.round(item.response.estimatedPrice * 0.3),
      remainingAmount: Math.round(item.response.estimatedPrice * 0.7),
      advancePercentage: 30,
      vendorNotes: item.response.vendorMessage || '',
      quotationStatus: item.status === 'responded' || item.status === 'quotation_sent' ? 'sent' : item.status,
      sentAt: item.response.respondedAt || item.updatedAt,
    } : undefined),
    response: item.response,
    visit: item.visit,
    advancePaid: Boolean(item.advancePaid),
    advancePaidAmount: Number(item.advancePaidAmount || 0),
    advancePaidAt: item.advancePaidAt || null,
    paymentReference: item.paymentReference || '',
    paymentMethod: item.paymentMethod || '',
    razorpayPaymentId: item.razorpayPaymentId || '',
    isTest: Boolean(item.isTest),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
};

const getVendorEnquiries = async (req, res, next) => {
  try {
    const vendorVenues = await Venue.find({ vendor: req.user.id }).select('_id').lean();
    const venueIds = vendorVenues.map((v) => v._id);

    const [enquiries, legacyBookings] = await Promise.all([
      VenueEnquiry.find({
        $or: [{ vendor: req.user.id }, { venue: { $in: venueIds } }],
      })
        .populate('venue', 'venueName city startingPrice baseRentalAmount gstApplicable coverImage')
        .populate('user', 'name email phone firstName lastName phoneNumber')
        .sort({ createdAt: -1 })
        .lean(),

      VenueBooking.find({
        $and: [
          { $or: [{ vendor: req.user.id }, { venue: { $in: venueIds } }] },
          { $or: [{ serviceType: 'venue' }, { serviceType: { $exists: false } }] },
        ],
      })
        .populate('venue', 'venueName city startingPrice baseRentalAmount gstApplicable coverImage')
        .populate('user', 'name email phone firstName lastName phoneNumber')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const enquiryIdSet = new Set(enquiries.map((e) => e._id.toString()));
    const standaloneBookings = legacyBookings.filter(
      (b) => !b.enquiryId || !enquiryIdSet.has(b.enquiryId.toString())
    );

    const mappedEnquiries = enquiries.map(mapVenueItem);
    const mappedBookings = standaloneBookings.map((b) => mapVenueItem({ ...b, isBookingRecord: true }));

    const mergedMap = new Map();
    [...mappedEnquiries, ...mappedBookings].forEach((item) => {
      mergedMap.set(item._id.toString(), item);
    });

    const combinedList = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    return res.json({ success: true, data: combinedList });
  } catch (error) {
    return next(error);
  }
};

const getUserEnquiries = async (req, res, next) => {
  try {
    const [enquiries, legacyBookings] = await Promise.all([
      VenueEnquiry.find({ user: req.user.id })
        .populate('venue', 'venueName city startingPrice baseRentalAmount gstApplicable coverImage')
        .populate('vendor', 'businessName name email phone')
        .sort({ createdAt: -1 })
        .lean(),

      VenueBooking.find({
        user: req.user.id,
        $or: [{ serviceType: 'venue' }, { serviceType: { $exists: false } }],
      })
        .populate('venue', 'venueName city startingPrice baseRentalAmount gstApplicable coverImage')
        .populate('vendor', 'businessName name email phone')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const enquiryIdSet = new Set(enquiries.map((e) => e._id.toString()));
    const standaloneBookings = legacyBookings.filter(
      (b) => !b.enquiryId || !enquiryIdSet.has(b.enquiryId.toString())
    );

    const mappedEnquiries = enquiries.map(mapVenueItem);
    const mappedBookings = standaloneBookings.map((b) => mapVenueItem({ ...b, isBookingRecord: true }));

    const mergedMap = new Map();
    [...mappedEnquiries, ...mappedBookings].forEach((item) => {
      mergedMap.set(item._id.toString(), item);
    });

    const combinedList = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    return res.json({ success: true, data: combinedList });
  } catch (error) {
    return next(error);
  }
};

const createOrUpdateQuotation = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const body = req.body || {};
    const {
      baseVenuePrice,
      eventsBreakdown,
      additionalServiceCharges = 0,
      additionalCustomizationCharges = 0,
      cateringCharges = 0,
      decorationCharges = 0,
      tax = 0,
      gstPercentage,
      discount = 0,
      discountPercentage = 0,
      advancePercentage = 30,
      validUntil,
      paymentTerms,
      cancellationTerms,
      vendorNotes,
      termsAndConditions,
      revise = false,
      quotationNumber: customQuotationNumber,
      quotationId: customQuotationId,
    } = body;
    const enquiry = await VenueEnquiry.findOne({ _id: req.params.id, vendor: req.user.id })
      .populate('venue', 'venueName');

    if (enquiry) {
      if (enquiry.visit?.requested && !enquiry.visit?.userInterestConfirmed && !enquiry.quotation) {
        return respondError(
          res,
          409,
          'Please confirm the scheduled venue visit and wait for the client to confirm interest after the visit before sending the formal quotation.'
        );
      }
      if (enquiry.quotation && (revise !== true || enquiry.quotation.quotationStatus === 'accepted')) {
        return respondError(res, 409, enquiry.quotation.quotationStatus === 'accepted'
          ? 'An accepted quotation cannot be replaced.'
          : 'A quotation has already been sent. Use the explicit revise action to send an updated quotation.');
      }
      if (!isValidMoney(baseVenuePrice)) return respondError(res, 400, 'Base venue price must be a valid non-negative amount.');
      for (const [field, value] of Object.entries({
        additionalServiceCharges,
        additionalCustomizationCharges,
        cateringCharges,
        decorationCharges,
        tax,
        discount,
      })) {
        if (!isValidMoney(value)) return respondError(res, 400, `${field} must be a valid non-negative amount.`);
      }
      if (!Number.isFinite(Number(advancePercentage)) || Number(advancePercentage) < 0 || Number(advancePercentage) > 100) {
        return respondError(res, 400, 'Advance percentage must be between 0 and 100.');
      }
      const schedule = Array.isArray(enquiry.eventSchedule) && enquiry.eventSchedule.length
        ? enquiry.eventSchedule
        : [{ eventType: enquiry.eventType, eventDate: enquiry.eventDate, guestCount: enquiry.guestCount }];
      if (!Array.isArray(eventsBreakdown) || eventsBreakdown.length !== schedule.length) {
        return respondError(res, 400, 'Provide one price breakdown entry for every event in the enquiry.');
      }
      const checkedBreakdown = [];
      for (let index = 0; index < schedule.length; index += 1) {
        const event = eventsBreakdown[index];
        const scheduled = schedule[index];
        if (!event || !isValidMoney(event.charge)) {
          return respondError(res, 400, `Provide a valid non-negative price for ${scheduled.eventType}.`);
        }
        const breakdownDate = parseDateOnly(typeof event.eventDate === 'string' ? event.eventDate.slice(0, 10) : '');
        const scheduledDate = normalizeDateOnly(scheduled.eventDate);
        if (!breakdownDate || breakdownDate.getTime() !== scheduledDate.getTime()) {
          return respondError(res, 400, `Quotation date does not match the ${scheduled.eventType} event date.`);
        }
        checkedBreakdown.push({
          ...event,
          dayNumber: scheduled.dayNumber || index + 1,
          eventType: scheduled.eventType,
          eventDate: scheduled.eventDate,
          timeSlot: scheduled.timeSlot || event.timeSlot || 'Full Day',
          guestCount: scheduled.guestCount,
        });
      }
      let parsedValidUntil;
      if (validUntil) {
        parsedValidUntil = parseDateOnly(String(validUntil).slice(0, 10));
        if (!parsedValidUntil || parsedValidUntil < normalizeDateOnly(new Date())) {
          return respondError(res, 400, 'Quotation validity must be a valid date that is not in the past.');
        }
      }

      const rawCustomizationCharges = Number(additionalCustomizationCharges || additionalServiceCharges || 0);

      const calculated = calculateQuotation({
        baseVenuePrice,
        eventsBreakdown: checkedBreakdown,
        additionalCustomizationCharges: rawCustomizationCharges,
        additionalServiceCharges: rawCustomizationCharges,
        cateringCharges,
        decorationCharges,
        tax,
        gstPercentage,
        discount,
        discountPercentage,
        advancePercentage,
      });

      if (!enquiry.response?.eventAvailabilities?.length) {
        enquiry.response = {
          availabilityStatus: 'available',
          estimatedPrice: calculated.totalEstimatedAmount || calculated.grandTotalAmount || Number(baseVenuePrice) || 0,
          vendorMessage: vendorNotes || 'Venue and dates confirmed available with formal quotation.',
          eventAvailabilities: checkedBreakdown.map((item, idx) => ({
            eventIndex: idx,
            eventType: item.eventType || 'Event',
            eventDate: item.eventDate,
            status: 'available',
            reason: 'Available and quoted',
          })),
          respondedAt: new Date(),
        };
      }

      const nextRevision = (enquiry.quotation?.revisionNumber || 0) + 1;
      const qNum = customQuotationNumber || customQuotationId || enquiry.quotation?.quotationNumber || `QTN-${enquiry._id.toString().slice(-6).toUpperCase()}-${Date.now().toString().slice(-4)}`;

      enquiry.quotation = {
        ...calculated,
        estimatedTotal: calculated.totalEstimatedAmount || calculated.grandTotalAmount,
        totalEstimatedAmount: calculated.totalEstimatedAmount || calculated.grandTotalAmount,
        grandTotalAmount: calculated.grandTotalAmount || calculated.totalEstimatedAmount,
        quotationNumber: qNum,
        quotationDate: new Date(),
        selectedEventDates: checkedBreakdown,
        validUntil: parsedValidUntil,
        paymentTerms: paymentTerms || '30% Advance on booking confirmation. Balance payable 7 days prior to event.',
        cancellationTerms: cancellationTerms || '100% refund if cancelled 60+ days before event. 50% refund between 30-60 days. Non-refundable within 30 days.',
        vendorNotes: vendorNotes || '',
        termsAndConditions: termsAndConditions || 'Standard rules apply. Sound permits allowed up to designated timings.',
        quotationStatus: 'sent',
        revisionNumber: nextRevision,
        sentAt: new Date(),
      };
      enquiry.status = 'quotation_sent';
      await enquiry.save();

      await Notification.create({
        recipient: enquiry.user,
        recipientRole: 'user',
        message: `Vendor generated quotation ${qNum} for ${enquiry.venue?.venueName || 'Venue'} (Total: ₹${calculated.grandTotalAmount.toLocaleString('en-IN')}).`,
      });

      await notifyEnquiryEvent({
        serviceType: 'venue',
        record: enquiry,
        serviceName: enquiry.venue?.venueName || 'Venue',
        eventType: nextRevision > 1 ? 'venue_quotation_updated' : 'venue_quotation_sent',
        category: 'Venue Quotation',
        title: nextRevision > 1 ? `Updated Venue Quotation (${qNum})` : `New Venue Quotation (${qNum})`,
        customerMessage: `${enquiry.venue?.venueName || 'Your venue partner'} sent you a formal quotation (${qNum}). Review the itemized pricing and respond in Wedora.`,
        adminMessage: `Quotation ${qNum} sent for ${enquiry.venue?.venueName || 'Venue'}.`,
        statusLabel: 'Quotation Sent',
        extraDetails: [{ label: 'Quotation Number', value: qNum }],
        financials: buildQuotationFinancials(enquiry.quotation, enquiry.guestCount),
        noteTitle: vendorNotes ? 'Vendor Notes' : '',
        noteText: vendorNotes,
        includeCustomer: true,
        includeAdmin: true,
        dedupPrefix: `venue_qtn:${enquiry._id}:rev${nextRevision}`,
      });

      return res.json({ success: true, message: 'Venue quotation generated and sent successfully.', data: enquiry });
    }

    const booking = await VenueBooking.findOne({ _id: req.params.id, vendor: req.user.id })
      .populate('venue', 'venueName');
    if (!booking) return respondError(res, 404, 'Venue enquiry or booking not found.');
    if (!isValidMoney(baseVenuePrice) || !Array.isArray(eventsBreakdown || [])) {
      return respondError(res, 400, 'Provide valid quotation details.');
    }
    const rawBookingCustom = Number(additionalCustomizationCharges || additionalServiceCharges || 0);
    const calculated = calculateQuotation({
      baseVenuePrice,
      eventsBreakdown,
      additionalCustomizationCharges: rawBookingCustom,
      additionalServiceCharges: rawBookingCustom,
      cateringCharges,
      decorationCharges,
      tax,
      gstPercentage,
      discount,
      discountPercentage,
      advancePercentage,
    });
    booking.quotation = {
      ...calculated,
      estimatedTotal: calculated.totalEstimatedAmount || calculated.grandTotalAmount,
      totalEstimatedAmount: calculated.totalEstimatedAmount || calculated.grandTotalAmount,
      grandTotalAmount: calculated.grandTotalAmount || calculated.totalEstimatedAmount,
      validUntil: validUntil ? new Date(validUntil) : undefined,
      paymentTerms: paymentTerms || '30% Advance to confirm booking, balance before event date.',
      vendorNotes: vendorNotes || '',
      termsAndConditions: termsAndConditions || '',
      quotationStatus: 'sent',
      sentAt: new Date(),
    };
    booking.estimatedPrice = calculated.totalEstimatedAmount;
    booking.status = 'quotation_sent';
    booking.quotationStatus = 'sent';
    booking.vendorResponse = vendorNotes || '';
    await booking.save();

    await Notification.create({
      recipient: booking.user,
      recipientRole: 'user',
      message: `Vendor sent a formal quotation for ${booking.venue?.venueName || 'Venue'} (Total: ₹${calculated.totalEstimatedAmount.toLocaleString('en-IN')}).`,
    });

    await notifyEnquiryEvent({
      serviceType: 'venue',
      record: booking,
      serviceName: booking.venue?.venueName || 'Venue',
      eventType: 'venue_booking_quotation_sent',
      category: 'Venue Quotation',
      title: 'Venue Booking Quotation Received',
      customerMessage: `${booking.venue?.venueName || 'Your venue partner'} sent a formal quotation for your venue request.`,
      adminMessage: `Formal quotation sent for ${booking.venue?.venueName || 'Venue'}.`,
      statusLabel: 'Quotation Sent',
      financials: buildQuotationFinancials(booking.quotation, booking.guestCount),
      noteTitle: vendorNotes ? 'Vendor Notes' : '',
      noteText: vendorNotes,
      includeCustomer: true,
      includeAdmin: true,
      userCtaPath: `/user/bookings/${booking._id}`,
    });

    return res.json({ success: true, message: 'Venue quotation sent successfully.', data: booking });
  } catch (error) {
    return next(error);
  }
};

const respondToQuotationUser = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { action, revisionNotes } = req.body; // 'accept', 'request_revision', 'reject'
    if (!['accept', 'request_revision', 'reject'].includes(action)) {
      return respondError(res, 400, 'Invalid action. Choose accept, request_revision, or reject.');
    }

    let enquiry = await VenueEnquiry.findOne({ _id: req.params.id, user: req.user.id }).populate('venue', 'venueName');
    if (enquiry && !enquiry.quotation && enquiry.response?.estimatedPrice !== undefined) {
      const est = Number(enquiry.response.estimatedPrice || 0);
      const adv = Math.round(est * 0.3);
      enquiry.quotation = {
        baseVenuePrice: est,
        estimatedTotal: est,
        totalEstimatedAmount: est,
        grandTotalAmount: est,
        advancePercentage: 30,
        advanceAmount: adv,
        remainingAmount: Math.max(0, est - adv),
        vendorNotes: enquiry.response.vendorMessage || '',
        quotationStatus: 'sent',
        sentAt: enquiry.response.respondedAt || enquiry.updatedAt || new Date(),
      };
      await enquiry.save();
    }

    if (enquiry && enquiry.quotation) {
      if (action === 'accept' && enquiry.visit?.requested && !enquiry.visit?.userInterestConfirmed) {
        return respondError(
          res,
          409,
          'Please confirm that you liked the venue after your scheduled visit before accepting the quotation.'
        );
      }
      const answerableStatuses = ['sent', 'viewed', 'revision_requested'];
      if (!answerableStatuses.includes(enquiry.quotation.quotationStatus)) {
        return respondError(res, 409, 'This quotation has already been answered.');
      }
      if (action === 'request_revision' && (typeof revisionNotes !== 'string' || !revisionNotes.trim())) {
        return respondError(res, 400, 'Revision notes are required when requesting a change.');
      }
      const newStatus = action === 'accept' ? 'accepted' : action === 'request_revision' ? 'revision_requested' : 'rejected';
      const respondedAt = new Date();
      const updated = await VenueEnquiry.findOneAndUpdate(
        {
          _id: enquiry._id,
          user: req.user.id,
          'quotation.quotationStatus': { $in: answerableStatuses },
        },
        {
          $set: {
            'quotation.quotationStatus': newStatus,
            'quotation.respondedAt': respondedAt,
            status: newStatus,
            ...(action === 'request_revision' ? { 'quotation.userRevisionNotes': revisionNotes.trim() } : {}),
          },
        },
        { returnDocument: 'after', runValidators: true }
      ).populate('venue', 'venueName');
      if (!updated) return respondError(res, 409, 'This quotation has already been answered.');

      if (updated.bookingId) {
        const bookingUpdate = {
          status: newStatus,
          quotationStatus: newStatus,
          'quotation.quotationStatus': newStatus,
          'quotation.respondedAt': respondedAt,
        };
        await VenueBooking.findByIdAndUpdate(updated.bookingId, { $set: bookingUpdate });
      }

      await Notification.create({
        recipient: updated.vendor,
        recipientRole: 'vendor',
        message:
          action === 'accept'
            ? `Customer accepted your quotation for ${updated.venue?.venueName || 'Venue'}.`
            : action === 'request_revision'
            ? `Customer requested a revision on your quotation for ${updated.venue?.venueName || 'Venue'}.`
            : `Customer declined your quotation for ${updated.venue?.venueName || 'Venue'}.`,
      });

      const vName = updated.venue?.venueName || 'Venue';
      const qActionTitle =
        action === 'accept'
          ? 'Venue Quotation Accepted'
          : action === 'request_revision'
          ? 'Quotation Revision Requested'
          : 'Venue Quotation Rejected';
      await notifyEnquiryEvent({
        serviceType: 'venue',
        record: updated,
        serviceName: vName,
        eventType: `venue_quotation_${newStatus}`,
        category: 'Quotation Response',
        title: qActionTitle,
        customerMessage:
          action === 'accept'
            ? `You accepted the quotation for ${vName}. You may now proceed with advance payment once confirmed.`
            : action === 'request_revision'
            ? `Your quotation revision request for ${vName} was sent to the venue.`
            : `You declined the quotation for ${vName}.`,
        vendorMessage:
          action === 'accept'
            ? `Customer accepted your quotation for ${vName}.`
            : action === 'request_revision'
            ? `Customer requested a revision on your quotation for ${vName}.`
            : `Customer declined your quotation for ${vName}.`,
        adminMessage: `Customer ${newStatus.replace('_', ' ')} quotation for ${vName}.`,
        statusLabel: newStatus,
        financials: buildQuotationFinancials(updated.quotation, updated.guestCount),
        noteTitle: action === 'request_revision' && revisionNotes ? 'Revision Notes' : '',
        noteText: action === 'request_revision' ? revisionNotes : '',
        includeCustomer: true,
        includeVendor: true,
        includeAdmin: true,
      });

      return res.json({ success: true, message: `Quotation ${newStatus.replace('_', ' ')}.`, data: updated });
    }

    let booking = await VenueBooking.findOne({ _id: req.params.id, user: req.user.id }).populate('venue', 'venueName');
    if (booking && booking.quotation) {
      const newStatus = action === 'accept' ? 'accepted' : action === 'request_revision' ? 'revision_requested' : 'rejected';
      const bookingNextStatus = action === 'accept' ? 'confirmed' : action === 'request_revision' ? 'revision_requested' : 'rejected';
      
      booking.quotation.quotationStatus = newStatus;
      booking.quotation.respondedAt = new Date();
      if (action === 'request_revision') booking.quotation.userRevisionNotes = revisionNotes || '';
      booking.status = bookingNextStatus;
      booking.quotationStatus = newStatus;
      await booking.save();

      await Notification.create({
        recipient: booking.vendor,
        recipientRole: 'vendor',
        message:
          action === 'accept'
            ? `Customer accepted quotation & confirmed booking for ${booking.venue?.venueName || 'Venue'}.`
            : action === 'request_revision'
            ? `Customer requested quotation revision for ${booking.venue?.venueName || 'Venue'}.`
            : `Customer declined quotation for ${booking.venue?.venueName || 'Venue'}.`,
      });

      const vName = booking.venue?.venueName || 'Venue';
      await notifyEnquiryEvent({
        serviceType: 'venue',
        record: booking,
        serviceName: vName,
        eventType: `venue_booking_quotation_${newStatus}`,
        category: 'Quotation Response',
        title: action === 'accept' ? 'Quotation Accepted & Booking Confirmed' : action === 'request_revision' ? 'Quotation Revision Requested' : 'Quotation Rejected',
        customerMessage: action === 'accept' ? `You accepted the quotation for ${vName} and your booking is confirmed.` : `Your quotation response (${newStatus.replace('_', ' ')}) for ${vName} has been recorded.`,
        vendorMessage:
          action === 'accept'
            ? `Customer accepted your quotation and confirmed booking for ${vName}.`
            : `Customer ${newStatus.replace('_', ' ')} your quotation for ${vName}.`,
        adminMessage: `Customer ${newStatus.replace('_', ' ')} venue booking quotation for ${vName}.`,
        statusLabel: bookingNextStatus,
        financials: buildQuotationFinancials(booking.quotation, booking.guestCount),
        noteTitle: action === 'request_revision' && revisionNotes ? 'Revision Notes' : '',
        noteText: action === 'request_revision' ? revisionNotes : '',
        includeCustomer: true,
        includeVendor: true,
        includeAdmin: true,
        userCtaPath: `/user/bookings/${booking._id}`,
      });

      return res.json({ success: true, message: `Quotation ${newStatus.replace('_', ' ')}.`, data: booking });
    }

    return respondError(res, 404, 'Enquiry or quotation record not found.');
  } catch (error) {
    return next(error);
  }
};

const respondEnquiry = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { eventAvailabilities, estimatedPrice, vendorMessage = '', edit = false } = req.body || {};
    let enquiry = await VenueEnquiry.findOne({ _id: req.params.id, vendor: req.user.id })
      .populate('venue', 'venueName');
    if (enquiry) {
      if (typeof vendorMessage !== 'string' || vendorMessage.length > 2000) {
        return respondError(res, 400, 'Vendor message must be 2,000 characters or fewer.');
      }
      if (estimatedPrice !== undefined && !isValidMoney(estimatedPrice)) {
        return respondError(res, 400, 'Estimated price must be a valid non-negative amount.');
      }
      const schedule = Array.isArray(enquiry.eventSchedule) && enquiry.eventSchedule.length
        ? enquiry.eventSchedule
        : [{ eventType: enquiry.eventType, eventDate: enquiry.eventDate, guestCount: enquiry.guestCount }];
      if (!Array.isArray(eventAvailabilities) || eventAvailabilities.length !== schedule.length) {
        return respondError(res, 400, 'Select an availability status for every event date.');
      }
      const seenIndices = new Set();
      const normalizedAvailabilities = [];
      for (const item of eventAvailabilities) {
        const eventIndex = Number(item?.eventIndex);
        if (!Number.isInteger(eventIndex) || eventIndex < 0 || eventIndex >= schedule.length || seenIndices.has(eventIndex)) {
          return respondError(res, 400, 'Availability details must contain one entry per event.');
        }
        const scheduledEvent = schedule[eventIndex];
        const eventDate = parseDateOnly(typeof item.eventDate === 'string' ? item.eventDate.slice(0, 10) : '');
        if (!eventDate || eventDate.getTime() !== normalizeDateOnly(scheduledEvent.eventDate).getTime()) {
          return respondError(res, 400, `Availability date does not match ${scheduledEvent.eventType}.`);
        }
        if (!['available', 'not_available', 'need_more_details'].includes(item.status)) {
          return respondError(res, 400, `Select an availability status for ${scheduledEvent.eventType}.`);
        }
        if (typeof (item.reason || '') !== 'string' || (item.reason || '').length > 500) {
          return respondError(res, 400, 'Availability notes must be 500 characters or fewer.');
        }
        let alternativeDate;
        if (item.alternativeDate) {
          alternativeDate = parseDateOnly(item.alternativeDate);
          if (!alternativeDate || alternativeDate < normalizeDateOnly(new Date())) {
            return respondError(res, 400, 'Alternative dates must be valid dates that are not in the past.');
          }
        }
        if (item.status !== 'not_available' && alternativeDate) {
          return respondError(res, 400, 'Alternative dates may only be provided for unavailable events.');
        }
        seenIndices.add(eventIndex);
        normalizedAvailabilities.push({
          eventIndex,
          eventType: scheduledEvent.eventType,
          eventDate: scheduledEvent.eventDate,
          status: item.status,
          reason: item.reason || '',
          alternativeDate,
        });
      }
      normalizedAvailabilities.sort((left, right) => left.eventIndex - right.eventIndex);
      const overallAvailability = normalizedAvailabilities.some((item) => item.status === 'not_available')
        ? 'not_available'
        : normalizedAvailabilities.some((item) => item.status === 'need_more_details')
          ? 'need_more_details'
          : 'available';
      const savedResponse = {
        availabilityStatus: overallAvailability,
        estimatedPrice: estimatedPrice === undefined ? 0 : Number(estimatedPrice),
        vendorMessage: vendorMessage.trim(),
        eventAvailabilities: normalizedAvailabilities,
        respondedAt: new Date(),
      };
      if (enquiry.response?.eventAvailabilities?.length && edit !== true) {
        return respondError(res, 409, 'Availability response was already submitted. Choose Edit Response to change it.');
      }
      if (edit !== true) {
        const updated = await VenueEnquiry.findOneAndUpdate(
          { _id: enquiry._id, vendor: req.user.id, 'response.eventAvailabilities.0': { $exists: false } },
          {
            $set: {
              response: savedResponse,
              ...(enquiry.status === 'pending' ? { status: 'responded' } : {}),
            },
          },
          { returnDocument: 'after', runValidators: true }
        );
        if (!updated) return respondError(res, 409, 'Availability response was already submitted.');
        enquiry = updated;
      } else {
        enquiry.response = savedResponse;
        if (enquiry.status === 'pending') enquiry.status = 'responded';
        await enquiry.save();
      }

      await Notification.create({
        recipient: enquiry.user,
        recipientRole: 'user',
        message: `Vendor ${edit ? 'updated the availability response for' : 'responded to'} your enquiry for ${enquiry.venue?.venueName || 'Venue'}.`,
      });

      await notifyEnquiryEvent({
        serviceType: 'venue',
        record: enquiry,
        serviceName: enquiry.venue?.venueName || 'Venue',
        eventType: 'venue_enquiry_responded',
        category: 'Venue Enquiry Update',
        title: edit ? 'Venue Availability Response Updated' : 'Venue Partner Responded to Enquiry',
        customerMessage: `${enquiry.venue?.venueName || 'The venue'} ${edit ? 'updated their availability response for' : 'responded to'} your enquiry (${overallAvailability.replace('_', ' ')}).`,
        statusLabel: overallAvailability,
        financials: estimatedPrice !== undefined ? { totalAmount: Number(estimatedPrice), guestCount: enquiry.guestCount } : null,
        noteTitle: vendorMessage ? 'Vendor Message' : '',
        noteText: vendorMessage,
        includeCustomer: true,
      });

      return res.json({ success: true, message: edit ? 'Venue availability response updated.' : 'Venue availability response sent.', data: enquiry });
    }

    let booking = await VenueBooking.findOne({ _id: req.params.id, vendor: req.user.id })
      .populate('venue', 'venueName');

    if (booking) {
      const sentAt = new Date();
      booking.status = 'quotation_sent';
      booking.quotationStatus = 'sent';
      booking.vendorResponse = vendorMessage || '';
      booking.estimatedPrice = estimatedPrice !== undefined ? Number(estimatedPrice) : booking.estimatedPrice;
      booking.quotation = {
        baseVenuePrice: estimatedPrice ? Number(estimatedPrice) : (booking.quotation?.baseVenuePrice || 0),
        extraCharges: 0,
        extraChargeDetails: '',
        estimatedTotal: estimatedPrice ? Number(estimatedPrice) : (booking.estimatedPrice || 0),
        advancePercentage: 30,
        advanceAmount: estimatedPrice ? Math.round(Number(estimatedPrice) * 0.3) : 0,
        remainingAmount: estimatedPrice ? Math.round(Number(estimatedPrice) * 0.7) : 0,
        vendorMessage: vendorMessage || '',
        sentAt,
      };
      await booking.save();

      await Notification.create({
        recipient: booking.user,
        recipientRole: 'user',
        message: `Vendor responded to your venue request for ${booking.venue?.venueName || 'Venue'}.`,
      });

      await notifyEnquiryEvent({
        serviceType: 'venue',
        record: booking,
        serviceName: booking.venue?.venueName || 'Venue',
        eventType: 'venue_booking_responded',
        category: 'Venue Request Update',
        title: 'Venue Partner Responded to Your Request',
        customerMessage: `${booking.venue?.venueName || 'The venue'} responded to your venue request and shared an estimate.`,
        statusLabel: 'Quotation Sent',
        financials: buildQuotationFinancials(booking.quotation, booking.guestCount),
        noteTitle: vendorMessage ? 'Vendor Message' : '',
        noteText: vendorMessage,
        includeCustomer: true,
        userCtaPath: `/user/bookings/${booking._id}`,
      });

      return res.json({ success: true, message: 'Venue response sent.', data: booking });
    }

    return respondError(res, 404, 'Enquiry or booking request not found.');
  } catch (error) {
    return next(error);
  }
};

const requestEnquiryVisit = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { preferredDate, preferredTime, visitorCount = 2, message = '' } = req.body || {};
    const parsedDate = parseDateOnly(preferredDate);
    const visitors = Number(visitorCount);
    if (!parsedDate || !isFutureVisit(preferredDate, preferredTime)) {
      return respondError(res, 400, 'Choose a valid venue visit date and time in the future.');
    }
    if (!Number.isInteger(visitors) || visitors < 1) {
      return respondError(res, 400, 'Number of visitors must be a positive whole number.');
    }
    if (typeof message !== 'string' || message.length > 2000) {
      return respondError(res, 400, 'Visit message must be 2,000 characters or fewer.');
    }

    const owned = await VenueEnquiry.findOne({ _id: req.params.id, user: req.user.id }).select('quotation.revisionNumber status visit');
    if (!owned) {
      return respondError(res, 404, 'Venue enquiry not found.');
    }
    if (['cancelled', 'rejected', 'closed'].includes(owned.status)) {
      return respondError(res, 409, 'Cannot request a visit for a closed or cancelled enquiry.');
    }
    if (owned.visit?.requested && owned.visit?.status && owned.visit.status !== 'rejected') {
      return respondError(res, 409, 'A venue visit is already active for this enquiry.');
    }

    const quotationRevision = owned.quotation?.revisionNumber || 1;
    const nextStatus = ['pending', 'responded'].includes(owned.status) ? 'visit_requested' : owned.status;

    const enquiry = await VenueEnquiry.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id,
        $or: [{ visit: { $exists: false } }, { 'visit.status': 'rejected' }, { 'visit.requested': false }],
      },
      {
        $set: {
          status: nextStatus,
          visit: {
            requested: true,
            preferredDate: parsedDate,
            preferredTime,
            visitorCount: visitors,
            message: message.trim(),
            quotationRevision,
            status: 'requested',
            userInterestConfirmed: false,
            requestedAt: new Date(),
          },
        },
      },
      { returnDocument: 'after', runValidators: true }
    )
      .populate('venue', 'venueName city')
      .populate('vendor', 'businessName name');

    if (!enquiry) {
      return respondError(res, 409, 'A venue visit is already active for this enquiry.');
    }

    await Notification.create({
      recipient: enquiry.vendor,
      recipientRole: 'vendor',
      relatedServiceType: 'venue',
      relatedEnquiryId: enquiry._id,
      message: `A venue visit was requested for ${enquiry.venue?.venueName || 'your venue'} on ${preferredDate} at ${preferredTime}.`,
    });

    await notifyEnquiryEvent({
      serviceType: 'venue',
      record: enquiry,
      serviceName: enquiry.venue?.venueName || 'Venue',
      serviceLocation: enquiry.venue?.city || '',
      eventType: 'venue_visit_requested',
      category: 'Venue Visit Request',
      title: 'New Venue Visit Request',
      vendorMessage: `Customer ${enquiry.userName || 'Client'} requested to visit ${enquiry.venue?.venueName || 'your venue'} on ${formatEmailDate(parsedDate)} at ${preferredTime}.`,
      adminMessage: `Venue visit requested for ${enquiry.venue?.venueName || 'Venue'} on ${formatEmailDate(parsedDate)} at ${preferredTime}.`,
      statusLabel: 'Visit Requested',
      extraDetails: [
        { label: 'Preferred Visit Date', value: formatEmailDate(parsedDate) },
        { label: 'Preferred Visit Time', value: preferredTime },
        { label: 'Visitors', value: `${visitors} person(s)` },
      ],
      noteTitle: message.trim() ? 'Visitor Notes' : '',
      noteText: message.trim(),
      includeVendor: true,
      includeAdmin: true,
    });
    return res.status(201).json({ success: true, message: 'Venue visit request sent.', data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const respondToEnquiryVisit = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { action, proposedDate, proposedTime, vendorMessage = '' } = req.body || {};
    if (!['accepted', 'rejected', 'proposed'].includes(action)) {
      return respondError(res, 400, 'Choose accepted, rejected, or proposed for the venue visit response.');
    }
    if (typeof vendorMessage !== 'string' || vendorMessage.length > 2000) {
      return respondError(res, 400, 'Visit response must be 2,000 characters or fewer.');
    }
    let parsedProposedDate;
    if (action === 'proposed') {
      parsedProposedDate = parseDateOnly(proposedDate);
      if (!parsedProposedDate || !isFutureVisit(proposedDate, proposedTime)) {
        return respondError(res, 400, 'Choose a valid proposed visit date and time in the future.');
      }
    }

    const current = await VenueEnquiry.findOne({ _id: req.params.id, vendor: req.user.id }).select('status visit.status');
    if (!current) return respondError(res, 404, 'Venue enquiry not found.');
    if (!['requested', 'proposed'].includes(current.visit?.status)) {
      return respondError(res, 409, 'There is no pending venue visit response for this enquiry.');
    }

    const keepEnquiryStatus = ['quotation_sent', 'accepted', 'confirmed', 'advance_paid', 'completed'].includes(current.status);
    const nextEnquiryStatus = keepEnquiryStatus
      ? current.status
      : action === 'accepted'
      ? 'visit_scheduled'
      : action === 'proposed'
      ? 'visit_requested'
      : 'pending';

    const enquiry = await VenueEnquiry.findOneAndUpdate(
      {
        _id: req.params.id,
        vendor: req.user.id,
        'visit.status': { $in: ['requested', 'proposed'] },
      },
      {
        $set: {
          status: nextEnquiryStatus,
          'visit.status': action,
          'visit.proposedDate': action === 'proposed' ? parsedProposedDate : null,
          'visit.proposedTime': action === 'proposed' ? proposedTime : '',
          'visit.vendorMessage': vendorMessage.trim(),
          'visit.respondedAt': new Date(),
          'visit.reminderSentAt': null,
          'visit.reminderSentForDate': null,
        },
      },
      { returnDocument: 'after', runValidators: true }
    )
      .populate('venue', 'venueName city')
      .populate('user', 'name email phone')
      .populate('vendor', 'businessName name');

    if (!enquiry) {
      return respondError(res, 409, 'There is no pending venue visit response for this enquiry.');
    }

    await Notification.create({
      recipient: enquiry.user,
      recipientRole: 'user',
      relatedServiceType: 'venue',
      relatedEnquiryId: enquiry._id,
      message: action === 'proposed'
        ? `The venue proposed a new visit time for ${enquiry.venue?.venueName || 'your venue request'} (${proposedDate} at ${proposedTime}).`
        : action === 'accepted'
        ? `Your venue visit for ${enquiry.venue?.venueName || 'your venue'} is confirmed! Please confirm your interest after visiting.`
        : `Your venue visit request for ${enquiry.venue?.venueName || 'your venue'} was declined.`,
    });

    const vDate = action === 'proposed' ? proposedDate : formatEmailDate(enquiry.visit?.preferredDate);
    const vTime = action === 'proposed' ? proposedTime : enquiry.visit?.preferredTime;
    await notifyEnquiryEvent({
      serviceType: 'venue',
      record: enquiry,
      serviceName: enquiry.venue?.venueName || 'Venue',
      serviceLocation: enquiry.venue?.city || '',
      eventType: `venue_visit_${action}`,
      category: 'Venue Visit Update',
      title: action === 'accepted' ? 'Venue Visit Confirmed' : action === 'proposed' ? 'New Venue Visit Time Proposed' : 'Venue Visit Request Declined',
      customerMessage: action === 'proposed'
        ? `${enquiry.venue?.venueName || 'The venue'} proposed a new visit slot on ${vDate} at ${vTime}. Please review and confirm.`
        : action === 'accepted'
        ? `Your venue visit at ${enquiry.venue?.venueName || 'the venue'} on ${vDate} at ${vTime} is confirmed.`
        : `Your venue visit request for ${enquiry.venue?.venueName || 'the venue'} could not be accommodated.`,
      adminMessage: `Venue visit ${action} for ${enquiry.venue?.venueName || 'Venue'} (${vDate} ${vTime || ''}).`,
      statusLabel: action === 'accepted' ? 'Visit Confirmed' : action === 'proposed' ? 'Proposed' : 'Rejected',
      extraDetails: [
        ...(vDate ? [{ label: 'Visit Date', value: vDate }] : []),
        ...(vTime ? [{ label: 'Visit Time', value: vTime }] : []),
      ],
      noteTitle: vendorMessage.trim() ? 'Vendor Message' : '',
      noteText: vendorMessage.trim(),
      includeCustomer: true,
      includeAdmin: action === 'accepted',
      userCtaPath: '/user/visits',
    });
    return res.json({ success: true, message: `Venue visit ${action}.`, data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const confirmEnquiryVisitProposal = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const proposedVisit = await VenueEnquiry.findOne({
      _id: req.params.id,
      user: req.user.id,
      'visit.status': 'proposed',
    }).select('status visit.proposedDate visit.proposedTime');
    if (!proposedVisit) {
      const ownedEnquiry = await VenueEnquiry.exists({ _id: req.params.id, user: req.user.id });
      return ownedEnquiry
        ? respondError(res, 409, 'There is no proposed venue visit time to confirm.')
        : respondError(res, 404, 'Venue enquiry not found.');
    }
    const keepEnquiryStatus = ['quotation_sent', 'accepted', 'confirmed', 'advance_paid', 'completed'].includes(proposedVisit.status);
    const enquiry = await VenueEnquiry.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id,
        'visit.status': 'proposed',
        'visit.proposedDate': proposedVisit.visit.proposedDate,
        'visit.proposedTime': proposedVisit.visit.proposedTime,
      },
      {
        $set: {
          status: keepEnquiryStatus ? proposedVisit.status : 'visit_scheduled',
          'visit.preferredDate': proposedVisit.visit.proposedDate,
          'visit.preferredTime': proposedVisit.visit.proposedTime,
          'visit.status': 'accepted',
          'visit.respondedAt': new Date(),
          'visit.reminderSentAt': null,
          'visit.reminderSentForDate': null,
        },
      },
      { returnDocument: 'after', runValidators: true }
    )
      .populate('venue', 'venueName city')
      .populate('vendor', 'businessName name');
    if (!enquiry) {
      const ownedEnquiry = await VenueEnquiry.exists({ _id: req.params.id, user: req.user.id });
      return ownedEnquiry
        ? respondError(res, 409, 'There is no proposed venue visit time to confirm.')
        : respondError(res, 404, 'Venue enquiry not found.');
    }
    await Notification.create({
      recipient: enquiry.vendor,
      recipientRole: 'vendor',
      relatedServiceType: 'venue',
      relatedEnquiryId: enquiry._id,
      message: `Customer confirmed the proposed venue visit for ${enquiry.venue?.venueName || 'your venue'}.`,
    });

    await notifyEnquiryEvent({
      serviceType: 'venue',
      record: enquiry,
      serviceName: enquiry.venue?.venueName || 'Venue',
      serviceLocation: enquiry.venue?.city || '',
      eventType: 'venue_visit_proposal_confirmed',
      category: 'Venue Visit Confirmed',
      title: 'Customer Confirmed Proposed Venue Visit',
      vendorMessage: `The customer confirmed your proposed venue visit for ${enquiry.venue?.venueName || 'your venue'} on ${formatEmailDate(enquiry.visit?.preferredDate)} at ${enquiry.visit?.preferredTime}.`,
      adminMessage: `Customer confirmed proposed venue visit at ${enquiry.venue?.venueName || 'Venue'}.`,
      statusLabel: 'Visit Scheduled',
      extraDetails: [
        { label: 'Visit Date', value: formatEmailDate(enquiry.visit?.preferredDate) },
        { label: 'Visit Time', value: enquiry.visit?.preferredTime || 'TBD' },
      ],
      includeVendor: true,
      includeAdmin: true,
    });
    return res.json({ success: true, message: 'Proposed venue visit confirmed.', data: enquiry });
  } catch (error) {
    return next(error);
  }
};

const confirmVisitInterest = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid enquiry ID.');
    const { action = 'liked', notes = '' } = req.body || {};
    if (!['liked', 'not_interested'].includes(action)) {
      return respondError(res, 400, 'Choose liked or not_interested.');
    }

    const enquiry = await VenueEnquiry.findOne({ _id: req.params.id, user: req.user.id })
      .populate('venue', 'venueName city')
      .populate('vendor', 'businessName name');

    if (!enquiry) return respondError(res, 404, 'Venue enquiry not found.');
    if (!enquiry.visit?.requested && !enquiry.visit?.preferredDate) {
      return respondError(res, 409, 'No venue visit has been requested for this enquiry.');
    }
    if (!['accepted', 'completed'].includes(enquiry.visit.status)) {
      return respondError(res, 409, 'Wait for the venue visit date/time to be scheduled before confirming post-visit interest.');
    }

    const trimmedNotes = typeof notes === 'string' ? notes.trim().slice(0, 1000) : '';
    enquiry.visit.status = 'completed';
    enquiry.visit.userInterestConfirmed = action === 'liked';
    enquiry.visit.userInterestConfirmedAt = new Date();
    enquiry.visit.userInterestNotes = trimmedNotes;

    if (action === 'liked') {
      if (!['quotation_sent', 'accepted', 'confirmed', 'advance_paid', 'completed'].includes(enquiry.status)) {
        enquiry.status = 'visit_completed';
      }
    } else {
      enquiry.status = 'closed';
    }

    await enquiry.save();

    await Notification.create({
      recipient: enquiry.vendor,
      recipientRole: 'vendor',
      relatedServiceType: 'venue',
      relatedEnquiryId: enquiry._id,
      message: action === 'liked'
        ? `Client ${enquiry.userName || 'Customer'} visited and liked ${enquiry.venue?.venueName || 'your venue'}! You can now send the formal quotation.`
        : `Client ${enquiry.userName || 'Customer'} completed the visit for ${enquiry.venue?.venueName || 'your venue'} and decided not to proceed.`,
    });

    await notifyEnquiryEvent({
      serviceType: 'venue',
      record: enquiry,
      serviceName: enquiry.venue?.venueName || 'Venue',
      serviceLocation: enquiry.venue?.city || '',
      eventType: `venue_visit_${action}`,
      category: 'Post-Visit Feedback',
      title: action === 'liked' ? 'Customer Liked Venue After Visit' : 'Post-Visit Feedback Received',
      vendorMessage: action === 'liked'
        ? `Client ${enquiry.userName || 'Customer'} completed their visit and confirmed strong interest in ${enquiry.venue?.venueName || 'your venue'}. You can now send a formal quotation.`
        : `Client ${enquiry.userName || 'Customer'} completed their visit to ${enquiry.venue?.venueName || 'your venue'} and decided not to proceed.`,
      statusLabel: action === 'liked' ? 'Visit Completed · Liked' : 'Closed',
      noteTitle: trimmedNotes ? 'Customer Notes' : '',
      noteText: trimmedNotes,
      includeVendor: true,
    });

    return res.json({
      success: true,
      message: action === 'liked'
        ? 'Venue visit liked and interest confirmed! The vendor can now send your formal quotation.'
        : 'Post-visit feedback recorded.',
      data: enquiry,
    });
  } catch (error) {
    return next(error);
  }
};

const payAdvanceDepositVenue = async (req, res, next) => {
  return respondError(res, 410, 'Manual advance-payment recording is disabled. Use the verified Razorpay checkout.');
};

const confirmEnquiryBookingVendor = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid ID.');
    let enquiry = await VenueEnquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('venue', 'venueName');
    let booking = await VenueBooking.findOne({ _id: req.params.id, vendor: req.user.id }).populate('venue', 'venueName');

    if (!enquiry && !booking) return respondError(res, 404, 'Enquiry or booking not found.');

    if (enquiry) {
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
              message: 'Vendor confirmed booking.',
              occurredAt: new Date(),
            },
          },
        });
      }
    }

    if (booking) {
      booking.status = 'confirmed';
      booking.lifecycleEvents.push({
        type: 'booking_confirmed',
        actorRole: 'vendor',
        actorId: req.user.id,
        message: 'Vendor confirmed booking.',
        occurredAt: new Date(),
      });
      await booking.save();
    }

    const target = enquiry || booking;
    const advAmt = target.quotation?.advanceAmount || 0;
    await Notification.create({
      recipient: target.user,
      recipientRole: 'user',
      message: `Your booking for ${target.venue?.venueName || 'Venue'} is confirmed! Advance payment of ₹${advAmt.toLocaleString('en-IN')} is requested.`,
    });

    await notifyEnquiryEvent({
      serviceType: 'venue',
      record: target,
      serviceName: target.venue?.venueName || 'Venue',
      eventType: 'venue_booking_confirmed',
      category: 'Booking Confirmation',
      title: 'Venue Booking Confirmed · Advance Requested',
      customerMessage: `Your booking for ${target.venue?.venueName || 'the venue'} has been confirmed by the vendor! Please pay the booking advance of ₹${advAmt.toLocaleString('en-IN')} to complete your confirmation.`,
      adminMessage: `Vendor confirmed booking for ${target.venue?.venueName || 'Venue'}.`,
      statusLabel: 'Confirmed',
      financials: buildQuotationFinancials(target.quotation, target.guestCount),
      includeCustomer: true,
      includeAdmin: true,
      userCtaPath: booking ? `/user/bookings/${booking._id}` : '/user/bookings',
    });

    return res.json({ success: true, message: 'Booking confirmed successfully.', data: target });
  } catch (error) {
    return next(error);
  }
};

const rejectEnquiryBookingVendor = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid ID.');
    const { rejectionReason = '' } = req.body;
    let enquiry = await VenueEnquiry.findOne({ _id: req.params.id, vendor: req.user.id }).populate('venue', 'venueName');
    let booking = await VenueBooking.findOne({ _id: req.params.id, vendor: req.user.id }).populate('venue', 'venueName');

    if (!enquiry && !booking) return respondError(res, 404, 'Enquiry or booking not found.');

    const reason = rejectionReason.trim() || 'Vendor unable to fulfill booking for the requested dates.';
    if (enquiry) {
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
    }

    if (booking) {
      booking.status = 'rejected';
      booking.vendorRejectionReason = reason;
      booking.lifecycleEvents.push({
        type: 'rejected_by_vendor',
        actorRole: 'vendor',
        actorId: req.user.id,
        message: reason,
        occurredAt: new Date(),
      });
      await booking.save();
    }

    const target = enquiry || booking;
    await Notification.create({
      recipient: target.user,
      recipientRole: 'user',
      message: `Vendor could not accept your booking for ${target.venue?.venueName || 'Venue'}: ${reason}`,
    });

    await notifyEnquiryEvent({
      serviceType: 'venue',
      record: target,
      serviceName: target.venue?.venueName || 'Venue',
      eventType: 'venue_booking_rejected',
      category: 'Booking Update',
      title: 'Venue Booking Request Declined',
      customerMessage: `Unfortunately, ${target.venue?.venueName || 'the venue'} could not accept your booking request.`,
      adminMessage: `Vendor rejected booking for ${target.venue?.venueName || 'Venue'}.`,
      statusLabel: 'Rejected',
      noteTitle: 'Reason Provided',
      noteText: reason,
      includeCustomer: true,
      includeAdmin: true,
    });

    return res.json({ success: true, message: 'Booking rejected.', data: target });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createEnquiry,
  createTestEnquiry,
  getVendorEnquiries,
  getUserEnquiries,
  createOrUpdateQuotation,
  respondToQuotationUser,
  respondEnquiry,
  requestEnquiryVisit,
  respondToEnquiryVisit,
  confirmEnquiryVisitProposal,
  confirmVisitInterest,
  payAdvanceDepositVenue,
  confirmEnquiryBookingVendor,
  rejectEnquiryBookingVendor,
};
