const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Razorpay = require('razorpay');
const VenueEnquiry = require('../models/VenueEnquiry');
const VenueBooking = require('../models/VenueBooking');
const DecoratorEnquiry = require('../models/DecoratorEnquiry');
const CateringInquiry = require('../models/CateringInquiry');
const Notification = require('../models/Notification');
const { notifyPaymentEvent } = require('../utils/notificationEmailService');

const SERVICE_TYPES = ['venue', 'catering', 'decorator'];
const ACCEPTED_STATUSES = ['accepted', 'confirmed', 'advance_pending', 'advance_paid'];
const RAZORPAY_TEST_CAP_RUPEES = 15000;

const sendError = (res, status, message) =>
  res.status(status).json({ success: false, message });

const getRazorpayClient = (env) => {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    const error = new Error('Online payments are not configured. Please contact support.');
    error.statusCode = 503;
    throw error;
  }

  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
};

const isValidSignature = (orderId, paymentId, signature, secret) => {
  if (typeof signature !== 'string' || !/^[a-f\d]{64}$/i.test(signature)) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const actual = Buffer.from(signature, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

const populateTarget = (query, paths) => paths.reduce((result, [path, select]) => result.populate(path, select), query);

const getPaymentTarget = async (serviceType, id, userId) => {
  if (!SERVICE_TYPES.includes(serviceType) || !mongoose.Types.ObjectId.isValid(id)) return null;

  if (serviceType === 'venue') {
    const enquiry = await populateTarget(
      VenueEnquiry.findOne({ _id: id, user: userId }),
      [['vendor', 'businessName'], ['venue', 'venueName']]
    );
    if (enquiry) {
      const booking = enquiry.bookingId
        ? await populateTarget(
          VenueBooking.findOne({ _id: enquiry.bookingId, user: userId, serviceType: 'venue' }),
          [['vendor', 'businessName'], ['venue', 'venueName']]
        )
        : null;
      return { record: enquiry, booking, displayName: enquiry.venue?.venueName || 'Venue' };
    }

    const booking = await populateTarget(
      VenueBooking.findOne({ _id: id, user: userId, serviceType: 'venue' }),
      [['vendor', 'businessName'], ['venue', 'venueName']]
    );
    return booking ? { record: booking, booking, displayName: booking.venue?.venueName || 'Venue' } : null;
  }

  if (serviceType === 'decorator') {
    const enquiry = await populateTarget(
      DecoratorEnquiry.findOne({ _id: id, user: userId }),
      [['vendor', 'businessName'], ['decorator', 'businessName']]
    );
    if (enquiry) {
      const booking = enquiry.bookingId
        ? await VenueBooking.findOne({ _id: enquiry.bookingId, user: userId, serviceType: 'decorator' })
        : null;
      return {
        record: enquiry,
        booking,
        displayName: enquiry.decorator?.businessName || 'Decorator',
      };
    }

    const booking = await populateTarget(
      VenueBooking.findOne({ _id: id, user: userId, serviceType: 'decorator' }),
      [['vendor', 'businessName'], ['decorator', 'businessName']]
    );
    return booking ? { record: booking, booking, displayName: booking.decorator?.businessName || 'Decorator' } : null;
  }

  const inquiry = await populateTarget(
    CateringInquiry.findOne({ _id: id, user: userId }),
    [['vendor', 'businessName'], ['catering', 'companyName']]
  );
  return inquiry
    ? { record: inquiry, booking: null, displayName: inquiry.catering?.companyName || 'Catering vendor' }
    : null;
};

const getAdvanceAmount = (target) => Number(target.record.quotation?.advanceAmount || 0);

const getGatewayAmount = (advanceAmount, env) => {
  const isTestMode = env.RAZORPAY_KEY_ID?.trim().startsWith('rzp_test_');
  const payableAmount = isTestMode ? Math.min(advanceAmount, RAZORPAY_TEST_CAP_RUPEES) : advanceAmount;
  return {
    amountPaise: Math.round(payableAmount * 100),
    payableAmount,
    testModeCapped: payableAmount < advanceAmount,
  };
};

const isQuoteAccepted = (target) =>
  target.record.quotation?.quotationStatus === 'accepted' &&
  ACCEPTED_STATUSES.includes(target.record.status);

const getOrderResponse = (order, quotedAdvanceAmount, keyId) => ({
  keyId,
  orderId: order.id,
  amount: order.amount,
  currency: order.currency,
  quotedAdvanceAmount,
  payableAmount: order.amount / 100,
  testModeCapped: order.amount < Math.round(quotedAdvanceAmount * 100),
});

const updatePaymentRecord = async (target, serviceType, userId, orderId, payment) => {
  const now = new Date();
  const amountRupees = payment.amount / 100;
  const records = target.booking && target.booking !== target.record
    ? [target.record, target.booking]
    : [target.record];

  for (const record of records) {
    record.advancePaid = true;
    record.advancePaidAmount = amountRupees;
    record.advancePaidAt = now;
    record.paymentReference = payment.id;
    record.paymentMethod = 'Razorpay';
    record.razorpayOrderId = orderId;
    record.razorpayOrderAmount = payment.amount;
    record.razorpayPaymentId = payment.id;
    record.status = 'confirmed';
    if (record.lifecycleEvents) {
      record.lifecycleEvents.push({
        type: 'advance_paid',
        actorRole: 'user',
        actorId: userId,
        message: `Booking confirmed after an advance payment of ₹${amountRupees.toLocaleString('en-IN')} (Ref: ${payment.id}).`,
        occurredAt: now,
      });
    }
    await record.save();
  }

  const vendorId = target.record.vendor?._id || target.record.vendor;
  const enquiryId = target.record._id;
  const subject = target.displayName;
  const notifResult = await Notification.findOneAndUpdate(
    {
      recipient: vendorId,
      recipientRole: 'vendor',
      type: 'advance_payment_received',
      relatedServiceType: serviceType,
      relatedEnquiryId: enquiryId,
    },
    {
      $set: {
        booking: target.booking?._id,
        message: `Booking confirmed after an advance payment of ₹${amountRupees.toLocaleString('en-IN')} for ${subject} (Ref: ${payment.id}).`,
      },
      $setOnInsert: {
        recipient: vendorId,
        recipientRole: 'vendor',
        type: 'advance_payment_received',
        relatedServiceType: serviceType,
        relatedEnquiryId: enquiryId,
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, includeResultMetadata: true }
  );

  if (!notifResult?.lastErrorObject?.updatedExisting) {
    const q = target.record.quotation || {};
    const quotedTotal = Number(
      q.finalPayableAmountAfterDiscount ?? q.grandTotalAmount ?? q.totalEstimatedAmount ?? q.estimatedTotal ?? target.record.estimatedPrice ?? 0
    );
    const quotedAdvance = getAdvanceAmount(target);
    const remainingBalance = quotedTotal > 0 ? Math.max(0, quotedTotal - amountRupees) : q.remainingAmount;
    await notifyPaymentEvent({
      serviceType,
      record: target.record,
      booking: target.booking,
      displayName: subject,
      paidAmount: amountRupees,
      quotedTotal: quotedTotal > 0 ? quotedTotal : undefined,
      quotedAdvance: quotedAdvance > 0 ? quotedAdvance : amountRupees,
      remainingBalance,
      paymentId: payment.id,
      paidAt: now,
    });
  }

  return amountRupees;
};

const createPaymentHandlers = ({ gatewayProvider = getRazorpayClient, env = process.env } = {}) => {
  const createAdvanceOrder = async (req, res, next) => {
    try {
      const { serviceType } = req.params;
      const target = await getPaymentTarget(serviceType, req.params.id, req.user.id);
      if (!target) return sendError(res, 404, 'Booking or enquiry not found.');
      if (!isQuoteAccepted(target)) return sendError(res, 409, 'Accept the quotation before paying the advance.');
      if (target.record.advancePaid) return sendError(res, 409, 'The advance payment has already been completed.');

      const amountRupees = getAdvanceAmount(target);
      if (!Number.isFinite(amountRupees) || amountRupees <= 0) {
        return sendError(res, 400, 'The accepted quotation does not contain a valid advance amount.');
      }
      const { amountPaise: amount } = getGatewayAmount(amountRupees, env);

      const gateway = gatewayProvider(env);
      if (target.record.razorpayOrderId) {
        const existingOrder = await gateway.orders.fetch(target.record.razorpayOrderId);
        if (existingOrder.amount === amount && existingOrder.currency === 'INR') {
          if (existingOrder.status === 'paid') {
            const paymentsResult = await gateway.orders.fetchPayments(existingOrder.id);
            const payment = paymentsResult.items?.find(
              (item) =>
                item.status === 'captured' &&
                item.order_id === existingOrder.id &&
                item.amount === amount &&
                item.currency === 'INR'
            );
            if (payment) {
              await updatePaymentRecord(target, serviceType, req.user.id, existingOrder.id, payment);
              return res.json({
                success: true,
                message: 'Advance payment verified successfully.',
                data: {
                  paid: true,
                  paymentId: payment.id,
                  paidAmount: payment.amount / 100,
                  advancePaidAt: target.record.advancePaidAt,
                  paymentReference: target.record.paymentReference,
                  paymentMethod: target.record.paymentMethod,
                  quotedAdvanceAmount: amountRupees,
                  testModeCapped: payment.amount < Math.round(amountRupees * 100),
                },
              });
            }
            return sendError(res, 409, 'This payment order is already paid. Contact support to reconcile the payment.');
          }
          if (['created', 'attempted'].includes(existingOrder.status)) {
            return res.json({
              success: true,
              data: getOrderResponse(existingOrder, amountRupees, env.RAZORPAY_KEY_ID),
            });
          }
        }
      }

      const recordModel = target.record.constructor;
      const orderIdCondition = target.record.razorpayOrderId
        ? { razorpayOrderId: target.record.razorpayOrderId }
        : { razorpayOrderId: { $in: ['', null] } };
      const hasLinkedBooking = target.booking && target.booking !== target.record;
      const lockToken = crypto.randomBytes(16).toString('hex');
      const reservation = await recordModel.findOneAndUpdate(
        {
          _id: target.record._id,
          user: req.user.id,
          ...orderIdCondition,
          $or: [
            { razorpayOrderLockAt: null },
            { razorpayOrderLockAt: { $lt: new Date(Date.now() - 2 * 60 * 1000) } },
          ],
        },
        { $set: { razorpayOrderLock: lockToken, razorpayOrderLockAt: new Date() } },
        { returnDocument: 'after' }
      );
      if (!reservation) return sendError(res, 409, 'An advance payment order is already being created. Please try again shortly.');

      const receipt = `WP-${serviceType}-${String(target.record._id).slice(-8)}-${Date.now().toString(36)}`;
      let order;
      try {
        order = await gateway.orders.create({
          amount,
          currency: 'INR',
          receipt: receipt.slice(0, 40),
          notes: {
            serviceType,
            enquiryId: String(target.record._id),
            userId: String(req.user.id),
          },
        });
      } catch (error) {
        await recordModel.updateOne(
          { _id: target.record._id, razorpayOrderLock: lockToken },
          { $unset: { razorpayOrderLock: 1, razorpayOrderLockAt: 1 } }
        );
        throw error;
      }

      const savedRecord = await recordModel.findOneAndUpdate(
        { _id: target.record._id, razorpayOrderLock: lockToken },
        {
          $set: { razorpayOrderId: order.id, razorpayOrderAmount: amount },
          $unset: { razorpayOrderLock: 1, razorpayOrderLockAt: 1 },
        },
        { returnDocument: 'after' }
      );
      if (!savedRecord) return sendError(res, 409, 'The payment order could not be saved. Please try again.');
      target.record = savedRecord;
      if (hasLinkedBooking) {
        target.booking.razorpayOrderId = order.id;
        target.booking.razorpayOrderAmount = amount;
        await target.booking.save();
      }

      return res.status(201).json({
        success: true,
        data: getOrderResponse(order, amountRupees, env.RAZORPAY_KEY_ID),
      });
    } catch (error) {
      return next(error);
    }
  };

  const verifyAdvancePayment = async (req, res, next) => {
    try {
      const { serviceType } = req.params;
      const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
      if (![orderId, paymentId, signature].every((value) => typeof value === 'string' && value.trim())) {
        return sendError(res, 400, 'Payment verification details are incomplete.');
      }

      const target = await getPaymentTarget(serviceType, req.params.id, req.user.id);
      if (!target) return sendError(res, 404, 'Booking or enquiry not found.');
      if (!isQuoteAccepted(target)) return sendError(res, 409, 'The quotation is no longer eligible for advance payment.');
      if (target.record.advancePaid) {
        if (target.record.razorpayPaymentId === paymentId) {
          return res.json({
            success: true,
            message: 'Advance payment was already verified.',
            data: {
              paid: true,
              paymentId,
              paidAmount: target.record.advancePaidAmount,
              advancePaidAt: target.record.advancePaidAt,
              paymentReference: target.record.paymentReference,
              paymentMethod: target.record.paymentMethod,
            },
          });
        }
        return sendError(res, 409, 'The advance payment has already been completed.');
      }
      if (target.record.razorpayOrderId !== orderId) {
        return sendError(res, 400, 'The payment order does not match this accepted quotation.');
      }

      if (!isValidSignature(orderId, paymentId, signature, env.RAZORPAY_KEY_SECRET || '')) {
        return sendError(res, 400, 'Payment signature is invalid.');
      }

      const quotedAdvanceAmount = getAdvanceAmount(target);
      const { amountPaise: amount } = getGatewayAmount(quotedAdvanceAmount, env);
      if (target.record.razorpayOrderAmount !== amount) {
        return sendError(res, 409, 'The stored payment amount does not match the payment order.');
      }

      const gateway = gatewayProvider(env);
      let payment = await gateway.payments.fetch(paymentId);
      if (payment.id !== paymentId || payment.order_id !== orderId || payment.amount !== amount || payment.currency !== 'INR') {
        return sendError(res, 400, 'Payment details do not match this order.');
      }
      if (payment.status === 'authorized') {
        payment = await gateway.payments.capture(paymentId, amount, 'INR');
      }
      if (payment.status !== 'captured') {
        return sendError(res, 409, 'Payment has not been captured.');
      }

      const recordedAmount = await updatePaymentRecord(target, serviceType, req.user.id, orderId, payment);
      return res.json({
        success: true,
        message: 'Advance payment verified successfully.',
        data: {
          paid: true,
          paymentId,
          paidAmount: recordedAmount,
          advancePaidAt: target.record.advancePaidAt,
          paymentReference: target.record.paymentReference,
          paymentMethod: target.record.paymentMethod,
          quotedAdvanceAmount,
          testModeCapped: recordedAmount < quotedAdvanceAmount,
        },
      });
    } catch (error) {
      return next(error);
    }
  };

  return { createAdvanceOrder, verifyAdvancePayment };
};

module.exports = {
  ...createPaymentHandlers(),
  createPaymentHandlers,
};
