const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../src/models/User');
const Vendor = require('../src/models/Vendor');
const Catering = require('../src/models/Catering');
const CateringInquiry = require('../src/models/CateringInquiry');
const Notification = require('../src/models/Notification');

const {
  createCatering,
  getAdminCaterings,
  moderateCatering,
  getPublicCaterings,
} = require('../src/controllers/cateringController');

const {
  createInquiry,
  getVendorInquiries,
  getUserInquiries,
  vendorTastingAction,
  userTastingAction,
  markTastingOk,
  requestFinalQuotation,
  sendQuotation,
  updateInquiryStatus,
  completeCateringInquiry,
} = require('../src/controllers/cateringInquiryController');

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

test('Catering Module: End-to-End Complete Specification Lifecycle (Modules 1 - 5)', async () => {
  const mongo = await MongoMemoryServer.create();
  try {
    await mongoose.connect(mongo.getUri());
    await Catering.syncIndexes();
    await CateringInquiry.syncIndexes();

    // 1. Setup Users
    const vendorUser = await Vendor.create({
      name: 'Rameshbhai Shah',
      email: 'ramesh.caterers@example.test',
      password: 'hashed-password-123',
      businessName: 'Royal Surat Feast Caterers',
      phone: '9825100000',
      role: 'vendor',
      isEmailVerified: true,
    });

    const adminUser = await User.create({
      name: 'Admin System',
      email: 'admin.catering@example.test',
      password: 'hashed-password-123',
      role: 'admin',
      isEmailVerified: true,
    });

    const regularUser = await User.create({
      name: 'Aarav Mehta',
      email: 'aarav.mehta@example.test',
      password: 'hashed-password-123',
      role: 'user',
      phone: '9876543210',
      isEmailVerified: true,
    });

    // MODULE 1: VENDOR REGISTRATION & PROFILE FORM
    const createReq = {
      user: { id: vendorUser._id.toString(), role: 'vendor' },
      body: {
        companyName: 'Royal Surat Feast Caterers',
        contactPersonName: 'Rameshbhai Shah',
        contactNumber: '9825100000',
        emailAddress: 'ramesh.caterers@example.test',
        kitchenAddress: 'Plot 42, GIDC Bhatar Road, Surat',
        area: 'Bhatar',
        city: 'Surat',
        yearsOfExperience: '15',
        fssaiLicense: '10723001000789',
        fssaiValidityDate: '2028-12-31',
        awardsAchievements: 'Best Gujarati Thali & Wedding Caterer of South Gujarat 2024',
        cuisines: ['Gujarati', 'Punjabi', 'South Indian', 'Chinese', 'Jain Food', 'Fast Food'],
        minCapacity: 150,
        maxCapacity: 3500,
        pricePerPlate: 650,
        dietaryType: 'Veg',
        pdfMenus: [
          { category: 'Breakfast Menu', title: 'Grand Morning Refreshments Menu', fileUrl: 'https://example.test/menus/Breakfast_Menu.pdf' },
          { category: 'Lunch Menu', title: 'Standard Royal Lunch Menu', fileUrl: 'https://example.test/menus/Standard_Lunch_Menu.pdf' },
          { category: 'Sub-Event Menu', title: 'Mocktail & Live Counter Menu', fileUrl: 'https://example.test/menus/Mocktail_Party_Menu.pdf' },
          { category: 'Dinner Menu', title: 'Premium Evening Reception Banquet', fileUrl: 'https://example.test/menus/Premium_Dinner_Menu.pdf' },
        ],
        advancePaymentPolicy: '30% advance on confirmation, 50% 10 days before, 20% on event date.',
        cancellationPolicy: 'Full refund 45 days prior; 50% refund between 15-45 days.',
        cutleryPolicy: 'Melamine and ceramic luxury cutlery included with croc-bag protection.',
        staffGuidelines: 'Uniformed waitstaff with hairnets and white gloves guaranteed.',
        serviceConditions: 'Live counters operating up to 4 hours per session.',
        policiesChecklist: {
          advancePaymentAgreed: true,
          cancellationAgreed: true,
          cutleryAgreed: true,
          staffManagementAgreed: true,
          hygieneAgreed: true,
        },
      },
    };

    const createRes = await invoke(createCatering, createReq);
    assert.equal(createRes.statusCode, 201);
    const cateringId = createRes.body.data._id;
    assert.equal(createRes.body.data.approvalStatus, 'pending');
    assert.equal(createRes.body.data.pdfMenus.length, 4);
    assert.equal(createRes.body.data.fssaiLicense, '10723001000789');
    assert.ok(createRes.body.data.awards.includes('Best Gujarati Thali & Wedding Caterer of South Gujarat 2024'));

    // MODULE 2: ADMIN APPROVAL FLOW
    const adminListRes = await invoke(getAdminCaterings, { user: { id: adminUser._id.toString(), role: 'admin' }, query: {} });
    assert.equal(adminListRes.statusCode, 200);
    const pendingFound = adminListRes.body.data.find((c) => c._id.toString() === cateringId.toString());
    assert.ok(pendingFound);
    assert.equal(pendingFound.approvalStatus, 'pending');

    const approveRes = await invoke(moderateCatering, {
      user: { id: adminUser._id.toString(), role: 'admin' },
      params: { id: cateringId },
      body: { action: 'approve' },
    });
    assert.equal(approveRes.statusCode, 200);
    assert.equal(approveRes.body.data.approvalStatus, 'approved');

    // MODULE 3: USER DISCOVERY & MARKETPLACE
    const publicListRes = await invoke(getPublicCaterings, { query: {} });
    assert.equal(publicListRes.statusCode, 200);
    const discovered = publicListRes.body.data.find((c) => c._id.toString() === cateringId.toString());
    assert.ok(discovered);
    assert.equal(discovered.companyName, 'Royal Surat Feast Caterers');
    assert.equal(discovered.pdfMenus.length, 4);
    assert.ok(discovered.awards.includes('Best Gujarati Thali & Wedding Caterer of South Gujarat 2024'));

    // MODULE 4: DETAILED INQUIRY & TASTING REQUEST FORM
    const tastingDate = '2026-11-15';
    const eventDate1 = '2026-12-05';
    const eventDate2 = '2026-12-06';

    const userInquiryPayload = {
      cateringId,
      eventType: 'Wedding',
      eventDate: eventDate1,
      generalTimingSlot: 'Full Day',
      guestCount: 500,
      totalGuestCount: 500,
      city: 'Surat',
      venueName: 'Avadh Utopia, Surat',
      dietaryRequirements: 'Veg',
      multiDaySchedule: [
        {
          dayNumber: 1,
          date: new Date(eventDate1),
          generalTimingSlot: 'Full Day',
          guestCount: 500,
          meals: {
            breakfast: { enabled: true, timeSlot: '08:30 AM - 10:30 AM', preferences: 'South Indian & Masala Chai' },
            lunch: { enabled: true, timeSlot: '12:30 PM - 03:00 PM', preferences: 'Authentic Gujarati Thali with 2 Sweets' },
            dinner: { enabled: true, timeSlot: '07:30 PM - 11:00 PM', preferences: 'North Indian Buffet & Mexican Counter' },
          },
          customSubEvents: [
            { title: 'Mocktail Party', timeSlot: '04:00 PM - 06:00 PM', requirements: '4 Mocktail flavours & live starters' },
          ],
        },
        {
          dayNumber: 2,
          date: new Date(eventDate2),
          generalTimingSlot: 'Evening',
          guestCount: 600,
          meals: {
            breakfast: { enabled: false },
            lunch: { enabled: false },
            dinner: { enabled: true, timeSlot: '07:30 PM - 11:30 PM', preferences: 'Grand Reception Banquet' },
          },
        },
      ],
      tastingRequest: {
        requested: true,
        preferredDate: tastingDate,
        preferredTime: '04:30 PM',
        visitorCount: 4,
        message: 'We would like to visit for food tasting on 15 Nov at 04:30 PM. Are you available?',
      },
      message: 'Need 50 Jain plates prepared separately without root vegetables.',
      userName: 'Aarav Mehta',
      userEmail: 'aarav.mehta@example.test',
      userPhone: '9876543210',
    };

    const inquiryRes = await invoke(createInquiry, {
      user: { id: regularUser._id.toString(), role: 'user' },
      body: userInquiryPayload,
    });
    assert.equal(inquiryRes.statusCode, 201);
    const inquiryId = inquiryRes.body.data._id;
    assert.equal(inquiryRes.body.data.tastingRequest.requested, true);
    assert.equal(inquiryRes.body.data.multiDaySchedule.length, 2);

    const prematureFinalQuoteRequest = await invoke(requestFinalQuotation, {
      user: { id: regularUser._id.toString(), role: 'user' },
      params: { id: inquiryId },
      body: {},
    });
    assert.equal(prematureFinalQuoteRequest.statusCode, 409);

    // MODULE 5: POST-INQUIRY & QUOTATION WORKFLOW
    // Step 5A: Vendor Reschedules Tasting
    const rescheduleRes = await invoke(vendorTastingAction, {
      user: { id: vendorUser._id.toString(), role: 'vendor' },
      params: { id: inquiryId },
      body: {
        action: 'reschedule',
        rescheduleDate: '2026-11-16',
        rescheduleTime: '05:00 PM',
        rescheduleNote: 'Fully occupied with banquet catering on the 15th; kindly visit on 16th Nov at 5:00 PM.',
        vendorResponseMessage: 'We will prepare a Jain tasting menu.',
        customMenuDetails: 'Breakfast: poha and fruit; lunch: Jain Gujarati thali.',
        customMenuPdfs: [
          { category: 'Custom Menu', title: 'Jain Tasting Menu', fileName: 'jain-menu.pdf', fileUrl: 'https://example.test/menus/jain-menu.pdf' },
        ],
      },
    });
    assert.equal(rescheduleRes.statusCode, 200);
    assert.equal(rescheduleRes.body.data.tastingRequest.status, 'rescheduled');
    assert.equal(rescheduleRes.body.data.tastingRequest.rescheduleTime, '05:00 PM');
    assert.equal(rescheduleRes.body.data.tastingRequest.customMenuDetails, 'Breakfast: poha and fruit; lunch: Jain Gujarati thali.');
    assert.equal(rescheduleRes.body.data.tastingRequest.customMenuPdfs.length, 1);

    // Step 5B: User Accepts the Rescheduled Tasting
    const userAcceptTastingRes = await invoke(userTastingAction, {
      user: { id: regularUser._id.toString(), role: 'user' },
      params: { id: inquiryId },
      body: { action: 'accept' },
    });
    assert.equal(userAcceptTastingRes.statusCode, 200);
    assert.equal(userAcceptTastingRes.body.data.tastingRequest.status, 'accepted');

    const finalQuoteRequestRes = await invoke(requestFinalQuotation, {
      user: { id: regularUser._id.toString(), role: 'user' },
      params: { id: inquiryId },
      body: {},
    });
    assert.equal(finalQuoteRequestRes.statusCode, 200);
    assert.ok(finalQuoteRequestRes.body.data.finalQuotationRequestedAt);
    assert.ok(await Notification.findOne({ recipient: vendorUser._id, message: /requested a final catering quotation/i }));
    const duplicateFinalQuoteRequest = await invoke(requestFinalQuotation, {
      user: { id: regularUser._id.toString(), role: 'user' },
      params: { id: inquiryId },
      body: {},
    });
    assert.equal(duplicateFinalQuoteRequest.statusCode, 200);
    assert.equal(await Notification.countDocuments({ recipient: vendorUser._id, message: /requested a final catering quotation/i }), 1);

    // Step 5C: Food Tasting Visit & Mutual "Testing OK" Confirmation
    // User marks tasting OK
    const userOkRes = await invoke(markTastingOk, {
      user: { id: regularUser._id.toString(), role: 'user' },
      params: { id: inquiryId },
      body: {},
    });
    assert.equal(userOkRes.statusCode, 200);
    assert.equal(userOkRes.body.data.tastingRequest.userTastingOk, true);

    // Vendor marks tasting OK -> triggers mutual confirmation
    const vendorOkRes = await invoke(markTastingOk, {
      user: { id: vendorUser._id.toString(), role: 'vendor' },
      params: { id: inquiryId },
      body: {},
    });
    assert.equal(vendorOkRes.statusCode, 200);
    assert.equal(vendorOkRes.body.data.tastingRequest.vendorTastingOk, true);
    assert.equal(vendorOkRes.body.data.status, 'tasting_ok');

    // Step 5D: Official Quotation based on finalized guest count & per-plate prices for each meal category
    const quotePayload = {
      finalizedGuestCount: 500,
      mealCategoryPrices: {
        breakfast: 120,
        lunch: 350,
        dinner: 450,
      },
      itemizedBreakdown: [
        { item: 'Breakfast Course (Live Dosa & Idli + Tea)', cost: 60000 },
        { item: 'Royal Lunch Thali (2 Sweets & 2 Farsan)', cost: 175000 },
        { item: 'Mocktail & Starter Sub-Event Counter', cost: 40000 },
        { item: 'Grand Reception Dinner Buffet', cost: 225000 },
      ],
      paymentTerms: '30% Advance on booking, balance 7 days prior.',
      vendorNotes: 'Exclusive silver crockery included for VIP dining table.',
    };

    const quoteRes = await invoke(sendQuotation, {
      user: { id: vendorUser._id.toString(), role: 'vendor' },
      params: { id: inquiryId },
      body: quotePayload,
    });
    assert.equal(quoteRes.statusCode, 200);
    assert.equal(quoteRes.body.data.status, 'quotation_sent');
    assert.equal(quoteRes.body.data.quotation.finalizedGuestCount, 500);
    assert.equal(quoteRes.body.data.quotation.mealCategoryPrices.breakfast, 120);
    assert.equal(quoteRes.body.data.quotation.mealCategoryPrices.lunch, 350);
    assert.equal(quoteRes.body.data.quotation.mealCategoryPrices.dinner, 450);
    // Calculated total: (120+350+450)*500 = 920*500 = 460,000
    assert.equal(quoteRes.body.data.quotation.estimatedTotal, 460000);

    // Step 5E: Verification on User and Vendor Inquiries List
    const vendorList = await invoke(getVendorInquiries, { user: { id: vendorUser._id.toString(), role: 'vendor' }, query: {} });
    assert.equal(vendorList.statusCode, 200);
    assert.equal(vendorList.body.data.length, 1);
    assert.equal(vendorList.body.data[0].status, 'quotation_sent');
    assert.equal(vendorList.body.data[0].quotation.finalizedGuestCount, 500);

    const userList = await invoke(getUserInquiries, { user: { id: regularUser._id.toString(), role: 'user' } });
    assert.equal(userList.statusCode, 200);
    assert.equal(userList.body.data.length, 1);
    assert.equal(userList.body.data[0].quotation.estimatedTotal, 460000);

    await invoke(updateInquiryStatus, {
      user: { id: regularUser._id.toString(), role: 'user' },
      params: { id: inquiryId },
      body: { status: 'accepted' },
    });
    await CateringInquiry.findByIdAndUpdate(inquiryId, {
      status: 'confirmed',
      advancePaid: true,
      advancePaidAmount: 10000,
    });

    const wrongVendorCompletion = await invoke(completeCateringInquiry, {
      user: { id: regularUser._id.toString(), role: 'vendor' },
      params: { id: inquiryId },
      body: {},
    });
    assert.equal(wrongVendorCompletion.statusCode, 404);

    const completionRes = await invoke(completeCateringInquiry, {
      user: { id: vendorUser._id.toString(), role: 'vendor' },
      params: { id: inquiryId },
      body: {},
    });
    assert.equal(completionRes.statusCode, 200);
    assert.equal(completionRes.body.data.status, 'completed');
    assert.ok(completionRes.body.data.completedAt);

    const completedUserList = await invoke(getUserInquiries, { user: { id: regularUser._id.toString(), role: 'user' } });
    assert.equal(completedUserList.body.data[0].status, 'completed');
  } finally {
    await mongoose.disconnect();
    await mongo.stop();
  }
});
