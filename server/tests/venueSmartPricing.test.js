const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateQuotation } = require('../src/utils/quotationCalculator');

test('MODULE 3: Automated security deposit rule (Base Price + ₹1,00,000 extra security surplus)', () => {
  const result = calculateQuotation({
    baseVenuePrice: 500000,
    advancePercentage: 30,
    gstPercentage: 18,
  });

  // Example from prompt: "If base price is ₹5,00,000, Security Deposit = ₹6,00,000"
  assert.equal(result.securityDeposit, 600000);
  assert.equal(result.baseVenuePrice, 500000);
});

test('MODULE 3: Grand Total, GST, Advance and Total Payable at Booking Time calculations', () => {
  const result = calculateQuotation({
    baseVenuePrice: 500000,
    additionalCustomizationCharges: 50000,
    gstPercentage: 18,
    advancePercentage: 30,
  });

  // Pre-tax subtotal = 500000 + 50000 = 550000
  // GST 18% = 550000 * 0.18 = 99000
  // Grand Total Amount = 550000 + 99000 = 649000
  assert.equal(result.gstAmount, 99000);
  assert.equal(result.grandTotalAmount, 649000);

  // Advance Booking Amount (30%) = 649000 * 0.30 = 194700
  assert.equal(result.advanceAmount, 194700);

  // Security Deposit = 500000 + 100000 = 600000
  assert.equal(result.securityDeposit, 600000);

  // Total Payable at Booking Time = Advance Payment + Security Deposit
  // 194700 + 600000 = 794700
  assert.equal(result.totalPayableAtBooking, 794700);
});

test('MODULE 3: Discount calculation and final payable amounts', () => {
  const result = calculateQuotation({
    baseVenuePrice: 500000,
    additionalCustomizationCharges: 0,
    gstPercentage: 18,
    advancePercentage: 30,
    discountPercentage: 10,
  });

  // Grand Total = 500000 + (500000 * 0.18) = 590000
  // 10% discount = 59000
  // Final Payable Grand Total After Discount = 590000 - 59000 = 531000
  assert.equal(result.grandTotalAmount, 590000);
  assert.equal(result.discountAmount, 59000);
  assert.equal(result.finalPayableAmountAfterDiscount, 531000);

  // Final Advance at 30% of 531000 = 159300
  // Security Deposit = 600000
  // Final Payable at Booking = 159300 + 600000 = 759300
  assert.equal(result.finalPayableAtBookingAfterDiscount, 759300);
});
