import { useCallback, useEffect, useState } from 'react';
import { getAdminUsers } from '../services/adminService';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
} from '../components/admin/AdminPageStates';
import { formatDate, formatText } from '../components/admin/adminFormatters';

export default function AdminUsersPage() {
  const [roleTab, setRoleTab] = useState('all');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [stats, setStats] = useState({ totalUsers: 0, totalVendors: 0, verifiedUsers: 0, verifiedVendors: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inspectingAccount, setInspectingAccount] = useState(null);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminUsers({ role: roleTab, search });
      setUsers(res.data?.users || []);
      setVendors(res.data?.vendors || []);
      if (res.stats) setStats(res.stats);
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Could not load users and vendors directory.');
    } finally {
      setLoading(false);
    }
  }, [roleTab, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDirectory();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadDirectory]);

  const showVendors = roleTab === 'all' || roleTab === 'vendor';
  const showUsers = roleTab === 'all' || roleTab === 'user';

  return (
    <div className="admin-overview">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="users" size={13} />
            Community &amp; Accounts
          </span>
          <h1 className="admin-page-title">Users &amp; Vendors</h1>
          <p className="admin-page-subtitle">
            View registered customers, wedding vendor partners, verification statuses, and listed service counts.
          </p>
        </div>
        <div className="admin-page-actions">
          <button type="button" className="admin-btn admin-btn-primary" onClick={loadDirectory} disabled={loading}>
            <FeatherIcon name="refresh-cw" size={15} />
            <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* Summary KPIs */}
      <div className="admin-kpi-grid cols-4">
        <div className="admin-kpi-card">
          <div>
            <div className="admin-kpi-label">Registered Couples</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.totalUsers}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="users" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Verified Couples</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.verifiedUsers}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="check-circle" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-blue">
          <div>
            <div className="admin-kpi-label">Vendor Partners</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.totalVendors}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="briefcase" size={18} /></div>
        </div>
        <div className="admin-kpi-card tone-green">
          <div>
            <div className="admin-kpi-label">Verified Vendors</div>
            <div className="admin-kpi-value">{loading ? '—' : stats.verifiedVendors}</div>
          </div>
          <div className="admin-kpi-icon"><FeatherIcon name="shield" size={18} /></div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-segmented-tabs" role="group" aria-label="Filter accounts by role">
          <button
            type="button"
            className={`admin-segmented-tab ${roleTab === 'all' ? 'active' : ''}`}
            onClick={() => setRoleTab('all')}
          >
            <span>All Accounts</span>
            <span className="admin-tab-count">{stats.totalUsers + stats.totalVendors}</span>
          </button>
          <button
            type="button"
            className={`admin-segmented-tab ${roleTab === 'vendor' ? 'active' : ''}`}
            onClick={() => setRoleTab('vendor')}
          >
            <span>Vendors</span>
            <span className="admin-tab-count">{stats.totalVendors}</span>
          </button>
          <button
            type="button"
            className={`admin-segmented-tab ${roleTab === 'user' ? 'active' : ''}`}
            onClick={() => setRoleTab('user')}
          >
            <span>Couples / Users</span>
            <span className="admin-tab-count">{stats.totalUsers}</span>
          </button>
        </div>

        <div className="admin-toolbar-right">
          <div className="admin-search-input-wrap">
            <FeatherIcon name="search" size={15} />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search name, business, email, phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />

      {/* Vendors Table */}
      {showVendors && (
        <div className="card mb-4">
          <div className="card-header">
            <h5 className="card-title">Wedding Vendor Partners ({vendors.length})</h5>
          </div>
          <div className="card-body p-0">
            {loading ? (
              <div className="p-3"><AdminLoadingState message="Loading vendor partners…" /></div>
            ) : vendors.length === 0 ? (
              <div className="p-3">
                <AdminEmptyState
                  icon="briefcase"
                  title="No vendor partners match this filter"
                  description="Try clearing your search input to view all registered vendors."
                />
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Name &amp; Business</th>
                      <th>Contact</th>
                      <th>Role &amp; Services</th>
                      <th>Account Status</th>
                      <th>Registration Date</th>
                      <th className="text-end">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendors.map((v) => (
                      <tr key={v._id}>
                        <td>
                          <div className="fw-bold text-dark">{formatText(v.businessName || v.name)}</div>
                          <div className="text-muted small">Owner: {formatText(v.name)}</div>
                        </td>
                        <td>
                          <div className="small text-dark d-flex align-items-center gap-1">
                            <FeatherIcon name="mail" size={12} className="text-muted" />
                            <span>{formatText(v.email)}</span>
                          </div>
                          <div className="small text-muted d-flex align-items-center gap-1 mt-1">
                            <FeatherIcon name="phone" size={12} />
                            <span>{formatText(v.phone || v.publicContact)}</span>
                          </div>
                        </td>
                        <td>
                          <span className="admin-tag-chip mb-1">Vendor</span>
                          <div className="d-flex flex-wrap gap-1 mt-1">
                            <span className="badge bg-light text-dark border">V: {v.serviceCounts?.venues || 0}</span>
                            <span className="badge bg-light text-dark border">C: {v.serviceCounts?.catering || 0}</span>
                            <span className="badge bg-light text-dark border">D: {v.serviceCounts?.decorators || 0}</span>
                          </div>
                        </td>
                        <td>
                          <AdminStatusBadge
                            status={v.isEmailVerified ? 'verified' : 'unverified'}
                            label={v.isEmailVerified ? 'Verified' : 'Unverified'}
                          />
                        </td>
                        <td className="text-muted small">{formatDate(v.createdAt)}</td>
                        <td className="text-end">
                          <button
                            type="button"
                            className="admin-btn admin-btn-view admin-btn-sm"
                            onClick={() => setInspectingAccount({ kind: 'vendor', data: v })}
                          >
                            <FeatherIcon name="eye" size={13} />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Couples / Users Table */}
      {showUsers && (
        <div className="card mb-0">
          <div className="card-header">
            <h5 className="card-title">Registered Couples &amp; Users ({users.length})</h5>
          </div>
          <div className="card-body p-0">
            {loading ? (
              <div className="p-3"><AdminLoadingState message="Loading users…" /></div>
            ) : users.length === 0 ? (
              <div className="p-3">
                <AdminEmptyState
                  icon="users"
                  title="No users match this filter"
                  description="Try clearing your search input to view all registered accounts."
                />
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Contact</th>
                      <th>Role</th>
                      <th>Account Status</th>
                      <th>Registration Date</th>
                      <th className="text-end">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u._id}>
                        <td>
                          <div className="fw-bold text-dark">{formatText(u.name)}</div>
                          {u.savedAddress?.city && (
                            <div className="text-muted small d-flex align-items-center gap-1">
                              <FeatherIcon name="map-pin" size={11} />
                              <span>{u.savedAddress.city}</span>
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="small text-dark d-flex align-items-center gap-1">
                            <FeatherIcon name="mail" size={12} className="text-muted" />
                            <span>{formatText(u.email)}</span>
                          </div>
                          <div className="small text-muted d-flex align-items-center gap-1 mt-1">
                            <FeatherIcon name="phone" size={12} />
                            <span>{formatText(u.phone)}</span>
                          </div>
                        </td>
                        <td>
                          <span className="admin-tag-chip text-capitalize">
                            {u.role === 'user' ? 'Couple / User' : formatText(u.role, 'User')}
                          </span>
                        </td>
                        <td>
                          <AdminStatusBadge
                            status={u.isEmailVerified ? 'verified' : 'unverified'}
                            label={u.isEmailVerified ? 'Verified' : 'Unverified'}
                          />
                        </td>
                        <td className="text-muted small">{formatDate(u.createdAt)}</td>
                        <td className="text-end">
                          <button
                            type="button"
                            className="admin-btn admin-btn-view admin-btn-sm"
                            onClick={() => setInspectingAccount({ kind: 'user', data: u })}
                          >
                            <FeatherIcon name="eye" size={13} />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Account Details Modal */}
      {inspectingAccount && (
        <AdminModal
          title={
            inspectingAccount.kind === 'vendor'
              ? formatText(inspectingAccount.data.businessName || inspectingAccount.data.name)
              : formatText(inspectingAccount.data.name)
          }
          subtitle={inspectingAccount.kind === 'vendor' ? 'Vendor Partner Account' : 'Registered User Account'}
          onClose={() => setInspectingAccount(null)}
          footer={
            <button type="button" className="admin-btn admin-btn-cancel" onClick={() => setInspectingAccount(null)}>
              Close
            </button>
          }
        >
          {(() => {
            const acc = inspectingAccount.data;
            const isVendor = inspectingAccount.kind === 'vendor';
            return (
              <>
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                  <AdminStatusBadge
                    status={acc.isEmailVerified ? 'verified' : 'unverified'}
                    label={acc.isEmailVerified ? 'Email Verified' : 'Email Unverified'}
                  />
                  <span className="small text-muted">Registered {formatDate(acc.createdAt)}</span>
                </div>

                <div className="admin-section-box mb-0">
                  <div className="admin-section-box-title">
                    <FeatherIcon name={isVendor ? 'briefcase' : 'user'} size={14} />
                    Account Profile
                  </div>
                  <div className="admin-kv-grid small">
                    <div>
                      <span className="admin-kv-label">Full Name</span>
                      <span className="admin-kv-value">{formatText(acc.name)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Role</span>
                      <span className="admin-kv-value text-capitalize">{isVendor ? 'Vendor' : formatText(acc.role, 'User')}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Email</span>
                      <span className="admin-kv-value">{formatText(acc.email)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Phone</span>
                      <span className="admin-kv-value">{formatText(acc.phone || acc.publicContact)}</span>
                    </div>
                    {isVendor ? (
                      <>
                        <div>
                          <span className="admin-kv-label">Business Name</span>
                          <span className="admin-kv-value">{formatText(acc.businessName)}</span>
                        </div>
                        <div>
                          <span className="admin-kv-label">Business Location</span>
                          <span className="admin-kv-value">{formatText(acc.businessLocation)}</span>
                        </div>
                        <div>
                          <span className="admin-kv-label">Experience</span>
                          <span className="admin-kv-value">
                            {acc.yearsOfExperience !== null && acc.yearsOfExperience !== undefined
                              ? `${acc.yearsOfExperience} years`
                              : 'Not provided'}
                          </span>
                        </div>
                        <div>
                          <span className="admin-kv-label">Listed Services</span>
                          <span className="admin-kv-value">
                            Venues: {acc.serviceCounts?.venues || 0} · Catering: {acc.serviceCounts?.catering || 0} · Decor: {acc.serviceCounts?.decorators || 0}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div>
                        <span className="admin-kv-label">Saved City</span>
                        <span className="admin-kv-value">{formatText(acc.savedAddress?.city)}</span>
                      </div>
                    )}
                  </div>
                </div>
              </>
            );
          })()}
        </AdminModal>
      )}
    </div>
  );
}
