import { useState } from 'react';
import { createAdvancePaymentOrder, verifyAdvancePayment } from '../services/paymentService';

let razorpayScriptPromise;

const loadRazorpay = () => {
  if (window.Razorpay) return Promise.resolve();
  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        razorpayScriptPromise = null;
        reject(new Error('Secure checkout could not be loaded. Check your connection and try again.'));
      };
      document.body.appendChild(script);
    });
  }
  return razorpayScriptPromise;
};

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value || 0);

export default function AdvancePaymentButton({ serviceType, inquiryId, amount, paid, paidAmount, onPaid }) {
  const [working, setWorking] = useState(false);
  const [verified, setVerified] = useState(false);
  const [verifiedPaidAmount, setVerifiedPaidAmount] = useState(null);
  const [error, setError] = useState('');
  const advanceAmount = Number(amount || 0);

  const openCheckout = async (order) => {
    setWorking(true);
    setError('');
    try {
      await loadRazorpay();
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Wedora',
        description: `${serviceType[0].toUpperCase()}${serviceType.slice(1)} booking advance`,
        order_id: order.orderId,
        theme: { color: '#b76e79' },
        handler: async (paymentDetails) => {
          try {
            const result = await verifyAdvancePayment(serviceType, inquiryId, paymentDetails);
            setVerifiedPaidAmount(Number(result.data.paidAmount));
            setVerified(true);
            setError('');
            try {
              await onPaid?.(result.data);
            } catch (refreshError) {
              setError(refreshError.message || 'Payment succeeded, but booking details could not be refreshed. Please reload.');
            }
          } catch (verificationError) {
            setError(verificationError.response?.data?.message || verificationError.message || 'Payment verification failed.');
          } finally {
            setWorking(false);
          }
        },
        modal: {
          ondismiss: () => setWorking(false),
        },
      });

      checkout.on('payment.failed', () => {
        setError('Payment was not completed. You can try again.');
        setWorking(false);
      });
      checkout.open();
    } catch {
      setError('Unable to start advance payment. Please try again or contact support.');
      setWorking(false);
    }
  };

  const startPayment = async () => {
    setWorking(true);
    setError('');
    try {
      const orderResponse = await createAdvancePaymentOrder(serviceType, inquiryId);
      if (orderResponse.data?.paid) {
        setVerifiedPaidAmount(Number(orderResponse.data.paidAmount));
        setVerified(true);
        try {
          await onPaid?.(orderResponse.data);
        } catch (refreshError) {
          setError(refreshError.message || 'Payment succeeded, but booking details could not be refreshed. Please reload.');
        }
        setWorking(false);
        return;
      }

      await openCheckout(orderResponse.data);
    } catch {
      setError('Unable to start advance payment. Please try again or contact support.');
      setWorking(false);
    }
  };

  if (paid || verified) {
    const storedPaidAmount = Number(paidAmount || 0);
    const recordedAmount = verifiedPaidAmount ?? (storedPaidAmount > 0 ? storedPaidAmount : advanceAmount);
    return (
      <div>
        <div className="p-3 rounded-3 vv-surface-sage small" role="status">
          <strong>Payment Successful! Booking Confirmed.</strong>
          <div className="mt-1">Advance paid: {formatPrice(recordedAmount)}</div>
        </div>
        {error && <p className="text-danger small mt-2 mb-0" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        className="vv-btn-primary btn-sm"
        disabled={working || advanceAmount <= 0}
        onClick={startPayment}
      >
        {working ? 'Processing…' : 'Pay Advance Payment'}
      </button>
      {error && <p className="text-danger small mt-2 mb-0" role="alert">{error}</p>}
    </div>
  );
}
