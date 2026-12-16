const VenueEnquiry = require('../models/VenueEnquiry');
const CateringInquiry = require('../models/CateringInquiry');
const Notification = require('../models/Notification');
const VenueBooking = require('../models/VenueBooking');
const DecoratorEnquiry = require('../models/DecoratorEnquiry');
const { notifyAppointmentReminderEmail, notifyEnquiryEvent } = require('./notificationEmailService');

const utcDayStart = (dateValue) => {
  const d = new Date(dateValue);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
};

const utcDayEnd = (dateValue) => {
  const d = new Date(dateValue);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
};

const formatDisplayDate = (dateValue) => {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return 'Scheduled Date';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const toIsoDay = (dateValue) => {
  const d = new Date(dateValue);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

/**
 * Finds confirmed Venue Visits and Catering Food Tastings scheduled within the next 2 days (48h window)
 * and creates deduplicated Admin reminder notifications for both the User and Vendor.
 */
async function runAppointmentReminders({ now = new Date(), triggeredBy = 'scheduler' } = {}) {
  const windowStart = utcDayStart(now);
  const twoDaysOut = new Date(windowStart.getTime() + 2 * 24 * 60 * 60 * 1000);
  const windowEnd = utcDayEnd(twoDaysOut);

  const details = [];
  let venueRemindersSent = 0;
  let cateringRemindersSent = 0;

  // 1. Scheduled Venue Visits
  const venueEnquiries = await VenueEnquiry.find({
    'visit.status': 'accepted',
    'visit.preferredDate': { $gte: windowStart, $lte: windowEnd },
    status: { $nin: ['cancelled', 'rejected', 'closed'] },
  })
    .populate('user', 'name email phone')
    .populate('vendor', 'businessName name email phone')
    .populate('venue', 'venueName city address area location');

  for (const enquiry of venueEnquiries) {
    const visitDate = enquiry.visit?.preferredDate;
    if (!visitDate) continue;
    const visitIso = toIsoDay(visitDate);
    const alreadySentSameDate =
      enquiry.visit?.reminderSentForDate && toIsoDay(enquiry.visit.reminderSentForDate) === visitIso;
    if (alreadySentSameDate) continue;

    const userId = enquiry.user?._id || enquiry.user;
    const vendorId = enquiry.vendor?._id || enquiry.vendor;
    if (!userId || !vendorId) continue;

    const userKey = `venue-visit:${enquiry._id}:${visitIso}:user`;
    const vendorKey = `venue-visit:${enquiry._id}:${visitIso}:vendor`;

    const [userExists, vendorExists] = await Promise.all([
      Notification.exists({ reminderKey: userKey }),
      Notification.exists({ reminderKey: vendorKey }),
    ]);

    const vendorName =
      enquiry.vendor?.businessName || enquiry.venue?.venueName || enquiry.vendor?.name || 'Venue Partner';
    const userName = enquiry.userName || enquiry.user?.name || 'Client';
    const formattedDate = formatDisplayDate(visitDate);
    const timeLabel = enquiry.visit?.preferredTime || 'Scheduled Time';

    const notificationsToCreate = [];
    if (!userExists) {
      notificationsToCreate.push({
        recipient: userId,
        recipientRole: 'user',
        type: 'visit_reminder_2day',
        relatedServiceType: 'venue',
        relatedEnquiryId: enquiry._id,
        reminderKey: userKey,
        message: `Reminder from Admin: Your scheduled venue visit with ${vendorName} is in 2 days on ${formattedDate} at ${timeLabel}. Please be prepared. If you face any issues or need assistance, contact the company support team.`,
      });
    }
    if (!vendorExists) {
      notificationsToCreate.push({
        recipient: vendorId,
        recipientRole: 'vendor',
        type: 'visit_reminder_2day',
        relatedServiceType: 'venue',
        relatedEnquiryId: enquiry._id,
        reminderKey: vendorKey,
        message: `Reminder from Admin: Client ${userName} is scheduled to visit your venue in 2 days on ${formattedDate} at ${timeLabel}. Please ensure everything is ready. Contact the company if there are any issues.`,
      });
    }

    if (notificationsToCreate.length > 0) {
      await Notification.insertMany(notificationsToCreate);
      venueRemindersSent += notificationsToCreate.length;
      details.push({
        serviceType: 'venue',
        enquiryId: enquiry._id.toString(),
        date: visitIso,
        time: timeLabel,
        userName,
        vendorName,
      });

      const venueLoc = [enquiry.venue?.area, enquiry.venue?.city].filter(Boolean).join(', ') || enquiry.venue?.location || enquiry.venue?.address || '';
      if (!userExists) {
        await notifyAppointmentReminderEmail({
          serviceType: 'venue',
          enquiry,
          recipientRole: 'user',
          recipientUser: enquiry.user,
          recipientVendor: enquiry.vendor,
          appointmentDate: visitDate,
          appointmentTime: timeLabel,
          venueOrCompanyName: vendorName,
          locationText: venueLoc,
          reminderKey: userKey,
        });
      }
      if (!vendorExists) {
        await notifyAppointmentReminderEmail({
          serviceType: 'venue',
          enquiry,
          recipientRole: 'vendor',
          recipientUser: enquiry.user,
          recipientVendor: enquiry.vendor,
          appointmentDate: visitDate,
          appointmentTime: timeLabel,
          venueOrCompanyName: vendorName,
          locationText: venueLoc,
          reminderKey: vendorKey,
        });
      }
    }

    enquiry.visit.reminderSentAt = now;
    enquiry.visit.reminderSentForDate = visitDate;
    await enquiry.save();
  }

  // 2. Scheduled Catering Food Tastings
  const cateringInquiries = await CateringInquiry.find({
    'tastingRequest.requested': true,
    'tastingRequest.status': 'accepted',
    status: { $nin: ['cancelled', 'rejected', 'closed'] },
    $or: [
      { 'tastingRequest.preferredDate': { $gte: windowStart, $lte: windowEnd } },
      { tastingDate: { $gte: windowStart, $lte: windowEnd } },
    ],
  })
    .populate('user', 'name email phone')
    .populate('vendor', 'businessName name email phone')
    .populate('catering', 'companyName city area address');

  for (const inquiry of cateringInquiries) {
    const tastingDate = inquiry.tastingRequest?.preferredDate || inquiry.tastingDate;
    if (!tastingDate) continue;
    const tastingIso = toIsoDay(tastingDate);
    const alreadySentSameDate =
      inquiry.tastingRequest?.reminderSentForDate &&
      toIsoDay(inquiry.tastingRequest.reminderSentForDate) === tastingIso;
    if (alreadySentSameDate) continue;

    const userId = inquiry.user?._id || inquiry.user;
    const vendorId = inquiry.vendor?._id || inquiry.vendor;
    if (!userId || !vendorId) continue;

    const userKey = `catering-tasting:${inquiry._id}:${tastingIso}:user`;
    const vendorKey = `catering-tasting:${inquiry._id}:${tastingIso}:vendor`;

    const [userExists, vendorExists] = await Promise.all([
      Notification.exists({ reminderKey: userKey }),
      Notification.exists({ reminderKey: vendorKey }),
    ]);

    const vendorName =
      inquiry.catering?.companyName || inquiry.vendor?.businessName || inquiry.vendor?.name || 'Catering Partner';
    const userName = inquiry.userName || inquiry.user?.name || 'Client';
    const formattedDate = formatDisplayDate(tastingDate);
    const timeLabel = inquiry.tastingRequest?.preferredTime || 'Scheduled Time';

    const notificationsToCreate = [];
    if (!userExists) {
      notificationsToCreate.push({
        recipient: userId,
        recipientRole: 'user',
        type: 'tasting_reminder_2day',
        relatedServiceType: 'catering',
        relatedEnquiryId: inquiry._id,
        reminderKey: userKey,
        message: `Reminder from Admin: Your scheduled catering food tasting with ${vendorName} is in 2 days on ${formattedDate} at ${timeLabel}. Please be prepared. If you face any issues or need assistance, contact the company support team.`,
      });
    }
    if (!vendorExists) {
      notificationsToCreate.push({
        recipient: vendorId,
        recipientRole: 'vendor',
        type: 'tasting_reminder_2day',
        relatedServiceType: 'catering',
        relatedEnquiryId: inquiry._id,
        reminderKey: vendorKey,
        message: `Reminder from Admin: Client ${userName} is scheduled to attend a food tasting session with you in 2 days on ${formattedDate} at ${timeLabel}. Please ensure everything is ready. Contact the company if there are any issues.`,
      });
    }

    if (notificationsToCreate.length > 0) {
      await Notification.insertMany(notificationsToCreate);
      cateringRemindersSent += notificationsToCreate.length;
      details.push({
        serviceType: 'catering',
        enquiryId: inquiry._id.toString(),
        date: tastingIso,
        time: timeLabel,
        userName,
        vendorName,
      });

      const catLoc = [inquiry.catering?.area, inquiry.catering?.city].filter(Boolean).join(', ') || inquiry.catering?.address || '';
      if (!userExists) {
        await notifyAppointmentReminderEmail({
          serviceType: 'catering',
          enquiry: inquiry,
          recipientRole: 'user',
          recipientUser: inquiry.user,
          recipientVendor: inquiry.vendor,
          appointmentDate: tastingDate,
          appointmentTime: timeLabel,
          venueOrCompanyName: vendorName,
          locationText: catLoc,
          reminderKey: userKey,
        });
      }
      if (!vendorExists) {
        await notifyAppointmentReminderEmail({
          serviceType: 'catering',
          enquiry: inquiry,
          recipientRole: 'vendor',
          recipientUser: inquiry.user,
          recipientVendor: inquiry.vendor,
          appointmentDate: tastingDate,
          appointmentTime: timeLabel,
          venueOrCompanyName: vendorName,
          locationText: catLoc,
          reminderKey: vendorKey,
        });
      }
    }

    inquiry.tastingRequest.reminderSentAt = now;
    inquiry.tastingRequest.reminderSentForDate = tastingDate;
    await inquiry.save();
  }

  return {
    triggeredBy,
    checkedAt: now,
    venueRemindersSent,
    cateringRemindersSent,
    totalNotificationsCreated: venueRemindersSent + cateringRemindersSent,
    details,
  };
}

/**
 * Returns upcoming scheduled appointments (within the next 7 days) along with their 2-day reminder status.
 */
async function getUpcomingAppointments({ now = new Date(), daysAhead = 7 } = {}) {
  const start = utcDayStart(now);
  const end = utcDayEnd(new Date(start.getTime() + daysAhead * 24 * 60 * 60 * 1000));

  const [venues, caterings] = await Promise.all([
    VenueEnquiry.find({
      'visit.status': 'accepted',
      'visit.preferredDate': { $gte: start, $lte: end },
      status: { $nin: ['cancelled', 'rejected', 'closed'] },
    })
      .populate('user', 'name email phone')
      .populate('vendor', 'businessName name email phone')
      .populate('venue', 'venueName')
      .lean(),
    CateringInquiry.find({
      'tastingRequest.requested': true,
      'tastingRequest.status': 'accepted',
      status: { $nin: ['cancelled', 'rejected', 'closed'] },
      $or: [
        { 'tastingRequest.preferredDate': { $gte: start, $lte: end } },
        { tastingDate: { $gte: start, $lte: end } },
      ],
    })
      .populate('user', 'name email phone')
      .populate('vendor', 'businessName name email phone')
      .populate('catering', 'companyName')
      .lean(),
  ]);

  const items = [
    ...venues.map((v) => ({
      serviceType: 'venue',
      appointmentType: 'Venue Visit',
      enquiryId: v._id,
      date: v.visit?.preferredDate,
      time: v.visit?.preferredTime || 'TBD',
      userName: v.userName || v.user?.name || 'Client',
      vendorName: v.vendor?.businessName || v.venue?.venueName || 'Venue',
      reminderSent: Boolean(
        v.visit?.reminderSentForDate && toIsoDay(v.visit.reminderSentForDate) === toIsoDay(v.visit.preferredDate)
      ),
      reminderSentAt: v.visit?.reminderSentAt || null,
    })),
    ...caterings.map((c) => {
      const tDate = c.tastingRequest?.preferredDate || c.tastingDate;
      return {
        serviceType: 'catering',
        appointmentType: 'Food Tasting',
        enquiryId: c._id,
        date: tDate,
        time: c.tastingRequest?.preferredTime || 'TBD',
        userName: c.userName || c.user?.name || 'Client',
        vendorName: c.catering?.companyName || c.vendor?.businessName || 'Caterer',
        reminderSent: Boolean(
          c.tastingRequest?.reminderSentForDate && toIsoDay(c.tastingRequest.reminderSentForDate) === toIsoDay(tDate)
        ),
        reminderSentAt: c.tastingRequest?.reminderSentAt || null,
      };
    }),
  ].sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));

  return items;
}

