import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import VenueImage from '../components/VenueImage';
import { getAdminDecorators, moderateDecorator } from '../services/decoratorService';
import { downloadPdf, openPdfPreview } from '../utils/pdfViewer';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
} from '../components/admin/AdminPageStates';
import {
  formatDate,
  formatINR,
  formatList,
  formatText,
} from '../components/admin/adminFormatters';

const FILTERS = ['all', 'pending', 'approved', 'rejected', 'disabled'];

export default function AdminDecoratorsPage() {
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [decorators, setDecorators] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, disabled: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState('');

  // Modal states
  const [inspectingDecorator, setInspectingDecorator] = useState(null);
  const [rejectingDecorator, setRejectingDecorator] = useState(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [disablingDecorator, setDisablingDecorator] = useState(null);

  const refresh = useCallback(async () => {
    const result = await getAdminDecorators(statusFilter === 'all' ? '' : statusFilter);
    setDecorators(result.data || []);
    if (result.stats) setStats(result.stats);
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    getAdminDecorators(statusFilter === 'all' ? '' : statusFilter)
      .then((result) => {
        if (active) {
          setDecorators(result.data || []);
          if (result.stats) setStats(result.stats);
        }
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load decorator listings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const filteredDecorators = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return decorators;
    return decorators.filter(
      (dec) =>
        dec.businessName?.toLowerCase().includes(q) ||
        dec.city?.toLowerCase().includes(q) ||
        dec.area?.toLowerCase().includes(q) ||
        dec.vendor?.businessName?.toLowerCase().includes(q) ||
        dec.vendor?.name?.toLowerCase().includes(q) ||
        dec.vendor?.email?.toLowerCase().includes(q)
    );
  }, [decorators, search]);

  const handleApprove = async (decorator) => {
    setWorking(decorator._id);
    setError('');
    setNotice('');
    try {
      await moderateDecorator(decorator._id, 'approved');
      setNotice(`"${decorator.businessName}" approved and published to the marketplace.`);
      setInspectingDecorator(null);
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not approve decorator.');
    } finally {
      setWorking('');
    }
  };

  const openRejectModal = (decorator) => {
    setRejectingDecorator(decorator);
    setRejectionReasonInput('');
  };

  const handleConfirmReject = async () => {
    if (!rejectingDecorator) return;
    setWorking(rejectingDecorator._id);
    setError('');
    setNotice('');
    try {
      await moderateDecorator(rejectingDecorator._id, 'rejected', rejectionReasonInput.trim());
      setNotice(`"${rejectingDecorator.businessName}" rejected with vendor feedback.`);
      setRejectingDecorator(null);
      setInspectingDecorator(null);
      setRejectionReasonInput('');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Rejection action failed.');
    } finally {
      setWorking('');
    }
  };

  const handleConfirmDisable = async () => {
    if (!disablingDecorator) return;
    setWorking(disablingDecorator._id);
    setError('');
    setNotice('');
    try {
      await moderateDecorator(disablingDecorator._id, 'disabled');
      setNotice(`"${disablingDecorator.businessName}" disabled and hidden from public listings.`);
      setDisablingDecorator(null);
      setInspectingDecorator(null);
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Disable action failed.');
    } finally {
      setWorking('');
    }
  };

  const changeFilter = (filter) => {
    setLoading(true);
    setError('');
    setStatusFilter(filter);
  };

  return (
    <main className="venue-management-page admin-venue-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="palette" size={13} />
            Service Moderation
          </span>
          <h1 className="admin-page-title">Wedding Decorators</h1>
          <p className="admin-page-subtitle">
            Review decoration studios, inspect offered services, categories, portfolios, and manage marketplace approvals.
          </p>
        </div>
        <div className="admin-page-actions">
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={() => {
              setLoading(true);
              refresh().finally(() => setLoading(false));
            }}
            disabled={loading}
          >
            <FeatherIcon name="refresh-cw" size={15} />
            <span>Refresh</span>
          </button>
          <Link className="admin-btn admin-btn-primary" to="/admin/enquiries">
            <FeatherIcon name="message-square" size={15} />
            <span>View Enquiries</span>
          </Link>
        </div>
      </header>

      {/* Summary KPIs */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Total Decorators</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.total}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="palette" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-amber">
          <div>
            <div className="admin-kpi-label">Pending Review</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.pending}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="clock" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Approved</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.approved}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="check-circle" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-red">
          <div>
            <div className="admin-kpi-label">Rejected</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.rejected}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="x-circle" size={18} /></div>
        </div>
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Disabled</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.disabled}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="slash" size={18} /></div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-segmented-tabs" role="group" aria-label="Filter decorators by approval status">
          {FILTERS.map((filter) => {
            const count = filter === 'all' ? stats.total : stats[filter];
            return (
              <button
                type="button"
                className={`admin-segmented-tab ${statusFilter === filter ? 'active' : ''}`}
                key={filter}
                onClick={() => changeFilter(filter)}
              >
                <span>{filter[0].toUpperCase() + filter.slice(1)}</span>
                <span className="admin-tab-count">{count ?? 0}</span>
              </button>
            );
          })}
        </div>

        <div className="admin-toolbar-right">
          <div className="admin-search-input-wrap">
            <FeatherIcon name="search" size={15} />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search business, city, or vendor…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      {loading && <AdminLoadingState message="Loading decorator listings…" />}

      {!loading && !error && filteredDecorators.length === 0 && (
        <AdminEmptyState
          icon="palette"
          title={`No ${statusFilter === 'all' ? '' : `${statusFilter} `}decorator listings found`}
          description={
            search
              ? 'No decorator studios match your current search term.'
              : 'Submitted decorator listings for this status will appear here.'
          }
          action={
            (search || statusFilter !== 'all') && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={() => {
                  setSearch('');
                  if (statusFilter !== 'all') changeFilter('all');
                }}
              >
                Show All Decorators
              </button>
            )
          }
        />
      )}

      {!loading && filteredDecorators.length > 0 && (
        <div className="admin-entity-list">
          {filteredDecorators.map((dec) => {
            const isBusy = working === dec._id;
            const portfolioCount = (dec.coverImage ? 1 : 0) + (dec.gallery?.length || 0);

            return (
              <article className="admin-entity-card" key={dec._id}>
                <div className={`admin-entity-layout ${dec.coverImage ? '' : 'no-media'}`}>
                  {dec.coverImage && (
                    <VenueImage className="admin-entity-thumb" src={dec.coverImage} alt={dec.businessName} />
                  )}

                  <div className="min-w-0">
                    <div className="admin-entity-head">
                      <div className="min-w-0">
                        <div className="admin-entity-subline mb-1">
                          <span className="admin-tag-chip">{formatText(dec.pricingType, 'Custom Quote')}</span>
                          <span className="d-inline-flex align-items-center gap-1">
                            <FeatherIcon name="map-pin" size={12} />
                            {formatText(dec.city)}{dec.area ? `, ${dec.area}` : ''}
                          </span>
                          <span className="d-inline-flex align-items-center gap-1">
                            <FeatherIcon name="calendar" size={12} />
                            Submitted {formatDate(dec.createdAt)}
                          </span>
                        </div>
                        <h2 className="admin-entity-title">{dec.businessName}</h2>
                      </div>

                      <div className="d-flex flex-column align-items-end gap-1 flex-shrink-0">
                        <AdminStatusBadge status={dec.approvalStatus} />
                        <span className="small text-muted">
                          {dec.isActive ? 'Live on marketplace' : 'Hidden from public'}
                        </span>
                      </div>
                    </div>

                    {/* Key Metrics Grid */}
                    <div className="admin-meta-grid">
                      <div>
                        <span className="admin-meta-item-label">Vendor &amp; Contact</span>
                        <span className="admin-meta-item-value">
                          {formatText(dec.vendor?.businessName || dec.vendor?.name)}
                        </span>
                        <span className="small text-muted d-block">{formatText(dec.contactNumber)}</span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Starting Price</span>
                        <span className="admin-meta-item-value">
                          {formatINR(dec.startingPrice)} {dec.pricingType ? `(${dec.pricingType})` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Services Offered</span>
                        <span className="admin-meta-item-value">
                          {formatList(dec.decorationServices, 'Not specified')}
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Decoration Categories</span>
                        <span className="admin-meta-item-value">
                          {formatList(dec.decorationStyles, 'Not specified')}
                        </span>
                      </div>
                    </div>

                    {/* Portfolio Summary */}
                    <div className="admin-callout">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <FeatherIcon name="image" size={15} />
                        <span>
                          <strong>Portfolio Media:</strong> {portfolioCount} image{portfolioCount === 1 ? '' : 's'}
                          {dec.pdfBrochures?.length > 0 ? ` · ${dec.pdfBrochures.length} PDF brochure(s)` : ''}
                        </span>
                      </div>
                      <span className="small text-muted">
                        {dec.yearsOfExperience || 0} yrs experience
                      </span>
                    </div>

                    {dec.rejectionReason && (
                      <div className="admin-callout admin-callout-danger">
                        <span><strong>Rejection Reason:</strong> {dec.rejectionReason}</span>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="admin-entity-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn-view admin-btn-sm"
                        onClick={() => setInspectingDecorator(dec)}
                      >
                        <FeatherIcon name="eye" size={14} />
                        <span>View Full Details</span>
                      </button>

                      <div className="d-flex flex-wrap gap-2">
                        {dec.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-approve admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => handleApprove(dec)}
                          >
                            <FeatherIcon name="check-circle" size={14} />
                            <span>
                              {isBusy
                                ? 'Approving…'
                                : dec.approvalStatus === 'disabled'
                                ? 'Enable Listing'
                                : 'Approve Decorator'}
                            </span>
                          </button>
                        )}
                        {dec.approvalStatus === 'pending' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-reject admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => openRejectModal(dec)}
                          >
                            <FeatherIcon name="x-circle" size={14} />
                            <span>Reject</span>
                          </button>
                        )}
                        {dec.approvalStatus === 'approved' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger-outline admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => setDisablingDecorator(dec)}
                          >
                            <FeatherIcon name="slash" size={14} />
                            <span>Disable Listing</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* FULL DECORATOR DETAILS & APPROVAL MODAL */}
      {inspectingDecorator && (
        <AdminModal
          title={inspectingDecorator.businessName}
          subtitle={`${formatText(inspectingDecorator.city)} · Submitted ${formatDate(inspectingDecorator.createdAt)}`}
          size="xl"
          onClose={() => setInspectingDecorator(null)}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                onClick={() => setInspectingDecorator(null)}
              >
                Close
              </button>
              {inspectingDecorator.approvalStatus === 'pending' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-reject"
                  disabled={working === inspectingDecorator._id}
                  onClick={() => openRejectModal(inspectingDecorator)}
                >
                  <FeatherIcon name="x-circle" size={15} />
                  <span>Reject Decorator</span>
                </button>
              )}
              {inspectingDecorator.approvalStatus === 'approved' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-danger-outline"
                  disabled={working === inspectingDecorator._id}
                  onClick={() => setDisablingDecorator(inspectingDecorator)}
                >
                  <FeatherIcon name="slash" size={15} />
                  <span>Disable Listing</span>
                </button>
              )}
              {inspectingDecorator.approvalStatus !== 'approved' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-approve"
                  disabled={working === inspectingDecorator._id}
                  onClick={() => handleApprove(inspectingDecorator)}
                >
                  <FeatherIcon name="check-circle" size={15} />
                  <span>
                    {working === inspectingDecorator._id
                      ? 'Approving…'
                      : inspectingDecorator.approvalStatus === 'disabled'
                      ? 'Enable Listing'
                      : 'Approve Decorator'}
                  </span>
                </button>
              )}
            </>
          }
        >
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <AdminStatusBadge status={inspectingDecorator.approvalStatus} />
            <span className="small text-muted">
              {inspectingDecorator.yearsOfExperience || 0} yrs experience · {inspectingDecorator.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          <div className="admin-section-box">
            <div className="admin-section-box-title">
              <FeatherIcon name="info" size={14} />
              Studio Description
            </div>
            <p className="small text-dark mb-0" style={{ whiteSpace: 'pre-line', lineHeight: 1.55 }}>
              {formatText(inspectingDecorator.description, 'No description provided.')}
            </p>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <div className="admin-section-box h-100 mb-0">
                <div className="admin-section-box-title">
                  <FeatherIcon name="briefcase" size={14} />
                  Vendor &amp; Contact Details
                </div>
                <div className="d-flex flex-column gap-1 small">
                  <div><strong>Vendor Account:</strong> {formatText(inspectingDecorator.vendor?.businessName || inspectingDecorator.vendor?.name)}</div>
                  <div className="text-muted">{formatText(inspectingDecorator.vendor?.email)}</div>
                  <hr className="my-2" />
                  <div className="d-inline-flex align-items-center gap-1">
                    <FeatherIcon name="phone" size={13} className="text-muted" />
                    <span>{formatText(inspectingDecorator.contactNumber)}</span>
                  </div>
                  <div className="d-inline-flex align-items-center gap-1">
                    <FeatherIcon name="mail" size={13} className="text-muted" />
                    <span>{formatText(inspectingDecorator.email)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-md-6">
              <div className="admin-section-box h-100 mb-0">
                <div className="admin-section-box-title">
                  <FeatherIcon name="map-pin" size={14} />
                  Location &amp; Service Areas
                </div>
                <div className="d-flex flex-column gap-1 small">
                  <div><strong>City / Area:</strong> {[inspectingDecorator.area, inspectingDecorator.city].filter(Boolean).join(', ') || 'Not provided'}</div>
                  <div><strong>Service Areas:</strong> {formatList(inspectingDecorator.serviceAreas, 'Not specified')}</div>
                  <div><strong>Supported Venue Types:</strong> {formatList(inspectingDecorator.venueTypes, 'Not specified')}</div>
                  <div><strong>Event Types:</strong> {formatList(inspectingDecorator.eventTypes, 'Not specified')}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="admin-section-box">
            <div className="admin-section-box-title">
              <FeatherIcon name="palette" size={14} />
              Services, Categories &amp; Pricing
            </div>
            <div className="admin-kv-grid small mb-2">
              <div>
                <span className="admin-kv-label">Starting Price</span>
                <span className="admin-kv-value">
                  {formatINR(inspectingDecorator.startingPrice)} ({formatText(inspectingDecorator.pricingType)})
                </span>
              </div>
              <div>
                <span className="admin-kv-label">Budget Range</span>
                <span className="admin-kv-value">
                  {inspectingDecorator.minBudget || inspectingDecorator.maxBudget
                    ? `${formatINR(inspectingDecorator.minBudget, '—')} – ${formatINR(inspectingDecorator.maxBudget, '—')}`
                    : 'Custom Quote'}
                </span>
              </div>
              <div>
                <span className="admin-kv-label">Services Offered</span>
                <span className="admin-kv-value">{formatList(inspectingDecorator.decorationServices)}</span>
              </div>
              <div>
                <span className="admin-kv-label">Decoration Styles / Categories</span>
                <span className="admin-kv-value">{formatList(inspectingDecorator.decorationStyles)}</span>
              </div>
            </div>

            {inspectingDecorator.packages?.length > 0 && (
              <div className="mt-2 pt-2 border-top small">
                <strong className="d-block mb-1">Packages:</strong>
                <ul className="mb-0 ps-3">
                  {inspectingDecorator.packages.map((pkg, idx) => (
                    <li key={pkg._id || idx}>
                      <strong>{pkg.packageName}</strong> — {formatINR(pkg.price)}
                      {pkg.description ? ` · ${pkg.description}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {inspectingDecorator.addOns?.length > 0 && (
              <div className="mt-2 small">
                <strong>Add-ons:</strong> {formatList(inspectingDecorator.addOns)}
              </div>
            )}

            {(inspectingDecorator.cancellationPolicy || inspectingDecorator.termsAndConditions) && (
              <div className="mt-2 pt-2 border-top small d-flex flex-column gap-1">
                {inspectingDecorator.cancellationPolicy && (
                  <div><strong>Cancellation Policy:</strong> {inspectingDecorator.cancellationPolicy}</div>
                )}
                {inspectingDecorator.termsAndConditions && (
                  <div><strong>Terms &amp; Conditions:</strong> {inspectingDecorator.termsAndConditions}</div>
                )}
              </div>
            )}
          </div>

          {/* Portfolio Images & Brochures */}
          {(inspectingDecorator.coverImage || inspectingDecorator.gallery?.length > 0 || inspectingDecorator.pdfBrochures?.length > 0) && (
            <div className="admin-section-box mb-0">
              <div className="admin-section-box-title">
                <FeatherIcon name="image" size={14} />
                Portfolio Images &amp; Brochures
              </div>
              {(inspectingDecorator.coverImage || inspectingDecorator.gallery?.length > 0) && (
                <div className="admin-gallery-grid mb-3">
                  {inspectingDecorator.coverImage && (
                    <a href={inspectingDecorator.coverImage} target="_blank" rel="noopener noreferrer" title="Open cover image">
                      <img src={inspectingDecorator.coverImage} alt="Decorator cover" className="admin-gallery-thumb" />
                    </a>
                  )}
                  {(inspectingDecorator.gallery || []).map((img, idx) => (
                    <a key={idx} href={img} target="_blank" rel="noopener noreferrer" title={`Open portfolio image ${idx + 1}`}>
                      <img src={img} alt={`Decorator portfolio ${idx + 1}`} className="admin-gallery-thumb" />
                    </a>
                  ))}
                </div>
              )}
              {inspectingDecorator.pdfBrochures?.length > 0 && (
                <div className="d-flex flex-wrap gap-2">
                  {inspectingDecorator.pdfBrochures.map((doc, idx) => (
                    <div key={doc._id || idx} className="d-inline-flex gap-1">
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm"
                        onClick={() => openPdfPreview(doc.fileUrl, doc.title || 'brochure.pdf')}
                      >
                        <FeatherIcon name="file-text" size={13} />
                        <span>{doc.title || doc.category || 'Brochure PDF'}</span>
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm admin-btn-icon"
                        onClick={() => downloadPdf(doc.fileUrl, doc.fileName || doc.title || 'brochure.pdf')}
                        title="Download brochure"
                        aria-label="Download brochure"
                      >
                        <FeatherIcon name="download" size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </AdminModal>
      )}

      {/* REJECTION REASON MODAL */}
      {rejectingDecorator && (
        <AdminModal
          title="Reject Wedding Decorator"
          subtitle={rejectingDecorator.businessName}
          tone="danger"
          onClose={() => {
            if (working !== rejectingDecorator._id) setRejectingDecorator(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={working === rejectingDecorator._id}
                onClick={() => setRejectingDecorator(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-reject"
                disabled={working === rejectingDecorator._id}
                onClick={handleConfirmReject}
              >
                <FeatherIcon name="x-circle" size={14} />
                <span>{working === rejectingDecorator._id ? 'Rejecting…' : 'Confirm Rejection'}</span>
              </button>
            </>
          }
        >
          <p className="text-muted small mb-3">
            Specify the reason for rejecting <strong>{rejectingDecorator.businessName}</strong>. The vendor will see this feedback on their dashboard.
          </p>
          <label htmlFor="decorator-reject-reason" className="form-label small fw-semibold">
            Rejection Reason
          </label>
          <textarea
            id="decorator-reject-reason"
            className="form-control"
            value={rejectionReasonInput}
            onChange={(e) => setRejectionReasonInput(e.target.value)}
            rows="4"
            placeholder="e.g. Portfolio images are unclear or contact information is incomplete."
          />
        </AdminModal>
      )}

      {/* DISABLE CONFIRMATION MODAL */}
      {disablingDecorator && (
        <AdminModal
          title="Disable Decorator Listing"
          subtitle={disablingDecorator.businessName}
          tone="danger"
          onClose={() => {
            if (working !== disablingDecorator._id) setDisablingDecorator(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={working === disablingDecorator._id}
                onClick={() => setDisablingDecorator(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-danger"
                disabled={working === disablingDecorator._id}
                onClick={handleConfirmDisable}
              >
                <FeatherIcon name="slash" size={14} />
                <span>{working === disablingDecorator._id ? 'Disabling…' : 'Confirm Disable'}</span>
              </button>
            </>
          }
        >
          <p className="small text-dark mb-0">
            Are you sure you want to disable <strong>{disablingDecorator.businessName}</strong>? It will be hidden from couples until re-enabled by an admin.
          </p>
        </AdminModal>
      )}
    </main>
  );
}
