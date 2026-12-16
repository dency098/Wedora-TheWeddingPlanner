export default function ChatTriggerButton({
  label = 'Chat with Vendor',
  unreadCount = 0,
  onClick,
  className = '',
  variant = 'outline',
}) {
  const isSolid = variant === 'solid';
  return (
    <button
      type="button"
      onClick={onClick}
      className={className || 'btn btn-sm d-inline-flex align-items-center gap-2 fw-semibold'}
      style={{
        backgroundColor: isSolid ? '#493449' : '#fff5f7',
        color: isSolid ? '#ffffff' : '#493449',
        border: '1px solid #d8b4c4',
        borderRadius: '8px',
        padding: '0.32rem 0.7rem',
        fontSize: '0.8rem',
        lineHeight: 1.2,
      }}
    >
      <span aria-hidden="true">💬</span>
      <span>{label}</span>
      {unreadCount > 0 && (
        <span
          className="badge rounded-pill"
          style={{
            backgroundColor: '#e11d48',
            color: '#ffffff',
            fontSize: '0.7rem',
            padding: '0.2em 0.5em',
          }}
        >
          {unreadCount}
        </span>
      )}
    </button>
  );
}
