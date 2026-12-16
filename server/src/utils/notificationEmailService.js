const User = require('../models/User');
const Vendor = require('../models/Vendor');
const Admin = require('../models/Admin');
const EmailDispatchLog = require('../models/EmailDispatchLog');
const { sendEmail } = require('./sendEmail');

const STATUS_STYLES = {
  green: { bg: '#DCFCE7', text: '#166534', border: '#86EFAC' },
  amber: { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
  red: { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' },
  blue: { bg: '#E0F2FE', text: '#075985', border: '#7DD3FC' },
  grey: { bg: '#F3F4F6', text: '#374151', border: '#D1D5DB' },
};

const getClientBaseUrl = () => {
  const raw = process.env.CLIENT_URL || process.env.FRONTEND_URL || 'http://localhost:5173';
  return raw.replace(/\/+$/, '');
};

const buildAppUrl = (routePath = '/') => {
  if (/^https?:\/\//i.test(routePath)) return routePath;
  const normalized = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return `${getClientBaseUrl()}${normalized}`;
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const formatINR = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
};

const formatDate = (value, { utc = true } = {}) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(utc ? { timeZone: 'UTC' } : {}),
  });
};

const formatShortRef = (id) => {
  if (!id) return '';
  const str = String(id).trim();
  return `#${str.slice(-6).toUpperCase()}`;
};

const formatStatusText = (status) =>
  String(status || 'Updated')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const inferStatusTone = (status = '') => {
  const s = String(status).toLowerCase();
  if (['approved', 'confirmed', 'accepted', 'completed', 'paid', 'liked', 'visit_scheduled', 'tasting_scheduled', 'testing ok'].some((k) => s.includes(k))) {
    return 'green';
  }
  if (['rejected', 'declined', 'cancelled', 'disabled', 'not_interested', 'failed'].some((k) => s.includes(k))) {
    return 'red';
  }
  if (['quotation', 'proposed', 'responded', 'rescheduled', 'in_progress', 'sent', 'message'].some((k) => s.includes(k))) {
    return 'blue';
  }
  if (['pending', 'requested', 'revision', 'reminder'].some((k) => s.includes(k))) {
    return 'amber';
  }
  return 'grey';
};

/**
 * Renders responsive Wedora-branded HTML and plain-text email bodies.
 */
