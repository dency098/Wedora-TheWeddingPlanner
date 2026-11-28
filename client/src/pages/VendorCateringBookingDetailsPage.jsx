import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  getVendorCateringInquiries,
  sendCateringQuotation,
  vendorTastingAction,
  markVendorTastingOk,
} from '../services/cateringInquiryService';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

export default function VendorCateringBookingDetailsPage() {
  const { id } = useParams();
  const [inquiry, setInquiry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  // Reschedule Tasting Form State
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduleForm, setRescheduleForm] = useState({
    rescheduleDate: '',
    rescheduleTime: '04:30 PM',
    rescheduleNote: '',
  });

  // Quotation Builder State (Itemized Per-Plate Pricing for Each Meal Category)
  const [finalizedGuestCount, setFinalizedGuestCount] = useState(100);
  const [mealCategoryPrices, setMealCategoryPrices] = useState([
    { mealCategory: 'Breakfast / Refreshments', pricePerPlate: 150, enabled: true },
    { mealCategory: 'Lunch / Traditional Feast', pricePerPlate: 450, enabled: true },
    { mealCategory: 'Dinner / Reception Banquet', pricePerPlate: 650, enabled: true },
    { mealCategory: 'Live Counters & Mocktails', pricePerPlate: 120, enabled: false },
  ]);
  const [customCharges, setCustomCharges] = useState('0');
  const [customChargeDetails, setCustomChargeDetails] = useState('');
  const [taxPercentage, setTaxPercentage] = useState('18');
  const [discount, setDiscount] = useState('0');
  const [paymentTerms, setPaymentTerms] = useState('30% Advance on confirmation, balance 7 days prior to event.');
  const [vendorMessage, setVendorMessage] = useState('');

  const loadInquiry = async () => {
    try {
      const result = await getVendorCateringInquiries();
      const item = result.find((i) => i._id === id);
      if (item) {
        setInquiry(item);
        const gc = Number(item.totalGuestCount || item.guestCount || 100);
        setFinalizedGuestCount(gc);

        if (item.quotation) {
          if (Array.isArray(item.quotation.mealCategoryPrices) && item.quotation.mealCategoryPrices.length > 0) {
            setMealCategoryPrices(item.quotation.mealCategoryPrices.map((m) => ({ ...m, enabled: true })));
          }
          setCustomCharges(String(item.quotation.customCharges || 0));
          setCustomChargeDetails(item.quotation.customChargeDetails || '');
          setDiscount(String(item.quotation.discount || 0));
          setPaymentTerms(item.quotation.paymentTerms || '30% Advance on confirmation');
          setVendorMessage(item.quotation.vendorMessage || '');
        }
      } else {
        setError('Inquiry not found.');
      }
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not load inquiry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInquiry();
  }, [id]);

  // Calculations for official quotation
  const activeMealCategories = mealCategoryPrices.filter((m) => m.enabled);
  const mealsSubtotal = activeMealCategories.reduce(
    (sum, m) => sum + Number(m.pricePerPlate || 0) * Number(finalizedGuestCount || 0),
    0
  );
  const extraChargesNum = Number(customCharges || 0);
  const discountNum = Number(discount || 0);
  const subtotalBeforeTax = Math.max(0, mealsSubtotal + extraChargesNum);
  const taxNum = Math.round(subtotalBeforeTax * (Number(taxPercentage || 0) / 100));
  const estimatedGrandTotal = Math.max(0, subtotalBeforeTax + taxNum - discountNum);

  // Tasting Actions
  const handleAcceptTasting = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await vendorTastingAction(id, { action: 'accept' });
      setInquiry(res.data);
      setNotice('✓ Tasting session accepted! The customer has been notified.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to accept tasting.');
    } finally {
      setSaving(false);
    }
  };

  const handleRescheduleTasting = async (e) => {
    e.preventDefault();
    if (!rescheduleForm.rescheduleDate) {
      setError('Please choose a proposed reschedule date.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await vendorTastingAction(id, {
        action: 'reschedule',
        rescheduleDate: rescheduleForm.rescheduleDate,
        rescheduleTime: rescheduleForm.rescheduleTime,
        rescheduleNote: rescheduleForm.rescheduleNote,
      });
      setInquiry(res.data);
      setShowRescheduleModal(false);
      setNotice('✓ Rescheduled tasting session proposed to customer.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send reschedule proposal.');
    } finally {
      setSaving(false);
    }
  };

  // Mutual Tasting OK action
  const handleMarkTestingOk = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await markVendorTastingOk(id);
      setInquiry(res.data);
      setNotice(
        res.bothOk
          ? '🎉 Mutual Tasting Confirmed! Both you and the customer marked Testing OK.'
          : '✓ You marked Testing OK! Waiting for customer confirmation.'
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark Testing OK.');
    } finally {
      setSaving(false);
    }
  };

  // Quotation Submission
  const handleSendQuote = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    try {
      const payload = {
        basePackagePrice: mealsSubtotal,
        finalizedGuestCount: Number(finalizedGuestCount),
        mealCategoryPrices: activeMealCategories.map((m) => ({
          mealCategory: m.mealCategory,
          pricePerPlate: Number(m.pricePerPlate),
          guestCount: Number(finalizedGuestCount),
          total: Number(m.pricePerPlate) * Number(finalizedGuestCount),
        })),
        customCharges: extraChargesNum,
        customChargeDetails: customChargeDetails.trim(),
        tax: taxNum,
        discount: discountNum,
        paymentTerms: paymentTerms.trim(),
        vendorMessage: vendorMessage.trim(),
      };
      const res = await sendCateringQuotation(id, payload);
      setInquiry(res.data);
      setNotice('✓ Official custom price quotation submitted successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send quotation.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <main className="venue-state">Loading inquiry details…</main>;
  if (!inquiry) return <main className="venue-state venue-state-error">{error} <Link to="/vendor/catering-bookings">Back to Inquiries</Link></main>;

  const tasting = inquiry.tastingRequest || {};
  const isTastingOk = tasting.status === 'tasting_ok' || (tasting.vendorTastingOk && tasting.userTastingOk);

  return (
    <main className="venue-management-page venue-form-page" style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px' }}>
      <Link className="back-link" to="/vendor/catering-bookings">← Back to Catering Inquiries</Link>
      
      <header className="venue-management-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <p className="eyebrow" style={{ color: '#059669', fontWeight: 'bold' }}>Vendor Workspace · Catering Module</p>
          <h1>Catering Inquiry & Tasting Review</h1>
          <p style={{ margin: 0, color: '#64748b' }}>
            Customer: <strong>{inquiry.userName || inquiry.user?.name || 'Customer'}</strong> ({inquiry.userEmail}) · Contact: {inquiry.userPhone || 'N/A'}
          </p>
        </div>
        <span className={`moderation-badge ${inquiry.status}`} style={{ fontSize: '0.9rem', padding: '6px 14px' }}>
          {inquiry.status?.replace('_', ' ').toUpperCase()}
        </span>
      </header>

      {error && <div className="venue-alert error" role="alert">{error}</div>}
      {notice && <div className="venue-alert success" role="status">{notice}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr', gap: '24px', alignItems: 'start' }}>
        
        {/* LEFT COLUMN: EVENT DETAILS & TASTING WORKFLOW */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* FOOD TASTING & MUTUAL CONFIRMATION CARD (MODULE 5) */}
          <div style={{ background: '#f0fdf4', border: '2px solid #10b981', borderRadius: '10px', padding: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '1.4rem' }}>🍲</span>
                <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#065f46' }}>Food Tasting & Mutual Confirmation</h3>
              </div>
              <span
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 'bold',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  background: isTastingOk ? '#10b981' : tasting.status === 'rescheduled' ? '#f59e0b' : '#3b82f6',
                  color: '#fff',
                }}
              >
                {isTastingOk ? 'TESTING OK' : (tasting.status || 'No Tasting Request').toUpperCase()}
              </span>
            </div>

            {tasting.requested ? (
              <div style={{ fontSize: '0.9rem', color: '#065f46' }}>
                <div style={{ background: '#fff', padding: '12px', borderRadius: '8px', border: '1px solid #a7f3d0', marginBottom: '12px' }}>
                  <p style={{ margin: '0 0 6px' }}>
                    <strong>Requested Date:</strong>{' '}
                    {tasting.preferredDate ? new Date(tasting.preferredDate).toLocaleDateString('en-IN') : 'TBD'}{' '}
                    at <strong>{tasting.preferredTime || 'TBD'}</strong> ({tasting.visitorCount || 2} visitors)
                  </p>
                  {tasting.message && <p style={{ margin: '0 0 6px', color: '#047857' }}><em>"{tasting.message}"</em></p>}
                  
                  {tasting.status === 'rescheduled' && (
                    <div style={{ marginTop: '8px', padding: '8px', background: '#fef3c7', borderRadius: '6px', color: '#92400e' }}>
                      <strong>Proposed Reschedule:</strong> {new Date(tasting.rescheduleDate).toLocaleDateString()} at {tasting.rescheduleTime}
                      {tasting.rescheduleNote && <p style={{ margin: '4px 0 0' }}>Note: {tasting.rescheduleNote}</p>}
                    </div>
                  )}
                </div>

                {/* VENDOR TASTING ACTION BUTTONS */}
                {tasting.status === 'requested' && (
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '12px' }}>
                    <button
                      type="button"
                      className="primary-button"
                      style={{ background: '#059669', borderColor: '#059669', flex: 1 }}
                      disabled={saving}
                      onClick={handleAcceptTasting}
                    >
                      ✓ Accept Tasting Request
                    </button>
                    <button
                      type="button"
                      className="secondary-button"
                      style={{ flex: 1 }}
                      disabled={saving}
                      onClick={() => setShowRescheduleModal(true)}
                    >
                      🔄 Request Reschedule
                    </button>
                  </div>
                )}

                {/* MUTUAL TESTING OK STATUS BADGE & BUTTON */}
                <div style={{ background: '#ecfdf5', border: '1px dashed #059669', padding: '12px', borderRadius: '8px', marginTop: '10px' }}>
                  <strong style={{ display: 'block', marginBottom: '6px', color: '#065f46' }}>Food Tasting Completion Status:</strong>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px', fontSize: '0.85rem' }}>
                    <span style={{ padding: '2px 8px', borderRadius: '4px', background: tasting.vendorTastingOk ? '#10b981' : '#e2e8f0', color: tasting.vendorTastingOk ? '#fff' : '#475569', fontWeight: 600 }}>
                      Vendor: {tasting.vendorTastingOk ? '✓ Marked OK' : 'Pending'}
                    </span>
                    <span style={{ padding: '2px 8px', borderRadius: '4px', background: tasting.userTastingOk ? '#10b981' : '#e2e8f0', color: tasting.userTastingOk ? '#fff' : '#475569', fontWeight: 600 }}>
                      Customer: {tasting.userTastingOk ? '✓ Marked OK' : 'Pending'}
                    </span>
                  </div>

                  {!tasting.vendorTastingOk ? (
                    <button
                      type="button"
                      className="primary-button"
                      style={{ background: '#047857', width: '100%', fontWeight: 'bold' }}
                      disabled={saving}
                      onClick={handleMarkTestingOk}
                    >
                      ✅ Mark "Testing OK" (Tasting Completed Satisfactorily)
                    </button>
                  ) : (
                    <div style={{ color: '#065f46', fontWeight: 'bold', fontSize: '0.9rem' }}>
                      ✓ You have marked Testing OK! {tasting.userTastingOk ? 'Mutual confirmation complete.' : 'Awaiting customer OK.'}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569' }}>User did not request a pre-event food tasting session.</p>
            )}
          </div>

          {/* EVENT REQUIREMENTS & MULTI-DAY SCHEDULE */}
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '18px' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '1.1rem', color: '#0f172a' }}>Event Schedule & Meal Choices</h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', background: '#f8fafc', padding: '10px', borderRadius: '6px', fontSize: '0.88rem', marginBottom: '14px' }}>
              <div><span>Event Type:</span> <strong>{inquiry.eventType}</strong></div>
              <div><span>Primary Date:</span> <strong>{new Date(inquiry.eventDate).toLocaleDateString('en-IN')}</strong></div>
              <div><span>City / Venue:</span> <strong>{inquiry.city} {inquiry.venueName ? `(${inquiry.venueName})` : ''}</strong></div>
              <div><span>Total Guests:</span> <strong>{inquiry.totalGuestCount || inquiry.guestCount}</strong></div>
              <div><span>Dietary Preference:</span> <strong style={{ color: '#166534' }}>{inquiry.dietaryRequirements || inquiry.foodPreference || 'Veg'}</strong></div>
            </div>

            {/* MULTI-DAY SCHEDULE DISPLAY */}
            {Array.isArray(inquiry.multiDaySchedule) && inquiry.multiDaySchedule.length > 0 ? (
              <div style={{ display: 'grid', gap: '12px' }}>
                {inquiry.multiDaySchedule.map((day, idx) => (
                  <div key={idx} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px' }}>
                    <strong style={{ color: '#0f172a' }}>Day {day.dayNumber || idx + 1}: {day.date ? new Date(day.date).toLocaleDateString('en-IN') : 'Date TBD'} ({day.generalTimingSlot || 'Full Day'})</strong>
                    
                    <div style={{ marginTop: '8px', display: 'grid', gap: '6px', fontSize: '0.85rem' }}>
                      {day.meals?.breakfast?.enabled && (
                        <div style={{ padding: '6px', background: '#fff', borderRadius: '4px', borderLeft: '3px solid #f59e0b' }}>
                          <strong>Breakfast:</strong> {day.meals.breakfast.timeSlot} — <em>{day.meals.breakfast.preferences || 'Standard menu'}</em>
                        </div>
                      )}
                      {day.meals?.lunch?.enabled && (
                        <div style={{ padding: '6px', background: '#fff', borderRadius: '4px', borderLeft: '3px solid #10b981' }}>
                          <strong>Lunch:</strong> {day.meals.lunch.timeSlot} — <em>{day.meals.lunch.preferences || 'Standard lunch'}</em>
                        </div>
                      )}
                      {day.meals?.dinner?.enabled && (
                        <div style={{ padding: '6px', background: '#fff', borderRadius: '4px', borderLeft: '3px solid #6366f1' }}>
                          <strong>Dinner:</strong> {day.meals.dinner.timeSlot} — <em>{day.meals.dinner.preferences || 'Reception banquet'}</em>
                        </div>
                      )}
                      {day.customSubEvents?.map((ce, cIdx) => (
                        <div key={cIdx} style={{ padding: '6px', background: '#f3e8ff', borderRadius: '4px', color: '#6b21a8' }}>
                          <strong>Sub-Event: {ce.title}</strong> ({ce.timeSlot}): {ce.requirements}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : inquiry.events?.length > 0 ? (
              inquiry.events.map((evt, idx) => (
                <div key={idx} style={{ background: '#f8fafc', padding: '10px', borderRadius: '6px', marginBottom: '8px', fontSize: '0.85rem' }}>
                  <strong>{new Date(evt.date).toLocaleDateString()} ({evt.timing}):</strong>
                  {evt.meals?.map((m, mIdx) => (
                    <p key={mIdx} style={{ margin: '4px 0 0' }}>• {m.type}: {m.menuSelection}</p>
                  ))}
                </div>
              ))
            ) : (
              <p style={{ fontSize: '0.85rem', color: '#64748b' }}>Standard full-day catering request.</p>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: MODULE 5 QUOTATION & FINAL PRICING BUILDER */}
        <div>
          <form onSubmit={handleSendQuote} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
              <div>
                <span style={{ background: '#3b82f6', color: '#fff', fontSize: '0.75rem', fontWeight: 'bold', padding: '2px 6px', borderRadius: '4px' }}>
                  QUOTATION BUILDER
                </span>
                <h3 style={{ margin: '4px 0 0', fontSize: '1.2rem', color: '#0f172a' }}>Official Catering Quotation</h3>
              </div>
              <small style={{ color: isTastingOk ? '#15803d' : '#d97706', fontWeight: 600 }}>
                {isTastingOk ? '✓ Testing OK Confirmed' : '⚠️ Tasting Pending / In-Progress'}
              </small>
            </div>

            <div style={{ marginBottom: '14px' }}>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: '4px', fontSize: '0.9rem' }}>
                Finalized Expected Guest Count *:
              </label>
              <input
                type="number"
                min="10"
                value={finalizedGuestCount}
                onChange={(e) => setFinalizedGuestCount(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '1rem', fontWeight: 600 }}
                required
              />
            </div>

            {/* AGREED PER-PLATE PRICE FOR EACH MEAL CATEGORY */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: '#0f172a' }}>
                Agreed Per-Plate Price for Meal Categories:
              </label>

              <div style={{ display: 'grid', gap: '8px' }}>
                {mealCategoryPrices.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'auto 1.8fr 1.2fr 1.2fr',
                      gap: '8px',
                      alignItems: 'center',
                      background: item.enabled ? '#f8fafc' : '#f1f5f9',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid #e2e8f0',
                      opacity: item.enabled ? 1 : 0.6,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) => {
                        const updated = [...mealCategoryPrices];
                        updated[idx].enabled = e.target.checked;
                        setMealCategoryPrices(updated);
                      }}
                    />
                    <strong style={{ fontSize: '0.85rem', color: '#1e293b' }}>{item.mealCategory}</strong>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: '0.85rem' }}>₹</span>
                      <input
                        type="number"
                        min="0"
                        value={item.pricePerPlate}
                        disabled={!item.enabled}
                        onChange={(e) => {
                          const updated = [...mealCategoryPrices];
                          updated[idx].pricePerPlate = Number(e.target.value);
                          setMealCategoryPrices(updated);
                        }}
                        style={{ width: '70px', padding: '4px 6px', fontSize: '0.85rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                      />
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>/pl</span>
                    </div>
                    <div style={{ textAlign: 'right', fontWeight: 600, fontSize: '0.85rem', color: '#059669' }}>
                      {item.enabled ? formatPrice(Number(item.pricePerPlate) * Number(finalizedGuestCount || 0)) : '—'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ADDITIONAL CUSTOMIZATION CHARGES */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '10px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Custom Charges (₹):</label>
                <input
                  type="number"
                  min="0"
                  value={customCharges}
                  onChange={(e) => setCustomCharges(e.target.value)}
                  style={{ width: '100%', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Charge Details:</label>
                <input
                  value={customChargeDetails}
                  onChange={(e) => setCustomChargeDetails(e.target.value)}
                  placeholder="e.g. Extra live counter & lighting setup"
                  style={{ width: '100%', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            {/* GST & DISCOUNT */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '16px' }}>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>GST / Taxes (%):</label>
                <select
                  value={taxPercentage}
                  onChange={(e) => setTaxPercentage(e.target.value)}
                  style={{ width: '100%', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                >
                  <option value="0">0% (Exempt)</option>
                  <option value="5">5% GST</option>
                  <option value="12">12% GST</option>
                  <option value="18">18% GST (Standard)</option>
                </select>
                <small style={{ color: '#64748b', fontSize: '0.75rem' }}>Tax Amount: {formatPrice(taxNum)}</small>
              </div>
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600 }}>Discount Amount (₹):</label>
                <input
                  type="number"
                  min="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  style={{ width: '100%', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                />
              </div>
            </div>

            {/* PAYMENT TERMS & NOTES */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Payment & Milestone Terms:</label>
              <textarea
                rows="2"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                style={{ width: '100%', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
              />
            </div>

            {/* GRAND TOTAL SUMMARY CARD */}
            <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', padding: '14px', marginBottom: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                <span>Meals Base Subtotal:</span>
                <strong>{formatPrice(mealsSubtotal)}</strong>
              </div>
              {extraChargesNum > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                  <span>Custom Add-ons:</span>
                  <strong>{formatPrice(extraChargesNum)}</strong>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                <span>GST ({taxPercentage}%):</span>
                <strong>{formatPrice(taxNum)}</strong>
              </div>
              {discountNum > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px', color: '#dc2626' }}>
                  <span>Discount:</span>
                  <strong>-{formatPrice(discountNum)}</strong>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.2rem', fontWeight: 'bold', color: '#047857', borderTop: '1px solid #a7f3d0', paddingTop: '8px', marginTop: '6px' }}>
                <span>Final Quotation Total:</span>
                <span>{formatPrice(estimatedGrandTotal)}</span>
              </div>
              <small style={{ color: '#065f46', display: 'block', marginTop: '4px', textAlign: 'right' }}>
                30% Booking Advance: <strong>{formatPrice(Math.round(estimatedGrandTotal * 0.3))}</strong>
              </small>
            </div>

            <button
              type="submit"
              className="primary-button"
              disabled={saving}
              style={{ width: '100%', padding: '12px', background: '#059669', borderColor: '#059669', fontSize: '1rem', fontWeight: 'bold' }}
            >
              {saving ? 'Sending Quotation…' : '✉️ Submit Official Quotation to Customer'}
            </button>
          </form>
        </div>
      </div>

      {/* RESCHEDULE TASTING MODAL */}
      {showRescheduleModal && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1200 }}>
          <div style={{ background: '#fff', padding: '24px', borderRadius: '10px', maxWidth: '460px', width: '90%' }}>
            <h3 style={{ margin: '0 0 10px', color: '#0f172a' }}>Propose Tasting Reschedule</h3>
            <p style={{ color: '#64748b', fontSize: '0.88rem', margin: '0 0 16px' }}>
              If your kitchen is busy or fully booked on the requested tasting date, propose an alternative visit slot.
            </p>

            <form onSubmit={handleRescheduleTasting} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label>
                Proposed New Date *
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={rescheduleForm.rescheduleDate}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, rescheduleDate: e.target.value })}
                  required
                />
              </label>

              <label>
                Proposed Time *
                <input
                  value={rescheduleForm.rescheduleTime}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, rescheduleTime: e.target.value })}
                  placeholder="e.g. 05:00 PM"
                  required
                />
              </label>

              <label>
                Message / Venue Location Note
                <textarea
                  rows="2"
                  value={rescheduleForm.rescheduleNote}
                  onChange={(e) => setRescheduleForm({ ...rescheduleForm, rescheduleNote: e.target.value })}
                  placeholder="e.g. Please visit our central tasting studio at Piplod road between 5-6 PM."
                />
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="secondary-button" onClick={() => setShowRescheduleModal(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? 'Sending…' : 'Send Reschedule Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
