const mongoose = require('mongoose');
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const Venue = require('../models/Venue');
const Catering = require('../models/Catering');
const Decorator = require('../models/Decorator');
const VenueBooking = require('../models/VenueBooking');
const VenueEnquiry = require('../models/VenueEnquiry');
const CateringInquiry = require('../models/CateringInquiry');
const DecoratorEnquiry = require('../models/DecoratorEnquiry');
const Review = require('../models/Review');
const { runAppointmentReminders, getUpcomingAppointments } = require('../utils/appointmentReminders');
const { notifyReviewEvent } = require('../utils/notificationEmailService');

const respondError = (res, status, message) => res.status(status).json({ success: false, message });
const isObjectId = (value) => mongoose.isValidObjectId(value);

const countByApproval = async (Model) => {
  const [total, pending, approved, rejected, disabled] = await Promise.all([
    Model.countDocuments(),
    Model.countDocuments({ approvalStatus: 'pending' }),
    Model.countDocuments({ approvalStatus: 'approved' }),
    Model.countDocuments({ approvalStatus: 'rejected' }),
    Model.countDocuments({ approvalStatus: 'disabled' }),
  ]);
  return { total, pending, approved, rejected, disabled };
};

const getAdminOverview = async (req, res, next) => {
  try {
    const [
      venueStats,
      cateringStats,
      decoratorStats,
      usersCount,
      verifiedUsersCount,
      vendorsCount,
      verifiedVendorsCount,
      venueBookings,
      venueEnquiries,
      cateringInquiries,
      decoratorEnquiries,
      totalReviews,
      approvedReviews,
      pendingVenues,
      pendingCaterings,
      pendingDecorators,
      venuesForCities,
      cateringForCities,
      decoratorsForCities,
    ] = await Promise.all([
      countByApproval(Venue),
      countByApproval(Catering),
      countByApproval(Decorator),
      User.countDocuments({ role: 'user' }),
      User.countDocuments({ role: 'user', isEmailVerified: true }),
      Vendor.countDocuments(),
      Vendor.countDocuments({ isEmailVerified: true }),
      VenueBooking.find()
        .populate('venue', 'venueName city')
        .populate('decorator', 'businessName city')
        .populate('catering', 'companyName city')
        .populate('user', 'name email')
        .populate('vendor', 'businessName name')
        .sort({ createdAt: -1 })
        .lean(),
      VenueEnquiry.find().select('status quotation response').lean(),
      CateringInquiry.find().select('status quotation response totalBudget').lean(),
      DecoratorEnquiry.find().select('status quotation response customBudget').lean(),
      Review.countDocuments(),
      Review.countDocuments({ isApproved: true }),
      Venue.find({ approvalStatus: 'pending' })
        .populate('vendor', 'businessName name email')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Catering.find({ approvalStatus: 'pending' })
        .populate('vendor', 'businessName name email')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Decorator.find({ approvalStatus: 'pending' })
        .populate('vendor', 'businessName name email')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Venue.find({ approvalStatus: 'approved' }).select('city').lean(),
      Catering.find({ approvalStatus: 'approved' }).select('city').lean(),
      Decorator.find({ approvalStatus: 'approved' }).select('city').lean(),
    ]);

    const confirmedStatuses = new Set(['accepted', 'confirmed', 'advance_paid', 'in_progress', 'completed', 'tasting_ok']);
    const completedStatuses = new Set(['completed']);

    const standaloneVenueBookings = venueBookings.filter((b) => !b.enquiryId);
    const confirmedBookings = standaloneVenueBookings.filter((b) => confirmedStatuses.has(b.status));
    const completedBookings = standaloneVenueBookings.filter((b) => completedStatuses.has(b.status));
    const confirmedVenueEnquiries = venueEnquiries.filter((e) => confirmedStatuses.has(e.status));
    const completedVenueEnquiries = venueEnquiries.filter((e) => completedStatuses.has(e.status));

    const venueBookingPipeline = [...confirmedBookings, ...confirmedVenueEnquiries].reduce((sum, b) => {
      const val = Number(
        b.quotation?.finalPayableAmountAfterDiscount ||
          b.quotation?.totalEstimatedAmount ||
          b.quotation?.estimatedTotal ||
          b.estimatedPrice ||
          b.response?.estimatedPrice ||
          0
      );
      return sum + (Number.isFinite(val) ? val : 0);
    }, 0);

    const cateringPipeline = cateringInquiries
      .filter((c) => confirmedStatuses.has(c.status))
      .reduce((sum, c) => {
        const val = Number(c.quotation?.estimatedTotal || c.response?.estimatedPrice || c.totalBudget || 0);
        return sum + (Number.isFinite(val) ? val : 0);
      }, 0);

    const decoratorPipeline = decoratorEnquiries
      .filter((d) => confirmedStatuses.has(d.status))
      .reduce((sum, d) => {
        const val = Number(d.quotation?.totalEstimatedAmount || d.quotation?.estimatedTotal || d.response?.estimatedPrice || d.customBudget || 0);
        return sum + (Number.isFinite(val) ? val : 0);
      }, 0);

    const cityMap = new Map();
    [...venuesForCities, ...cateringForCities, ...decoratorsForCities].forEach((item) => {
      const rawCity = (item.city || '').trim();
      if (!rawCity) return;
      const key = rawCity.toLowerCase();
      const existing = cityMap.get(key) || { city: rawCity, count: 0 };
      existing.count += 1;
      cityMap.set(key, existing);
    });
    const topCities = Array.from(cityMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const pendingQueue = [
      ...pendingVenues.map((v) => ({
        _id: v._id,
        category: 'Venue',
        title: v.venueName,
        subTitle: v.venueType || 'Wedding Venue',
        city: v.city || '—',
        vendorName: v.vendor?.businessName || v.vendor?.name || 'Vendor',
        createdAt: v.createdAt,
        link: '/admin/venues',
      })),
      ...pendingCaterings.map((c) => ({
        _id: c._id,
        category: 'Catering',
        title: c.companyName,
        subTitle: `${c.dietaryType || 'Veg'} Catering`,
        city: c.city || '—',
        vendorName: c.vendor?.businessName || c.vendor?.name || 'Vendor',
        createdAt: c.createdAt,
        link: '/admin/catering',
      })),
      ...pendingDecorators.map((d) => ({
        _id: d._id,
        category: 'Decorator',
        title: d.businessName,
        subTitle: d.pricingType || 'Wedding Decorator',
        city: d.city || '—',
        vendorName: d.vendor?.businessName || d.vendor?.name || 'Vendor',
        createdAt: d.createdAt,
        link: '/admin/decorators',
      })),
    ]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 10);

    const reviewAgg = await Review.aggregate([
      { $group: { _id: null, avgRating: { $avg: '$rating' } } },
    ]);
    const averageRating = reviewAgg[0]?.avgRating ? Number(reviewAgg[0].avgRating.toFixed(1)) : 0;

    return res.json({
      success: true,
      data: {
        services: {
          venues: venueStats,
          catering: cateringStats,
          decorators: decoratorStats,
          totalListings: venueStats.total + cateringStats.total + decoratorStats.total,
          totalPending: venueStats.pending + cateringStats.pending + decoratorStats.pending,
          totalApproved: venueStats.approved + cateringStats.approved + decoratorStats.approved,
        },
        people: {
          usersCount,
          verifiedUsersCount,
          vendorsCount,
          verifiedVendorsCount,
        },
        activity: {
          venueBookingsCount: standaloneVenueBookings.length,
          venueEnquiriesCount: venueEnquiries.length,
          cateringInquiriesCount: cateringInquiries.length,
          decoratorEnquiriesCount: decoratorEnquiries.length,
          totalRequests: standaloneVenueBookings.length + venueEnquiries.length + cateringInquiries.length + decoratorEnquiries.length,
          confirmedBookingsCount: confirmedBookings.length + confirmedVenueEnquiries.length,
          completedBookingsCount: completedBookings.length + completedVenueEnquiries.length,
          estimatedPipelineValue: venueBookingPipeline + cateringPipeline + decoratorPipeline,
        },
        reviews: {
          totalReviews,
          approvedReviews,
          hiddenReviews: totalReviews - approvedReviews,
          averageRating,
        },
        topCities,
        pendingQueue,
        recentBookings: standaloneVenueBookings.slice(0, 8),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const listAdminUsers = async (req, res, next) => {
  try {
    const { role = 'all', search = '' } = req.query;
    const regex = search.trim() ? new RegExp(search.trim(), 'i') : null;

    const [users, vendors, venues, caterings, decorators] = await Promise.all([
      role === 'vendor'
        ? Promise.resolve([])
        : User.find(
            regex
              ? {
                  $or: [{ name: regex }, { email: regex }, { phone: regex }, { 'savedAddress.city': regex }],
                }
              : {}
          )
            .select('-password')
            .sort({ createdAt: -1 })
            .lean(),
      role === 'user'
        ? Promise.resolve([])
        : Vendor.find(
            regex
              ? {
                  $or: [{ name: regex }, { businessName: regex }, { email: regex }, { phone: regex }, { businessLocation: regex }],
                }
              : {}
          )
            .select('-password')
            .sort({ createdAt: -1 })
            .lean(),
      Venue.find().select('vendor approvalStatus').lean(),
      Catering.find().select('vendor approvalStatus').lean(),
      Decorator.find().select('vendor approvalStatus').lean(),
    ]);

    const vendorStatsMap = new Map();
    const bump = (vendorId, field) => {
      if (!vendorId) return;
      const key = vendorId.toString();
      const entry = vendorStatsMap.get(key) || { venues: 0, catering: 0, decorators: 0, approved: 0 };
      entry[field] += 1;
      vendorStatsMap.set(key, entry);
    };

    venues.forEach((v) => {
      bump(v.vendor, 'venues');
      if (v.approvalStatus === 'approved') bump(v.vendor, 'approved');
    });
    caterings.forEach((c) => {
      bump(c.vendor, 'catering');
      if (c.approvalStatus === 'approved') bump(c.vendor, 'approved');
    });
    decorators.forEach((d) => {
      bump(d.vendor, 'decorators');
      if (d.approvalStatus === 'approved') bump(d.vendor, 'approved');
    });

    const formattedVendors = vendors.map((v) => ({
      ...v,
      accountType: 'vendor',
      serviceCounts: vendorStatsMap.get(v._id.toString()) || { venues: 0, catering: 0, decorators: 0, approved: 0 },
    }));

    const formattedUsers = users.map((u) => ({
      ...u,
      accountType: u.role === 'admin' ? 'admin' : 'user',
    }));

    return res.json({
      success: true,
      data: {
        users: formattedUsers,
        vendors: formattedVendors,
      },
      stats: {
        totalUsers: formattedUsers.length,
        totalVendors: formattedVendors.length,
        verifiedUsers: formattedUsers.filter((u) => u.isEmailVerified).length,
        verifiedVendors: formattedVendors.filter((v) => v.isEmailVerified).length,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const getWorkflowStageLabel = (status, item = {}, type = 'venue') => {
  const s = (status || 'pending').toLowerCase();
  if (s === 'cancelled') return 'Cancelled';
  if (s === 'rejected' || s === 'closed') return 'Rejected / Closed';
  if (s === 'completed') return 'Completed';
  if (s === 'advance_paid') return 'Advance Paid';
  if (s === 'confirmed') return 'Booking Confirmed';
  if (s === 'accepted') return 'Accepted';
  if (s === 'quotation_sent') return 'Quotation Sent';
  if (s === 'revision_requested') return 'Revision Requested';
  if (type === 'venue') {
    if (s === 'visit_completed' || item.visit?.userInterestConfirmed) return 'Visit Completed';
    if (s === 'visit_scheduled' || item.visit?.status === 'accepted') return 'Visit Scheduled';
    if (s === 'visit_requested' || item.visit?.requested) return 'Visit Requested';
  }
  if (type === 'catering') {
    if (s === 'tasting_ok' || item.tastingRequest?.status === 'tasting_ok') return 'Tasting Completed';
    if (s === 'tasting_scheduled' || item.tastingRequest?.status === 'accepted') return 'Tasting Scheduled';
    if (s === 'tasting_requested' || item.tastingRequest?.requested) return 'Tasting Requested';
  }
  if (s === 'responded') return 'Vendor Responded';
  return 'Inquiry Sent';
};

const listAdminEnquiries = async (req, res, next) => {
  try {
    const { type = 'all', status = '' } = req.query;

    const [venueEnquiries, cateringInquiries, decoratorEnquiries] = await Promise.all([
      type === 'catering' || type === 'decorator'
        ? Promise.resolve([])
        : VenueEnquiry.find(status ? { status } : {})
            .populate('venue', 'venueName city')
            .populate('user', 'name email phone')
            .populate('vendor', 'businessName name email phone')
            .sort({ createdAt: -1 })
            .lean(),
      type === 'venue' || type === 'decorator'
        ? Promise.resolve([])
        : CateringInquiry.find(status ? { status } : {})
            .populate('catering', 'companyName city pricePerPlate')
            .populate('user', 'name email phone')
            .populate('vendor', 'businessName name email phone')
            .sort({ createdAt: -1 })
            .lean(),
      type === 'venue' || type === 'catering'
        ? Promise.resolve([])
        : DecoratorEnquiry.find(status ? { status } : {})
            .populate('decorator', 'businessName city startingPrice')
            .populate('user', 'name email phone')
            .populate('vendor', 'businessName name email phone')
            .sort({ createdAt: -1 })
            .lean(),
    ]);

    const normalized = [
      ...venueEnquiries.map((e) => {
        const q = e.quotation || {};
        const total = Number(
          q.finalPayableAmountAfterDiscount ??
            q.totalEstimatedAmount ??
            q.grandTotalAmount ??
            q.estimatedTotal ??
            e.response?.estimatedPrice ??
            0
        );
        const advancePct = Number(q.advancePercentage ?? 30);
        const advanceAmt = Number(q.advanceAmount ?? (total > 0 ? Math.round((total * advancePct) / 100) : 0));
        const depositStatus = e.advancePaid
          ? 'Paid'
          : total > 0 && advanceAmt > 0
          ? 'Pending'
          : 'Not Quoted';
        return {
          _id: e._id,
          enquiryType: 'venue',
          serviceName: e.venue?.venueName || e.venueName || 'Venue',
          customerName: e.userName || e.user?.name || 'Customer',
          customerEmail: e.userEmail || e.user?.email || '',
          customerPhone: e.userPhone || e.whatsappNumber || e.user?.phone || '',
          vendorName: e.vendor?.businessName || e.vendor?.name || 'Vendor',
          vendorContactName: e.vendor?.name || '',
          vendorEmail: e.vendor?.email || '',
          vendorPhone: e.vendor?.phone || '',
          city: e.city || e.venue?.city || '',
          eventType: e.eventType || e.eventSchedule?.[0]?.eventType || 'Wedding',
          eventDate: e.eventDate || e.eventSchedule?.[0]?.eventDate,
          eventTime: e.eventSchedule?.[0]?.startTime
            ? (e.eventSchedule[0].endTime
                ? `${e.eventSchedule[0].startTime} - ${e.eventSchedule[0].endTime}`
                : e.eventSchedule[0].startTime)
            : (e.timeSlot || ''),
          guestCount: e.guestCount || e.eventSchedule?.[0]?.guestCount || 0,
          functionsCount: e.eventSchedule?.length || 1,
          message: e.message || '',
          serviceDetails: {
            venueName: e.venue?.venueName || e.venueName || '',
            preferredVenueType: e.preferredVenueType || '',
            cateringRequired: Boolean(e.cateringRequired),
            decorationRequired: Boolean(e.decorationRequired),
            djRequired: Boolean(e.djRequired),
            roomsNeeded: Number(e.roomsNeeded || e.numberOfRooms || 0),
            eventSchedule: Array.isArray(e.eventSchedule) ? e.eventSchedule : [],
          },
          latestResponse: {
            availabilityStatus: e.response?.availabilityStatus || '',
            estimatedPrice: e.response?.estimatedPrice ?? null,
            vendorMessage: e.response?.vendorMessage || q.vendorNotes || q.vendorMessage || '',
            respondedAt: e.response?.respondedAt || q.sentAt || null,
            quotationValidUntil: q.validUntil || null,
            paymentTerms: q.paymentTerms || '',
            cancellationTerms: q.cancellationTerms || '',
            userRevisionNotes: q.userRevisionNotes || '',
            rejectionReason: e.vendorRejectionReason || '',
          },
          status: e.status || 'pending',
          workflowStage: getWorkflowStageLabel(e.status, e, 'venue'),
          appointmentSummary: e.visit?.preferredDate
            ? {
                type: 'Venue Visit',
                date: e.visit.preferredDate,
                time: e.visit.preferredTime || '',
                status: e.visit.status || 'requested',
                userInterestConfirmed: Boolean(e.visit.userInterestConfirmed),
                reminderSent: Boolean(e.visit.reminderSentAt),
              }
            : null,
          quoteAmount: total,
          financialSummary: {
            baseAmount: Number(q.baseVenuePrice || 0),
            perEventTotal: Number(q.perEventTotal || 0),
            extraCharges: Number(q.additionalCustomizationCharges || q.additionalServiceCharges || 0),
            taxAmount: Number(q.tax ?? q.gstAmount ?? 0),
            discountAmount: Number(q.discount ?? q.discountAmount ?? 0),
            grandTotal: Number(q.grandTotalAmount || total),
            finalAmount: total,
            advancePercentage: advancePct,
            advanceAmount: advanceAmt,
            securityDeposit: Number(q.securityDeposit || 0),
            remainingAmount: Number(q.remainingAmount ?? Math.max(0, total - advanceAmt)),
            depositStatus,
            advancePaid: Boolean(e.advancePaid),
            advancePaidAmount: Number(e.advancePaidAmount || 0),
            advancePaidAt: e.advancePaidAt || null,
            paymentReference: e.paymentReference || '',
            paymentMethod: e.paymentMethod || '',
            transactionId: e.razorpayPaymentId || '',
            quotationStatus: q.quotationStatus || (total > 0 ? 'sent' : 'not_sent'),
            quotationNumber: q.quotationNumber || '',
            breakdown: q.eventsBreakdown || [],
          },
          budget: e.budget || '',
          createdAt: e.createdAt,
        };
      }),
      ...cateringInquiries.map((c) => {
        const q = c.quotation || {};
        const total = Number(q.estimatedTotal || c.response?.estimatedPrice || 0);
        const advancePct = Number(q.advancePercentage ?? 30);
        const advanceAmt = Number(q.advanceAmount ?? (total > 0 ? Math.round((total * advancePct) / 100) : 0));
        const depositStatus = c.advancePaid
          ? 'Paid'
          : total > 0 && advanceAmt > 0
          ? (['accepted', 'confirmed', 'advance_paid'].includes(c.status) ? 'Due / Accepted' : 'Pending')
          : 'Not Quoted';
        return {
          _id: c._id,
          enquiryType: 'catering',
          serviceName: c.catering?.companyName || 'Catering Service',
          customerName: c.userName || c.user?.name || 'Customer',
          customerEmail: c.userEmail || c.user?.email || '',
          customerPhone: c.userPhone || c.user?.phone || '',
          vendorName: c.vendor?.businessName || c.vendor?.name || 'Vendor',
          vendorContactName: c.vendor?.name || '',
          vendorEmail: c.vendor?.email || '',
          vendorPhone: c.vendor?.phone || '',
          city: c.city || c.catering?.city || '',
          eventType: c.eventType || 'Wedding',
          eventDate: c.eventDate,
          eventTime: c.eventSchedule?.[0]?.startTime
            ? (c.eventSchedule[0].endTime
                ? `${c.eventSchedule[0].startTime} - ${c.eventSchedule[0].endTime}`
                : c.eventSchedule[0].startTime)
            : (c.generalTimingSlot || ''),
          guestCount: c.totalGuestCount || c.guestCount || 0,
          functionsCount: c.multiDaySchedule?.length || c.eventSchedule?.length || 1,
          message: c.message || '',
          serviceDetails: {
            venueName: c.venueName || '',
            venueType: c.venueType || '',
            foodPreference: c.foodPreference || '',
            cuisines: Array.isArray(c.cuisines) ? c.cuisines : [],
            mealTypes: Array.isArray(c.mealTypes) ? c.mealTypes : [],
            selectedPackage: c.selectedPackage || '',
            liveCounters: Array.isArray(c.liveCounters) ? c.liveCounters : [],
            specialFoodRequirements: c.specialFoodRequirements || '',
            dietaryRequirements: c.dietaryRequirements || '',
            budgetPerPlate: c.budgetPerPlate ?? null,
            eventSchedule: Array.isArray(c.eventSchedule) ? c.eventSchedule : [],
            multiDaySchedule: Array.isArray(c.multiDaySchedule) ? c.multiDaySchedule : [],
          },
          latestResponse: {
            availabilityStatus: c.response?.availabilityStatus || '',
            estimatedPrice: c.response?.estimatedPrice ?? null,
            pricePerPlate: c.response?.pricePerPlate ?? null,
            suggestedPackage: c.response?.suggestedPackage || '',
            vendorMessage: c.response?.vendorMessage || q.vendorNotes || q.vendorMessage || '',
            respondedAt: c.response?.respondedAt || q.sentAt || null,
            quotationValidUntil: q.validUntil || null,
            paymentTerms: q.paymentTerms || '',
            userRevisionNotes: q.userRevisionNotes || '',
            cancellationReason: c.cancellationReason || '',
          },
          status: c.status || 'pending',
          workflowStage: getWorkflowStageLabel(c.status, c, 'catering'),
          appointmentSummary: c.tastingRequest?.requested
            ? {
                type: 'Food Tasting',
                date: c.tastingRequest.preferredDate || c.tastingDate,
                time: c.tastingRequest.preferredTime || '',
                status: c.tastingRequest.status || 'requested',
                userTastingOk: Boolean(c.tastingRequest.userTastingOk),
                vendorTastingOk: Boolean(c.tastingRequest.vendorTastingOk),
                vendorResponseMessage: c.tastingRequest.vendorResponseMessage || '',
                customMenuDetails: c.tastingRequest.customMenuDetails || '',
                customMenuPdfs: c.tastingRequest.customMenuPdfs || [],
                reminderSent: Boolean(c.tastingRequest.reminderSentAt),
              }
            : null,
          finalQuotationRequestedAt: c.finalQuotationRequestedAt || null,
          quoteAmount: total,
          financialSummary: {
            baseAmount: Number(q.basePackagePrice || 0),
            extraCharges: Number(q.customCharges || 0),
            taxAmount: Number(q.tax || 0),
            discountAmount: Number(q.discount || 0),
            grandTotal: total,
            finalAmount: total,
            advancePercentage: advancePct,
            advanceAmount: advanceAmt,
            securityDeposit: 0,
            remainingAmount: Number(q.remainingAmount ?? Math.max(0, total - advanceAmt)),
            depositStatus,
            advancePaid: Boolean(c.advancePaid),
            advancePaidAmount: Number(c.advancePaidAmount || 0),
            advancePaidAt: c.advancePaidAt || null,
            paymentReference: c.paymentReference || '',
            paymentMethod: c.paymentMethod || '',
            transactionId: c.razorpayPaymentId || '',
            quotationStatus: q.quotationStatus || (total > 0 ? 'sent' : 'not_sent'),
            breakdown: Array.isArray(q.mealCategoryPrices) ? q.mealCategoryPrices : [],
          },
          budget: c.totalBudget ? `₹${Number(c.totalBudget).toLocaleString('en-IN')}` : '',
          createdAt: c.createdAt,
        };
      }),
      ...decoratorEnquiries.map((d) => {
        const q = d.quotation || {};
        const total = Number(
          q.finalPayableAmountAfterDiscount ??
            q.totalEstimatedAmount ??
            q.estimatedTotal ??
            d.response?.estimatedPrice ??
            0
        );
        const advancePct = Number(q.advancePercentage ?? 30);
        const advanceAmt = Number(q.advanceAmount ?? (total > 0 ? Math.round((total * advancePct) / 100) : 0));
        const depositStatus = d.advancePaid
          ? 'Paid'
          : total > 0 && advanceAmt > 0
          ? (['accepted', 'confirmed', 'advance_pending'].includes(d.status) ? 'Due / Accepted' : 'Pending')
          : 'Not Quoted';
        return {
          _id: d._id,
          enquiryType: 'decorator',
          serviceName: d.decorator?.businessName || 'Wedding Decorator',
          customerName: d.userName || d.user?.name || 'Customer',
          customerEmail: d.userEmail || d.user?.email || '',
          customerPhone: d.userPhone || d.user?.phone || '',
          vendorName: d.vendor?.businessName || d.vendor?.name || 'Vendor',
          vendorContactName: d.vendor?.name || '',
          vendorEmail: d.vendor?.email || '',
          vendorPhone: d.vendor?.phone || '',
          city: d.city || d.decorator?.city || '',
          eventType: d.eventType || d.eventSchedule?.[0]?.eventType || 'Wedding',
          eventDate: d.eventDate || d.eventSchedule?.[0]?.eventDate,
          eventTime: d.eventSchedule?.[0]?.startTime
            ? (d.eventSchedule[0].endTime
                ? `${d.eventSchedule[0].startTime} - ${d.eventSchedule[0].endTime}`
                : d.eventSchedule[0].startTime)
            : '',
          guestCount: d.guestCount || d.eventSchedule?.[0]?.guestCount || 0,
          functionsCount: d.eventSchedule?.length || 1,
          message: d.message || '',
          serviceDetails: {
            venueName: d.venueName || '',
            venueType: d.venueType || '',
            decorationsRequired: Array.isArray(d.decorationsRequired) ? d.decorationsRequired : [],
            style: d.style || '',
            eventSchedule: Array.isArray(d.eventSchedule) ? d.eventSchedule : [],
          },
          latestResponse: {
            availabilityStatus: d.response?.availabilityStatus || '',
            estimatedPrice: d.response?.estimatedPrice ?? null,
            vendorMessage: d.response?.vendorMessage || q.vendorNotes || '',
            respondedAt: d.response?.respondedAt || q.sentAt || null,
            quotationValidUntil: q.validUntil || null,
            paymentTerms: q.paymentTerms || '',
            cancellationTerms: q.cancellationTerms || '',
            userRevisionNotes: q.userRevisionNotes || '',
            rejectionReason: d.vendorRejectionReason || '',
            cancellationReason: d.cancellationReason || '',
          },
          status: d.status || 'sent',
          workflowStage: getWorkflowStageLabel(d.status, d, 'decorator'),
          appointmentSummary: null,
          quoteAmount: total,
          financialSummary: {
            baseAmount: Number(q.baseDecorationPrice || 0),
            perEventTotal: Number(q.perEventTotal || 0),
            extraCharges: Number(q.additionalServiceCharges || 0),
            taxAmount: Number(q.tax || 0),
            discountAmount: Number(q.discount || 0),
            grandTotal: Number(q.grandTotalAmount || total),
            finalAmount: total,
            advancePercentage: advancePct,
            advanceAmount: advanceAmt,
            securityDeposit: 0,
            remainingAmount: Number(q.remainingAmount ?? Math.max(0, total - advanceAmt)),
            depositStatus,
            advancePaid: Boolean(d.advancePaid),
            advancePaidAmount: Number(d.advancePaidAmount || 0),
            advancePaidAt: d.advancePaidAt || null,
            paymentReference: d.paymentReference || '',
            paymentMethod: d.paymentMethod || '',
            transactionId: d.razorpayPaymentId || '',
            quotationStatus: q.quotationStatus || (total > 0 ? 'sent' : 'not_sent'),
            breakdown: q.eventsBreakdown || [],
          },
          budget: d.budget || '',
          createdAt: d.createdAt,
        };
      }),
    ].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return res.json({
      success: true,
      data: normalized,
      stats: {
        total: normalized.length,
        venue: venueEnquiries.length,
        catering: cateringInquiries.length,
        decorator: decoratorEnquiries.length,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const triggerAppointmentReminders = async (req, res, next) => {
  try {
    const result = await runAppointmentReminders({ triggeredBy: 'admin' });
    return res.json({
      success: true,
      message: `Processed 2-day advance reminders: ${result.totalNotificationsCreated} notification(s) dispatched.`,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

const listUpcomingAppointments = async (req, res, next) => {
  try {
    const daysAhead = Number(req.query.days || 7);
    const items = await getUpcomingAppointments({ daysAhead: Number.isFinite(daysAhead) ? daysAhead : 7 });
    return res.json({ success: true, data: items });
  } catch (error) {
    return next(error);
  }
};

const listAdminReviews = async (req, res, next) => {
  try {
    const { filter = 'all' } = req.query;
    const query = {};
    if (filter === 'approved') query.isApproved = true;
    if (filter === 'hidden') query.isApproved = false;

    const [reviews, total, approved, hidden] = await Promise.all([
      Review.find(query)
        .populate('user', 'name email')
        .populate('vendor', 'businessName name email')
        .sort({ createdAt: -1 })
        .lean(),
      Review.countDocuments(),
      Review.countDocuments({ isApproved: true }),
      Review.countDocuments({ isApproved: false }),
    ]);

    return res.json({
      success: true,
      data: reviews,
      stats: { total, approved, hidden },
    });
  } catch (error) {
    return next(error);
  }
};

const moderateAdminReview = async (req, res, next) => {
  try {
    if (!isObjectId(req.params.id)) return respondError(res, 400, 'Invalid review ID.');
    const { isApproved } = req.body;
    if (typeof isApproved !== 'boolean') {
      return respondError(res, 400, 'isApproved must be a boolean.');
    }
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { $set: { isApproved } },
      { new: true }
    )
      .populate('user', 'name email')
      .populate('vendor', 'businessName name email')
      .lean();
    if (!review) return respondError(res, 404, 'Review not found.');
    await notifyReviewEvent({
      action: isApproved ? 'approved' : 'hidden',
      review,
      customerRef: review.user,
      vendorRef: review.vendor,
    });
    return res.json({
      success: true,
      message: isApproved ? 'Review approved and visible publicly.' : 'Review hidden from public view.',
      data: review,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAdminOverview,
  listAdminUsers,
  listAdminEnquiries,
  listAdminReviews,
  moderateAdminReview,
  triggerAppointmentReminders,
  listUpcomingAppointments,
};
