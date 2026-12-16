const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../src/models/User');
const Vendor = require('../src/models/Vendor');
const Venue = require('../src/models/Venue');
const VenueEnquiry = require('../src/models/VenueEnquiry');
const VenueBooking = require('../src/models/VenueBooking');
const Decorator = require('../src/models/Decorator');
const DecoratorEnquiry = require('../src/models/DecoratorEnquiry');
const Catering = require('../src/models/Catering');
const CateringInquiry = require('../src/models/CateringInquiry');
const Notification = require('../src/models/Notification');
const { createPaymentHandlers } = require('../src/controllers/paymentController');
const { listAdminEnquiries } = require('../src/controllers/adminController');
const { getUserEnquiries, getVendorEnquiries } = require('../src/controllers/venueEnquiryController');

const invoke = async (handler, req) => {
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  await handler(req, response, (error) => {
    if (error) throw error;
  });
  return response;
};

test('Razorpay advance orders require accepted quotes and persist verified captured payments across services', async () => {
  const mongo = await MongoMemoryServer.create();
  try {
    await mongoose.connect(mongo.getUri());
    const user = await User.create({
      name: 'Customer',
      email: 'customer-payments@example.test',
      password: 'hashed-password',
      role: 'user',
    });
    const vendor = await Vendor.create({
      name: 'Vendor',
      email: 'vendor-payments@example.test',
      password: 'hashed-password',
      businessName: 'Celebration Services',
      phone: '9876543210',
    });
    const eventDate = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
    const venue = await Venue.create({
      vendor: vendor._id,
      venueName: 'Garden Venue',
      venueType: 'Garden',
      description: 'A venue for celebrations.',
      city: 'Surat',
      state: 'Gujarat',
      address: '1 Wedding Road',
      minimumGuests: 50,
      maximumGuests: 500,
      seatingCapacity: 300,
      startingPrice: 200000,
      priceType: 'Per Event',
      coverImage: 'https://example.test/venue.jpg',
    });
    const venueEnquiry = await VenueEnquiry.create({
      user: user._id,
      vendor: vendor._id,
      venue: venue._id,
      eventType: 'Wedding',
      eventDate,
      city: 'Surat',
      guestCount: 200,
      userName: user.name,
      userEmail: user.email,
      status: 'accepted',
      quotation: {
        baseVenuePrice: 200000,
        grandTotalAmount: 200000,
        finalPayableAmountAfterDiscount: 200000,
        advancePercentage: 20,
        advanceAmount: 40000,
        remainingAmount: 160000,
        sentAt: new Date(),
        quotationStatus: 'accepted',
      },
    });
    const venueBooking = await VenueBooking.create({
      user: user._id,
      vendor: vendor._id,
      venue: venue._id,
      enquiryId: venueEnquiry._id,
      eventDate,
      guestCount: 200,
      eventType: 'Wedding',
      estimatedPrice: 200000,
      status: 'confirmed',
      quotationStatus: 'accepted',
      quotation: {
        baseVenuePrice: 200000,
        extraCharges: 0,
        estimatedTotal: 200000,
        advancePercentage: 20,
        advanceAmount: 40000,
        remainingAmount: 160000,
        sentAt: new Date(),
        quotationStatus: 'accepted',
      },
    });
    venueEnquiry.bookingId = venueBooking._id;
    await venueEnquiry.save();

    const decorator = await Decorator.create({
      vendor: vendor._id,
      businessName: 'Celebration Decor',
      description: 'Wedding decoration services.',
      contactNumber: '9876543210',
      email: vendor.email,
      city: 'Surat',
      startingPrice: 50000,
    });
    const decoratorEnquiry = await DecoratorEnquiry.create({
      user: user._id,
      vendor: vendor._id,
      decorator: decorator._id,
      eventType: 'Wedding',
      eventDate,
      city: 'Surat',
      guestCount: 200,
      userName: user.name,
      userEmail: user.email,
      status: 'accepted',
      quotation: {
        baseDecorationPrice: 50000,
        estimatedTotal: 50000,
        advancePercentage: 30,
        advanceAmount: 15000,
        remainingAmount: 35000,
        quotationStatus: 'accepted',
      },
    });
    const decoratorBooking = await VenueBooking.create({
      user: user._id,
      vendor: vendor._id,
      serviceType: 'decorator',
      decorator: decorator._id,
      enquiryId: decoratorEnquiry._id,
      eventDate,
      guestCount: 200,
      eventType: 'Wedding',
      estimatedPrice: 50000,
      status: 'accepted',
      quotationStatus: 'accepted',
      quotation: {
        baseVenuePrice: 50000,
        extraCharges: 0,
        estimatedTotal: 50000,
        advancePercentage: 30,
        advanceAmount: 15000,
        remainingAmount: 35000,
        sentAt: new Date(),
        quotationStatus: 'accepted',
      },
    });
    decoratorEnquiry.bookingId = decoratorBooking._id;
    await decoratorEnquiry.save();

    const catering = await Catering.create({
      vendor: vendor._id,
      companyName: 'Celebration Catering',
      contactPerson: 'Vendor',
      minCapacity: 50,
      maxCapacity: 500,
      dietaryType: 'Veg',
      pricePerPlate: 1000,
    });
    const cateringInquiry = await CateringInquiry.create({
      user: user._id,
      vendor: vendor._id,
      catering: catering._id,
      eventDate,
      status: 'accepted',
      quotation: {
        estimatedTotal: 100000,
        advancePercentage: 25,
        advanceAmount: 25000,
        remainingAmount: 75000,
        quotationStatus: 'accepted',
      },
    });
    const pendingInquiry = await CateringInquiry.create({
      user: user._id,
      vendor: vendor._id,
      catering: catering._id,
      eventDate,
      status: 'quotation_sent',
      quotation: {
        estimatedTotal: 100000,
        advancePercentage: 25,
        advanceAmount: 25000,
        remainingAmount: 75000,
        quotationStatus: 'sent',
      },
    });

    let orderNumber = 0;
    const orders = new Map();
    const payments = new Map();
    const gateway = {
      orders: {
        create: async (payload) => {
          orderNumber += 1;
          await new Promise((resolve) => setTimeout(resolve, 20));
          const order = {
            id: `order_${orderNumber}`,
            amount: payload.amount,
            currency: payload.currency,
            status: 'created',
          };
          orders.set(order.id, order);
          return order;
        },
        fetch: async (id) => orders.get(id),
        fetchPayments: async (id) => ({
          items: [...payments.values()].filter((payment) => payment.order_id === id),
        }),
      },
      payments: {
        fetch: async (id) => payments.get(id),
        capture: async (id) => {
          const payment = { ...payments.get(id), status: 'captured' };
          payments.set(id, payment);
          return payment;
        },
      },
    };
    const env = {
      RAZORPAY_KEY_ID: 'rzp_test_public_key',
      RAZORPAY_KEY_SECRET: 'test-secret',
    };
    const { createAdvanceOrder, verifyAdvancePayment } = createPaymentHandlers({
      gatewayProvider: () => gateway,
      env,
    });

    const payAdvance = async (serviceType, id, quotedAdvanceAmount, expectedPayableAmount) => {
      const orderResponse = await invoke(createAdvanceOrder, {
        params: { serviceType, id: String(id) },
        user: { id: String(user._id), role: 'user' },
      });
      assert.equal(orderResponse.statusCode, 201);
      assert.equal(orderResponse.body.data.amount, expectedPayableAmount * 100);
      assert.equal(orderResponse.body.data.quotedAdvanceAmount, quotedAdvanceAmount);
      assert.equal(orderResponse.body.data.payableAmount, expectedPayableAmount);
      assert.equal(orderResponse.body.data.testModeCapped, expectedPayableAmount < quotedAdvanceAmount);
      const orderId = orderResponse.body.data.orderId;
      const paymentId = `payment_${orderId}`;
      payments.set(paymentId, {
        id: paymentId,
        order_id: orderId,
        amount: expectedPayableAmount * 100,
        currency: 'INR',
        status: 'authorized',
      });
      const signature = crypto
        .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
      const invalidResponse = await invoke(verifyAdvancePayment, {
        params: { serviceType, id: String(id) },
        user: { id: String(user._id), role: 'user' },
        body: {
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: '0'.repeat(64),
        },
      });
      assert.equal(invalidResponse.statusCode, 400);

      const details = {
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
      };
      const verification = await invoke(verifyAdvancePayment, {
        params: { serviceType, id: String(id) },
        user: { id: String(user._id), role: 'user' },
        body: details,
      });
      assert.equal(verification.statusCode, 200);
      assert.equal(verification.body.data.paid, true);
      assert.equal(verification.body.data.paymentReference, paymentId);
      assert.equal(verification.body.data.paymentMethod, 'Razorpay');
      assert.ok(verification.body.data.advancePaidAt);
      const duplicateVerification = await invoke(verifyAdvancePayment, {
        params: { serviceType, id: String(id) },
        user: { id: String(user._id), role: 'user' },
        body: details,
      });
      assert.equal(duplicateVerification.statusCode, 200);
      assert.equal(duplicateVerification.body.data.paymentReference, paymentId);
      assert.ok(duplicateVerification.body.data.advancePaidAt);
      return paymentId;
    };

    const unauthorizedOrder = await invoke(createAdvanceOrder, {
      params: { serviceType: 'catering', id: String(pendingInquiry._id) },
      user: { id: String(user._id), role: 'user' },
    });
    assert.equal(unauthorizedOrder.statusCode, 409);

    const concurrentInquiry = await CateringInquiry.create({
      user: user._id,
      vendor: vendor._id,
      catering: catering._id,
      eventDate,
      status: 'accepted',
      quotation: {
        estimatedTotal: 100000,
        advancePercentage: 25,
        advanceAmount: 25000,
        remainingAmount: 75000,
        quotationStatus: 'accepted',
      },
    });
    const concurrentOrders = await Promise.all([
      invoke(createAdvanceOrder, {
        params: { serviceType: 'catering', id: String(concurrentInquiry._id) },
        user: { id: String(user._id), role: 'user' },
      }),
      invoke(createAdvanceOrder, {
        params: { serviceType: 'catering', id: String(concurrentInquiry._id) },
        user: { id: String(user._id), role: 'user' },
      }),
    ]);
    assert.deepEqual(concurrentOrders.map((response) => response.statusCode).sort(), [201, 409]);

    const liveInquiry = await CateringInquiry.create({
      user: user._id,
      vendor: vendor._id,
      catering: catering._id,
      eventDate,
      status: 'accepted',
      quotation: {
        estimatedTotal: 120000,
        advancePercentage: 25,
        advanceAmount: 30000,
        remainingAmount: 90000,
        quotationStatus: 'accepted',
      },
    });
    const liveEnv = {
      RAZORPAY_KEY_ID: 'rzp_live_public_key',
      RAZORPAY_KEY_SECRET: 'live-test-secret',
    };
    const liveHandlers = createPaymentHandlers({ gatewayProvider: () => gateway, env: liveEnv });
    const liveOrderResponse = await invoke(liveHandlers.createAdvanceOrder, {
      params: { serviceType: 'catering', id: String(liveInquiry._id) },
      user: { id: String(user._id), role: 'user' },
    });
    assert.equal(liveOrderResponse.statusCode, 201);
    assert.equal(liveOrderResponse.body.data.amount, 30000 * 100);
    assert.equal(liveOrderResponse.body.data.testModeCapped, false);

    const venuePaymentId = await payAdvance('venue', venueEnquiry._id, 40000, 15000);
    const decoratorPaymentId = await payAdvance('decorator', decoratorEnquiry._id, 15000, 15000);
    const cateringPaymentId = await payAdvance('catering', cateringInquiry._id, 25000, 15000);

    const [paidVenue, paidVenueBooking, paidDecorator, paidDecoratorBooking, paidCatering] = await Promise.all([
      VenueEnquiry.findById(venueEnquiry._id),
      VenueBooking.findById(venueBooking._id),
      DecoratorEnquiry.findById(decoratorEnquiry._id),
      VenueBooking.findById(decoratorBooking._id),
      CateringInquiry.findById(cateringInquiry._id),
    ]);
    assert.equal(paidVenue.advancePaid, true);
    assert.equal(paidVenue.razorpayPaymentId, venuePaymentId);
    assert.equal(paidVenue.quotation.advanceAmount, 40000);
    assert.equal(paidVenue.advancePaidAmount, 15000);
    assert.equal(paidVenue.razorpayOrderAmount, 1500000);
    assert.equal(paidVenue.status, 'confirmed');
    assert.equal(paidVenueBooking.status, 'confirmed');
    assert.equal(paidVenueBooking.paymentReference, venuePaymentId);
    assert.equal(paidDecorator.advancePaid, true);
    assert.equal(paidDecorator.razorpayPaymentId, decoratorPaymentId);
    assert.equal(paidDecorator.quotation.advanceAmount, 15000);
    assert.equal(paidDecorator.status, 'confirmed');
    assert.equal(paidDecoratorBooking.status, 'confirmed');
    assert.equal(paidDecoratorBooking.paymentReference, decoratorPaymentId);
    assert.equal(paidCatering.advancePaid, true);
    assert.equal(paidCatering.status, 'confirmed');
    assert.equal(paidCatering.quotation.advanceAmount, 25000);
    assert.equal(paidCatering.advancePaidAmount, 15000);
    assert.equal(await Notification.countDocuments({ type: 'advance_payment_received' }), 3);

    const userVenueResponse = await invoke(getUserEnquiries, { user: { id: String(user._id) } });
    const vendorVenueResponse = await invoke(getVendorEnquiries, { user: { id: String(vendor._id) } });
    const userVenueRow = userVenueResponse.body.data.find((item) => item._id.toString() === venueEnquiry._id.toString());
    const vendorVenueRow = vendorVenueResponse.body.data.find((item) => item._id.toString() === venueEnquiry._id.toString());
    for (const venueRow of [userVenueRow, vendorVenueRow]) {
      assert.equal(venueRow.advancePaid, true);
      assert.equal(venueRow.advancePaidAmount, 15000);
      assert.equal(venueRow.paymentReference, venuePaymentId);
      assert.ok(venueRow.advancePaidAt);
    }

    const adminResponse = await invoke(listAdminEnquiries, { query: { type: 'all' } });
    const adminDecoratorRow = adminResponse.body.data.find((item) => item._id.toString() === decoratorEnquiry._id.toString());
    assert.equal(adminDecoratorRow.financialSummary.depositStatus, 'Paid');
    assert.equal(adminDecoratorRow.financialSummary.advancePaid, true);
    assert.equal(adminDecoratorRow.financialSummary.advancePaidAmount, 15000);
    assert.equal(adminDecoratorRow.financialSummary.paymentReference, decoratorPaymentId);
    assert.ok(adminDecoratorRow.financialSummary.advancePaidAt);
    const adminVenueRow = adminResponse.body.data.find((item) => item._id.toString() === venueEnquiry._id.toString());
    const adminCateringRow = adminResponse.body.data.find((item) => item._id.toString() === cateringInquiry._id.toString());
    assert.equal(adminVenueRow.financialSummary.depositStatus, 'Paid');
    assert.equal(adminVenueRow.financialSummary.advanceAmount, 40000);
    assert.equal(adminVenueRow.financialSummary.advancePaidAmount, 15000);
    assert.equal(adminVenueRow.financialSummary.paymentReference, venuePaymentId);
    assert.ok(adminVenueRow.financialSummary.advancePaidAt);
    assert.equal(adminCateringRow.financialSummary.depositStatus, 'Paid');
    assert.equal(adminCateringRow.financialSummary.advanceAmount, 25000);
    assert.equal(adminCateringRow.financialSummary.advancePaidAmount, 15000);
    assert.equal(adminCateringRow.financialSummary.paymentReference, cateringPaymentId);
    assert.ok(adminCateringRow.financialSummary.advancePaidAt);
    assert.equal(adminCateringRow.workflowStage, 'Booking Confirmed');
  } finally {
    await mongoose.disconnect();
    await mongo.stop();
  }
});
