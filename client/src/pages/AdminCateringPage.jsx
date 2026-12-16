import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAdminCatering, moderateCatering } from '../services/cateringService';
import { downloadPdf, openPdfPreview } from '../utils/pdfViewer';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import CateringImage from '../components/CateringImage';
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
  resolveMediaUrl,
} from '../components/admin/adminFormatters';

const FILTERS = ['all', 'pending', 'approved', 'rejected', 'disabled'];

export default function AdminCateringPage() {
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [allCaterings, setAllCaterings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState('');

  // Modal states
  const [inspectingCatering, setInspectingCatering] = useState(null);
  const [rejectingCatering, setRejectingCatering] = useState(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [disablingCatering, setDisablingCatering] = useState(null);

  const refresh = useCallback(async () => {
    const result = await getAdminCatering('');
    setAllCaterings(result || []);
  }, []);

  useEffect(() => {
    let active = true;
    getAdminCatering('')
      .then((result) => {
        if (active) setAllCaterings(result || []);
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load catering listings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    return {
      total: allCaterings.length,
      pending: allCaterings.filter((c) => c.approvalStatus === 'pending').length,
      approved: allCaterings.filter((c) => c.approvalStatus === 'approved').length,
      rejected: allCaterings.filter((c) => c.approvalStatus === 'rejected').length,
      disabled: allCaterings.filter((c) => c.approvalStatus === 'disabled').length,
    };
  }, [allCaterings]);

  const caterings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCaterings.filter((cater) => {
      if (statusFilter !== 'all' && cater.approvalStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        cater.companyName?.toLowerCase().includes(q) ||
        cater.contactPerson?.toLowerCase().includes(q) ||
        cater.city?.toLowerCase().includes(q) ||
        cater.dietaryType?.toLowerCase().includes(q) ||
        cater.vendor?.businessName?.toLowerCase().includes(q) ||
        cater.vendor?.name?.toLowerCase().includes(q) ||
        cater.vendor?.email?.toLowerCase().includes(q) ||
        cater.fssaiLicense?.toLowerCase().includes(q)
      );
    });
  }, [allCaterings, statusFilter, search]);

  const handleApprove = async (catering) => {
    setWorking(catering._id);
    setError('');
    setNotice('');
    try {
      await moderateCatering(catering._id, 'approved');
      setNotice(`"${catering.companyName}" approved and published to the marketplace.`);
      setInspectingCatering(null);
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not approve catering service.');
    } finally {
      setWorking('');
    }
  };

  const openRejectModal = (catering) => {
    setRejectingCatering(catering);
    setRejectionReasonInput('');
  };

  const handleConfirmReject = async () => {
    if (!rejectingCatering) return;
    setWorking(rejectingCatering._id);
    setError('');
    setNotice('');
    try {
      await moderateCatering(rejectingCatering._id, 'rejected', rejectionReasonInput.trim());
      setNotice(`"${rejectingCatering.companyName}" rejected with vendor feedback.`);
      setRejectingCatering(null);
      setInspectingCatering(null);
      setRejectionReasonInput('');
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Rejection action failed.');
    } finally {
      setWorking('');
    }
  };

  const handleConfirmDisable = async () => {
    if (!disablingCatering) return;
    setWorking(disablingCatering._id);
    setError('');
    setNotice('');
    try {
      await moderateCatering(disablingCatering._id, 'disabled');
      setNotice(`"${disablingCatering.companyName}" disabled and hidden from public listings.`);
      setDisablingCatering(null);
      setInspectingCatering(null);
      await refresh();
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Disable action failed.');
    } finally {
      setWorking('');
    }
  };

  return (
    <main className="venue-management-page admin-venue-page">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="coffee" size={13} />
            Service Moderation
          </span>
          <h1 className="admin-page-title">Catering Services</h1>
          <p className="admin-page-subtitle">
            Verify FSSAI food safety licenses, inspect uploaded menu PDFs and cuisines, and moderate catering listings.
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
            <div className="admin-kpi-label">Total Caterers</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.total}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="coffee" size={18} /></div>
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
        <div className="admin-segmented-tabs" role="group" aria-label="Filter catering by approval status">
          {FILTERS.map((filter) => (
            <button
              type="button"
              className={`admin-segmented-tab ${statusFilter === filter ? 'active' : ''}`}
              key={filter}
              onClick={() => setStatusFilter(filter)}
            >
              <span>{filter[0].toUpperCase() + filter.slice(1)}</span>
              <span className="admin-tab-count">{stats[filter] ?? stats.total}</span>
            </button>
          ))}
        </div>

        <div className="admin-toolbar-right">
          <div className="admin-search-input-wrap">
            <FeatherIcon name="search" size={15} />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search company, FSSAI, city, or vendor…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={notice} onDismiss={() => setNotice('')} />

      {loading && <AdminLoadingState message="Loading catering services…" />}

      {!loading && !error && caterings.length === 0 && (
        <AdminEmptyState
          icon="coffee"
          title={`No ${statusFilter === 'all' ? '' : `${statusFilter} `}catering listings found`}
          description={
            search
              ? 'No catering companies match your current search query.'
              : 'Submitted catering services for this status will appear here.'
          }
          action={
            (search || statusFilter !== 'all') && (
              <button
                type="button"
                className="admin-btn admin-btn-secondary admin-btn-sm"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                }}
              >
                Show All Caterers
              </button>
            )
          }
        />
      )}

      {!loading && caterings.length > 0 && (
        <div className="admin-entity-list">
          {caterings.map((cater) => {
            const isBusy = working === cater._id;
            const hasMenus = Boolean(cater.menuPdf) || (Array.isArray(cater.pdfMenus) && cater.pdfMenus.length > 0);
            const operationalLocs =
              cater.operationalLocations?.length > 0
                ? cater.operationalLocations.join(', ')
                : [cater.city, cater.area].filter(Boolean).join(', ');

            return (
              <article className="admin-entity-card" key={cater._id}>
                <div className="admin-entity-layout">
                  <CateringImage
                    className="admin-entity-thumb"
                    src={cater.coverImage}
                    alt={`${cater.companyName} catering`}
                  />

                  <div className="min-w-0">
                    <div className="admin-entity-head">
                      <div className="min-w-0">
                        <div className="admin-entity-subline mb-1">
                          <span className="admin-tag-chip">{formatText(cater.dietaryType, 'Veg')}</span>
                          {cater.city && (
                            <span className="d-inline-flex align-items-center gap-1">
                              <FeatherIcon name="map-pin" size={12} />
                              {cater.city}
                            </span>
                          )}
                          <span className="d-inline-flex align-items-center gap-1">
                            <FeatherIcon name="calendar" size={12} />
                            Submitted {formatDate(cater.createdAt)}
                          </span>
                        </div>
                        <h2 className="admin-entity-title">{cater.companyName}</h2>
                      </div>

                      <div className="d-flex flex-column align-items-end gap-1 flex-shrink-0">
                        <AdminStatusBadge status={cater.approvalStatus} />
                        <span className="small text-muted">
                          {cater.isActive ? 'Live on marketplace' : 'Hidden from public'}
                        </span>
                      </div>
                    </div>

                    {/* Key Metrics Grid */}
                    <div className="admin-meta-grid">
                      <div>
                        <span className="admin-meta-item-label">Vendor &amp; Contact</span>
                        <span className="admin-meta-item-value">
                          {formatText(cater.vendor?.businessName || cater.vendor?.name)}
                        </span>
                        <span className="small text-muted d-block">Contact: {formatText(cater.contactPerson)}</span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Price Per Plate</span>
                        <span className="admin-meta-item-value">
                          {formatINR(cater.pricePerPlate)} / plate
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Guest Capacity</span>
                        <span className="admin-meta-item-value">
                          {cater.minCapacity ?? 0}–{cater.maxCapacity ?? 0} guests
                        </span>
                      </div>
                      <div>
                        <span className="admin-meta-item-label">Operational Locations</span>
                        <span className="admin-meta-item-value">{formatText(operationalLocs, 'Not specified')}</span>
                      </div>
                    </div>

                    {/* FSSAI License Verification Callout */}
                    <div className={`admin-callout ${cater.fssaiLicense ? 'admin-callout-success' : 'admin-callout-warning'}`}>
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <FeatherIcon name="shield" size={15} />
                        <span>
                          <strong>FSSAI License:</strong> {formatText(cater.fssaiLicense, 'Not provided')}
                        </span>
                        {cater.fssaiValidityDate && (
                          <span className="admin-tag-chip">
                            Valid until {formatDate(cater.fssaiValidityDate)}
                          </span>
                        )}
                      </div>
                      {cater.kitchenAddress && (
                        <span className="small">
                          <strong>Kitchen:</strong> {cater.kitchenAddress}
                        </span>
                      )}
                    </div>

                    {/* Menu PDFs Callout */}
                    {hasMenus && (
                      <div className="admin-callout admin-callout-info">
                        <div className="d-flex align-items-center gap-2">
                          <FeatherIcon name="file-text" size={15} />
                          <strong>Uploaded Menus:</strong>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                          {cater.menuPdf && (
                            <div className="d-inline-flex gap-1">
                              <button
                                type="button"
                                className="admin-btn admin-btn-secondary admin-btn-sm"
                                onClick={() => openPdfPreview(cater.menuPdf, `${cater.companyName}_Menu.pdf`)}
                              >
                                <FeatherIcon name="eye" size={13} />
                                <span>Primary Menu PDF</span>
                              </button>
                              <button
                                type="button"
                                className="admin-btn admin-btn-secondary admin-btn-sm admin-btn-icon"
                                onClick={() => downloadPdf(cater.menuPdf, `${cater.companyName}_Menu.pdf`)}
                                title="Download Primary Menu PDF"
                                aria-label="Download Primary Menu PDF"
                              >
                                <FeatherIcon name="download" size={13} />
                              </button>
                            </div>
                          )}
                          {(cater.pdfMenus || []).map((pm, pmIdx) => (
                            <div key={pm._id || pmIdx} className="d-inline-flex gap-1">
                              <button
                                type="button"
                                className="admin-btn admin-btn-secondary admin-btn-sm"
                                onClick={() => openPdfPreview(pm.fileUrl, pm.title || 'menu.pdf')}
                              >
                                <FeatherIcon name="file-text" size={13} />
                                <span>{pm.category ? `${pm.category}: ` : ''}{pm.title}</span>
                              </button>
                              <button
                                type="button"
                                className="admin-btn admin-btn-secondary admin-btn-sm admin-btn-icon"
                                onClick={() => downloadPdf(pm.fileUrl, pm.fileName || pm.title || 'menu.pdf')}
                                title={`Download ${pm.title}`}
                                aria-label={`Download ${pm.title}`}
                              >
                                <FeatherIcon name="download" size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {cater.rejectionReason && (
                      <div className="admin-callout admin-callout-danger">
                        <span><strong>Rejection Reason:</strong> {cater.rejectionReason}</span>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="admin-entity-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn-view admin-btn-sm"
                        onClick={() => setInspectingCatering(cater)}
                      >
                        <FeatherIcon name="eye" size={14} />
                        <span>View Full Details</span>
                      </button>

                      <div className="d-flex flex-wrap gap-2">
                        {cater.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-approve admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => handleApprove(cater)}
                          >
                            <FeatherIcon name="check-circle" size={14} />
                            <span>
                              {isBusy
                                ? 'Approving…'
                                : cater.approvalStatus === 'disabled'
                                ? 'Enable Listing'
                                : 'Approve Service'}
                            </span>
                          </button>
                        )}
                        {cater.approvalStatus === 'pending' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-reject admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => openRejectModal(cater)}
                          >
                            <FeatherIcon name="x-circle" size={14} />
                            <span>Reject</span>
                          </button>
                        )}
                        {cater.approvalStatus === 'approved' && (
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger-outline admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => setDisablingCatering(cater)}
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

      {/* FULL CATERING DETAILS & APPROVAL MODAL */}
      {inspectingCatering && (
        <AdminModal
          title={inspectingCatering.companyName}
          subtitle={`${formatText(inspectingCatering.dietaryType, 'Veg')} Catering · Submitted ${formatDate(inspectingCatering.createdAt)}`}
          size="xl"
          onClose={() => setInspectingCatering(null)}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                onClick={() => setInspectingCatering(null)}
              >
                Close
              </button>
              {inspectingCatering.approvalStatus === 'pending' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-reject"
                  disabled={working === inspectingCatering._id}
                  onClick={() => openRejectModal(inspectingCatering)}
                >
                  <FeatherIcon name="x-circle" size={15} />
                  <span>Reject Service</span>
                </button>
              )}
              {inspectingCatering.approvalStatus === 'approved' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-danger-outline"
                  disabled={working === inspectingCatering._id}
                  onClick={() => setDisablingCatering(inspectingCatering)}
                >
                  <FeatherIcon name="slash" size={15} />
                  <span>Disable Listing</span>
                </button>
              )}
              {inspectingCatering.approvalStatus !== 'approved' && (
                <button
                  type="button"
                  className="admin-btn admin-btn-approve"
                  disabled={working === inspectingCatering._id}
                  onClick={() => handleApprove(inspectingCatering)}
                >
                  <FeatherIcon name="check-circle" size={15} />
                  <span>
                    {working === inspectingCatering._id
                      ? 'Approving…'
                      : inspectingCatering.approvalStatus === 'disabled'
                      ? 'Enable Listing'
                      : 'Approve Service'}
                  </span>
                </button>
              )}
            </>
          }
        >
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <AdminStatusBadge status={inspectingCatering.approvalStatus} />
            <span className="small text-muted">
              {inspectingCatering.yearsOfExperience || 0} yrs experience · {inspectingCatering.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          <div className="admin-section-box">
            <div className="admin-section-box-title">
              <FeatherIcon name="info" size={14} />
              Service Description
            </div>
            <p className="small text-dark mb-0" style={{ whiteSpace: 'pre-line', lineHeight: 1.55 }}>
              {formatText(inspectingCatering.description, 'No description provided.')}
            </p>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <div className="admin-section-box h-100 mb-0">
                <div className="admin-section-box-title">
                  <FeatherIcon name="briefcase" size={14} />
                  Vendor &amp; Contact Person
                </div>
                <div className="d-flex flex-column gap-1 small">
                  <div><strong>Vendor Account:</strong> {formatText(inspectingCatering.vendor?.businessName || inspectingCatering.vendor?.name)}</div>
                  <div className="text-muted">{formatText(inspectingCatering.vendor?.email)}</div>
                  {inspectingCatering.vendor?.phone && <div className="text-muted">{inspectingCatering.vendor.phone}</div>}
                  <hr className="my-2" />
                  <div><strong>Contact Person:</strong> {formatText(inspectingCatering.contactPerson)}</div>
                  <div><strong>Contact Phone:</strong> {formatText(inspectingCatering.contactPhone)}</div>
                  <div><strong>Contact Email:</strong> {formatText(inspectingCatering.contactEmail)}</div>
                </div>
              </div>
            </div>

            <div className="col-md-6">
              <div className="admin-section-box h-100 mb-0">
                <div className="admin-section-box-title">
                  <FeatherIcon name="shield" size={14} />
                  FSSAI Compliance &amp; Locations
                </div>
                <div className="d-flex flex-column gap-1 small">
                  <div><strong>FSSAI License Number:</strong> {formatText(inspectingCatering.fssaiLicense)}</div>
                  <div><strong>FSSAI Valid Until:</strong> {formatDate(inspectingCatering.fssaiValidityDate)}</div>
                  <div><strong>Kitchen Address:</strong> {formatText(inspectingCatering.kitchenAddress)}</div>
                  <div><strong>City / Address:</strong> {[inspectingCatering.address, inspectingCatering.area, inspectingCatering.city].filter(Boolean).join(', ') || 'Not provided'}</div>
                  <div><strong>Operational Locations:</strong> {formatList(inspectingCatering.operationalLocations, 'Not specified')}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="admin-section-box">
            <div className="admin-section-box-title">
              <FeatherIcon name="coffee" size={14} />
              Cuisines, Capacity &amp; Pricing
            </div>
            <div className="admin-kv-grid small">
              <div>
                <span className="admin-kv-label">Dietary Type</span>
                <span className="admin-kv-value">{formatText(inspectingCatering.dietaryType)}</span>
              </div>
              <div>
                <span className="admin-kv-label">Price Per Plate</span>
                <span className="admin-kv-value">{formatINR(inspectingCatering.pricePerPlate)}</span>
              </div>
              <div>
                <span className="admin-kv-label">Minimum / Maximum Guests</span>
                <span className="admin-kv-value">
                  {inspectingCatering.minCapacity ?? 0} – {inspectingCatering.maxCapacity ?? 0} guests
                </span>
              </div>
              <div>
                <span className="admin-kv-label">Cuisines</span>
                <span className="admin-kv-value">{formatList(inspectingCatering.cuisines)}</span>
              </div>
              <div>
                <span className="admin-kv-label">Food Preferences</span>
                <span className="admin-kv-value">{formatList(inspectingCatering.foodPreferences)}</span>
              </div>
              <div>
                <span className="admin-kv-label">Meal Types</span>
                <span className="admin-kv-value">{formatList(inspectingCatering.mealTypes)}</span>
              </div>
            </div>

            {inspectingCatering.packages?.length > 0 && (
              <div className="mt-3 pt-2 border-top small">
                <strong className="d-block mb-1">Catering Packages:</strong>
                <ul className="mb-0 ps-3">
                  {inspectingCatering.packages.map((pkg, idx) => (
                    <li key={pkg._id || idx}>
                      <strong>{pkg.packageName}</strong> — {formatINR(pkg.pricePerPlate)}/plate
                      {pkg.description ? ` · ${pkg.description}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(inspectingCatering.cutleryPolicy || inspectingCatering.staffGuidelines || inspectingCatering.serviceConditions) && (
              <div className="mt-3 pt-2 border-top small d-flex flex-column gap-1">
                {inspectingCatering.cutleryPolicy && <div><strong>Cutlery Policy:</strong> {inspectingCatering.cutleryPolicy}</div>}
                {inspectingCatering.staffGuidelines && <div><strong>Staff Guidelines:</strong> {inspectingCatering.staffGuidelines}</div>}
                {inspectingCatering.serviceConditions && <div><strong>Service Conditions:</strong> {inspectingCatering.serviceConditions}</div>}
              </div>
            )}
          </div>

          {(inspectingCatering.menuPdf || inspectingCatering.pdfMenus?.length > 0 || inspectingCatering.coverImage || inspectingCatering.gallery?.length > 0) && (
            <div className="admin-section-box mb-0">
              <div className="admin-section-box-title">
                <FeatherIcon name="file-text" size={14} />
                Menu PDFs &amp; Media
              </div>
              {(inspectingCatering.menuPdf || inspectingCatering.pdfMenus?.length > 0) && (
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {inspectingCatering.menuPdf && (
                    <div className="d-inline-flex gap-1">
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm"
                        onClick={() => openPdfPreview(inspectingCatering.menuPdf, `${inspectingCatering.companyName}_Menu.pdf`)}
                      >
                        <FeatherIcon name="eye" size={13} />
                        <span>Primary Menu PDF</span>
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm admin-btn-icon"
                        onClick={() => downloadPdf(inspectingCatering.menuPdf, `${inspectingCatering.companyName}_Menu.pdf`)}
                        title="Download Primary Menu PDF"
                        aria-label="Download Primary Menu PDF"
                      >
                        <FeatherIcon name="download" size={13} />
                      </button>
                    </div>
                  )}
                  {(inspectingCatering.pdfMenus || []).map((pm, idx) => (
                    <div key={pm._id || idx} className="d-inline-flex gap-1">
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm"
                        onClick={() => openPdfPreview(pm.fileUrl, pm.title || 'menu.pdf')}
                      >
                        <FeatherIcon name="file-text" size={13} />
                        <span>{pm.category ? `${pm.category}: ` : ''}{pm.title}</span>
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn-secondary admin-btn-sm admin-btn-icon"
                        onClick={() => downloadPdf(pm.fileUrl, pm.fileName || pm.title || 'menu.pdf')}
                        title={`Download ${pm.title}`}
                        aria-label={`Download ${pm.title}`}
                      >
                        <FeatherIcon name="download" size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {(inspectingCatering.coverImage || inspectingCatering.gallery?.length > 0) && (
                <div className="admin-gallery-grid">
                  {inspectingCatering.coverImage && (
                    <a href={resolveMediaUrl(inspectingCatering.coverImage)} target="_blank" rel="noopener noreferrer" title="Open cover image">
                      <img src={resolveMediaUrl(inspectingCatering.coverImage)} alt="Catering cover" className="admin-gallery-thumb" />
                    </a>
                  )}
                  {(inspectingCatering.gallery || []).map((img, idx) => (
                    <a key={idx} href={resolveMediaUrl(img)} target="_blank" rel="noopener noreferrer" title={`Open gallery image ${idx + 1}`}>
                      <img src={resolveMediaUrl(img)} alt={`Catering gallery ${idx + 1}`} className="admin-gallery-thumb" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </AdminModal>
      )}

      {/* REJECTION REASON MODAL */}
      {rejectingCatering && (
        <AdminModal
          title="Reject Catering Listing"
          subtitle={rejectingCatering.companyName}
          tone="danger"
          onClose={() => {
            if (working !== rejectingCatering._id) setRejectingCatering(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={working === rejectingCatering._id}
                onClick={() => setRejectingCatering(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-reject"
                disabled={working === rejectingCatering._id}
                onClick={handleConfirmReject}
              >
                <FeatherIcon name="x-circle" size={14} />
                <span>{working === rejectingCatering._id ? 'Rejecting…' : 'Confirm Rejection'}</span>
              </button>
            </>
          }
        >
          <p className="text-muted small mb-3">
            Provide a clear reason for rejecting <strong>{rejectingCatering.companyName}</strong>. This feedback will be visible to the vendor.
          </p>
          <label htmlFor="catering-reject-reason" className="form-label small fw-semibold">
            Rejection Reason
          </label>
          <textarea
            id="catering-reject-reason"
            rows="4"
            className="form-control"
            placeholder="e.g. FSSAI license details are missing or menu PDF is unreadable."
            value={rejectionReasonInput}
            onChange={(e) => setRejectionReasonInput(e.target.value)}
          />
        </AdminModal>
      )}

      {/* DISABLE CONFIRMATION MODAL */}
      {disablingCatering && (
        <AdminModal
          title="Disable Catering Listing"
          subtitle={disablingCatering.companyName}
          tone="danger"
          onClose={() => {
            if (working !== disablingCatering._id) setDisablingCatering(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-btn admin-btn-cancel"
                disabled={working === disablingCatering._id}
                onClick={() => setDisablingCatering(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="admin-btn admin-btn-danger"
                disabled={working === disablingCatering._id}
                onClick={handleConfirmDisable}
              >
                <FeatherIcon name="slash" size={14} />
                <span>{working === disablingCatering._id ? 'Disabling…' : 'Confirm Disable'}</span>
              </button>
            </>
          }
        >
          <p className="small text-dark mb-0">
            Are you sure you want to disable <strong>{disablingCatering.companyName}</strong>? It will be hidden from couples until re-enabled by an admin.
          </p>
        </AdminModal>
      )}
    </main>
  );
}
