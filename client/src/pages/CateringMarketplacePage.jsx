import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { useAuth } from '../context/useAuth';
import { getPublicCatering } from '../services/cateringService';
import CateringEnquiryModal from '../components/CateringEnquiryModal';
import CateringImage from '../components/CateringImage';
import PdfPreviewModal from '../components/PdfPreviewModal';
import { downloadPdf } from '../utils/pdfViewer';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

export default function CateringMarketplacePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [caterings, setCaterings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedEnquiryCatering, setSelectedEnquiryCatering] = useState(null);
  const [viewingDetailsCatering, setViewingDetailsCatering] = useState(null);
  const [activePdfPreview, setActivePdfPreview] = useState(null);

  useEffect(() => {
    let active = true;
    getPublicCatering()
      .then((data) => {
        if (active) setCaterings(data || []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load catering services.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenEnquiry = (catering) => {
    if (!user) {
      navigate('/login');
      return;
    }
    setSelectedEnquiryCatering(catering);
  };

  return (
    <UserPublicShell>
      <WedoraPageBanner
        theme="culinary"
        tone="blue"
        kicker="Royal Wedding Hospitality"
        title="Explore Wedding Catering Services"
        subtitle="Discover verified culinary kitchens, regional thali specialists, live food counters, PDF menu explorers, and food tasting bookings."
        badges={
          <>
            <span className="wd-pill wd-pill--blue">FSSAI Verified Kitchens</span>
            <span className="wd-pill wd-pill--yellow">Multi-Day Meal Planning</span>
            <span className="wd-pill wd-pill--peach">In-Person Food Tastings</span>
          </>
        }
      />

      <section className="container py-2 pb-5">
        {error && <div className="alert alert-danger small mb-4" role="alert">{error}</div>}

        {loading ? (
          <div className="vv-card p-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>
            Loading catering partners…
          </div>
        ) : caterings.length === 0 ? (
          <div className="vv-card p-5 text-center">
            <h2 className="h4 mb-1">No catering services found</h2>
            <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
              Approved catering vendors will appear here once published.
            </p>
          </div>
        ) : (
          <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
            {caterings.map((cater) => (
              <div className="col" key={cater._id}>
                <article className="vv-card vv-card-hover h-100 p-0 d-flex flex-column overflow-hidden catering-market-card">
                  <CateringImage
                    className="catering-card-image"
                    src={cater.coverImage}
                    alt={`${cater.companyName} catering`}
                  />
                  <div className="p-4 d-flex flex-column flex-grow-1 catering-market-card-body">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <span className="vv-kicker vv-kicker-sky">{cater.dietaryType || 'Veg'} · {cater.city || 'Gujarat'}</span>
                      <h2 className="h4 fw-bold mt-1 mb-0">{cater.companyName}</h2>
                    </div>
                    <div className="text-end flex-shrink-0">
                      <strong className="d-block">{formatPrice(cater.pricePerPlate)}</strong>
                      <small style={{ color: 'var(--vv-text-muted)', fontSize: '0.72rem' }}>per plate</small>
                    </div>
                  </div>

                  <p className="small mb-2" style={{ color: 'var(--vv-text-muted)' }}>
                    Capacity: {cater.minCapacity}–{cater.maxCapacity} guests
                  </p>

                  <div className="row g-2 small mb-3 catering-card-details">
                    <div className="col-6"><strong>Experience</strong><br />{cater.yearsOfExperience || 0} years</div>
                    <div className="col-6"><strong>FSSAI License</strong><br />{cater.fssaiLicense || 'Not listed'}</div>
                    {cater.fssaiValidityDate && (
                      <div className="col-12"><strong>FSSAI valid until:</strong> {new Date(cater.fssaiValidityDate).toLocaleDateString('en-IN')}</div>
                    )}
                    {cater.cuisines?.length > 0 && (
                      <div className="col-12"><strong>Cuisines:</strong> {cater.cuisines.join(', ')}</div>
                    )}
                    {cater.foodPreferences?.length > 0 && (
                      <div className="col-12"><strong>Dietary options:</strong> {cater.foodPreferences.join(', ')}</div>
                    )}
                    {cater.awards?.length > 0 && (
                      <div className="col-12"><strong>Awards:</strong> {cater.awards.join(', ')}</div>
                    )}
                    {cater.pdfMenus?.length > 0 && (
                      <div className="col-12"><strong>PDF menus:</strong> {cater.pdfMenus.length} available</div>
                    )}
                  </div>

                  {cater.packages?.length > 0 && (
                    <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                      <strong>Packages:</strong> {cater.packages.map((p) => p.packageName).join(' · ')}
                    </p>
                  )}

                  <div className="d-flex flex-wrap gap-1 mb-3">
                    {(cater.staffingOptions || []).slice(0, 2).map((f) => (
                      <span className="vv-tag" key={f}>{f}</span>
                    ))}
                    {(cater.liveCounters || []).slice(0, 2).map((lc) => (
                      <span className="vv-tag vv-tag--champagne" key={lc}>{lc}</span>
                    ))}
                  </div>

                  <div className="mt-auto pt-3 border-top d-flex gap-2" style={{ borderColor: 'var(--vv-border)' }}>
                    <button
                      type="button"
                      className="vv-btn-outline btn-sm"
                      onClick={() => setViewingDetailsCatering(cater)}
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      className="vv-btn-primary btn-sm flex-grow-1"
                      onClick={() => handleOpenEnquiry(cater)}
                    >
                      Send Inquiry
                    </button>
                  </div>
                  </div>
                </article>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Catering Details Modal */}
      {viewingDetailsCatering && (
        <div className="vv-modal-backdrop">
          <div className="vv-modal-dialog p-4" style={{ maxWidth: '640px' }}>
            <div className="d-flex justify-content-between align-items-start pb-3 mb-3 border-bottom" style={{ borderColor: 'var(--vv-border)' }}>
              <div>
                <span className="vv-kicker vv-kicker-sky">{viewingDetailsCatering.dietaryType || 'Veg'} Catering</span>
                <h2 className="h4 fw-bold mt-1 mb-0">{viewingDetailsCatering.companyName}</h2>
                <small style={{ color: 'var(--vv-text-muted)' }}>
                  Contact: {viewingDetailsCatering.contactPerson || 'Catering Partner'}
                </small>
              </div>
              <button type="button" className="btn-close" onClick={() => setViewingDetailsCatering(null)} aria-label="Close" />
            </div>

            <CateringImage
              className="catering-detail-image mb-3"
              src={viewingDetailsCatering.coverImage}
              alt={`${viewingDetailsCatering.companyName} catering`}
            />

            <div className="overflow-auto pe-1" style={{ maxHeight: '60vh' }}>
              <div className="row g-2 small mb-3">
                <div className="col-6">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Starting Price</span>
                  <strong>{formatPrice(viewingDetailsCatering.pricePerPlate)} / plate</strong>
                </div>
                <div className="col-6">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Capacity</span>
                  <strong>{viewingDetailsCatering.minCapacity} – {viewingDetailsCatering.maxCapacity} guests</strong>
                </div>
                <div className="col-6">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>Experience</span>
                  <strong>{viewingDetailsCatering.yearsOfExperience || 0} years</strong>
                </div>
                <div className="col-6">
                  <span className="d-block" style={{ color: 'var(--vv-text-muted)' }}>FSSAI License</span>
                  <strong>{viewingDetailsCatering.fssaiLicense || 'Not listed'}</strong>
                  {viewingDetailsCatering.fssaiValidityDate && (
                    <small className="d-block">Valid until {new Date(viewingDetailsCatering.fssaiValidityDate).toLocaleDateString('en-IN')}</small>
                  )}
                </div>
              </div>

              <p className="small" style={{ color: 'var(--vv-text-muted)' }}>
                {viewingDetailsCatering.description || 'No description provided.'}
              </p>

              {viewingDetailsCatering.cuisines?.length > 0 && (
                <p className="small"><strong>Cuisines:</strong> {viewingDetailsCatering.cuisines.join(', ')}</p>
              )}
              {viewingDetailsCatering.foodPreferences?.length > 0 && (
                <p className="small"><strong>Food Preferences:</strong> {viewingDetailsCatering.foodPreferences.join(', ')}</p>
              )}
              {viewingDetailsCatering.awards?.length > 0 && (
                <p className="small"><strong>Awards &amp; Achievements:</strong> {viewingDetailsCatering.awards.join(', ')}</p>
              )}
              {viewingDetailsCatering.cateringTypes?.length > 0 && (
                <p className="small"><strong>Catering Services:</strong> {viewingDetailsCatering.cateringTypes.join(', ')}</p>
              )}
              {viewingDetailsCatering.mealTypes?.length > 0 && (
                <p className="small"><strong>Meal Types:</strong> {viewingDetailsCatering.mealTypes.join(', ')}</p>
              )}

              {viewingDetailsCatering.packages?.length > 0 && (
                <div className="mb-3">
                  <h3 className="h6 fw-bold mb-2">Menu Packages</h3>
                  <div className="d-grid gap-2">
                    {viewingDetailsCatering.packages.map((pkg, idx) => (
                      <div key={idx} className="p-3 rounded-3 vv-surface-soft-pink">
                        <div className="d-flex justify-content-between">
                          <strong>{pkg.packageName}</strong>
                          <strong>{formatPrice(pkg.pricePerPlate)}/plate</strong>
                        </div>
                        {pkg.description && <p className="small mb-1 mt-1" style={{ color: 'var(--vv-text-muted)' }}>{pkg.description}</p>}
                        {pkg.items?.length > 0 && <small style={{ color: 'var(--vv-text-muted)' }}>Items: {pkg.items.join(', ')}</small>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {viewingDetailsCatering.liveCounters?.length > 0 && (
                <div className="mb-3">
                  <strong className="small d-block mb-1">Live Food Counters</strong>
                  <div className="d-flex flex-wrap gap-1">
                    {viewingDetailsCatering.liveCounters.map((lc) => (
                      <span className="vv-tag vv-tag--champagne" key={lc}>{lc}</span>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(viewingDetailsCatering.pdfMenus) && viewingDetailsCatering.pdfMenus.length > 0 && (
                <div className="mb-3">
                  <h3 className="h6 fw-bold mb-2">Uploaded PDF Menus</h3>
                  <div className="d-grid gap-2">
                    {viewingDetailsCatering.pdfMenus.map((menu, idx) => (
                      <div key={menu._id || `${menu.title}-${idx}`} className="p-2 rounded-3 border d-flex justify-content-between align-items-center gap-2">
                        <div className="small">
                          <span className="vv-tag vv-tag--sky">{menu.category || 'Menu'}</span>
                          <strong className="d-block mt-1">{menu.title || menu.fileName || 'Catering menu'}</strong>
                        </div>
                        <div className="d-flex gap-2 flex-shrink-0">
                          <button
                            type="button"
                            className="vv-btn-outline btn-sm"
                            onClick={() => setActivePdfPreview(menu)}
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            className="vv-btn-outline btn-sm"
                            onClick={() => downloadPdf(menu.fileUrl, menu.fileName || menu.title || 'catering-menu.pdf')}
                          >
                            Download
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!viewingDetailsCatering.pdfMenus?.length && viewingDetailsCatering.menuPdf && (
                <div className="mb-3">
                  <h3 className="h6 fw-bold mb-2">Uploaded PDF Menu</h3>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="vv-btn-outline btn-sm"
                      onClick={() => setActivePdfPreview({ fileUrl: viewingDetailsCatering.menuPdf, title: 'Catering Menu', category: 'Menu' })}
                    >
                      Preview
                    </button>
                    <button type="button" className="vv-btn-outline btn-sm" onClick={() => downloadPdf(viewingDetailsCatering.menuPdf, 'catering-menu.pdf')}>Download</button>
                  </div>
                </div>
              )}

              {viewingDetailsCatering.termsAndConditions && (
                <p className="small mb-0" style={{ color: 'var(--vv-text-muted)' }}>
                  <strong>Terms:</strong> {viewingDetailsCatering.termsAndConditions}
                </p>
              )}
            </div>

            <div className="d-flex justify-content-end gap-2 pt-3 mt-3 border-top" style={{ borderColor: 'var(--vv-border)' }}>
              <button type="button" className="vv-btn-outline btn-sm" onClick={() => setViewingDetailsCatering(null)}>
                Close
              </button>
              <button
                type="button"
                className="vv-btn-primary btn-sm"
                onClick={() => {
                  const cater = viewingDetailsCatering;
                  setViewingDetailsCatering(null);
                  handleOpenEnquiry(cater);
                }}
              >
                Send Inquiry
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedEnquiryCatering && (
        <CateringEnquiryModal catering={selectedEnquiryCatering} onClose={() => setSelectedEnquiryCatering(null)} />
      )}
      <PdfPreviewModal
        isOpen={Boolean(activePdfPreview)}
        onClose={() => setActivePdfPreview(null)}
        pdfUrl={activePdfPreview?.fileUrl}
        title={activePdfPreview?.title}
        category={activePdfPreview?.category}
        fileName={activePdfPreview?.fileName}
      />
    </UserPublicShell>
  );
}
