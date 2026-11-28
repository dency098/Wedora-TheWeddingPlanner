const calculateQuotation = ({
  baseVenuePrice = 0,
  eventsBreakdown = [],
  additionalServiceCharges = 0,
  additionalCustomizationCharges = 0,
  cateringCharges = 0,
  decorationCharges = 0,
  tax = 0,
  gstPercentage,
  discount = 0,
  discountPercentage = 0,
  advancePercentage = 30,
}) => {
  const parsedBasePrice = Number.isFinite(Number(baseVenuePrice)) && Number(baseVenuePrice) >= 0 ? Number(baseVenuePrice) : 0;
  
  let perEventTotal = 0;
  const processedEvents = Array.isArray(eventsBreakdown)
    ? eventsBreakdown.map((item) => {
        const charge = Number.isFinite(Number(item.charge)) && Number(item.charge) >= 0 ? Number(item.charge) : 0;
        perEventTotal += charge;
        return {
          dayNumber: Number(item.dayNumber || 1),
          eventType: item.eventType || 'Event',
          eventDate: item.eventDate ? new Date(item.eventDate) : null,
          timeSlot: item.timeSlot || 'Full Day',
          guestCount: Number(item.guestCount || 0),
          charge,
          notes: typeof item.notes === 'string' ? item.notes.trim() : '',
        };
      })
    : [];

  const rawAdditional = additionalCustomizationCharges !== undefined && additionalCustomizationCharges !== 0
    ? additionalCustomizationCharges
    : additionalServiceCharges;
  const parsedAdditional = Number.isFinite(Number(rawAdditional)) && Number(rawAdditional) >= 0 ? Number(rawAdditional) : 0;
  const parsedCatering = Number.isFinite(Number(cateringCharges)) && Number(cateringCharges) >= 0 ? Number(cateringCharges) : 0;
  const parsedDecoration = Number.isFinite(Number(decorationCharges)) && Number(decorationCharges) >= 0 ? Number(decorationCharges) : 0;

  const preTaxSubtotal = parsedBasePrice + perEventTotal + parsedAdditional + parsedCatering + parsedDecoration;

  let parsedGstPct = 18;
  let parsedTax = 0;

  if (gstPercentage !== undefined && gstPercentage !== null && Number.isFinite(Number(gstPercentage))) {
    parsedGstPct = Math.max(0, Number(gstPercentage));
    parsedTax = Math.round(preTaxSubtotal * (parsedGstPct / 100));
  } else if (tax !== undefined && Number.isFinite(Number(tax)) && Number(tax) > 0) {
    parsedTax = Number(tax);
    parsedGstPct = preTaxSubtotal > 0 ? Math.round((parsedTax / preTaxSubtotal) * 100) : 18;
  } else {
    parsedGstPct = 18;
    parsedTax = Math.round(preTaxSubtotal * 0.18);
  }

  const grandTotalAmount = Math.round(preTaxSubtotal + parsedTax);
  const subtotal = grandTotalAmount;

  let parsedDiscountPct = Number.isFinite(Number(discountPercentage)) ? Math.min(100, Math.max(0, Number(discountPercentage))) : 0;
  let parsedDiscount = 0;

  if (parsedDiscountPct > 0) {
    parsedDiscount = Math.round(grandTotalAmount * (parsedDiscountPct / 100));
  } else if (Number.isFinite(Number(discount)) && Number(discount) > 0) {
    parsedDiscount = Number(discount);
    parsedDiscountPct = grandTotalAmount > 0 ? Math.round((parsedDiscount / grandTotalAmount) * 100) : 0;
  }
  
  let parsedAdvancePct = Number.isFinite(Number(advancePercentage)) ? Number(advancePercentage) : 30;
  if (parsedAdvancePct < 0) parsedAdvancePct = 0;
  if (parsedAdvancePct > 100) parsedAdvancePct = 100;

  // SYSTEM LOGIC: Security Deposit = Base Venue Price + ₹1,00,000 extra security surplus
  const securityDeposit = Math.round(parsedBasePrice + 100000);

  const finalPayableAmountAfterDiscount = Math.max(0, Math.round(grandTotalAmount - parsedDiscount));
  const finalAdvanceAmount = Math.round(finalPayableAmountAfterDiscount * (parsedAdvancePct / 100));
  const finalPayableAtBookingAfterDiscount = Math.round(finalAdvanceAmount + securityDeposit);

  const advanceAmount = parsedDiscount > 0 ? finalAdvanceAmount : Math.round(grandTotalAmount * (parsedAdvancePct / 100));
  const totalPayableAtBooking = Math.round(advanceAmount + securityDeposit);

  const totalEstimatedAmount = finalPayableAmountAfterDiscount;
  const remainingAmount = Math.max(0, totalEstimatedAmount - finalAdvanceAmount);

  return {
    baseVenuePrice: parsedBasePrice,
    eventsBreakdown: processedEvents,
    selectedEventDates: processedEvents,
    perEventTotal,
    additionalServiceCharges: parsedAdditional,
    additionalCustomizationCharges: parsedAdditional,
    cateringCharges: parsedCatering,
    decorationCharges: parsedDecoration,
    gstPercentage: parsedGstPct,
    gstAmount: parsedTax,
    tax: parsedTax,
    subtotal,
    grandTotalAmount,
    advancePercentage: parsedAdvancePct,
    advanceAmount,
    securityDeposit,
    totalPayableAtBooking,
    discountPercentage: parsedDiscountPct,
    discountAmount: parsedDiscount,
    discount: parsedDiscount,
    finalPayableAmountAfterDiscount,
    finalPayableAtBookingAfterDiscount,
    totalEstimatedAmount,
    remainingAmount,
  };
};

module.exports = { calculateQuotation };

