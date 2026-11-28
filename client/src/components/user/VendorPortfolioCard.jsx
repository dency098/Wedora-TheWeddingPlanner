import { Link } from 'react-router-dom';
import VenueImage from '../VenueImage';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

const CATEGORY_ACCENT = {
  Venue: 'wd-pill--pink',
  Catering: 'wd-pill--blue',
  Decoration: 'wd-pill--peach',
};

export default function VendorPortfolioCard({ vendor }) {
  const coverSrc = vendor.coverImage || vendor.profileImage;
  const previewThumbnails = (vendor.portfolioImages || []).slice(1, 4);

  return (
    <article className="wd-vendor-card vvh-card h-100 overflow-hidden d-flex flex-column">
      <Link to={vendor.profileRoute} className="wd-vendor-card-media position-relative d-block text-decoration-none">
        {coverSrc ? (
          <VenueImage
            src={coverSrc}
            alt={`${vendor.businessName} portfolio cover`}
            className="vvh-cover-img"
          />
        ) : (
          <div className="wd-vendor-media-empty d-flex flex-column align-items-center justify-content-center h-100">
            <span className="wd-vendor-monogram">{vendor.businessName?.charAt(0)?.toUpperCase() || 'W'}</span>
            <small>Portfolio updates coming soon</small>
          </div>
        )}

        <div className="wd-vendor-card-badges">
          {vendor.categories.slice(0, 2).map((cat) => (
            <span key={cat} className={`wd-pill ${CATEGORY_ACCENT[cat] || 'wd-pill--yellow'}`}>
              {cat}
            </span>
          ))}
        </div>

        {vendor.averageRating !== null && (
          <span className="wd-rating-badge" aria-label={`Rated ${vendor.averageRating} out of 5`}>
            ★ {vendor.averageRating}
            <span className="opacity-75 ms-1">({vendor.reviewCount})</span>
          </span>
        )}
      </Link>

      <div className="p-4 d-flex flex-column flex-grow-1">
        <div className="d-flex align-items-center gap-3 mb-3">
          {vendor.profileImage ? (
            <img
              src={vendor.profileImage}
              alt={`${vendor.businessName} logo`}
              className="wd-vendor-avatar flex-shrink-0"
            />
          ) : (
            <div className="wd-vendor-avatar-fallback flex-shrink-0" aria-hidden="true">
              {vendor.businessName?.charAt(0)?.toUpperCase() || 'W'}
            </div>
          )}

          <div className="min-w-0">
            <h3 className="h5 mb-0 text-truncate" style={{ color: '#493449' }}>
              {vendor.businessName}
            </h3>
            {vendor.location && (
              <small className="d-block text-truncate" style={{ color: '#6C656E' }}>
                {vendor.location}
              </small>
            )}
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2 mb-3">
          {vendor.yearsOfExperience !== null && (
            <span className="wd-meta-chip wd-meta-chip--blue">
              {vendor.yearsOfExperience}+ yrs exp
            </span>
          )}
          {vendor.serviceCount > 0 && (
            <span className="wd-meta-chip wd-meta-chip--yellow">
              {vendor.serviceCount} {vendor.serviceCount === 1 ? 'listing' : 'listings'}
            </span>
          )}
          {vendor.portfolioImages.length > 0 && (
            <span className="wd-meta-chip wd-meta-chip--peach">
              {vendor.portfolioImages.length} {vendor.portfolioImages.length === 1 ? 'photo' : 'photos'}
            </span>
          )}
        </div>

        {vendor.description && (
          <p className="wd-vendor-desc small mb-3">
            {vendor.description}
          </p>
        )}

        {previewThumbnails.length > 0 && (
          <div className="wd-portfolio-strip mb-3" aria-label="Portfolio preview thumbnails">
            {previewThumbnails.map((imgUrl, index) => (
              <div className="wd-portfolio-thumb" key={`${vendor.id}-thumb-${index}`}>
                <VenueImage src={imgUrl} alt={`${vendor.businessName} gallery ${index + 2}`} />
              </div>
            ))}
          </div>
        )}

        <div className="mt-auto pt-3 border-top d-flex justify-content-between align-items-center gap-2" style={{ borderColor: '#EFE8ED' }}>
          <div className="min-w-0">
            {vendor.startingPrice !== null ? (
              <>
                <small className="d-block" style={{ color: '#817A83', fontSize: '0.72rem' }}>Starting from</small>
                <strong style={{ color: '#493449', fontWeight: 600 }}>
                  {formatPrice(vendor.startingPrice)}
                </strong>
                {vendor.priceLabel && (
                  <small className="ms-1" style={{ color: '#6C656E', fontSize: '0.74rem' }}>
                    {vendor.priceLabel}
                  </small>
                )}
              </>
            ) : (
              <small style={{ color: '#6C656E' }}>Custom quotations</small>
            )}
          </div>

          <Link to={vendor.profileRoute} className="vvh-btn-primary vvh-btn-sm flex-shrink-0">
            View Profile
          </Link>
        </div>
      </div>
    </article>
  );
}
