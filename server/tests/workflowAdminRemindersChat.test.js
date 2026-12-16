const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const User = require('../src/models/User');
const Vendor = require('../src/models/Vendor');
const Venue = require('../src/models/Venue');
const Catering = require('../src/models/Catering');
const Decorator = require('../src/models/Decorator');
const VenueEnquiry = require('../src/models/VenueEnquiry');
const CateringInquiry = require('../src/models/CateringInquiry');
const DecoratorEnquiry = require('../src/models/DecoratorEnquiry');
const Notification = require('../src/models/Notification');
const ChatMessage = require('../src/models/ChatMessage');

const { createVenue } = require('../src/controllers/venueController');
const { createCatering } = require('../src/controllers/cateringController');
const { createDecorator, moderateDecorator } = require('../src/controllers/decoratorController');
const {
  createEnquiry: createVenueEnquiry,
  respondToEnquiryVisit,
  confirmVisitInterest,
  createOrUpdateQuotation: createVenueQuotation,
  respondToQuotationUser: respondVenueQuotationUser,
} = require('../src/controllers/venueEnquiryController');
const {
  createInquiry: createCateringInquiry,
  vendorTastingAction,
  sendQuotation: sendCateringQuotation,
} = require('../src/controllers/cateringInquiryController');
const { createEnquiry: createDecoratorEnquiry } = require('../src/controllers/decoratorEnquiryController');
const {
  listAdminEnquiries,
  listUpcomingAppointments,
  triggerAppointmentReminders,
} = require('../src/controllers/adminController');
const {
  getInquiryMessages,
  sendInquiryMessage,
  markInquiryMessagesRead,
  getUnreadCounts,
} = require('../src/controllers/chatController');
const { runAppointmentReminders } = require('../src/utils/appointmentReminders');

const invoke = async (handler, req) => {
  const response = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };

  let nextError = null;
  await handler(req, response, (err) => {
    if (err) nextError = err;
  });

  if (nextError) throw nextError;
  return response;
};

const isoDaysFromNow = (days) => {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  d.setUTCHours(12, 0, 0, 0);
  return d.toISOString();
};

