import { useEffect } from 'react';
import FeatherIcon from '../adminkit/FeatherIcon';

export function AdminFeedbackBanner({ type = 'success', message, onDismiss }) {
  if (!message) return null;
  const isError = type === 'error';
  return (
    <div
      className={`admin-feedback-banner ${isError ? 'admin-feedback-error' : 'admin-feedback-success'}`}
      role={isError ? 'alert' : 'status'}
    >
      <div className="d-flex align-items-center gap-2">
        <FeatherIcon name={isError ? 'alert-circle' : 'check-circle'} size={16} />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          className="admin-feedback-close"
          onClick={onDismiss}
          aria-label="Dismiss message"
          title="Dismiss"
        >
          <FeatherIcon name="x" size={14} />
        </button>
      )}
    </div>
  );
}

export function AdminLoadingState({ message = 'Loading records…' }) {
  return (
    <div className="admin-state-card" role="status" aria-live="polite">
      <div className="admin-spinner" aria-hidden="true" />
      <p className="mb-0 text-muted fw-medium">{message}</p>
    </div>
  );
}

export function AdminEmptyState({ icon = 'inbox', title, description, action = null }) {
  return (
    <div className="admin-state-card">
      <div className="admin-empty-icon">
        <FeatherIcon name={icon} size={22} />
      </div>
      <h3 className="admin-empty-title">{title}</h3>
      {description && <p className="admin-empty-desc">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function AdminModal({
  title,
  subtitle = '',
  size = 'md',
  tone = 'default',
  onClose,
  footer = null,
  children,
}) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && onClose) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="admin-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && onClose) onClose();
      }}
    >
      <div className={`admin-modal-card ${size === 'lg' ? 'admin-modal-lg' : size === 'xl' ? 'admin-modal-xl' : ''}`}>
        <div className={`admin-modal-head ${tone === 'danger' ? 'admin-modal-head-danger' : ''}`}>
          <div className="min-w-0">
            <h3>{title}</h3>
            {subtitle && <div className="admin-modal-subtitle">{subtitle}</div>}
          </div>
          {onClose && (
            <button
              type="button"
              className="admin-modal-close-btn"
              onClick={onClose}
              aria-label="Close modal"
              title="Close"
            >
              <FeatherIcon name="x" size={16} />
            </button>
          )}
        </div>
        <div className="admin-modal-body">{children}</div>
        {footer && <div className="admin-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
