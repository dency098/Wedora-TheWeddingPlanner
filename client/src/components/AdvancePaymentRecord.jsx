const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

export default function AdvancePaymentRecord({
  paid,
  paidAmount,
  paymentReference,
  paidAt,
  paymentMethod,
  transactionId,
}) {
  if (!paid) return null;

  const reference = paymentReference || transactionId || 'Not available';

  return (
    <section className="advance-payment-record p-3 rounded-3 border small" aria-label="Advance payment record">
      <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
        <strong>Advance payment record</strong>
        <span className="badge badge-confirmed">Paid</span>
      </div>
      <div className="row g-2">
        <div className="col-6">
          <span className="text-muted d-block">Amount paid</span>
          <strong>{formatCurrency(paidAmount)}</strong>
        </div>
        <div className="col-6">
          <span className="text-muted d-block">Payment method</span>
          <strong>{paymentMethod || 'Online payment'}</strong>
        </div>
        <div className="col-12">
          <span className="text-muted">Transaction reference: </span>
          <strong className="text-break">{reference}</strong>
        </div>
        <div className="col-12">
          <span className="text-muted">Paid on: </span>
          <strong>{paidAt ? new Date(paidAt).toLocaleString('en-IN') : 'Timestamp unavailable'}</strong>
        </div>
      </div>
    </section>
  );
}
