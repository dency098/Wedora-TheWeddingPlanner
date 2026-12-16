import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getInquiryChatMessages,
  markInquiryChatRead,
  normalizeChatServiceType,
  sendInquiryChatMessage,
} from '../services/chatService';

const SERVICE_META = {
  venue: { label: 'Venue', badgeBg: '#ffe4ec', badgeColor: '#9f1239' },
  catering: { label: 'Catering', badgeBg: '#e0f2fe', badgeColor: '#075985' },
  decoration: { label: 'Decoration', badgeBg: '#f3e8ff', badgeColor: '#6b21a8' },
};

const formatTime = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

const formatDateGroup = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export default function InquiryChatDrawer({
  isOpen,
  onClose,
  serviceType,
  inquiryId,
  counterpartName,
  viewerRole = 'user',
  onMessagesRead,
}) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);

  const listEndRef = useRef(null);
  const normalizedType = normalizeChatServiceType(serviceType);
  const meta = SERVICE_META[normalizedType] || SERVICE_META.venue;
  const expectedSenderRole = viewerRole === 'vendor' ? 'Vendor' : 'User';

  const loadMessages = useCallback(
    async (silent = false) => {
      if (!isOpen || !inquiryId) return;
      if (!silent) setLoading(true);
      try {
        const list = await getInquiryChatMessages(normalizedType, inquiryId);
        setMessages(list);
        setError('');
        if (onMessagesRead) onMessagesRead(normalizedType, inquiryId);
      } catch (apiError) {
        if (!silent) {
          setError(apiError.response?.data?.message || 'Could not load chat history.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [isOpen, inquiryId, normalizedType, onMessagesRead]
  );

  useEffect(() => {
    if (!isOpen || !inquiryId) return undefined;
    let active = true;
    getInquiryChatMessages(normalizedType, inquiryId)
      .then((list) => {
        if (!active) return;
        setMessages(list);
        setError('');
        setLoading(false);
        if (onMessagesRead) onMessagesRead(normalizedType, inquiryId);
      })
      .catch((apiError) => {
        if (!active) return;
        setError(apiError.response?.data?.message || 'Could not load chat history.');
        setLoading(false);
      });

    let eventSource = null;
    try {
      const apiBase = import.meta.env.VITE_API_URL || '/api';
      eventSource = new EventSource(`${apiBase}/chat/${normalizedType}/${inquiryId}/stream`, {
        withCredentials: true,
      });

      eventSource.addEventListener('connected', () => {
        setLiveConnected(true);
      });

      eventSource.addEventListener('new_message', (event) => {
        try {
          const incoming = JSON.parse(event.data);
          setMessages((prev) => {
            if (prev.some((m) => m._id === incoming._id)) return prev;
            return [...prev, incoming];
          });
          if (incoming.sender_role !== expectedSenderRole) {
            markInquiryChatRead(normalizedType, inquiryId)
              .then(() => {
                if (onMessagesRead) onMessagesRead(normalizedType, inquiryId);
              })
              .catch(() => {});
          }
        } catch {
          // ignore malformed event payload
        }
      });

      eventSource.addEventListener('messages_read', () => {
        setMessages((prev) =>
          prev.map((m) => (m.sender_role === expectedSenderRole ? { ...m, is_read: true } : m))
        );
      });

      eventSource.onerror = () => {
        setLiveConnected(false);
      };
    } catch {
      // EventSource not supported or unavailable; fall back to interval polling
    }

    const pollTimer = setInterval(() => {
      loadMessages(true);
    }, 3500);

    return () => {
      active = false;
      if (eventSource) eventSource.close();
      clearInterval(pollTimer);
      setLiveConnected(false);
    };
  }, [isOpen, inquiryId, normalizedType, expectedSenderRole, loadMessages, onMessagesRead]);

  useEffect(() => {
    if (!isOpen) return;
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    setError('');
    try {
      const created = await sendInquiryChatMessage(normalizedType, inquiryId, text);
      if (created) {
        setMessages((prev) => (prev.some((m) => m._id === created._id) ? prev : [...prev, created]));
      }
      setDraft('');
    } catch (apiError) {
      setError(apiError.response?.data?.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  if (!isOpen || !inquiryId) return null;

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-end"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)', zIndex: 1100 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Inquiry chat with ${counterpartName || 'partner'}`}
    >
      <div
        className="d-flex flex-column bg-white shadow-lg h-100"
        style={{ width: '100%', maxWidth: '430px' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* WhatsApp / Chatify-style Header */}
        <div
          className="p-3 d-flex justify-content-between align-items-center text-white"
          style={{ background: 'linear-gradient(135deg, #493449 0%, #6b3f5e 100%)' }}
        >
          <div className="d-flex align-items-center gap-2 min-w-0">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
              style={{
                width: '40px',
                height: '40px',
                backgroundColor: 'rgba(255,255,255,0.2)',
                color: '#fff',
                fontSize: '1rem',
              }}
            >
              {(counterpartName || 'W').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="fw-bold text-truncate" style={{ fontSize: '0.98rem' }}>
                {counterpartName || (viewerRole === 'vendor' ? 'Client' : 'Vendor Partner')}
              </div>
              <div className="d-flex align-items-center gap-2 flex-wrap" style={{ fontSize: '0.73rem', opacity: 0.92 }}>
                <span
                  className="px-2 py-0 rounded-pill fw-semibold"
                  style={{ backgroundColor: meta.badgeBg, color: meta.badgeColor }}
                >
                  {meta.label}
                </span>
                <span>ID #{String(inquiryId).slice(-6).toUpperCase()}</span>
                <span>• {liveConnected ? 'Live' : 'Synced'}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn-close btn-close-white"
            onClick={onClose}
            aria-label="Close chat"
          />
        </div>

        {/* Messages Feed */}
        <div
          className="flex-grow-1 p-3 overflow-auto d-flex flex-column gap-2"
          style={{ backgroundColor: '#f6f2f4' }}
        >
          {loading && (
            <div className="text-center small py-5 text-muted">Loading conversation…</div>
          )}

          {!loading && error && (
            <div className="alert alert-danger small py-2 mb-2">{error}</div>
          )}

          {!loading && messages.length === 0 && (
            <div className="my-auto text-center p-4 rounded-3 bg-white border small text-muted">
              <div className="fw-semibold text-dark mb-1">Start your inquiry conversation</div>
              Messages sent here are strictly private to this {meta.label.toLowerCase()} inquiry (#
              {String(inquiryId).slice(-6).toUpperCase()}).
            </div>
          )}

          {!loading &&
            messages.map((msg, idx) => {
              const isMine = msg.sender_role === expectedSenderRole;
              const currentDate = formatDateGroup(msg.created_at);
              const prevDate = idx > 0 ? formatDateGroup(messages[idx - 1].created_at) : '';
              const showDateDivider = currentDate && currentDate !== prevDate;

              return (
                <div key={msg._id || `${msg.created_at}-${idx}`}>
                  {showDateDivider && (
                    <div className="text-center my-2">
                      <span
                        className="px-2 py-1 rounded-pill bg-white border text-muted"
                        style={{ fontSize: '0.7rem' }}
                      >
                        {currentDate}
                      </span>
                    </div>
                  )}
                  <div className={`d-flex ${isMine ? 'justify-content-end' : 'justify-content-start'}`}>
                    <div
                      className="p-2 px-3 rounded-3 shadow-sm"
                      style={{
                        maxWidth: '82%',
                        backgroundColor: isMine ? '#e9f7ef' : '#ffffff',
                        border: isMine ? '1px solid #b7e4c7' : '1px solid #e2e8f0',
                        color: '#1e293b',
                      }}
                    >
                      <div style={{ fontSize: '0.88rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {msg.message}
                      </div>
                      <div
                        className="d-flex justify-content-end align-items-center gap-1 mt-1"
                        style={{ fontSize: '0.68rem', color: '#64748b' }}
                      >
                        <span>{formatTime(msg.created_at)}</span>
                        {isMine && <span>{msg.is_read ? '✓✓' : '✓'}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          <div ref={listEndRef} />
        </div>

        {/* Message Composer */}
        <form onSubmit={handleSend} className="p-2 px-3 bg-white border-top d-flex gap-2 align-items-center">
          <input
            type="text"
            className="form-control form-control-sm"
            placeholder={`Message ${counterpartName || 'partner'}…`}
            maxLength={2000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={sending}
          />
          <button
            type="submit"
            className="btn btn-sm fw-bold text-white px-3"
            style={{ backgroundColor: '#493449', borderColor: '#493449' }}
            disabled={sending || !draft.trim()}
          >
            {sending ? '…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
