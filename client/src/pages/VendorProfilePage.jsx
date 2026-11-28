import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import VenueImage from '../components/VenueImage';
import CateringEnquiryModal from '../components/CateringEnquiryModal';
import DecoratorEnquiryModal from '../components/DecoratorEnquiryModal';
import { getPublicVendorProfile, getVendorReviews } from '../services/vendorService';
import { getVendorPortfolio } from '../services/portfolioService';
import { getPublicCatering } from '../services/cateringService';
import { getPublicDecorators } from '../services/decoratorService';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

const dedupeUrls = (urls) => {
  const seen = new Set();
  const list = [];
  for (const url of urls) {
    if (typeof url === 'string' && url.trim() && !seen.has(url.trim())) {
      seen.add(url.trim());
      list.push(url.trim());
    }
  }
  return list;
};

const getTileClass = (index) => {
  const pattern = index % 6;
  if (pattern === 0) return 'wd-mosaic-tile wd-mosaic-tile--lead';
  if (pattern === 1) return 'wd-mosaic-tile wd-mosaic-tile--tall';
  if (pattern === 4 || pattern === 5) return 'wd-mosaic-tile wd-mosaic-tile--wide';
  return 'wd-mosaic-tile';
};

export default function VendorProfilePage() {
  const { id } = useParams();
  const [profile, setProfile] = useState(null);
  const [portfolioItems, setPortfolioItems] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [caterings, setCaterings] = useState([]);
  const [decorators, setDecorators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [lightboxImage, setLightboxImage] = useState(null);
  const [activeCateringEnquiry, setActiveCateringEnquiry] = useState(null);
  const [activeDecoratorEnquiry, setActiveDecoratorEnquiry] = useState(null);

  useEffect(() => {
    let active = true;

    const loadVendorProfile = async () => {
      setLoading(true);
      setError('');
      try {
        const [vendorData, portfolioData, reviewsData, allCaterings, allDecorators] = await Promise.all([
          getPublicVendorProfile(id),
          getVendorPortfolio(id).catch(() => []),
          getVendorReviews(id).catch(() => []),
          getPublicCatering().catch(() => []),
          getPublicDecorators().catch(() => []),
        ]);

        if (!active) return;
        setProfile(vendorData);
        setPortfolioItems(Array.isArray(portfolioData) ? portfolioData : []);
        setReviews(Array.isArray(reviewsData) ? reviewsData : []);

        const vendorCaterings = (Array.isArray(allCaterings) ? allCaterings : []).filter(
          (item) => (item.vendor?._id || item.vendor) === id
        );
        const vendorDecorators = (Array.isArray(allDecorators) ? allDecorators : []).filter(
          (item) => (item.vendor?._id || item.vendor) === id
        );
        setCaterings(vendorCaterings);
        setDecorators(vendorDecorators);
      } catch (apiError) {
        if (active) {
          setError(apiError.response?.data?.message || 'Vendor profile could not be loaded.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    Promise.resolve().then(loadVendorProfile);

    return () => {
      active = false;
    };
  }, [id]);

  const serviceCategories = useMemo(() => {
    if (!profile) return [];
    const list = [];
    if (profile.venues?.length > 0) list.push('Venue');
    if (caterings.length > 0) list.push('Catering');
    if (decorators.length > 0) list.push('Decoration');
    return list;
  }, [profile, caterings, decorators]);

  const galleryImages = useMemo(() => {
    if (!profile) return [];
    const portfolioUrls = portfolioItems.flatMap((item) => (Array.isArray(item.images) ? item.images : []));
    const venueUrls = (profile.venues || []).flatMap((v) => [v.coverImage, ...(v.gallery || [])]);
    const cateringUrls = caterings.flatMap((c) => [c.coverImage, ...(c.gallery || [])]);
    const decoratorUrls = decorators.flatMap((d) => [d.coverImage, ...(d.gallery || [])]);
    return dedupeUrls([...portfolioUrls, ...venueUrls, ...cateringUrls, ...decoratorUrls]);
  }, [profile, portfolioItems, caterings, decorators]);

  const averageRating = useMemo(() => {
    if (!reviews.length) return null;
    const total = reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0);
    return (total / reviews.length).toFixed(1);
  }, [reviews]);

  const coverBannerImage = galleryImages[0] || '';
  const editorialImages = galleryImages.length > 1 ? galleryImages.slice(1) : galleryImages;

  const aboutText = useMemo(() => {
    if (!profile) return '';
    if (profile.businessDescription) return profile.businessDescription;
    return caterings[0]?.description || decorators[0]?.description || '';
  }, [profile, caterings, decorators]);

  if (loading) {
    return (
      <UserPublicShell>
        <div className="container py-5 text-center" style={{ color: 'var(--vv-text-muted)' }}>
          Loading vendor portfolio…
        </div>
      </UserPublicShell>
    );
  }

  if (error || !profile) {
    return (
      <UserPublicShell>
        <div className="container py-5 text-center">
          <div className="vv-card p-5 mx-auto" style={{ maxWidth: '520px' }} role="alert">
            <h1 className="h4 mb-2">Vendor Profile Unavailable</h1>
            <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>{error || 'Vendor profile not found.'}</p>
            <Link to="/vendors" className="vv-btn-primary">Explore Vendors</Link>
          </div>
        </div>
      </UserPublicShell>
    );
  }

  const totalListings = (profile.venues?.length || 0) + caterings.length + decorators.length;

  return (
    <UserPublicShell>
      <WedoraPageBanner
        theme="photography"
        tone="peach"
        compact
        image={coverBannerImage || '/images/indian-engagement-ceremony.jpg'}
        imageAlt={`${profile.businessName} wedding showcase`}
        kicker="Wedora Partner Portfolio"
        title={profile.businessName}
        titleAs="div"
        subtitle={
          [
            serviceCategories.join(' · ') || 'Approved Wedding Partner',
            profile.businessLocation || null,
          ]
            .filter(Boolean)
            .join(' — ')
        }
        actions={
          <Link className="vvh-btn-secondary vvh-btn-sm" to="/vendors">
            ← Explore All Vendors
          </Link>
        }
      />

      <div className="container pb-5">
        <div className="d-flex justify-content-end align-items-center flex-wrap gap-2 mb-3">
          {totalListings > 0 && (
            <span className="wd-meta-chip wd-meta-chip--blue">
              {totalListings} {totalListings === 1 ? 'Approved Service' : 'Approved Services'}
            </span>
          )}
        </div>

        {/* Portfolio Hero Cover & Vendor Identity */}
        <section className="wd-portfolio-hero mb-4">
          {coverBannerImage && (
            <div className="position-relative">
              <VenueImage
                src={coverBannerImage}
                alt={`${profile.businessName} featured showcase`}
                className="wd-portfolio-cover"
              />
              {galleryImages.length > 1 && (
                <button
                  type="button"
                  className="btn btn-sm position-absolute bottom-0 end-0 m-3 px-3 py-1 rounded-pill"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.94)',
                    color: '#493449',
                    border: '1px solid #ECE5EA',
                    fontWeight: 600,
                    fontSize: '0.76rem',
                  }}
                  onClick={() => setLightboxImage(coverBannerImage)}
                >
                  View Full Cover
                </button>
              )}
            </div>
          )}

          <div className="p-4 p-md-5 d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-4">
            <div className="d-flex flex-column flex-sm-row align-items-sm-center gap-4 min-w-0">
              {profile.profileImage ? (
                <img
                  src={profile.profileImage}
                  alt={`${profile.businessName} logo`}
                  className="rounded-circle flex-shrink-0"
                  style={{
                    width: '92px',
                    height: '92px',
                    objectFit: 'cover',
                    border: '3px solid #FFBDA3',
                  }}
                />
              ) : (
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                  style={{
                    width: '92px',
                    height: '92px',
                    backgroundColor: '#FFF3F6',
                    border: '2px solid #FFCED8',
                    fontFamily: 'var(--vv-font-display)',
                    fontSize: '2.1rem',
                    color: '#493449',
                  }}
                >
                  {profile.businessName?.charAt(0) || 'V'}
                </div>
              )}

              <div className="min-w-0">
                <div className="d-flex flex-wrap gap-2 mb-2">
                  {serviceCategories.length > 0 ? (
                    serviceCategories.map((cat) => (
                      <span
                        key={cat}
                        className={`wd-pill ${
                          cat === 'Venue'
                            ? 'wd-pill--pink'
                            : cat === 'Catering'
                            ? 'wd-pill--blue'
                            : 'wd-pill--peach'
                        }`}
                      >
                        {cat}
                      </span>
                    ))
                  ) : (
                    <span className="wd-pill wd-pill--yellow">Approved Wedding Partner</span>
                  )}
                  {averageRating !== null && (
                    <span className="wd-pill wd-pill--yellow">
                      ★ {averageRating} ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
                    </span>
                  )}
                </div>

                <h1 className="display-6 fw-bold mb-1" style={{ color: '#493449' }}>
                  {profile.businessName}
                </h1>

                <div className="d-flex flex-wrap gap-3 small" style={{ color: 'var(--vv-text-muted)' }}>
                  {profile.businessLocation && <span>{profile.businessLocation}</span>}
                  {profile.yearsOfExperience !== null && (
                    <span>
                      {profile.yearsOfExperience} {profile.yearsOfExperience === 1 ? 'year' : 'years'} of experience
                    </span>
                  )}
                  {galleryImages.length > 0 && (
                    <span>
                      {galleryImages.length} portfolio {galleryImages.length === 1 ? 'photo' : 'photos'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-2 flex-shrink-0">
              {profile.publicContact && (
                <a href={`tel:${profile.publicContact}`} className="vvh-btn-secondary">
                  Call {profile.publicContact}
                </a>
              )}
              {profile.venues?.length > 0 && (
                <Link to={`/venues/${profile.venues[0]._id}`} className="vvh-btn-primary">
                  Enquire / Book Venue
                </Link>
              )}
              {caterings.length > 0 && (
                <button
                  type="button"
                  className="vvh-btn-rose"
                  onClick={() => setActiveCateringEnquiry(caterings[0])}
                >
                  Enquire Catering
                </button>
              )}
              {decorators.length > 0 && (
                <button
                  type="button"
                  className="vvh-btn-primary"
                  onClick={() => setActiveDecoratorEnquiry(decorators[0])}
                >
                  Enquire Decor
                </button>
              )}
            </div>
          </div>
        </section>

        {/* About the Vendor */}
        {aboutText && (
          <section className="vv-card p-4 p-md-5 mb-4">
            <span className="vv-kicker">About the Studio</span>
            <h2 className="h4 fw-bold mt-1 mb-3">About {profile.businessName}</h2>
            <p className="mb-0" style={{ color: '#343039', lineHeight: 1.75, whiteSpace: 'pre-line', maxWidth: '820px' }}>
              {aboutText}
            </p>
          </section>
        )}

        {/* Editorial Portfolio Gallery (Varied Asymmetric Sizes) */}
        <section className="mb-5">
          <div className="d-flex justify-content-between align-items-end flex-wrap gap-2 mb-3">
            <div>
              <span className="vv-kicker vv-kicker-sky">Editorial Portfolio</span>
              <h2 className="h3 fw-bold mt-1 mb-0">Signature Work &amp; Celebrations</h2>
            </div>
            {galleryImages.length > 0 && (
              <small style={{ color: 'var(--vv-text-muted)' }}>
                Click any photograph to view full screen
              </small>
            )}
          </div>

          {editorialImages.length > 0 ? (
            <div className="wd-editorial-mosaic mb-4">
              {editorialImages.slice(0, 12).map((imgUrl, idx) => (
                <button
                  type="button"
                  key={`${imgUrl}-${idx}`}
                  className={getTileClass(idx)}
                  onClick={() => setLightboxImage(imgUrl)}
                  aria-label={`View ${profile.businessName} portfolio photograph ${idx + 1}`}
                >
                  <VenueImage src={imgUrl} alt={`${profile.businessName} portfolio ${idx + 1}`} />
                </button>
              ))}
            </div>
          ) : (
            <div className="vv-card p-4 text-center mb-4" style={{ color: 'var(--vv-text-muted)' }}>
              No portfolio photographs have been uploaded by this vendor yet.
            </div>
          )}

          {portfolioItems.length > 0 && (
            <div className="row row-cols-1 row-cols-md-2 g-3">
              {portfolioItems.map((item) => (
                <div className="col" key={item._id}>
                  <article className="vv-card p-4 h-100 d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
                        <span className="wd-pill wd-pill--peach">{item.serviceType}</span>
                        {item.eventDate && (
                          <small style={{ color: '#6C656E' }}>
                            {new Date(item.eventDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                          </small>
                        )}
                      </div>
                      <h3 className="h5 mb-1">{item.eventTitle}</h3>
                      {item.taggedVenue?.venueName && (
                        <small className="d-block mb-2" style={{ color: '#1F4E8C' }}>
                          Venue: {item.taggedVenue.venueName}
                        </small>
                      )}
                      {item.description && (
                        <p className="small mb-0" style={{ color: '#6C656E' }}>
                          {item.description}
                        </p>
                      )}
                    </div>
                  </article>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Services & Pricing */}
        {(profile.venues?.length > 0 || caterings.length > 0 || decorators.length > 0) && (
          <section className="mb-5">
            <div className="mb-3">
              <span className="vv-kicker">Services &amp; Pricing</span>
              <h2 className="h3 fw-bold mt-1 mb-0">Available Offerings by {profile.businessName}</h2>
            </div>

            {profile.venues?.length > 0 && (
              <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4 mb-4">
                {profile.venues.map((venue) => (
                  <div className="col" key={venue._id}>
                    <article className="vv-card vv-card-hover h-100 overflow-hidden d-flex flex-column">
                      <Link to={`/venues/${venue._id}`} className="vv-listing-img-wrap d-block">
                        <VenueImage src={venue.coverImage} alt={`${venue.venueName} wedding venue`} />
                        <span className="vv-listing-pill">{venue.venueType}</span>
                      </Link>
                      <div className="p-4 d-flex flex-column flex-grow-1">
                        <small style={{ color: 'var(--vv-text-muted)' }}>
                          {[venue.city, venue.state].filter(Boolean).join(', ')}
                        </small>
                        <h3 className="h5 fw-bold mt-1 mb-2">{venue.venueName}</h3>
                        <p className="small mb-3" style={{ color: 'var(--vv-text-muted)' }}>
                          {formatPrice(venue.startingPrice)} {venue.priceType}
                        </p>
                        <Link className="vvh-btn-primary vvh-btn-sm mt-auto" to={`/venues/${venue._id}`}>
                          View Venue &amp; Book →
                        </Link>
                      </div>
                    </article>
                  </div>
                ))}
              </div>
            )}

            {caterings.length > 0 && (
              <div className="row row-cols-1 row-cols-md-2 g-4 mb-4">
                {caterings.map((cater) => (
                  <div className="col" key={cater._id}>
                    <article className="vv-card p-4 h-100 d-flex flex-column">
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div>
                          <span className="wd-pill wd-pill--blue">Catering · {cater.dietaryType}</span>
                          <h3 className="h5 fw-bold mt-2 mb-1">{cater.companyName}</h3>
                          {cater.city && (
                            <small style={{ color: '#6C656E' }}>{cater.city}</small>
                          )}
                        </div>
                        <div className="text-end flex-shrink-0">
                          <strong style={{ color: '#493449' }}>{formatPrice(cater.pricePerPlate)}</strong>
                          <small className="d-block" style={{ color: '#6C656E', fontSize: '0.72rem' }}>per plate</small>
                        </div>
                      </div>
                      <p className="small mb-2" style={{ color: '#6C656E' }}>
                        Capacity: {cater.minCapacity}–{cater.maxCapacity} guests
                      </p>
                      {cater.cuisines?.length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mb-3">
                          {cater.cuisines.slice(0, 5).map((cuisine) => (
                            <span key={cuisine} className="wd-meta-chip wd-meta-chip--yellow">{cuisine}</span>
                          ))}
                        </div>
                      )}
                      <div className="mt-auto pt-3 border-top d-flex gap-2" style={{ borderColor: '#EFE8ED' }}>
                        <button
                          type="button"
                          className="vvh-btn-primary vvh-btn-sm"
                          onClick={() => setActiveCateringEnquiry(cater)}
                        >
                          Send Catering Enquiry
                        </button>
                        <Link to="/catering" className="vvh-btn-secondary vvh-btn-sm">
                          All Caterers
                        </Link>
                      </div>
                    </article>
                  </div>
                ))}
              </div>
            )}

            {decorators.length > 0 && (
              <div className="row row-cols-1 row-cols-md-2 g-4">
                {decorators.map((decor) => (
                  <div className="col" key={decor._id}>
                    <article className="vv-card p-4 h-100 d-flex flex-column">
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div>
                          <span className="wd-pill wd-pill--peach">Decoration Studio</span>
                          <h3 className="h5 fw-bold mt-2 mb-1">{decor.businessName}</h3>
                          {decor.city && (
                            <small style={{ color: '#6C656E' }}>{decor.city}</small>
                          )}
                        </div>
                        <div className="text-end flex-shrink-0">
                          <strong style={{ color: '#493449' }}>{formatPrice(decor.startingPrice)}</strong>
                          <small className="d-block" style={{ color: '#6C656E', fontSize: '0.72rem' }}>
                            {decor.pricingType || 'onwards'}
                          </small>
                        </div>
                      </div>
                      {decor.decorationStyles?.length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mb-3">
                          {decor.decorationStyles.slice(0, 5).map((st) => (
                            <span key={st} className="wd-meta-chip wd-meta-chip--peach">{st}</span>
                          ))}
                        </div>
                      )}
                      <div className="mt-auto pt-3 border-top d-flex gap-2" style={{ borderColor: '#EFE8ED' }}>
                        <button
                          type="button"
                          className="vvh-btn-primary vvh-btn-sm"
                          onClick={() => setActiveDecoratorEnquiry(decor)}
                        >
                          Send Decor Enquiry
                        </button>
                        <Link to={`/decorators/${decor._id}`} className="vvh-btn-secondary vvh-btn-sm">
                          View Decor Details →
                        </Link>
                      </div>
                    </article>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Verified Reviews */}
        {reviews.length > 0 && (
          <section className="mb-4">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <div>
                <span className="vv-kicker">Verified Couple Feedback</span>
                <h2 className="h3 fw-bold mt-1 mb-0">
                  Client Reviews ({reviews.length})
                </h2>
              </div>
              {averageRating !== null && (
                <span className="wd-pill wd-pill--yellow">
                  ★ {averageRating} average rating
                </span>
              )}
            </div>

            <div className="row row-cols-1 row-cols-md-2 g-3">
              {reviews.map((review) => (
                <div className="col" key={review._id}>
                  <article className="vv-card p-4 h-100">
                    <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
                      <strong className="small" style={{ color: '#493449' }}>
                        {[review.user?.firstName, review.user?.lastName].filter(Boolean).join(' ') || 'Verified Couple'}
                      </strong>
                      <span className="wd-pill wd-pill--yellow">★ {review.rating}/5</span>
                    </div>
                    <p className="small mb-2" style={{ color: '#343039' }}>{review.feedback}</p>
                    <small style={{ color: '#817A83' }}>
                      {review.serviceType}
                      {review.verifiedBooking ? ' · Verified Booking' : ''}
                    </small>
                  </article>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox Modal for Portfolio Photos */}
      {lightboxImage && (
        <div
          className="vv-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Portfolio photograph preview"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="position-relative bg-white rounded-4 p-2 shadow-lg"
            style={{ maxWidth: 'min(92vw, 960px)', maxHeight: '90vh' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="btn btn-sm btn-dark position-absolute top-0 end-0 m-3 rounded-pill px-3"
              onClick={() => setLightboxImage(null)}
              aria-label="Close photograph preview"
            >
              ✕ Close
            </button>
            <img
              src={lightboxImage}
              alt={`${profile.businessName} portfolio enlargement`}
              style={{
                maxWidth: '100%',
                maxHeight: '84vh',
                objectFit: 'contain',
                borderRadius: '10px',
                display: 'block',
              }}
            />
          </div>
        </div>
      )}

      {activeCateringEnquiry && (
        <CateringEnquiryModal
          catering={activeCateringEnquiry}
          onClose={() => setActiveCateringEnquiry(null)}
        />
      )}

      {activeDecoratorEnquiry && (
        <DecoratorEnquiryModal
          decorator={activeDecoratorEnquiry}
          onClose={() => setActiveDecoratorEnquiry(null)}
        />
      )}
    </UserPublicShell>
  );
}
