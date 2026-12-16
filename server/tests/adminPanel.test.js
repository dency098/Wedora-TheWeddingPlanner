const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../src/models/User');
const Vendor = require('../src/models/Vendor');
const Venue = require('../src/models/Venue');
const Catering = require('../src/models/Catering');
const Decorator = require('../src/models/Decorator');
const Review = require('../src/models/Review');
const {
  getAdminOverview,
  listAdminUsers,
  listAdminEnquiries,
  listAdminReviews,
  moderateAdminReview,
} = require('../src/controllers/adminController');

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

test('Admin controller: overview, users/vendors directory, enquiries, and review moderation', async () => {
  const mongo = await MongoMemoryServer.create();
  try {
    await mongoose.connect(mongo.getUri());

    const vendor = await Vendor.create({
      name: 'Meera Shah',
      email: 'meera.vendor@example.test',
      password: 'hashed-password',
      businessName: 'Royal Heritage Weddings',
      phone: '9876543210',
      role: 'vendor',
      isEmailVerified: true,
    });

    const user = await User.create({
      name: 'Aarav Patel',
      email: 'aarav@example.test',
      password: 'hashed-password',
      phone: '9123456789',
      role: 'user',
      isEmailVerified: true,
    });

    await Venue.create({
      vendor: vendor._id,
      venueName: 'Palace Courtyard',
      venueType: 'Heritage Palace',
      description: 'Grand palace venue for luxury weddings.',
      address: '101 Ring Road',
      city: 'Surat',
      state: 'Gujarat',
      minimumGuests: 100,
      maximumGuests: 800,
      seatingCapacity: 500,
      startingPrice: 250000,
      priceType: 'Per Day',
      coverImage: 'https://example.com/venue.jpg',
      approvalStatus: 'pending',
    });

    await Catering.create({
      vendor: vendor._id,
      companyName: 'Royal Feast Kitchen',
      contactPerson: 'Meera Shah',
      dietaryType: 'Veg',
      minCapacity: 100,
      maxCapacity: 1000,
      pricePerPlate: 1200,
      approvalStatus: 'approved',
      isActive: true,
      city: 'Surat',
    });

    await Decorator.create({
      vendor: vendor._id,
      businessName: 'Marigold & Gold',
      description: 'Bespoke floral mandap and stage styling.',
      contactNumber: '9876543210',
      email: 'meera.vendor@example.test',
      city: 'Ahmedabad',
      startingPrice: 60000,
      decorationServices: ['Mandap Decoration'],
      approvalStatus: 'approved',
      isActive: true,
    });

    const review = await Review.create({
      user: user._id,
      vendor: vendor._id,
      serviceType: 'Catering',
      referenceId: new mongoose.Types.ObjectId(),
      rating: 5,
      feedback: 'Exceptional food quality and timely setup.',
      isApproved: true,
    });

    const overviewRes = await invoke(getAdminOverview, { user: { id: 'admin1', role: 'admin' } });
    assert.equal(overviewRes.statusCode, 200);
    assert.equal(overviewRes.body.data.services.venues.pending, 1);
    assert.equal(overviewRes.body.data.services.catering.approved, 1);
    assert.equal(overviewRes.body.data.services.decorators.approved, 1);
    assert.equal(overviewRes.body.data.people.usersCount, 1);
    assert.equal(overviewRes.body.data.people.vendorsCount, 1);
    assert.equal(overviewRes.body.data.pendingQueue.length, 1);

    const usersRes = await invoke(listAdminUsers, { query: { role: 'all', search: 'Royal' } });
    assert.equal(usersRes.statusCode, 200);
    assert.equal(usersRes.body.data.vendors.length, 1);
    assert.equal(usersRes.body.data.vendors[0].serviceCounts.venues, 1);
    assert.equal(usersRes.body.data.vendors[0].serviceCounts.catering, 1);
    assert.equal(usersRes.body.data.vendors[0].serviceCounts.decorators, 1);

    const enqRes = await invoke(listAdminEnquiries, { query: { type: 'all' } });
    assert.equal(enqRes.statusCode, 200);
    assert.deepEqual(enqRes.body.data, []);

    const revModRes = await invoke(moderateAdminReview, {
      params: { id: review._id.toString() },
      body: { isApproved: false },
    });
    assert.equal(revModRes.statusCode, 200);
    assert.equal(revModRes.body.data.isApproved, false);

    const revListRes = await invoke(listAdminReviews, { query: { filter: 'hidden' } });
    assert.equal(revListRes.statusCode, 200);
    assert.equal(revListRes.body.data.length, 1);
    assert.equal(revListRes.body.stats.hidden, 1);
  } finally {
    await mongoose.disconnect();
    await mongo.stop();
  }
});
