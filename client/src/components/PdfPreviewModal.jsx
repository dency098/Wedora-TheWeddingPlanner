import { useEffect, useState } from 'react';
import { dataUrlToBlob, downloadPdf, openPdfPreview } from '../utils/pdfViewer';

export default function PdfPreviewModal({
  isOpen,
  onClose,
  pdfUrl,
  title = 'Menu Document',
  category = 'Catering Menu',
  fileName = 'menu.pdf',
}) {
  const [blobUrl, setBlobUrl] = useState('');

  useEffect(() => {
    if (!isOpen || !pdfUrl) {
      setBlobUrl('');
      return;
    }

    let createdUrl = '';
    if (pdfUrl.startsWith('data:')) {
      const blob = dataUrlToBlob(pdfUrl);
      if (blob) {
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      } else {
        setBlobUrl(pdfUrl);
      }
    } else {
      setBlobUrl(pdfUrl);
    }

    return () => {
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [isOpen, pdfUrl]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !pdfUrl) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '960px',
          height: '90vh',
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '16px 20px',
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '1.8rem' }}>📄</span>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    padding: '2px 8px',
                    backgroundColor: '#e0f2fe',
                    color: '#0369a1',
                    borderRadius: '4px',
                  }}
                >
                  {category}
                </span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  {fileName || 'PDF Document'}
                </span>
              </div>
              <h3 style={{ margin: '2px 0 0', fontSize: '1.1rem', color: '#0f172a', fontWeight: 600 }}>
                {title}
              </h3>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => openPdfPreview(pdfUrl, fileName)}
              className="secondary-button"
              style={{
                fontSize: '0.85rem',
                padding: '7px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
              title="Open document in a new browser tab"
            >
              <span>🔗</span> Open in New Tab
            </button>

            <button
              type="button"
              onClick={() => downloadPdf(pdfUrl, fileName)}
              className="secondary-button"
              style={{
                fontSize: '0.85rem',
                padding: '7px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
              }}
              title="Download PDF to your computer"
            >
              <span>⬇️</span> Download
            </button>

            <button
              type="button"
              onClick={onClose}
              style={{
                border: 'none',
                background: '#e2e8f0',
                borderRadius: '6px',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontWeight: 'bold',
                color: '#475569',
                fontSize: '1rem',
              }}
              title="Close Preview (Esc)"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Modal Body: Embedded PDF iframe */}
        <div style={{ flex: 1, backgroundColor: '#334155', position: 'relative' }}>
          {blobUrl ? (
            <iframe
              src={blobUrl}
              title={title}
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                display: 'block',
              }}
            />
          ) : (
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#f8fafc',
                gap: '12px',
              }}
            >
              <span>Loading PDF Document…</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
