const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const User = require('../src/models/User');
const Vendor = require('../src/models/Vendor');
const Admin = require('../src/models/Admin');
const Venue = require('../src/models/Venue');
const Catering = require('../src/models/Catering');
const Decorator = require('../src/models/Decorator');
const VenueBooking = require('../src/models/VenueBooking');
const VenueEnquiry = require('../src/models/VenueEnquiry');
const CateringInquiry = require('../src/models/CateringInquiry');
const DecoratorEnquiry = require('../src/models/DecoratorEnquiry');
const Notification = require('../src/models/Notification');

const { setEmailTestObserver, clearEmailTestObserver } = require('../src/utils/sendEmail');
const { runAppointmentReminders, runPendingPaymentReminders } = require('../src/utils/appointmentReminders');
const {
  createBooking,
  createBookingQuotation,
  respondToBookingQuotation,
  cancelUserBooking,
  completeAdminBooking,
} = require('../src/controllers/bookingController');
const {
  createEnquiry: createVenueEnquiry,
  respondToEnquiryVisit,
} = require('../src/controllers/venueEnquiryController');
const {
  createInquiry: createCateringInquiry,
  vendorTastingAction,
  sendQuotation: sendCateringQuotation,
  updateInquiryStatus: updateCateringStatus,
} = require('../src/controllers/cateringInquiryController');
const {
  createEnquiry: createDecoratorEnquiry,
  sendQuotation: sendDecoratorQuotation,
  respondToQuotationUser: respondDecoratorQuotation,
} = require('../src/controllers/decoratorEnquiryController');
const { createPaymentHandlers } = require('../src/controllers/paymentController');
const { createVenue, moderateVenue } = require('../src/controllers/venueController');
const { createReview } = require('../src/controllers/reviewController');
const { moderateAdminReview } = require('../src/controllers/adminController');
const { sendInquiryMessage } = require('../src/controllers/chatController');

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
  let nextErr = null;
  await handler(req, response, (err) => {
    if (err) nextErr = err;
  });
  if (nextErr) throw nextErr;
  return response;
};

