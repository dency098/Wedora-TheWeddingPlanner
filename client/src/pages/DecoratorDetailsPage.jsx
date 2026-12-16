import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import DecoratorEnquiryModal from '../components/DecoratorEnquiryModal';
import VenueImage from '../components/VenueImage';
import PdfPreviewModal from '../components/PdfPreviewModal';
import { getPublicDecorator } from '../services/decoratorService';
import { downloadPdf } from '../utils/pdfViewer';

export default function DecoratorDetailsPage() {
  const { id } = useParams();
  const [decorator, setDecorator] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [previewBrochure, setPreviewBrochure] = useState(null);

  useEffect(() => {
    let active = true;
    getPublicDecorator(id)
      .then((data) => {
        if (active) setDecorator(data);
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Could not load decorator details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <UserPublicShell>
        <div className="container py-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>
          Loading decorator profile…
        </div>
      </UserPublicShell>
    );
  }

  if (error || !decorator) {
    return (
      <UserPublicShell>
        <div className="container py-5 text-center">
          <div className="vv-card p-5 mx-auto" style={{ maxWidth: '520px' }}>
            <h1 className="h4 mb-2">Decorator Unavailable</h1>
            <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
              {error || 'This decorator service is not currently available.'}
            </p>
            <Link className="vv-btn-primary" to="/decorators">Back to Decorators</Link>
          </div>
        </div>
      </UserPublicShell>
    );
  }

  return (
    <UserPublicShell>
      <WedoraPageBanner
        theme="decor"
        tone="pink"
        compact
        image={decorator.coverImage || '/images/indian-haldi-ceremony.jpg'}
        imageAlt={decorator.businessName}
        kicker={`Decor Studio · ${decorator.city}`}
        title={decorator.businessName}
        titleAs="div"
        subtitle="Explore styling services, curated packages, and request a personalized decor quote."
        actions={
          <Link to="/decorators" className="vvh-btn-secondary vvh-btn-sm">
            ← All Decorators
          </Link>
        }
      />

      <div className="container pb-5">
        <div className="row g-4">
          <div className="col-lg-8">
            <header className="mb-3">
              <span className="vv-kicker">Wedding Decorator · {decorator.city}</span>
              <h1 className="display-6 fw-bold mt-1 mb-1">{decorator.businessName}</h1>
              <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                {decorator.area ? `${decorator.area}, ` : ''}{decorator.city} · {decorator.yearsOfExperience} Years of Experience
              </p>
            </header>

            <div className="vv-card overflow-hidden mb-4">
              <VenueImage
                src={decorator.coverImage || '/images/indian-ceremony-decor.jpg'}
                alt={decorator.businessName}
                style={{ width: '100%', height: '380px', objectFit: 'cover' }}
              />
              {decorator.gallery && decorator.gallery.length > 0 && (
                <div className="p-3 d-flex flex-wrap gap-2 vv-surface-soft-pink">
                  {decorator.gallery.map((img, i) => (
                    <VenueImage
                      key={i}
                      src={img}
                      alt={`Gallery image ${i + 1}`}
                      style={{ width: '110px', height: '82px', objectFit: 'cover', borderRadius: '8px' }}
                    />
                  ))}
                </div>
              )}
            </div>

            <section className="vv-card p-4 mb-4">
              <h2 className="h5 fw-bold mb-2">About {decorator.businessName}</h2>
              <p className="small mb-0" style={{ color: 'var(--vv-text-muted)', whiteSpace: 'pre-line' }}>
                {decorator.description}
              </p>
            </section>

            <section className="vv-card p-4 mb-4">
              <h2 className="h5 fw-bold mb-3">Decoration Services &amp; Styles</h2>
              <div className="d-flex flex-wrap gap-2 mb-3">
                {(decorator.decorationServices || []).map((serv) => (
                  <span key={serv} className="vv-tag vv-tag--sky">✓ {serv}</span>
                ))}
              </div>
              <div className="d-flex flex-wrap gap-2">
                {(decorator.decorationStyles || []).map((st) => (
                  <span key={st} className="vv-tag">{st}</span>
                ))}
              </div>
            </section>

            {decorator.pdfBrochures?.length > 0 && (
              <section className="vv-card p-4 mb-4">
                <h2 className="h5 fw-bold mb-3">Decoration Brochures &amp; Catalogs</h2>
                <div className="d-grid gap-2">
                  {decorator.pdfBrochures.map((brochure, index) => (
                    <div className="p-3 rounded-3 vv-surface-soft-pink d-flex justify-content-between align-items-center flex-wrap gap-2" key={`${brochure.fileUrl}-${index}`}>
                      <div>
                        <strong className="d-block">{brochure.title}</strong>
                        <small style={{ color: 'var(--vv-text-muted)' }}>
                          {brochure.category} · {brochure.fileName || 'PDF document'}
                        </small>
                      </div>
                      <div className="d-flex gap-2">
                        <button type="button" className="vv-btn-outline btn-sm" onClick={() => setPreviewBrochure(brochure)}>
                          Preview
                        </button>
                        <button
                          type="button"
                          className="vv-btn-outline btn-sm"
                          onClick={() => downloadPdf(brochure.fileUrl, brochure.fileName || `${brochure.title}.pdf`)}
                        >
                          Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {decorator.packages && decorator.packages.length > 0 && (
              <section className="vv-card p-4 mb-4">
                <h2 className="h5 fw-bold mb-3">Decoration Packages</h2>
                <div className="d-grid gap-3">
                  {decorator.packages.map((pkg, i) => (
                    <div key={i} className="p-3 rounded-3 vv-surface-soft-pink">
                      <div className="d-flex justify-content-between align-items-center">
                        <h3 className="h6 fw-bold mb-0">{pkg.packageName}</h3>
                        <strong>₹{Number(pkg.price).toLocaleString('en-IN')}</strong>
                      </div>
                      {pkg.description && <p className="small mb-0 mt-2" style={{ color: 'var(--vv-text-muted)' }}>Includes: {pkg.description}</p>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {decorator.addOns && decorator.addOns.length > 0 && (
              <section className="vv-card p-4 mb-4">
                <h2 className="h5 fw-bold mb-3">Available Add-on Services</h2>
                <div className="d-flex flex-wrap gap-2">
                  {decorator.addOns.map((addon) => (
                    <span key={addon} className="vv-tag vv-tag--champagne">+ {addon}</span>
                  ))}
                </div>
              </section>
            )}

            <section className="vv-card p-4">
              <h2 className="h5 fw-bold mb-2">Service Areas &amp; Policies</h2>
              <p className="small mb-1"><strong>Service Areas:</strong> {decorator.serviceAreas?.join(', ') || decorator.city}</p>
              {decorator.advancePayment && <p className="small mb-1"><strong>Advance Payment:</strong> {decorator.advancePayment}</p>}
              {decorator.cancellationPolicy && <p className="small mb-1"><strong>Cancellation Policy:</strong> {decorator.cancellationPolicy}</p>}
              {decorator.termsAndConditions && <p className="small mb-0"><strong>Terms:</strong> {decorator.termsAndConditions}</p>}
            </section>
          </div>

          <div className="col-lg-4">
            <aside className="vv-card p-4 position-sticky" style={{ top: '86px' }}>
              <div className="pb-3 mb-3 border-bottom" style={{ borderColor: 'var(--vv-border)' }}>
                <span className="vv-kicker">Pricing</span>
                <div className="fs-3 fw-bold mt-1">
                  ₹{Number(decorator.startingPrice).toLocaleString('en-IN')}{' '}
                  <span className="small fw-normal" style={{ color: 'var(--vv-text-muted)' }}>onwards</span>
                </div>
                <small style={{ color: 'var(--vv-rose-deep)', fontWeight: 600 }}>{decorator.pricingType}</small>
              </div>

              <button
                type="button"
                className="vv-btn-primary w-100 py-2 mb-3"
                onClick={() => setShowEnquiryModal(true)}
              >
                Send Decoration Enquiry
              </button>

              <div className="p-3 rounded-3 vv-surface-sky small" style={{ color: 'var(--vv-text-muted)' }}>
                <p className="mb-1">✓ Multi-ceremony schedule supported (Haldi, Mehndi, Sangeet, Wedding, Reception)</p>
                <p className="mb-0">✓ Receive custom quotation before booking confirmation.</p>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {showEnquiryModal && (
        <DecoratorEnquiryModal decorator={decorator} onClose={() => setShowEnquiryModal(false)} />
      )}
      <PdfPreviewModal
        isOpen={Boolean(previewBrochure)}
        onClose={() => setPreviewBrochure(null)}
        pdfUrl={previewBrochure?.fileUrl || ''}
        title={previewBrochure?.title || 'Decoration Catalog'}
        category={previewBrochure?.category || 'Decoration Catalog'}
        fileName={previewBrochure?.fileName || 'decoration-catalog.pdf'}
      />
    </UserPublicShell>
  );
}
