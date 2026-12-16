const STATUS_META = {
  // Approval & account statuses
  pending: { tone: 'amber', label: 'Pending' },
  approved: { tone: 'green', label: 'Approved' },
  rejected: { tone: 'red', label: 'Rejected' },
  disabled: { tone: 'grey', label: 'Disabled' },
  active: { tone: 'green', label: 'Active' },
  inactive: { tone: 'grey', label: 'Inactive' },
  verified: { tone: 'green', label: 'Verified' },
  unverified: { tone: 'amber', label: 'Unverified' },

  // Review visibility statuses
  publicly_visible: { tone: 'green', label: 'Approved' },
  hidden: { tone: 'grey', label: 'Hidden' },

  // Booking & enquiry workflow statuses
  sent: { tone: 'amber', label: 'Enquiry Sent' },
  viewed: { tone: 'blue', label: 'Viewed' },
  responded: { tone: 'blue', label: 'Responded' },
  visit_requested: { tone: 'amber', label: 'Visit Requested' },
  visit_scheduled: { tone: 'blue', label: 'Visit Scheduled' },
  visit_completed: { tone: 'green', label: 'Visit Completed' },
  tasting_requested: { tone: 'amber', label: 'Tasting Requested' },
  tasting_scheduled: { tone: 'blue', label: 'Tasting Scheduled' },
  tasting_ok: { tone: 'green', label: 'Tasting Approved' },
  quotation_sent: { tone: 'blue', label: 'Quotation Sent' },
  revision_requested: { tone: 'amber', label: 'Revision Requested' },
  accepted: { tone: 'green', label: 'Accepted' },
  confirmed: { tone: 'green', label: 'Confirmed' },
  advance_pending: { tone: 'amber', label: 'Advance Pending' },
  advance_paid: { tone: 'green', label: 'Advance Paid' },
  in_progress: { tone: 'blue', label: 'In Progress' },
  completed: { tone: 'blue', label: 'Completed' },
  cancelled: { tone: 'red', label: 'Cancelled' },
  closed: { tone: 'grey', label: 'Closed' },

  // Payment statuses
  paid: { tone: 'green', label: 'Paid' },
  due: { tone: 'amber', label: 'Due' },
  unpaid: { tone: 'amber', label: 'Pending' },
  not_quoted: { tone: 'grey', label: 'Not Quoted' },
};

function toTitleLabel(raw) {
  return String(raw || 'Unknown')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function AdminStatusBadge({ status, label, className = '' }) {
  const key = String(status || 'unknown')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');

  const meta = STATUS_META[key] || {
    tone: 'grey',
    label: toTitleLabel(status || 'Unknown'),
  };

  return (
    <span className={`admin-status-badge admin-status-${meta.tone} ${className}`.trim()}>
      <span className="admin-status-dot" aria-hidden="true" />
      <span>{label || meta.label}</span>
    </span>
  );
}