const futureIso = (days) => {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

test('Comprehensive Wedora email notifications across bookings, enquiries, quotations, payments, reminders, moderation, reviews, chat, and failure resilience', async (t) => {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const capturedEmails = [];
  setEmailTestObserver((mail) => {
    capturedEmails.push(mail);
  });

  t.after(async () => {
    clearEmailTestObserver();
    await mongoose.disconnect();
    await mongod.stop();
  });

  const customer = await User.create({
    name: 'Aarav Patel <VIP>',
    email: 'aarav.patel@example.com',
    phone: '9876543210',
    password: 'Password@123',
    role: 'user',
    isEmailVerified: true,
  });

  const adminAcc = await Admin.create({
    name: 'Wedora Admin',
    email: 'ops.admin@wedora-test.in',
    password: 'Password@123',
    role: 'admin',
    isEmailVerified: true,
  });

  const vendor = await Vendor.create({
    name: 'Meera Desai',
    businessName: 'Tapti Heritage Weddings',
    email: 'meera.vendor@example.com',
    phone: '9825104400',
    password: 'Password@123',
    role: 'vendor',
    isEmailVerified: true,
  });

  // 1. Service submission + Admin moderation emails
  capturedEmails.length = 0;
  const venueCreateRes = await invoke(createVenue, {
    user: { id: vendor._id.toString(), role: 'vendor' },
    body: {
      venueName: 'Navratna Banquet Hall',
      description: 'Luxury heritage banquet venue in Surat.',
      venueType: 'Banquet Hall',
      priceType: 'Per Day / Per Event',
      city: 'Surat',
      state: 'Gujarat',
      area: 'Piplod',
      address: 'Dumas Road, Piplod, Surat',
      minimumGuests: 100,
      maximumGuests: 800,
      seatingCapacity: 600,
      startingPrice: 150000,
      coverImage: '/uploads/demo/venues/venue-1-cover.jpg',
    },
  });
  assert.equal(venueCreateRes.statusCode, 201);
  assert.ok(capturedEmails.some((e) => e.to === adminAcc.email && e.subject.includes('Navratna Banquet Hall')));

  const venueId = venueCreateRes.body.data._id.toString();
  capturedEmails.length = 0;
  const modRes = await invoke(moderateVenue, {
    user: { id: adminAcc._id.toString(), role: 'admin' },
    params: { id: venueId },
    body: { approvalStatus: 'approved' },
  });
  assert.equal(modRes.statusCode, 200);
  const vendorApproveMail = capturedEmails.find((e) => e.to === vendor.email);
  assert.ok(vendorApproveMail);
  assert.match(vendorApproveMail.html, /WEDORA/);
  assert.match(vendorApproveMail.html, /Approved/);
  assert.match(vendorApproveMail.html, /\/vendor\/services/);

  const catering = await Catering.create({
    vendor: vendor._id,
    companyName: 'Surti Royal Patara',
    contactPerson: 'Meera Desai',
    contactPhone: '9825104400',
    contactEmail: 'patara@example.com',
    city: 'Surat',
    area: 'Adajan',
    minCapacity: 100,
    maxCapacity: 1000,
    dietaryType: 'Veg',
    pricePerPlate: 900,
    approvalStatus: 'approved',
    isActive: true,
  });

  const decorator = await Decorator.create({
    vendor: vendor._id,
    businessName: 'Phoolwari Mandap Atelier',
    description: 'Floral wedding decor specialists.',
    contactNumber: '9825104400',
    email: vendor.email,
    city: 'Surat',
    area: 'Vesu',
    yearsOfExperience: 8,
    decorationServices: ['Mandap', 'Floral Design'],
    startingPrice: 125000,
    approvalStatus: 'approved',
    isActive: true,
  });

  // 2. Venue Booking lifecycle + Failed operation sends 0 emails + XSS escaping check
  capturedEmails.length = 0;
  const invalidBooking = await invoke(createBooking, {
    user: { id: customer._id.toString(), role: 'user' },
    body: { venueId, eventDate: '2020-01-01', guestCount: 300, eventType: 'Wedding' },
  });
  assert.equal(invalidBooking.statusCode, 400);
  assert.equal(capturedEmails.length, 0, 'Failed booking must never dispatch emails');

  const bookingRes = await invoke(createBooking, {
    user: { id: customer._id.toString(), role: 'user' },
    body: {
      venueId,
      eventDate: futureIso(20),
      guestCount: 300,
      eventType: 'Wedding',
      message: '<script>alert("xss")</script> Need evening lights',
    },
  });
  assert.equal(bookingRes.statusCode, 201);
  const bookingId = bookingRes.body.data._id.toString();
  assert.ok(capturedEmails.some((e) => e.to === customer.email && e.subject.includes('New Booking Request Received')));
  assert.ok(capturedEmails.some((e) => e.to === vendor.email && e.subject.includes('New Booking Request Received')));
  assert.ok(capturedEmails.some((e) => e.to === adminAcc.email && e.subject.includes('[Admin]')));
  const vendorBookMail = capturedEmails.find((e) => e.to === vendor.email);
  assert.ok(!vendorBookMail.html.includes('<script>alert'), 'HTML must escape user-supplied strings');
  assert.ok(vendorBookMail.html.includes('&lt;script&gt;alert'));

  // Booking Quotation Email includes Base, Guests, Extra, Total, Advance, Remaining
  capturedEmails.length = 0;
  const quoteRes = await invoke(createBookingQuotation, {
    user: { id: vendor._id.toString(), role: 'vendor' },
    params: { id: bookingId },
    body: {
      baseVenuePrice: 150000,
      extraCharges: 25000,
      extraChargeDetails: 'Sound and lighting',
      advancePercentage: 30,
      vendorMessage: 'Custom quotation ready.',
    },
  });
  assert.equal(quoteRes.statusCode, 200);
  const customerQuoteMail = capturedEmails.find((e) => e.to === customer.email);
  assert.ok(customerQuoteMail);
  assert.match(customerQuoteMail.text, /Base Price:\s*₹1,50,000/);
  assert.match(customerQuoteMail.text, /Guest Count:\s*300 guests/);
  assert.match(customerQuoteMail.text, /Extra \/ Event Charges:\s*₹25,000/);
  assert.match(customerQuoteMail.text, /Total Quotation Amount:/);
  assert.match(customerQuoteMail.text, /Advance Amount Required:/);
  assert.match(customerQuoteMail.text, /Remaining Balance:/);

  // Accept Quotation -> Confirms Booking & notifies Customer + Vendor + Admin
  capturedEmails.length = 0;
  const acceptQuoteRes = await invoke(respondToBookingQuotation, {
    user: { id: customer._id.toString(), role: 'user' },
    params: { id: bookingId },
    body: { status: 'accepted' },
  });
  assert.equal(acceptQuoteRes.statusCode, 200);
  assert.equal(capturedEmails.filter((e) => e.to === customer.email).length, 1);
  assert.equal(capturedEmails.filter((e) => e.to === vendor.email).length, 1);
  assert.equal(capturedEmails.filter((e) => e.to === adminAcc.email).length, 1);

  // Pending Advance Payment Reminder + Deduplication
  capturedEmails.length = 0;
  const payRem1 = await runPendingPaymentReminders();
  assert.equal(payRem1.remindersProcessed, 1);
  assert.ok(capturedEmails.some((e) => e.to === customer.email && e.subject.includes('Pending Advance Payment Reminder')));
  capturedEmails.length = 0;
  await runPendingPaymentReminders();
  assert.equal(capturedEmails.length, 0, 'Pending payment reminder must not send duplicates on same day');

  // 3. Venue Visit Enquiry + 2-Day Visit Reminder + Dedup
  const twoDaysOut = futureIso(2);
  capturedEmails.length = 0;
  const venueEnqRes = await invoke(createVenueEnquiry, {
    user: { id: customer._id.toString(), role: 'user' },
    body: {
      venueId,
      city: 'Surat',
      eventType: 'Wedding',
      eventDate: futureIso(45),
      guestCount: 250,
      message: 'Would like to inspect the hall',
      visitRequest: {
        requested: true,
        preferredDate: twoDaysOut,
        preferredTime: '11:30',
        visitorCount: 4,
      },
    },
  });
  assert.equal(venueEnqRes.statusCode, 201);
  const venueEnquiryId = venueEnqRes.body.data._id.toString();
  assert.ok(capturedEmails.some((e) => e.to === vendor.email && e.subject.includes('Venue Enquiry')));
  assert.ok(capturedEmails.some((e) => e.to === customer.email));

  capturedEmails.length = 0;
  await invoke(respondToEnquiryVisit, {
    user: { id: vendor._id.toString(), role: 'vendor' },
    params: { id: venueEnquiryId },
    body: { action: 'accepted', vendorMessage: 'Welcome at 11:30 AM.' },
  });
  assert.ok(capturedEmails.some((e) => e.to === customer.email && e.subject.includes('Venue Visit Confirmed')));

  // Catering Enquiry + Tasting Scheduled + Quotation + Payment
  capturedEmails.length = 0;
  const catEnqRes = await invoke(createCateringInquiry, {
    user: { id: customer._id.toString(), role: 'user' },
    body: {
      cateringId: catering._id.toString(),
      city: 'Surat',
      eventType: 'Wedding',
      eventDate: futureIso(50),
      guestCount: 350,
      tastingRequest: {
        requested: true,
        preferredDate: twoDaysOut,
        preferredTime: '14:00',
        numberOfPeople: 4,
      },
    },
  });
  assert.equal(catEnqRes.statusCode, 201);
  const catId = catEnqRes.body.data._id.toString();
  assert.ok(capturedEmails.some((e) => e.to === vendor.email && e.subject.includes('Catering Enquiry')));

  await invoke(vendorTastingAction, {
    user: { id: vendor._id.toString(), role: 'vendor' },
    params: { id: catId },
    body: { action: 'accept', vendorResponseMessage: 'Tasting menu ready.' },
  });

  // Trigger 2-Day Reminders for both Venue Visit & Catering Tasting
  capturedEmails.length = 0;
  const remRes = await runAppointmentReminders();
  assert.equal(remRes.totalNotificationsCreated, 4);
  assert.equal(capturedEmails.filter((e) => e.to === customer.email).length, 2);
  assert.equal(capturedEmails.filter((e) => e.to === vendor.email).length, 2);
  assert.ok(capturedEmails.some((e) => e.text.includes('Piplod, Surat')));

  // Repeat reminder run produces 0 duplicate emails & 0 notifications
  capturedEmails.length = 0;
  const remRes2 = await runAppointmentReminders();
  assert.equal(remRes2.totalNotificationsCreated, 0);
  assert.equal(capturedEmails.length, 0);

  // Send Catering Quote + Accept + Razorpay Payment Verification (no duplicate emails on retry!)
  await invoke(sendCateringQuotation, {
    user: { id: vendor._id.toString(), role: 'vendor' },
    params: { id: catId },
    body: { basePackagePrice: 40000, advancePercentage: 25, gstPercentage: 0 },
  });
  await invoke(updateCateringStatus, {
    user: { id: customer._id.toString(), role: 'user' },
    params: { id: catId },
    body: { action: 'accept' },
  });

  const secret = 'test_rzp_secret_123';
  const orderId = 'order_test_001';
  const paymentId = 'pay_test_001';
  const expectedPaise = 10000 * 100; // 25% of 40000 = 10000
  const sig = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

  const paymentHandlers = createPaymentHandlers({
    env: { RAZORPAY_KEY_ID: 'rzp_test_key', RAZORPAY_KEY_SECRET: secret },
    gatewayProvider: () => ({
      orders: { create: async () => ({ id: orderId, amount: expectedPaise, currency: 'INR', status: 'created' }) },
      payments: { fetch: async () => ({ id: paymentId, order_id: orderId, amount: expectedPaise, currency: 'INR', status: 'captured' }) },
    }),
  });

  await invoke(paymentHandlers.createAdvanceOrder, {
    user: { id: customer._id.toString(), role: 'user' },
    params: { serviceType: 'catering', id: catId },
    body: {},
  });

  capturedEmails.length = 0;
  const verifyPayRes = await invoke(paymentHandlers.verifyAdvancePayment, {
    user: { id: customer._id.toString(), role: 'user' },
    params: { serviceType: 'catering', id: catId },
    body: { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sig },
  });
  assert.equal(verifyPayRes.statusCode, 200);
  assert.equal(await Notification.countDocuments({ type: 'advance_payment_received', relatedEnquiryId: catId }), 1);
  assert.ok(capturedEmails.some((e) => e.to === customer.email && e.subject.includes('Payment Receipt')));
  assert.ok(capturedEmails.some((e) => e.to === vendor.email && e.subject.includes('Advance Payment Received')));
  assert.ok(capturedEmails.some((e) => e.to === adminAcc.email && e.subject.includes('Advance Payment Captured')));

  // Re-calling verifyAdvancePayment must NOT emit duplicate emails
  capturedEmails.length = 0;
  const verifyPayRetry = await invoke(paymentHandlers.verifyAdvancePayment, {
    user: { id: customer._id.toString(), role: 'user' },
    params: { serviceType: 'catering', id: catId },
    body: { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sig },
  });
  assert.equal(verifyPayRetry.statusCode, 200);
  assert.equal(capturedEmails.length, 0);

  // 4. Decorator Enquiry & Quotation Response
  capturedEmails.length = 0;
  const decEnqRes = await invoke(createDecoratorEnquiry, {
    user: { id: customer._id.toString(), role: 'user' },
    body: {
      decoratorId: decorator._id.toString(),
      city: 'Surat',
      eventType: 'Wedding',
      eventDate: futureIso(55),
      guestCount: 250,
    },
  });
  assert.equal(decEnqRes.statusCode, 201);
  const decId = decEnqRes.body.data._id.toString();
  await invoke(sendDecoratorQuotation, {
    user: { id: vendor._id.toString(), role: 'vendor' },
    params: { id: decId },
    body: { baseDecorationPrice: 125000, advancePercentage: 30 },
  });
  await invoke(respondDecoratorQuotation, {
    user: { id: customer._id.toString(), role: 'user' },
    params: { id: decId },
    body: { action: 'accept' },
  });
  assert.ok(capturedEmails.some((e) => e.to === vendor.email && e.subject.includes('Decoration Quotation Accepted')));

  // 5. Chat Notification + Rapid Cooldown Dedup
  capturedEmails.length = 0;
  await invoke(sendInquiryMessage, {
    user: { id: customer._id.toString(), role: 'user' },
    params: { serviceType: 'catering', inquiryId: catId },
    body: { message: 'Hello, can we include Jain saffron jalebi?' },
  });
  await invoke(sendInquiryMessage, {
    user: { id: customer._id.toString(), role: 'user' },
    params: { serviceType: 'catering', inquiryId: catId },
    body: { message: 'Second quick follow-up within same window.' },
  });
  // Both in-app notifications exist, but only 1 chat email is sent inside the cooldown bucket
  assert.equal(await Notification.countDocuments({ type: 'chat_message', relatedEnquiryId: catId }), 2);
  assert.equal(capturedEmails.filter((e) => e.to === vendor.email && e.subject.includes('Catering Message')).length, 1);

  // 6. Booking cancellation & Past booking completion + Review submission & moderation
  await invoke(cancelUserBooking, {
    user: { id: customer._id.toString(), role: 'user' },
    params: { id: bookingId },
    body: { reason: 'Date postponed' },
  });
  assert.ok(capturedEmails.some((e) => e.to === vendor.email && e.subject.includes('Venue Booking Cancelled')));

  const pastBooking = await VenueBooking.create({
    user: customer._id,
    vendor: vendor._id,
    venue: venueId,
    eventDate: new Date(Date.UTC(2020, 0, 1)),
    guestCount: 200,
    eventType: 'Wedding',
    estimatedPrice: 150000,
    status: 'confirmed',
  });
  capturedEmails.length = 0;
  await invoke(completeAdminBooking, {
    user: { id: adminAcc._id.toString(), role: 'admin' },
    params: { id: pastBooking._id.toString() },
  });
  assert.ok(capturedEmails.some((e) => e.to === customer.email && e.subject.includes('Completed')));

  capturedEmails.length = 0;
  const revRes = await invoke(createReview, {
    user: { id: customer._id.toString(), role: 'user' },
    body: {
      vendorId: vendor._id.toString(),
      serviceType: 'Venue',
      referenceId: pastBooking._id.toString(),
      rating: 5,
      feedback: 'Outstanding hospitality and hall setup!',
    },
  });
  assert.equal(revRes.statusCode, 201);
  assert.ok(capturedEmails.some((e) => e.to === vendor.email && e.subject.includes('5-Star Customer Review')));
  assert.ok(capturedEmails.some((e) => e.to === adminAcc.email && e.subject.includes('New Customer Review')));

  capturedEmails.length = 0;
  await invoke(moderateAdminReview, {
    user: { id: adminAcc._id.toString(), role: 'admin' },
    params: { id: revRes.body.data._id.toString() },
    body: { isApproved: true },
  });
  assert.ok(capturedEmails.some((e) => e.to === vendor.email && e.subject.includes('Review Approved')));

  // 7. Email Transport Error Resilience: SMTP error must NOT break booking workflow
  setEmailTestObserver(() => {
    throw new Error('Simulated SMTP outage');
  });
  const resilientBooking = await invoke(createBooking, {
    user: { id: customer._id.toString(), role: 'user' },
    body: { venueId, eventDate: futureIso(90), guestCount: 250, eventType: 'Reception', message: 'Still saves even if SMTP fails' },
  });
  assert.equal(resilientBooking.statusCode, 201);
});
