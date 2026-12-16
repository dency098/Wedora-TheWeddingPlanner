import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import UserPortalLayout from '../components/user/UserPortalLayout';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import {
  confirmVenueVisitInterest,
  confirmVenueVisitProposal,
  getUserVenueEnquiries,
  requestVenueVisit,
} from '../services/venueEnquiryService';

const dateLabel = (value) => {
  if (!value) return 'TBD';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const todayInputValue = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

export default function UserVenueVisitsPage() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState('');
  const [activeVisitId, setActiveVisitId] = useState('');
  const [visitForm, setVisitForm] = useState({ preferredDate: '', preferredTime: '', visitorCount: 2, message: '' });

  const loadVisits = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getUserVenueEnquiries();
      setEnquiries(data || []);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not load venue visit requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getUserVenueEnquiries()
      .then((data) => {
        if (active) setEnquiries(data || []);
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load venue visit requests.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRequestVisit = async (event, enquiryId) => {
    event.preventDefault();
    setWorking(enquiryId);
    setError('');
    setNotice('');
    try {
      await requestVenueVisit(enquiryId, { ...visitForm, visitorCount: Number(visitForm.visitorCount) });
      setNotice('Venue visit request sent successfully.');
      setActiveVisitId('');
      setVisitForm({ preferredDate: '', preferredTime: '', visitorCount: 2, message: '' });
      await loadVisits();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not submit visit request.');
    } finally {
      setWorking('');
    }
  };

  const handleConfirmProposal = async (enquiryId) => {
    setWorking(`confirm-${enquiryId}`);
    setError('');
    setNotice('');
    try {
      await confirmVenueVisitProposal(enquiryId);
      setNotice('Proposed venue visit time confirmed.');
      await loadVisits();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not confirm proposed visit.');
    } finally {
      setWorking('');
    }
  };

  const handleConfirmInterest = async (enquiryId, action = 'liked') => {
    setWorking(`interest-${enquiryId}`);
    setError('');
    setNotice('');
    try {
      const res = await confirmVenueVisitInterest(enquiryId, { action });
      setNotice(res.message || 'Visit confirmation recorded.');
      await loadVisits();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not confirm post-visit interest.');
    } finally {
      setWorking('');
    }
  };

  const eligibleForVisit = enquiries.filter(
    (item) => !item.isBookingRecord && (item.visit?.requested || !['cancelled', 'rejected', 'closed'].includes(item.status))
  );

  return (
    <UserPortalLayout pageTitle="Venue Visit Requests">
        <WedoraPageBanner
        insideContainer
        theme="location"
        tone="blue"
        image="/images/indian-wedding-pheras.jpg"
        imageAlt="Indian wedding mandap venue"
        kicker="Site Walkthroughs"
        title="Venue Visit Requests"
        subtitle="Schedule in-person venue visits, confirm walkthrough timings, and confirm post-visit interest before receiving your final quotation."
        actions={
          <Link to="/user/bookings" className="vv-btn-outline btn-sm">← Back to My Bookings</Link>
        }
      />

      {notice && <div className="alert alert-success small mb-3">{notice}</div>}
      {error && <div className="alert alert-danger small mb-3">{error}</div>}
      {loading && <div className="vv-card p-4 text-center" style={{ color: 'var(--vv-text-muted)' }}>Loading visit schedule…</div>}

      {!loading && eligibleForVisit.length === 0 && (
        <div className="vv-card p-5 text-center">
          <h2 className="h4 mb-2">No venue visits scheduled yet</h2>
          <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
            Once you accept a venue quotation in My Bookings, you can schedule an in-person site visit here.
          </p>
          <Link to="/user/bookings" className="vv-btn-primary">Review My Bookings &amp; Quotations</Link>
        </div>
      )}

      {!loading && eligibleForVisit.length > 0 && (
        <div className="row g-3">
          {eligibleForVisit.map((enquiry) => (
            <div className="col-12" key={enquiry._id}>
              <article className="vv-card p-4">
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                  <div>
                    <span className="vv-kicker">
                      {enquiry.visit?.userInterestConfirmed ? 'Visit Liked · Ready for Quotation' : 'Venue Enquiry'}
                    </span>
                    <h2 className="h4 fw-bold mt-1 mb-0">{enquiry.venueName || enquiry.venue?.venueName}</h2>
                    <small style={{ color: 'var(--vv-text-muted)' }}>
                      {enquiry.city || enquiry.venue?.city} · {enquiry.vendor?.businessName || enquiry.vendor?.name || 'Venue Partner'}
                    </small>
                  </div>
                  <span className={`vv-status-badge vv-status-${enquiry.visit?.status || 'pending'}`}>
                    {enquiry.visit?.status ? enquiry.visit.status.replaceAll('_', ' ') : 'Ready to Schedule'}
                  </span>
                </div>

                {enquiry.visit ? (
                  <div className="p-3 rounded-3 vv-surface-sky">
                    <div className="row g-2 small">
                      <div className="col-md-4">
                        <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Requested Date &amp; Time</span>
                        <strong>{dateLabel(enquiry.visit.preferredDate)} at {enquiry.visit.preferredTime}</strong>
                      </div>
                      <div className="col-md-4">
                        <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Visitors</span>
                        <strong>{enquiry.visit.visitorCount} guest(s)</strong>
                      </div>
                      <div className="col-md-4">
                        <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Quotation Reference</span>
                        <strong>Revision {enquiry.visit.quotationRevision}</strong>
                      </div>
                      {enquiry.visit.proposedDate && (
                        <div className="col-12 mt-2">
                          <span className="vv-tag vv-tag--sky">
                            Vendor Proposed: {dateLabel(enquiry.visit.proposedDate)} at {enquiry.visit.proposedTime}
                          </span>
                        </div>
                      )}
                      {enquiry.visit.vendorMessage && (
                        <div className="col-12 mt-1">Vendor note: {enquiry.visit.vendorMessage}</div>
                      )}
                    </div>

                    {enquiry.visit.status === 'proposed' && (
                      <button
                        type="button"
                        className="vv-btn-primary btn-sm mt-3"
                        disabled={working === `confirm-${enquiry._id}`}
                        onClick={() => handleConfirmProposal(enquiry._id)}
                      >
                        {working === `confirm-${enquiry._id}` ? 'Confirming…' : 'Confirm Proposed Visit Time'}
                      </button>
                    )}

                    {enquiry.visit.status === 'accepted' && !enquiry.visit.userInterestConfirmed && (
                      <div className="d-flex gap-2 flex-wrap mt-3">
                        <button
                          type="button"
                          className="vv-btn-primary btn-sm"
                          disabled={working === `interest-${enquiry._id}`}
                          onClick={() => handleConfirmInterest(enquiry._id, 'liked')}
                        >
                          {working === `interest-${enquiry._id}` ? 'Saving…' : 'Venue Liked / Confirm Interest'}
                        </button>
                        <button
                          type="button"
                          className="vv-btn-danger-outline btn-sm"
                          disabled={working === `interest-${enquiry._id}`}
                          onClick={() => handleConfirmInterest(enquiry._id, 'not_interested')}
                        >
                          Not Interested
                        </button>
                      </div>
                    )}

                    {enquiry.visit.status === 'rejected' && (
                      <button
                        type="button"
                        className="vv-btn-rose btn-sm mt-3"
                        onClick={() => setActiveVisitId(enquiry._id)}
                      >
                        Request Another Visit
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    className="vv-btn-rose btn-sm"
                    onClick={() => setActiveVisitId(activeVisitId === enquiry._id ? '' : enquiry._id)}
                  >
                    + Request Venue Visit
                  </button>
                )}

                {activeVisitId === enquiry._id && (
                  <form className="mt-3 p-3 rounded-3 border bg-white" style={{ borderColor: 'var(--vv-border)' }} onSubmit={(e) => handleRequestVisit(e, enquiry._id)}>
                    <div className="row g-2">
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold">Preferred Date *</label>
                        <input
                          type="date"
                          className="form-control form-control-sm"
                          min={todayInputValue()}
                          required
                          value={visitForm.preferredDate}
                          onChange={(e) => setVisitForm((p) => ({ ...p, preferredDate: e.target.value }))}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold">Preferred Time *</label>
                        <input
                          type="time"
                          className="form-control form-control-sm"
                          required
                          value={visitForm.preferredTime}
                          onChange={(e) => setVisitForm((p) => ({ ...p, preferredTime: e.target.value }))}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold">Visitors *</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          min="1"
                          required
                          value={visitForm.visitorCount}
                          onChange={(e) => setVisitForm((p) => ({ ...p, visitorCount: e.target.value }))}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label small fw-semibold">Message (optional)</label>
                        <textarea
                          className="form-control form-control-sm"
                          rows="2"
                          value={visitForm.message}
                          onChange={(e) => setVisitForm((p) => ({ ...p, message: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="d-flex justify-content-end gap-2 mt-3">
                      <button type="button" className="vv-btn-outline btn-sm" onClick={() => setActiveVisitId('')}>Cancel</button>
                      <button type="submit" className="vv-btn-primary btn-sm" disabled={working === enquiry._id}>
                        {working === enquiry._id ? 'Sending…' : 'Send Visit Request'}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            </div>
          ))}
        </div>
      )}
    </UserPortalLayout>
  );
}