/**
 * Sends deduplicated email reminders for accepted quotations where advance payment is still pending.
 */
async function runPendingPaymentReminders({ now = new Date() } = {}) {
  const cutoff = utcDayStart(now);
  const [venueBookings, cateringOrders, decoratorOrders] = await Promise.all([
    VenueBooking.find({
      $or: [{ quotationStatus: 'accepted' }, { 'quotation.quotationStatus': 'accepted' }],
      status: { $in: ['accepted', 'confirmed'] },
      advancePaid: { $ne: true },
      eventDate: { $gte: cutoff },
    })
      .populate('venue', 'venueName city area')
      .lean(),
    CateringInquiry.find({
      'quotation.quotationStatus': 'accepted',
      status: { $in: ['accepted', 'confirmed'] },
      advancePaid: { $ne: true },
      eventDate: { $gte: cutoff },
    })
      .populate('catering', 'companyName city area')
      .lean(),
    DecoratorEnquiry.find({
      'quotation.quotationStatus': 'accepted',
      status: { $in: ['accepted', 'confirmed'] },
      advancePaid: { $ne: true },
      eventDate: { $gte: cutoff },
    })
      .populate('decorator', 'businessName city area')
      .lean(),
  ]);

  const dayBucket = toIsoDay(now);
  let sentCount = 0;

  for (const booking of venueBookings) {
    const q = booking.quotation || {};
    const adv = q.advanceAmount || 0;
    if (adv <= 0) continue;
    await notifyEnquiryEvent({
      serviceType: 'venue',
      record: booking,
      serviceName: booking.venue?.venueName || 'Venue Booking',
      serviceLocation: [booking.venue?.area, booking.venue?.city].filter(Boolean).join(', '),
      eventType: 'payment_reminder',
      category: 'Payment Reminder',
      title: 'Pending Advance Payment Reminder',
      customerMessage: `Your advance payment for ${booking.venue?.venueName || 'your venue booking'} is pending. Complete the advance payment to finalize your reservation.`,
      statusLabel: 'Payment Pending',
      financials: {
        totalAmount: q.finalPayableAmountAfterDiscount ?? q.grandTotalAmount ?? q.estimatedTotal ?? booking.estimatedPrice,
        advanceAmount: adv,
        remainingAmount: q.remainingAmount,
      },
      includeCustomer: true,
      userCtaPath: `/user/bookings/${booking._id}`,
      dedupPrefix: `payment-reminder:venue:${booking._id}:${dayBucket}`,
    });
    sentCount += 1;
  }

  for (const inquiry of cateringOrders) {
    const q = inquiry.quotation || {};
    const adv = q.advanceAmount || 0;
    if (adv <= 0) continue;
    await notifyEnquiryEvent({
      serviceType: 'catering',
      record: inquiry,
      serviceName: inquiry.catering?.companyName || 'Catering Booking',
      serviceLocation: [inquiry.catering?.area, inquiry.catering?.city].filter(Boolean).join(', '),
      eventType: 'payment_reminder',
      category: 'Payment Reminder',
      title: 'Pending Catering Advance Reminder',
      customerMessage: `Your advance payment for ${inquiry.catering?.companyName || 'Catering'} is pending. Pay the booking advance to confirm your event slot.`,
      statusLabel: 'Payment Pending',
      financials: {
        totalAmount: q.estimatedTotal,
        advanceAmount: adv,
        remainingAmount: q.remainingAmount,
      },
      includeCustomer: true,
      userCtaPath: `/user/catering-bookings/${inquiry._id}`,
      dedupPrefix: `payment-reminder:catering:${inquiry._id}:${dayBucket}`,
    });
    sentCount += 1;
  }

  for (const enquiry of decoratorOrders) {
    const q = enquiry.quotation || {};
    const adv = q.advanceAmount || 0;
    if (adv <= 0) continue;
    await notifyEnquiryEvent({
      serviceType: 'decorator',
      record: enquiry,
      serviceName: enquiry.decorator?.businessName || 'Decorator Booking',
      serviceLocation: [enquiry.decorator?.area, enquiry.decorator?.city].filter(Boolean).join(', '),
      eventType: 'payment_reminder',
      category: 'Payment Reminder',
      title: 'Pending Decoration Advance Reminder',
      customerMessage: `Your advance payment for ${enquiry.decorator?.businessName || 'Decoration'} is pending. Pay the advance to lock your event schedule.`,
      statusLabel: 'Payment Pending',
      financials: {
        totalAmount: q.finalPayableAmountAfterDiscount ?? q.totalEstimatedAmount ?? q.estimatedTotal,
        advanceAmount: adv,
        remainingAmount: q.remainingAmount,
      },
      includeCustomer: true,
      userCtaPath: '/user/decorator-enquiries',
      dedupPrefix: `payment-reminder:decorator:${enquiry._id}:${dayBucket}`,
    });
    sentCount += 1;
  }

  return { checkedAt: now, remindersProcessed: sentCount };
}

module.exports = {
  runAppointmentReminders,
  getUpcomingAppointments,
  runPendingPaymentReminders,
};