test('End-to-end visit-first venue flow, gatekeeper, 2-day reminders, catering multi-day pricing, admin tracking & isolated chat', async (t) => {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  t.after(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  const [userA, userB, admin] = await User.create([
    { name: 'Riya Sharma', email: 'riya@example.com', phone: '9876543210', password: 'Password@123', role: 'user' },
    { name: 'Kabir Mehta', email: 'kabir@example.com', phone: '9876500000', password: 'Password@123', role: 'user' },
    { name: 'Admin User', email: 'admin@wedora.com', phone: '9000000001', password: 'Password@123', role: 'admin' },
  ]);

  const [vendorA, vendorB] = await Vendor.create([
    { name: 'Vikram Patel', businessName: 'Royal Heritage Hospitality', email: 'vikram@royal.com', phone: '9988776655', password: 'Password@123' },
    { name: 'Meera Kapoor', businessName: 'Spice & Bloom Collective', email: 'meera@spice.com', phone: '9988770000', password: 'Password@123' },
  ]);

  // 1. Admin Approval Gatekeeper: new Venue, Catering, and Decorator start pending & inactive
  const pendingVenueRes = await invoke(createVenue, {
    user: { id: vendorA._id.toString(), role: 'vendor' },
    body: {
      venueName: 'Pending Palace',
      description: 'Heritage palace lawn for royal weddings.',
      venueType: 'Banquet Hall',
      priceType: 'Per Day / Per Event',
      city: 'Jaipur',
      state: 'Rajasthan',
      address: 'Amer Road',
      minimumGuests: 100,
      maximumGuests: 500,
      seatingCapacity: 400,
      startingPrice: 120000,
      coverImage: 'https://example.com/venue.jpg',
    },
  });
  assert.equal(pendingVenueRes.statusCode, 201);
  assert.equal(pendingVenueRes.body.data.approvalStatus, 'pending');
  assert.equal(pendingVenueRes.body.data.isActive, false);

  const pendingCateringRes = await invoke(createCatering, {
    user: { id: vendorB._id.toString(), role: 'vendor' },
    body: {
      companyName: 'Pending Kitchen',
      contactPerson: 'Meera Kapoor',
      dietaryType: 'Both',
      city: 'Jaipur',
      minCapacity: 50,
      maxCapacity: 800,
      pricePerPlate: 1100,
    },
  });
  assert.equal(pendingCateringRes.statusCode, 201);
  assert.equal(pendingCateringRes.body.data.approvalStatus, 'pending');
  assert.equal(pendingCateringRes.body.data.isActive, false);

  const pendingDecoRes = await invoke(createDecorator, {
    user: { id: vendorB._id.toString(), role: 'vendor' },
    body: {
      businessName: 'Pending Florals',
      description: 'Luxury wedding floral and stage styling.',
      contactNumber: '9988770000',
      email: 'meera@spice.com',
      city: 'Jaipur',
      startingPrice: 45000,
      decorationServices: ['Mandap Setup'],
    },
  });
  assert.equal(pendingDecoRes.statusCode, 201);
  assert.equal(pendingDecoRes.body.data.approvalStatus, 'pending');
  assert.equal(pendingDecoRes.body.data.isActive, false);

  // Inquiries against unapproved Catering/Decorator must fail
  const blockedCatInq = await invoke(createCateringInquiry, {
    user: { id: userA._id.toString(), role: 'user' },
    body: {
      cateringId: pendingCateringRes.body.data._id.toString(),
      eventDate: isoDaysFromNow(40),
      guestCount: 200,
    },
  });
  assert.equal(blockedCatInq.statusCode, 409);

  // Admin approves Decorator -> becomes active
  const approvedDecoRes = await invoke(moderateDecorator, {
    user: { id: admin._id.toString(), role: 'admin' },
    params: { id: pendingDecoRes.body.data._id.toString() },
    body: { status: 'approved' },
  });
  assert.equal(approvedDecoRes.statusCode, 200);
  assert.equal(approvedDecoRes.body.data.approvalStatus, 'approved');
  assert.equal(approvedDecoRes.body.data.isActive, true);

  // Seed approved Venue & Catering directly for workflow tests
  const approvedVenue = await Venue.create({
    vendor: vendorA._id,
    venueName: 'Surya Palace Lawn',
    description: 'Lakefront palace wedding lawn.',
    venueType: 'Palace / Heritage Property',
    priceType: 'Per Day / Per Event',
    city: 'Udaipur',
    state: 'Rajasthan',
    address: 'Fateh Sagar',
    minimumGuests: 80,
    maximumGuests: 600,
    seatingCapacity: 500,
    startingPrice: 180000,
    coverImage: 'https://example.com/surya.jpg',
    approvalStatus: 'approved',
    isActive: true,
  });

  const approvedCatering = await Catering.create({
    vendor: vendorB._id,
    companyName: 'Maharaja Feast Caterers',
    contactPerson: 'Meera Kapoor',
    dietaryType: 'Both',
    city: 'Udaipur',
    pricePerPlate: 1400,
    minCapacity: 50,
    maxCapacity: 1000,
    approvalStatus: 'approved',
    isActive: true,
  });

  // 2. Venue Workflow: Inquiry + Visit Request (2 days out) -> Vendor Accepts Visit -> Quote blocked until Visit Liked -> Confirm Interest -> Quote -> Accept
  const venueVisitDate = isoDaysFromNow(2);
  const venueEventDate = isoDaysFromNow(45);
  const venueEnqRes = await invoke(createVenueEnquiry, {
    user: { id: userA._id.toString(), role: 'user' },
    body: {
      venueId: approvedVenue._id.toString(),
      eventType: 'Wedding',
      eventDate: venueEventDate,
      guestCount: 300,
      city: 'Udaipur',
      visitRequest: {
        requested: true,
        preferredDate: venueVisitDate,
        preferredTime: '16:00',
        visitorCount: 4,
        message: 'Want to inspect lawn & rooms before quote.',
      },
    },
  });
  assert.equal(venueEnqRes.statusCode, 201);
  const venueEnquiryId = venueEnqRes.body.data._id.toString();
  assert.equal(venueEnqRes.body.data.visit.requested, true);
  assert.equal(venueEnqRes.body.data.status, 'visit_requested');

  const acceptVisitRes = await invoke(respondToEnquiryVisit, {
    user: { id: vendorA._id.toString(), role: 'vendor' },
    params: { id: venueEnquiryId },
    body: { action: 'accepted', vendorMessage: 'Confirmed for 4:00 PM.' },
  });
  assert.equal(acceptVisitRes.statusCode, 200);
  assert.equal(acceptVisitRes.body.data.visit.status, 'accepted');
  assert.equal(acceptVisitRes.body.data.status, 'visit_scheduled');

  // Quotation creation must wait until user confirms interest after the visit
  const prematureQuoteRes = await invoke(createVenueQuotation, {
    user: { id: vendorA._id.toString(), role: 'vendor' },
    params: { id: venueEnquiryId },
    body: {
      baseVenuePrice: 180000,
      eventsBreakdown: [{ eventType: 'Wedding', eventDate: venueEventDate.slice(0, 10), guestCount: 300, charge: 50000 }],
      advancePercentage: 30,
    },
  });
  assert.equal(prematureQuoteRes.statusCode, 409);

  const confirmInterestRes = await invoke(confirmVisitInterest, {
    user: { id: userA._id.toString(), role: 'user' },
    params: { id: venueEnquiryId },
    body: { interested: true, notes: 'Loved the palace courtyard!' },
  });
  assert.equal(confirmInterestRes.statusCode, 200);
  assert.equal(confirmInterestRes.body.data.visit.userInterestConfirmed, true);
  assert.equal(confirmInterestRes.body.data.status, 'visit_completed');

  const venueQuoteRes = await invoke(createVenueQuotation, {
    user: { id: vendorA._id.toString(), role: 'vendor' },
    params: { id: venueEnquiryId },
    body: {
      baseVenuePrice: 200000,
      eventsBreakdown: [{ eventType: 'Wedding', eventDate: venueEventDate.slice(0, 10), guestCount: 300, charge: 50000 }],
      additionalCustomizationCharges: 25000,
      advancePercentage: 25,
    },
  });
  assert.equal(venueQuoteRes.statusCode, 200);
  assert.equal(venueQuoteRes.body.data.status, 'quotation_sent');

  const venueAcceptQuoteRes = await invoke(respondVenueQuotationUser, {
    user: { id: userA._id.toString(), role: 'user' },
    params: { id: venueEnquiryId },
    body: { action: 'accept' },
  });
  assert.equal(venueAcceptQuoteRes.statusCode, 200);
  assert.equal(venueAcceptQuoteRes.body.data.status, 'accepted');

  // 3. Catering Multi-Day + Custom Sub-Events + Tasting (1 day out) + Dynamic Pricing Quotation
  const catInqRes = await invoke(createCateringInquiry, {
    user: { id: userA._id.toString(), role: 'user' },
    body: {
      cateringId: approvedCatering._id.toString(),
      eventType: 'Wedding',
      eventDate: isoDaysFromNow(46),
      guestCount: 250,
      city: 'Udaipur',
      venueName: 'Surya Palace Lawn',
      tastingRequest: {
        requested: true,
        preferredDate: isoDaysFromNow(1),
        preferredTime: '13:00',
        numberOfTasters: 3,
      },
      multiDaySchedule: [
        {
          dayNumber: 1,
          date: isoDaysFromNow(46),
          generalTimingSlot: 'Dinner',
          guestCount: 250,
          meals: { dinner: { enabled: true, guestCount: 250 } },
        },
        {
          dayNumber: 2,
          date: isoDaysFromNow(47),
          generalTimingSlot: 'Full Day',
          guestCount: 150,
          meals: { lunch: { enabled: true, guestCount: 150 } },
          customSubEvents: [
            { name: 'Poolside Mocktail Bar', guestCount: 120, notes: 'Fresh fruit signatures' },
            { name: 'Late Night Chai Counter', guestCount: 180 },
          ],
        },
      ],
    },
  });
  assert.equal(catInqRes.statusCode, 201);
  const cateringInquiryId = catInqRes.body.data._id.toString();
  assert.equal(catInqRes.body.data.city, 'Udaipur');
  assert.equal(catInqRes.body.data.multiDaySchedule.length, 2);
  assert.equal(catInqRes.body.data.multiDaySchedule[1].customSubEvents.length, 2);

  const acceptTastingRes = await invoke(vendorTastingAction, {
    user: { id: vendorB._id.toString(), role: 'vendor' },
    params: { id: cateringInquiryId },
    body: { action: 'accept', vendorNotes: 'Tasting counter ready at 1 PM.' },
  });
  assert.equal(acceptTastingRes.statusCode, 200);
  assert.equal(acceptTastingRes.body.data.tastingRequest.status, 'accepted');

  const catQuoteRes = await invoke(sendCateringQuotation, {
    user: { id: vendorB._id.toString(), role: 'vendor' },
    params: { id: cateringInquiryId },
    body: {
      mealCategoryPrices: [
        { categoryName: 'Day 1 - Dinner', guestCount: 250, pricePerPlate: 1400 },
        { categoryName: 'Day 2 Haldi & Mocktails - Poolside Mocktail Bar', guestCount: 120, pricePerPlate: 500 },
        { categoryName: 'Day 2 Haldi & Mocktails - Late Night Chai Counter', guestCount: 180, pricePerPlate: 200 },
      ],
      customCharges: 10000,
      discount: 6000,
      gstPercentage: 0,
      advancePercentage: 30,
    },
  });
  assert.equal(catQuoteRes.statusCode, 200);
  // 250*1400 (350000) + 120*500 (60000) + 180*200 (36000) = 446000 + 10000 - 6000 = 450000
  assert.equal(catQuoteRes.body.data.quotation.basePackagePrice, 446000);
  assert.equal(catQuoteRes.body.data.quotation.estimatedTotal, 450000);

  // 4. Automated 2-Day Advance Notification Engine + Deduplication
  // Reset userInterestConfirmed on a 2nd visit scenario? Note: confirmVisitInterest set venue status='visit_completed',
  // whereas remindable venue visit is status='accepted'. So create a second confirmed visit 2 days out to verify Venue Visit reminders too.
  const venueEnqReminderRes = await invoke(createVenueEnquiry, {
    user: { id: userB._id.toString(), role: 'user' },
    body: {
      venueId: approvedVenue._id.toString(),
      eventType: 'Reception',
      eventDate: isoDaysFromNow(50),
      city: 'Udaipur',
      guestCount: 200,
      visitRequest: { requested: true, preferredDate: isoDaysFromNow(2), preferredTime: '17:30' },
    },
  });
  assert.equal(venueEnqReminderRes.statusCode, 201);
  const venueReminderId = venueEnqReminderRes.body.data._id.toString();
  await invoke(respondToEnquiryVisit, {
    user: { id: vendorA._id.toString(), role: 'vendor' },
    params: { id: venueReminderId },
    body: { action: 'accepted' },
  });

  const reminderRun1 = await runAppointmentReminders(new Date());
  assert.equal(reminderRun1.venueRemindersSent, 2);
  assert.equal(reminderRun1.cateringRemindersSent, 2);

  const venueUserNotif = await Notification.findOne({
    recipient: userB._id,
    type: 'visit_reminder_2day',
    relatedServiceType: 'venue',
    relatedEnquiryId: venueReminderId,
  }).lean();
  const venueVendorNotif = await Notification.findOne({
    recipient: vendorA._id,
    type: 'visit_reminder_2day',
    relatedServiceType: 'venue',
    relatedEnquiryId: venueReminderId,
  }).lean();
  const catUserNotif = await Notification.findOne({
    recipient: userA._id,
    type: 'tasting_reminder_2day',
    relatedServiceType: 'catering',
    relatedEnquiryId: cateringInquiryId,
  }).lean();
  const catVendorNotif = await Notification.findOne({
    recipient: vendorB._id,
    type: 'tasting_reminder_2day',
    relatedServiceType: 'catering',
    relatedEnquiryId: cateringInquiryId,
  }).lean();

  assert.match(venueUserNotif.message, /Reminder from Admin: Your scheduled venue visit with Royal Heritage Hospitality/);
  assert.match(venueVendorNotif.message, /Reminder from Admin: Client Kabir Mehta is scheduled to visit your venue/);
  assert.match(catUserNotif.message, /Reminder from Admin: Your scheduled catering food tasting with Maharaja Feast Caterers/);
  assert.match(catVendorNotif.message, /Reminder from Admin: Client Riya Sharma is scheduled to attend a food tasting session with you/);

  // Re-running must deduplicate (0 sent)
  const reminderRun2 = await triggerAppointmentReminders({ user: { id: admin._id.toString(), role: 'admin' } }, {
    statusCode: 200,
    status(c) { this.statusCode = c; return this; },
    json(p) { this.body = p; return this; },
  });
  assert.equal(reminderRun2.body.data.venueRemindersSent, 0);
  assert.equal(reminderRun2.body.data.cateringRemindersSent, 0);

  // Admin upcoming & enriched inquiries check (including Decorator)
  const decEnqRes = await invoke(createDecoratorEnquiry, {
    user: { id: userA._id.toString(), role: 'user' },
    body: {
      decoratorId: pendingDecoRes.body.data._id.toString(),
      eventType: 'Sangeet',
      eventDate: isoDaysFromNow(48).slice(0, 10),
      guestCount: 220,
      city: 'Udaipur',
    },
  });
  assert.equal(decEnqRes.statusCode, 201);
  const decoratorEnquiryId = decEnqRes.body.data._id.toString();

  const adminEnqRes = await invoke(listAdminEnquiries, { query: { type: 'all' } });
  assert.equal(adminEnqRes.statusCode, 200);
  assert.equal(adminEnqRes.body.stats.venue >= 2, true);
  assert.equal(adminEnqRes.body.stats.catering, 1);
  assert.equal(adminEnqRes.body.stats.decorator, 1);
  const adminCatRow = adminEnqRes.body.data.find((r) => r._id.toString() === cateringInquiryId);
  assert.equal(adminCatRow.vendorPhone, '9988770000');
  assert.equal(adminCatRow.financialSummary.finalAmount, 450000);
  assert.equal(adminCatRow.appointmentSummary.reminderSent, true);

  const upcomingRes = await invoke(listUpcomingAppointments, { query: { days: '7' } });
  assert.equal(upcomingRes.statusCode, 200);
  assert.equal(upcomingRes.body.data.length >= 2, true);

  // 5. Universal Inquiry-Isolated Chat across Venue, Catering, and Decoration
  const sendV1 = await invoke(sendInquiryMessage, {
    user: { id: userA._id.toString(), role: 'user' },
    params: { serviceType: 'venue', inquiryId: venueEnquiryId },
    body: { message: 'Hi, is early check-in possible?' },
  });
  assert.equal(sendV1.statusCode, 201);
  assert.equal(sendV1.body.data.service_type, 'venue');
  assert.equal(sendV1.body.data.sender_role, 'User');

  const sendC1 = await invoke(sendInquiryMessage, {
    user: { id: userA._id.toString(), role: 'user' },
    params: { serviceType: 'catering', inquiryId: cateringInquiryId },
    body: { message: 'Please include Jain options in Day 2.' },
  });
  assert.equal(sendC1.statusCode, 201);

  const sendD1 = await invoke(sendInquiryMessage, {
    user: { id: userA._id.toString(), role: 'user' },
    params: { serviceType: 'decoration', inquiryId: decoratorEnquiryId },
    body: { message: 'Can we see marigold stage photos?' },
  });
  assert.equal(sendD1.statusCode, 201);

  // Strict room isolation: venue chat does NOT leak catering or decoration messages
  const venueMsgsAsVendorA = await invoke(getInquiryMessages, {
    user: { id: vendorA._id.toString(), role: 'vendor' },
    params: { serviceType: 'venue', inquiryId: venueEnquiryId },
  });
  assert.equal(venueMsgsAsVendorA.body.data.length, 1);
  assert.equal(venueMsgsAsVendorA.body.data[0].message, 'Hi, is early check-in possible?');

  // Unauthorized user cannot read or send in another user's inquiry room
  const forbiddenRead = await invoke(getInquiryMessages, {
    user: { id: userB._id.toString(), role: 'user' },
    params: { serviceType: 'venue', inquiryId: venueEnquiryId },
  });
  assert.equal(forbiddenRead.statusCode, 403);

  // VendorB sees unread count 2 across catering + decoration, then marks decoration read -> 1 left
  const unreadBefore = await invoke(getUnreadCounts, {
    user: { id: vendorB._id.toString(), role: 'vendor' },
    query: {},
  });
  assert.equal(unreadBefore.body.data.totalUnread, 2);

  await invoke(markInquiryMessagesRead, {
    user: { id: vendorB._id.toString(), role: 'vendor' },
    params: { serviceType: 'decoration', inquiryId: decoratorEnquiryId },
  });

  const unreadAfter = await invoke(getUnreadCounts, {
    user: { id: vendorB._id.toString(), role: 'vendor' },
    query: {},
  });
  assert.equal(unreadAfter.body.data.totalUnread, 1);
  assert.equal(await ChatMessage.countDocuments(), 3);
});
