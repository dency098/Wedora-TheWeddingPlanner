const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../src/models/User');
const Vendor = require('../src/models/Vendor');
const Venue = require('../src/models/Venue');
const VenueBooking = require('../src/models/VenueBooking');
const VenueEnquiry = require('../src/models/VenueEnquiry');
const {
  createEnquiry,
  getVendorEnquiries,
  getUserEnquiries,
  createOrUpdateQuotation,
  respondToQuotationUser,
  requestEnquiryVisit,
} = require('../src/controllers/venueEnquiryController');
const { getAdminOverview, listAdminEnquiries } = require('../src/controllers/adminController');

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

const dateAfterDays = (days) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

test('Venue single-step Respond with Quotation, zero duplicate records, direct acceptance & visit request', async () => {
  const mongo = await MongoMemoryServer.create();
  try {
    await mongoose.connect(mongo.getUri());

    const vendor = await Vendor.create({
      name: 'Palace Host',
      email: 'palacehost@example.test',
      password: 'hashed-password',
      businessName: 'Palace Weddings',
      phone: '9876543210',
      role: 'vendor',
      isEmailVerified: true,
    });

    const user = await User.create({
      name: 'Riya Mehta',
      email: 'riya@example.test',
      password: 'hashed-password',
      role: 'user',
      isEmailVerified: true,
    });

    const venue = await Venue.create({
      vendor: vendor._id,
      venueName: 'Lotus Courtyard',
      venueType: 'Banquet Hall',
      description: 'Wedding venue',
      city: 'Surat',
      state: 'Gujarat',
      address: 'Vesu, Surat',
      minimumGuests: 100,
      maximumGuests: 800,
      seatingCapacity: 800,
      startingPrice: 200000,
      priceType: 'Per Day',
      coverImage: 'https://example.test/lotus.jpg',
      approvalStatus: 'approved',
      isActive: true,
    });

    const eventDate = dateAfterDays(30);
    const created = await invoke(createEnquiry, {
      user: { id: user._id.toString(), role: 'user' },
      body: {
        venueId: venue._id.toString(),
        eventType: 'Wedding',
        eventDate,
        eventSchedule: [{ dayNumber: 1, eventType: 'Wedding', eventDate, timeSlot: 'Full Day', guestCount: 250 }],
        city: 'Surat',
        guestCount: 250,
      },
    });
    assert.equal(created.statusCode, 201);
    const enquiryId = created.body.data._id.toString();

    // Vendor responds in ONE step ("Respond with Quotation") without separate availability step
    const quoted = await invoke(createOrUpdateQuotation, {
      user: { id: vendor._id.toString(), role: 'vendor' },
      params: { id: enquiryId },
      body: {
        baseVenuePrice: 200000,
        eventsBreakdown: [{ eventType: 'Wedding', eventDate, guestCount: 250, charge: 0 }],
        gstPercentage: 18,
        advancePercentage: 30,
        availabilityConfirmed: true,
      },
    });
    assert.equal(quoted.statusCode, 200);
    assert.equal(quoted.body.data.status, 'quotation_sent');
    assert.equal(quoted.body.data.response.availabilityStatus, 'available');
    assert.equal(quoted.body.data.quotation.quotationStatus, 'sent');
    assert.equal(quoted.body.data.quotation.revisionNumber, 1);

    // User directly accepts initial quotation without 404 Data Not Found
    const accepted = await invoke(respondToQuotationUser, {
      user: { id: user._id.toString(), role: 'user' },
      params: { id: enquiryId },
      body: { action: 'accept' },
    });
    assert.equal(accepted.statusCode, 200);
    assert.equal(accepted.body.data.status, 'accepted');
    assert.equal(accepted.body.data.quotation.quotationStatus, 'accepted');

    // No duplicate VenueBooking should be created
    assert.equal(await VenueEnquiry.countDocuments({ user: user._id }), 1);
    assert.equal(await VenueBooking.countDocuments({ venue: venue._id }), 0);

    // User, Vendor, and Admin views each show exactly 1 record
    const userList = await invoke(getUserEnquiries, { user: { id: user._id.toString(), role: 'user' } });
    assert.equal(userList.body.data.length, 1);

    const vendorList = await invoke(getVendorEnquiries, { user: { id: vendor._id.toString(), role: 'vendor' } });
    assert.equal(vendorList.body.data.length, 1);

    const adminEnqList = await invoke(listAdminEnquiries, { query: { type: 'venue' } });
    assert.equal(adminEnqList.body.data.length, 1);

    const adminOverview = await invoke(getAdminOverview, { user: { id: 'admin1', role: 'admin' } });
    assert.equal(adminOverview.body.data.activity.totalRequests, 1);
    assert.equal(adminOverview.body.data.activity.confirmedBookingsCount, 1);
    assert.equal(adminOverview.body.data.activity.estimatedPipelineValue, 236000);

    // User can schedule a venue visit after accepting initial quotation
    const visitRes = await invoke(requestEnquiryVisit, {
      user: { id: user._id.toString(), role: 'user' },
      params: { id: enquiryId },
      body: { preferredDate: dateAfterDays(10), preferredTime: '11:00', visitorCount: 2 },
    });
    assert.equal(visitRes.statusCode, 201);
    assert.equal(visitRes.body.data.visit.status, 'requested');
  } finally {
    await mongoose.disconnect();
    await mongo.stop();
  }
});