function renderNotificationEmail({
  recipientName = 'Valued Member',
  category = 'Platform Notification',
  title = 'Notification Update',
  message = '',
  statusLabel = '',
  statusTone,
  details = [],
  financials = null,
  noteTitle = '',
  noteText = '',
  ctaLabel = 'Open in Wedora',
  ctaPath = '/',
}) {
  const tone = STATUS_STYLES[statusTone || inferStatusTone(statusLabel)] || STATUS_STYLES.grey;
  const ctaUrl = buildAppUrl(ctaPath);
  const supportEmail = process.env.SUPPORT_EMAIL || 'support@wedora.in';
  const cleanDetails = (details || []).filter((item) => item && item.label && item.value !== undefined && item.value !== null && String(item.value).trim() !== '');

  const financialRows = [];
  if (financials) {
    const mapFields = [
      ['Base Price', formatINR(financials.basePrice)],
      ['Guest Count', financials.guestCount ? `${Number(financials.guestCount).toLocaleString('en-IN')} guests` : null],
      ['Extra / Event Charges', financials.extraCharges !== undefined ? formatINR(financials.extraCharges) : null],
      ['Tax / GST', financials.tax !== undefined && Number(financials.tax) > 0 ? formatINR(financials.tax) : null],
      ['Discount', financials.discount !== undefined && Number(financials.discount) > 0 ? `-${formatINR(financials.discount)}` : null],
      ['Total Quotation Amount', formatINR(financials.totalAmount)],
      ['Advance Amount Required', formatINR(financials.advanceAmount)],
      ['Paid Amount', formatINR(financials.paidAmount)],
      ['Remaining Balance', financials.remainingAmount !== undefined ? formatINR(financials.remainingAmount) : null],
      ['Payment Reference', financials.paymentReference || null],
    ];
    for (const [label, val] of mapFields) {
      if (val !== null && String(val).trim() !== '') {
        financialRows.push({ label, value: String(val) });
      }
    }
  }

  const statusHtml = statusLabel
    ? `<span style="display:inline-block;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:0.02em;background:${tone.bg};color:${tone.text};border:1px solid ${tone.border};">${escapeHtml(formatStatusText(statusLabel))}</span>`
    : '';

  const detailsRowsHtml = cleanDetails
    .map(
      (row) => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #F1ECF0;color:#6B7280;font-size:13px;width:38%;vertical-align:top;">${escapeHtml(row.label)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #F1ECF0;color:#111827;font-size:13px;font-weight:600;vertical-align:top;">${escapeHtml(row.value)}</td>
      </tr>`
    )
    .join('');

  const financialRowsHtml = financialRows
    .map((row) => {
      const isHighlight = row.label.includes('Total') || row.label.includes('Paid Amount') || row.label.includes('Remaining');
      return `
      <tr>
        <td style="padding:7px 12px;border-bottom:1px solid #EFE7DB;color:${isHighlight ? '#5D1027' : '#6B7280'};font-size:13px;font-weight:${isHighlight ? '700' : '500'};width:55%;">${escapeHtml(row.label)}</td>
        <td style="padding:7px 12px;border-bottom:1px solid #EFE7DB;color:${isHighlight ? '#5D1027' : '#111827'};font-size:13px;font-weight:700;text-align:right;">${escapeHtml(row.value)}</td>
      </tr>`;
    })
    .join('');

  const noteHtml = noteText
    ? `
    <div style="margin:18px 0 0;padding:12px 16px;background:#FAF6F8;border-left:3px solid #8C1D40;border-radius:4px;">
      ${noteTitle ? `<div style="font-size:12px;font-weight:700;color:#5D1027;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:4px;">${escapeHtml(noteTitle)}</div>` : ''}
      <div style="font-size:13px;line-height:1.55;color:#374151;white-space:pre-line;">${escapeHtml(noteText)}</div>
    </div>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F4F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1F2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F4F6;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #E9E2E7;box-shadow:0 4px 18px rgba(31,41,55,0.06);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#5D1027 0%,#8C1D40 100%);padding:22px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display:inline-block;padding:4px 10px;border:1px solid rgba(214,169,98,0.65);border-radius:6px;color:#F8E7C9;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">WEDORA</span>
                    <div style="color:#F5DDE4;font-size:12px;margin-top:6px;">Enterprise Wedding Planning &amp; Venue Management</div>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;background:rgba(255,255,255,0.14);color:#FFFFFF;font-size:11px;font-weight:600;padding:4px 10px;border-radius:999px;">${escapeHtml(category)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:28px;">
              <div style="margin-bottom:14px;">${statusHtml}</div>
              <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#111827;font-weight:700;">${escapeHtml(title)}</h1>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#374151;">Hello ${escapeHtml(recipientName)},</p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#374151;">${escapeHtml(message)}</p>

              ${
                cleanDetails.length > 0
                  ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;border:1px solid #EFEAEF;border-radius:8px;overflow:hidden;margin-bottom:18px;background:#FCFAFC;">
                      ${detailsRowsHtml}
                    </table>`
                  : ''
              }

              ${
                financialRows.length > 0
                  ? `<div style="margin-bottom:18px;border:1px solid #EEDFC8;border-radius:8px;overflow:hidden;background:#FFFDF9;">
                      <div style="background:#FBF4E8;padding:9px 12px;font-size:12px;font-weight:700;color:#784E12;text-transform:uppercase;letter-spacing:0.05em;">Quotation &amp; Payment Summary</div>
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;">
                        ${financialRowsHtml}
                      </table>
                    </div>`
                  : ''
              }

              ${noteHtml}

              <div style="margin:26px 0 6px;">
                <a href="${escapeHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#5D1027;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
                  ${escapeHtml(ctaLabel)}
                </a>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#FAF8FA;border-top:1px solid #EFEAEF;padding:18px 28px;font-size:12px;line-height:1.6;color:#6B7280;">
              <div>You received this email because you have an active account or service activity on <strong>Wedora</strong>.</div>
              <div>Need help? Contact us at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#5D1027;text-decoration:none;font-weight:600;">${escapeHtml(supportEmail)}</a>.</div>
              <div style="margin-top:6px;color:#9CA3AF;">Wedora Wedding Planner &middot; Automated Notification</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    `WEDORA — ${category}`,
    title,
    statusLabel ? `Status: ${formatStatusText(statusLabel)}` : '',
    '',
    `Hello ${recipientName},`,
    message,
    '',
    ...cleanDetails.map((d) => `${d.label}: ${d.value}`),
    ...(financialRows.length ? ['', 'Summary:', ...financialRows.map((f) => `${f.label}: ${f.value}`)] : []),
    ...(noteText ? ['', noteTitle ? `${noteTitle}: ${noteText}` : noteText] : []),
    '',
    `${ctaLabel}: ${ctaUrl}`,
    `Support: ${supportEmail}`,
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));

  return { html, text: textLines.join('\n') };
}

async function resolveUserRecipient(userRef, fallback = {}) {
  if (userRef && typeof userRef === 'object' && userRef.email) {
    return {
      id: String(userRef._id || userRef.id || ''),
      name: userRef.name || fallback.name || 'Customer',
      email: String(userRef.email).trim().toLowerCase(),
      phone: userRef.phone || fallback.phone || '',
    };
  }
  const userId = userRef?._id || userRef;
  if (userId) {
    try {
      const dbUser = await User.findById(userId).select('name email phone').lean();
      if (dbUser?.email) {
        return {
          id: String(dbUser._id),
          name: dbUser.name || fallback.name || 'Customer',
          email: String(dbUser.email).trim().toLowerCase(),
          phone: dbUser.phone || fallback.phone || '',
        };
      }
    } catch {
      // ignore lookup error and fall back
    }
  }
  if (fallback.email) {
    return {
      id: userId ? String(userId) : '',
      name: fallback.name || 'Customer',
      email: String(fallback.email).trim().toLowerCase(),
      phone: fallback.phone || '',
    };
  }
  return null;
}

async function resolveVendorRecipient(vendorRef, fallback = {}) {
  if (vendorRef && typeof vendorRef === 'object' && vendorRef.email) {
    return {
      id: String(vendorRef._id || vendorRef.id || ''),
      name: vendorRef.businessName || vendorRef.name || fallback.name || 'Vendor Partner',
      email: String(vendorRef.email).trim().toLowerCase(),
      phone: vendorRef.phone || vendorRef.publicContact || fallback.phone || '',
    };
  }
  const vendorId = vendorRef?._id || vendorRef;
  if (vendorId) {
    try {
      const dbVendor = await Vendor.findById(vendorId).select('name businessName email phone publicContact').lean();
      if (dbVendor?.email) {
        return {
          id: String(dbVendor._id),
          name: dbVendor.businessName || dbVendor.name || fallback.name || 'Vendor Partner',
          email: String(dbVendor.email).trim().toLowerCase(),
          phone: dbVendor.phone || dbVendor.publicContact || fallback.phone || '',
        };
      }
    } catch {
      // ignore lookup error
    }
  }
  if (fallback.email) {
    return {
      id: vendorId ? String(vendorId) : '',
      name: fallback.name || 'Vendor Partner',
      email: String(fallback.email).trim().toLowerCase(),
      phone: fallback.phone || '',
    };
  }
  return null;
}

async function resolveAdminRecipients() {
  const map = new Map();
  try {
    const [admins, adminUsers] = await Promise.all([
      Admin.find({ email: { $exists: true, $ne: '' } }).select('name email').lean(),
      User.find({ role: 'admin', email: { $exists: true, $ne: '' } }).select('name email').lean(),
    ]);
    for (const acc of [...admins, ...adminUsers]) {
      const email = String(acc.email || '').trim().toLowerCase();
      if (email && !email.endsWith('@example.invalid')) {
        map.set(email, { name: acc.name || 'Wedora Admin', email });
      }
    }
  } catch {
    // ignore DB lookup error
  }

  const envRaw = [process.env.ADMIN_ALERT_EMAILS, process.env.ADMIN_EMAIL].filter(Boolean).join(',');
  for (const part of envRaw.split(',')) {
    const email = part.trim().toLowerCase();
    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (!map.has(email)) {
        map.set(email, { name: 'Wedora Admin', email });
      }
    }
  }
  return [...map.values()];
}

async function sendRoleEmail({
  to,
  recipientName,
  recipientRole,
  eventType,
  dedupKey,
  subject,
  category,
  title,
  message,
  statusLabel,
  statusTone,
  details = [],
  financials = null,
  noteTitle = '',
  noteText = '',
  ctaLabel,
  ctaPath,
}) {
  const email = typeof to === 'string' ? to.trim().toLowerCase() : '';
  if (!email) return { skipped: true, reason: 'missing_email' };

  let logRecord = null;
  if (dedupKey) {
    try {
      logRecord = await EmailDispatchLog.create({
        dedupKey,
        recipientEmail: email,
        recipientRole,
        eventType: eventType || category || 'notification',
        subject: subject || title,
        status: 'pending',
      });
    } catch (err) {
      if (err?.code === 11000) {
        return { skipped: true, reason: 'duplicate' };
      }
      // If log persistence fails, still continue cleanly without blocking main workflow
    }
  }

  try {
    const { html, text } = renderNotificationEmail({
      recipientName,
      category,
      title,
      message,
      statusLabel,
      statusTone,
      details,
      financials,
      noteTitle,
      noteText,
      ctaLabel,
      ctaPath,
    });

    await sendEmail({
      to: email,
      subject: subject || `${title} · Wedora`,
      text,
      html,
    });

    if (logRecord) {
      await EmailDispatchLog.updateOne(
        { _id: logRecord._id },
        { $set: { status: 'sent', sentAt: new Date() } }
      ).catch(() => {});
    }
    return { sent: true, to: email };
  } catch (error) {
    console.warn(`[NotificationEmail] Failed to deliver ${eventType || title} to ${email}:`, error.message);
    if (logRecord) {
      await EmailDispatchLog.deleteOne({ _id: logRecord._id }).catch(() => {});
    }
    return { sent: false, error: error.message };
  }
}

async function dispatchMultiRoleEmails({
  userTarget,
  vendorTarget,
  adminPayload,
  userPayload,
  vendorPayload,
}) {
  const tasks = [];
  const dispatchedKeys = new Set();

  const enqueue = (payload) => {
    if (!payload || !payload.to) return;
    const key = `${payload.recipientRole}:${String(payload.to).toLowerCase()}`;
    if (dispatchedKeys.has(key)) return;
    dispatchedKeys.add(key);
    tasks.push(sendRoleEmail(payload));
  };

  if (userPayload && userTarget?.email) {
    enqueue({
      ...userPayload,
      to: userTarget.email,
      recipientName: userTarget.name,
      recipientRole: 'user',
    });
  }

  if (vendorPayload && vendorTarget?.email) {
    enqueue({
      ...vendorPayload,
      to: vendorTarget.email,
      recipientName: vendorTarget.name,
      recipientRole: 'vendor',
    });
  }

  if (adminPayload) {
    const admins = await resolveAdminRecipients();
    for (const admin of admins) {
      enqueue({
        ...adminPayload,
        to: admin.email,
        recipientName: admin.name,
        recipientRole: 'admin',
        dedupKey: adminPayload.dedupKey ? `${adminPayload.dedupKey}:${admin.email}` : undefined,
      });
    }
  }

  if (tasks.length === 0) return [];
  return Promise.allSettled(tasks);
}

const buildQuotationFinancials = (q = {}, fallbackGuestCount) => {
  if (!q || typeof q !== 'object') return null;
  const totalAmount = q.finalPayableAmountAfterDiscount ?? q.grandTotalAmount ?? q.totalEstimatedAmount ?? q.estimatedTotal;
  const basePrice = q.baseVenuePrice ?? q.basePackagePrice ?? q.baseDecorationPrice ?? q.basePrice;
  const extraCharges =
    (Number(q.additionalCustomizationCharges ?? q.additionalServiceCharges ?? q.customCharges ?? 0) || 0) +
    (Number(q.perEventTotal ?? 0) || 0) +
    (Number(q.cateringCharges ?? 0) || 0) +
    (Number(q.decorationCharges ?? 0) || 0) +
    (Number(q.extraCharges ?? 0) || 0);

  return {
    basePrice,
    guestCount: q.finalizedGuestCount || fallbackGuestCount,
    extraCharges,
    tax: q.gstAmount ?? q.tax,
    discount: q.discountAmount ?? q.discount,
    totalAmount,
    advanceAmount: q.advanceAmount,
    remainingAmount: q.remainingAmount,
  };
};

// ---------------- Domain Helpers ----------------

async function notifyBookingEvent({
  booking,
  venueName,
  venueLocation = '',
  eventType,
  title,
  customerMessage,
  vendorMessage,
  adminMessage,
  statusLabel,
  noteTitle = '',
  noteText = '',
  financials = null,
  includeCustomer = true,
  includeVendor = true,
  includeAdmin = true,
  dedupPrefix = '',
}) {
  if (!booking) return;
  const [customer, vendor] = await Promise.all([
    includeCustomer || includeVendor || includeAdmin ? resolveUserRecipient(booking.user) : null,
    includeVendor || includeCustomer || includeAdmin ? resolveVendorRecipient(booking.vendor, { name: venueName }) : null,
  ]);
  const ref = formatShortRef(booking._id);
  const serviceName = venueName || booking.venue?.venueName || 'Wedding Venue';
  const eventDateText = formatDate(booking.eventDate);

  const sharedDetails = [
    { label: 'Booking Reference', value: ref },
    { label: 'Venue', value: serviceName },
    ...(venueLocation ? [{ label: 'Location', value: venueLocation }] : []),
    ...(eventDateText ? [{ label: 'Event Date', value: eventDateText }] : []),
    ...(booking.eventType ? [{ label: 'Event Type', value: booking.eventType }] : []),
    ...(booking.guestCount ? [{ label: 'Guest Count', value: `${booking.guestCount} guests` }] : []),
  ];

  await dispatchMultiRoleEmails({
    userTarget: customer,
    vendorTarget: vendor,
    userPayload: includeCustomer && customerMessage ? {
      eventType,
      dedupKey: dedupPrefix ? `${dedupPrefix}:user` : undefined,
      subject: `${title} — ${serviceName} (${ref})`,
      category: 'Venue Booking',
      title,
      message: customerMessage,
      statusLabel,
      details: [
        ...sharedDetails,
        ...(vendor?.name ? [{ label: 'Venue Partner', value: vendor.name }] : []),
      ],
      financials,
      noteTitle,
      noteText,
      ctaLabel: 'View Booking',
      ctaPath: `/user/bookings/${booking._id}`,
    } : null,
    vendorPayload: includeVendor && vendorMessage ? {
      eventType,
      dedupKey: dedupPrefix ? `${dedupPrefix}:vendor` : undefined,
      subject: `${title} — ${serviceName} (${ref})`,
      category: 'Vendor Booking Alert',
      title,
      message: vendorMessage,
      statusLabel,
      details: [
        ...sharedDetails,
        ...(customer?.name ? [{ label: 'Customer Name', value: customer.name }] : []),
        ...(customer?.email ? [{ label: 'Customer Email', value: customer.email }] : []),
      ],
      financials,
      noteTitle,
      noteText,
      ctaLabel: 'Manage Bookings',
      ctaPath: '/vendor/bookings',
    } : null,
    adminPayload: includeAdmin && adminMessage ? {
      eventType,
      dedupKey: dedupPrefix ? `${dedupPrefix}:admin` : undefined,
      subject: `[Admin] ${title} — ${serviceName} (${ref})`,
      category: 'Admin Booking Activity',
      title,
      message: adminMessage,
      statusLabel,
      details: [
        ...sharedDetails,
        ...(customer?.name ? [{ label: 'Customer', value: customer.name }] : []),
        ...(vendor?.name ? [{ label: 'Vendor', value: vendor.name }] : []),
      ],
      financials,
      noteTitle,
      noteText,
      ctaLabel: 'Open Admin Bookings',
      ctaPath: '/admin/bookings',
    } : null,
  });
}

async function notifyEnquiryEvent({
  serviceType = 'venue',
  record,
  serviceName,
  serviceLocation = '',
  eventType,
  category = 'Enquiry Update',
  title,
  customerMessage,
  vendorMessage,
  adminMessage,
  statusLabel,
  extraDetails = [],
  financials = null,
  noteTitle = '',
  noteText = '',
  includeCustomer = false,
  includeVendor = false,
  includeAdmin = false,
  userCtaPath,
  vendorCtaPath,
  adminCtaPath = '/admin/enquiries',
  dedupPrefix = '',
}) {
  if (!record || record.isTest) return;

  const [customer, vendor] = await Promise.all([
    resolveUserRecipient(record.user, {
      name: record.userName,
      email: record.userEmail,
      phone: record.userPhone,
    }),
    resolveVendorRecipient(record.vendor, { name: serviceName }),
  ]);

  const ref = formatShortRef(record._id);
  const serviceLabel = serviceType === 'catering' ? 'Catering Company' : serviceType === 'decorator' ? 'Decorator Studio' : 'Venue';
  const primaryDate = formatDate(record.eventDate || record.eventSchedule?.[0]?.eventDate);

  const baseDetails = [
    { label: 'Enquiry Reference', value: ref },
    { label: serviceLabel, value: serviceName },
    ...(serviceLocation ? [{ label: 'Location', value: serviceLocation }] : []),
    ...(record.eventType ? [{ label: 'Event Type', value: record.eventType }] : []),
    ...(primaryDate ? [{ label: 'Event Date', value: primaryDate }] : []),
    ...(record.guestCount ? [{ label: 'Guest Count', value: `${record.guestCount} guests` }] : []),
    ...extraDetails,
  ];

  const defaultUserPath =
    userCtaPath ||
    (serviceType === 'catering'
      ? `/user/catering-bookings/${record._id}`
      : serviceType === 'decorator'
      ? '/user/decorator-enquiries'
      : '/user/bookings');
  const defaultVendorPath =
    vendorCtaPath ||
    (serviceType === 'catering'
      ? `/vendor/catering-bookings/${record._id}`
      : serviceType === 'decorator'
      ? '/vendor/decorator-enquiries'
      : '/vendor/bookings');

  await dispatchMultiRoleEmails({
    userTarget: customer,
    vendorTarget: vendor,
    userPayload: includeCustomer && customerMessage ? {
      eventType,
      dedupKey: dedupPrefix ? `${dedupPrefix}:user` : undefined,
      subject: `${title} — ${serviceName} (${ref})`,
      category,
      title,
      message: customerMessage,
      statusLabel,
      details: [
        ...baseDetails,
        ...(vendor?.name ? [{ label: 'Service Partner', value: vendor.name }] : []),
      ],
      financials,
      noteTitle,
      noteText,
      ctaLabel: 'View Details',
      ctaPath: defaultUserPath,
    } : null,
    vendorPayload: includeVendor && vendorMessage ? {
      eventType,
      dedupKey: dedupPrefix ? `${dedupPrefix}:vendor` : undefined,
      subject: `${title} — ${serviceName} (${ref})`,
      category,
      title,
      message: vendorMessage,
      statusLabel,
      details: [
        ...baseDetails,
        ...(customer?.name ? [{ label: 'Customer', value: customer.name }] : []),
        ...(customer?.email ? [{ label: 'Customer Email', value: customer.email }] : []),
        ...(customer?.phone ? [{ label: 'Customer Phone', value: customer.phone }] : []),
      ],
      financials,
      noteTitle,
      noteText,
      ctaLabel: 'Review in Vendor Portal',
      ctaPath: defaultVendorPath,
    } : null,
    adminPayload: includeAdmin && adminMessage ? {
      eventType,
      dedupKey: dedupPrefix ? `${dedupPrefix}:admin` : undefined,
      subject: `[Admin] ${title} — ${serviceName} (${ref})`,
      category: 'Admin Enquiry Activity',
      title,
      message: adminMessage,
      statusLabel,
      details: [
        ...baseDetails,
        ...(customer?.name ? [{ label: 'Customer', value: customer.name }] : []),
        ...(vendor?.name ? [{ label: 'Vendor', value: vendor.name }] : []),
      ],
      financials,
      noteTitle,
      noteText,
      ctaLabel: 'Open Enquiries Console',
      ctaPath: adminCtaPath,
    } : null,
  });
}

async function notifyPaymentEvent({
  serviceType,
  record,
  booking,
  displayName,
  paidAmount,
  quotedTotal,
  quotedAdvance,
  remainingBalance,
  paymentId,
  paidAt,
}) {
  if (!record || record.isTest) return;

  const [customer, vendor] = await Promise.all([
    resolveUserRecipient(record.user, {
      name: record.userName,
      email: record.userEmail,
      phone: record.userPhone,
    }),
    resolveVendorRecipient(record.vendor, { name: displayName }),
  ]);

  const ref = formatShortRef(booking?._id || record._id);
  const serviceName = displayName || 'Wedding Service';
  const paidDateText = formatDate(paidAt || new Date(), { utc: false });
  const eventDateText = formatDate(record.eventDate || booking?.eventDate);
  const dedupBase = `payment:${serviceType}:${record._id}:${paymentId}`;

  const financials = {
    totalAmount: quotedTotal,
    advanceAmount: quotedAdvance,
    paidAmount,
    remainingAmount: remainingBalance,
    paymentReference: paymentId,
  };

  const baseDetails = [
    { label: 'Booking Reference', value: ref },
    { label: 'Service', value: `${serviceName} (${formatStatusText(serviceType)})` },
    ...(eventDateText ? [{ label: 'Event Date', value: eventDateText }] : []),
    { label: 'Payment Date', value: paidDateText },
    { label: 'Payment Method', value: 'Razorpay' },
  ];

  const userPath =
    serviceType === 'catering'
      ? `/user/catering-bookings/${record._id}`
      : serviceType === 'decorator'
      ? '/user/decorator-enquiries'
      : `/user/bookings/${booking?._id || record._id}`;

  const vendorPath =
    serviceType === 'catering'
      ? `/vendor/catering-bookings/${record._id}`
      : serviceType === 'decorator'
      ? '/vendor/decorator-enquiries'
      : '/vendor/bookings';

  await dispatchMultiRoleEmails({
    userTarget: customer,
    vendorTarget: vendor,
    userPayload: {
      eventType: 'advance_payment_confirmed',
      dedupKey: `${dedupBase}:user`,
      subject: `Payment Receipt & Booking Confirmed — ${serviceName} (${ref})`,
      category: 'Payment Confirmation',
      title: 'Advance Payment Confirmed',
      message: `We have received your advance payment of ${formatINR(paidAmount)} for ${serviceName}. Your booking status is now Confirmed.`,
      statusLabel: 'Confirmed · Paid',
      statusTone: 'green',
      details: baseDetails,
      financials,
      ctaLabel: 'View Booking Receipt',
      ctaPath: userPath,
    },
    vendorPayload: {
      eventType: 'advance_payment_received',
      dedupKey: `${dedupBase}:vendor`,
      subject: `Advance Payment Received — ${serviceName} (${ref})`,
      category: 'Payment Received',
      title: 'Advance Payment Received',
      message: `Customer ${customer?.name || 'Customer'} completed an advance payment of ${formatINR(paidAmount)} for ${serviceName}. The booking is now confirmed.`,
      statusLabel: 'Confirmed · Advance Paid',
      statusTone: 'green',
      details: [
        ...baseDetails,
        ...(customer?.name ? [{ label: 'Customer', value: customer.name }] : []),
        ...(customer?.email ? [{ label: 'Customer Email', value: customer.email }] : []),
      ],
      financials,
      ctaLabel: 'Open Vendor Bookings',
      ctaPath: vendorPath,
    },
    adminPayload: {
      eventType: 'advance_payment_received',
      dedupKey: `${dedupBase}:admin`,
      subject: `[Admin] Advance Payment Captured (${formatINR(paidAmount)}) — ${serviceName}`,
      category: 'Payment Audit Alert',
      title: 'Advance Payment Captured',
      message: `An advance payment of ${formatINR(paidAmount)} was captured via Razorpay for ${serviceName} (${ref}).`,
      statusLabel: 'Paid',
      statusTone: 'green',
      details: [
        ...baseDetails,
        ...(customer?.name ? [{ label: 'Customer', value: customer.name }] : []),
        ...(vendor?.name ? [{ label: 'Vendor', value: vendor.name }] : []),
      ],
      financials,
      ctaLabel: 'View Admin Bookings',
      ctaPath: '/admin/bookings',
    },
  });
}

async function notifyAppointmentReminderEmail({
  serviceType,
  enquiry,
  recipientRole,
  recipientUser,
  recipientVendor,
  appointmentDate,
  appointmentTime,
  venueOrCompanyName,
  locationText = '',
  reminderKey,
}) {
  if (!enquiry || enquiry.isTest) return;
  const isVenue = serviceType === 'venue';
  const sessionLabel = isVenue ? 'Venue Visit' : 'Catering Food Tasting';
  const formattedDate = formatDate(appointmentDate);
  const timeLabel = appointmentTime || 'Scheduled Time';
  const customerName = enquiry.userName || recipientUser?.name || 'Client';
  const customerContact = [recipientUser?.phone || enquiry.userPhone, recipientUser?.email || enquiry.userEmail]
    .filter(Boolean)
    .join(' · ');
  const vendorContact = [recipientVendor?.phone, recipientVendor?.email].filter(Boolean).join(' · ');

  const details = [
    { label: 'Appointment Type', value: sessionLabel },
    { label: isVenue ? 'Venue' : 'Catering Company', value: venueOrCompanyName },
    ...(locationText ? [{ label: 'Location', value: locationText }] : []),
    { label: 'Scheduled Date', value: formattedDate },
    { label: 'Scheduled Time', value: timeLabel },
    ...(recipientRole === 'user'
      ? [
          { label: 'Service Partner', value: recipientVendor?.businessName || recipientVendor?.name || venueOrCompanyName },
          ...(vendorContact ? [{ label: 'Partner Contact', value: vendorContact }] : []),
        ]
      : [
          { label: 'Customer', value: customerName },
          ...(customerContact ? [{ label: 'Customer Contact', value: customerContact }] : []),
        ]),
  ];

  if (recipientRole === 'user') {
    const targetEmail = recipientUser?.email || enquiry.userEmail;
    if (!targetEmail) return;
    await sendRoleEmail({
      to: targetEmail,
      recipientName: customerName,
      recipientRole: 'user',
      eventType: isVenue ? 'visit_reminder_2day' : 'tasting_reminder_2day',
      dedupKey: reminderKey ? `email:${reminderKey}` : undefined,
      subject: `Reminder: ${sessionLabel} on ${formattedDate} — ${venueOrCompanyName}`,
      category: `${sessionLabel} Reminder`,
      title: `Upcoming ${sessionLabel} in 2 Days`,
      message: `This is a courtesy reminder that your scheduled ${sessionLabel.toLowerCase()} with ${venueOrCompanyName} is coming up on ${formattedDate} at ${timeLabel}. Please reach out via Wedora if you need any assistance.`,
      statusLabel: 'Scheduled',
      statusTone: 'blue',
      details,
      ctaLabel: isVenue ? 'View Venue Visits' : 'View Tasting Schedule',
      ctaPath: isVenue ? '/user/visits' : `/user/catering-bookings/${enquiry._id}`,
    });
  } else if (recipientRole === 'vendor') {
    const targetEmail = recipientVendor?.email;
    if (!targetEmail) return;
    await sendRoleEmail({
      to: targetEmail,
      recipientName: recipientVendor.businessName || recipientVendor.name || 'Vendor Partner',
      recipientRole: 'vendor',
      eventType: isVenue ? 'visit_reminder_2day' : 'tasting_reminder_2day',
      dedupKey: reminderKey ? `email:${reminderKey}` : undefined,
      subject: `Vendor Reminder: Client ${sessionLabel} on ${formattedDate}`,
      category: `${sessionLabel} Reminder`,
      title: `Upcoming Client ${sessionLabel} in 2 Days`,
      message: `Client ${customerName} is scheduled for a ${sessionLabel.toLowerCase()} for ${venueOrCompanyName} on ${formattedDate} at ${timeLabel}. Please ensure your venue team and hospitality setup are prepared.`,
      statusLabel: 'Scheduled',
      statusTone: 'blue',
      details,
      ctaLabel: isVenue ? 'Open Vendor Bookings' : 'Open Catering Bookings',
      ctaPath: isVenue ? '/vendor/bookings' : `/vendor/catering-bookings/${enquiry._id}`,
    });
  }
}

async function notifyServiceModerationEvent({
  action, // 'submitted' | 'approved' | 'rejected' | 'disabled'
  serviceType, // 'venue' | 'catering' | 'decorator'
  serviceName,
  city = '',
  vendorRef,
  rejectionReason = '',
  serviceId,
}) {
  const vendor = await resolveVendorRecipient(vendorRef);
  const typeLabel = serviceType === 'catering' ? 'Catering Service' : serviceType === 'decorator' ? 'Decorator Studio' : 'Venue Listing';
  const adminPath = serviceType === 'catering' ? '/admin/catering' : serviceType === 'decorator' ? '/admin/decorators' : '/admin/venues';

  if (action === 'submitted') {
    await dispatchMultiRoleEmails({
      adminPayload: {
        eventType: `${serviceType}_submitted`,
        subject: `[Admin] New ${typeLabel} Submitted for Review — ${serviceName}`,
        category: 'Service Approval Queue',
        title: `New ${typeLabel} Pending Verification`,
        message: `${vendor?.name || 'A vendor partner'} submitted "${serviceName}" for administrative review and marketplace approval.`,
        statusLabel: 'Pending Approval',
        statusTone: 'amber',
        details: [
          { label: 'Service Type', value: typeLabel },
          { label: 'Service Name', value: serviceName },
          ...(city ? [{ label: 'City', value: city }] : []),
          ...(vendor?.name ? [{ label: 'Vendor', value: vendor.name }] : []),
        ],
        ctaLabel: 'Review Listing',
        ctaPath: adminPath,
      },
    });
    return;
  }

  const vendorMsgMap = {
    approved: `Congratulations! Your ${typeLabel.toLowerCase()} "${serviceName}" has been approved by the Wedora team and is now live for couples to discover.`,
    rejected: `Your ${typeLabel.toLowerCase()} "${serviceName}" requires updates before marketplace publication.`,
    disabled: `Your ${typeLabel.toLowerCase()} "${serviceName}" has been temporarily disabled by administration and hidden from public listings.`,
  };

  await dispatchMultiRoleEmails({
    vendorTarget: vendor,
    vendorPayload: {
      eventType: `${serviceType}_moderated_${action}`,
      subject: `${typeLabel} ${formatStatusText(action)} — ${serviceName}`,
      category: 'Service Moderation',
      title: `${typeLabel} ${formatStatusText(action)}`,
      message: vendorMsgMap[action] || `Status updated to ${action}.`,
      statusLabel: action,
      details: [
        { label: 'Service Type', value: typeLabel },
        { label: 'Service Name', value: serviceName },
        ...(city ? [{ label: 'City', value: city }] : []),
        ...(serviceId ? [{ label: 'Listing Ref', value: formatShortRef(serviceId) }] : []),
      ],
      noteTitle: action === 'rejected' && rejectionReason ? 'Admin Feedback / Reason' : '',
      noteText: action === 'rejected' ? rejectionReason : '',
      ctaLabel: 'Open My Services',
      ctaPath: '/vendor/services',
    },
  });
}

async function notifyReviewEvent({
  action, // 'submitted' | 'approved' | 'hidden'
  review,
  customerRef,
  vendorRef,
}) {
  if (!review) return;
  const [customer, vendor] = await Promise.all([
    resolveUserRecipient(customerRef || review.user),
    resolveVendorRecipient(vendorRef || review.vendor),
  ]);

  const ratingLabel = `${review.rating || 5} / 5 Stars`;
  if (action === 'submitted') {
    await dispatchMultiRoleEmails({
      vendorTarget: vendor,
      vendorPayload: {
        eventType: 'review_submitted',
        dedupKey: `review_submitted:${review._id}:vendor`,
        subject: `New ${review.rating}-Star Customer Review Received — Wedora`,
        category: 'Customer Review',
        title: 'New Verified Customer Review',
        message: `${customer?.name || 'A customer'} submitted a ${ratingLabel} review for your ${review.serviceType || 'wedding'} service.`,
        statusLabel: 'Verified Review',
        statusTone: 'blue',
        details: [
          { label: 'Customer', value: customer?.name || 'Verified Couple' },
          { label: 'Service Category', value: review.serviceType || 'Service' },
          { label: 'Rating', value: ratingLabel },
        ],
        noteTitle: 'Review Comment',
        noteText: review.feedback,
        ctaLabel: 'Open Vendor Dashboard',
        ctaPath: '/vendor/dashboard',
      },
      adminPayload: {
        eventType: 'review_submitted',
        dedupKey: `review_submitted:${review._id}:admin`,
        subject: `[Admin] New Customer Review (${ratingLabel}) — ${vendor?.name || 'Vendor'}`,
        category: 'Review Moderation',
        title: 'New Customer Review Submitted',
        message: `${customer?.name || 'Customer'} reviewed ${vendor?.name || 'vendor'} (${review.serviceType || 'Service'}).`,
        statusLabel: 'Pending Moderation',
        statusTone: 'amber',
        details: [
          { label: 'Customer', value: customer?.name || 'Customer' },
          { label: 'Vendor', value: vendor?.name || 'Vendor' },
          { label: 'Rating', value: ratingLabel },
        ],
        noteTitle: 'Review Text',
        noteText: review.feedback,
        ctaLabel: 'Moderate Reviews',
        ctaPath: '/admin/reviews',
      },
    });
  } else {
    const approved = action === 'approved';
    await dispatchMultiRoleEmails({
      vendorTarget: vendor,
      vendorPayload: {
        eventType: `review_${action}`,
        subject: approved ? 'Customer Review Approved & Published' : 'Customer Review Hidden by Admin',
        category: 'Review Moderation',
        title: approved ? 'Review Published to Your Profile' : 'Review Hidden from Public View',
        message: approved
          ? `A customer review (${ratingLabel}) has been approved by admin and is now visible on your Wedora profile.`
          : `A customer review (${ratingLabel}) has been hidden from public view by admin moderation.`,
        statusLabel: approved ? 'Approved' : 'Hidden',
        statusTone: approved ? 'green' : 'grey',
        details: [
          { label: 'Service Category', value: review.serviceType || 'Service' },
          { label: 'Rating', value: ratingLabel },
        ],
        ctaLabel: 'View Dashboard',
        ctaPath: '/vendor/dashboard',
      },
    });
  }
}

async function notifyChatMessageEvent({
  serviceType,
  inquiryId,
  senderRole, // 'User' | 'Vendor'
  receiverId,
  messagePreview,
}) {
  const receiverRole = senderRole === 'User' ? 'vendor' : 'user';
  const recipient = receiverRole === 'vendor'
    ? await resolveVendorRecipient(receiverId)
    : await resolveUserRecipient(receiverId);

  if (!recipient?.email) return;

  // 10-minute cooldown per inquiry & recipient prevents email bursts during active live chat
  const windowBucket = Math.floor(Date.now() / (10 * 60 * 1000));
  const dedupKey = `chat:${serviceType}:${inquiryId}:${receiverRole}:${receiverId}:${windowBucket}`;
  const serviceLabel = serviceType === 'catering' ? 'Catering' : serviceType === 'decorator' ? 'Decoration' : 'Venue';

  const ctaPath =
    receiverRole === 'vendor'
      ? serviceType === 'catering'
        ? `/vendor/catering-bookings/${inquiryId}`
        : serviceType === 'decorator'
        ? '/vendor/decorator-enquiries'
        : '/vendor/bookings'
      : serviceType === 'catering'
      ? `/user/catering-bookings/${inquiryId}`
      : serviceType === 'decorator'
      ? '/user/decorator-enquiries'
      : '/user/bookings';

  await sendRoleEmail({
    to: recipient.email,
    recipientName: recipient.name,
    recipientRole: receiverRole,
    eventType: 'chat_message',
    dedupKey,
    subject: `New ${serviceLabel} Message on Wedora (${formatShortRef(inquiryId)})`,
    category: 'Enquiry Chat Message',
    title: `New ${serviceLabel} Chat Message`,
    message: `You received a new message from ${senderRole === 'User' ? 'your client' : 'your service vendor'} regarding ${serviceLabel.toLowerCase()} enquiry ${formatShortRef(inquiryId)}.`,
    statusLabel: 'New Message',
    statusTone: 'blue',
    noteTitle: 'Message Preview',
    noteText: messagePreview,
    ctaLabel: 'Open Conversation',
    ctaPath,
  });
}

module.exports = {
  renderNotificationEmail,
  sendRoleEmail,
  dispatchMultiRoleEmails,
  resolveUserRecipient,
  resolveVendorRecipient,
  resolveAdminRecipients,
  buildQuotationFinancials,
  notifyBookingEvent,
  notifyEnquiryEvent,
  notifyPaymentEvent,
  notifyAppointmentReminderEmail,
  notifyServiceModerationEvent,
  notifyReviewEvent,
  notifyChatMessageEvent,
  formatDate,
  formatINR,
  formatShortRef,
};
