import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import VendorPortfolioCard from '../components/user/VendorPortfolioCard';
import { LotusCrest, MandalaFiligree, OrnamentalDivider } from '../components/user/VivaahMotifs';
import VenueImage from '../components/VenueImage';
import { useAuth } from '../context/useAuth';
import { searchVenues } from '../services/venueService';
import { fetchRealVendorDirectory } from '../utils/vendorDirectory';

const formatPrice = (value) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);

const ceremonyGallery = [
  {
    chapter: 'Engagement',
    caption: 'Lotus archways & floral Roka celebrations',
    image: '/images/indian-engagement-ceremony.jpg',
    colClass: 'col-lg-5',
    height: '360px',
  },
  {
    chapter: 'Mehndi',
    caption: 'Garden pavilions & artisanal henna mornings',
    image: '/images/indian-mehndi-artistry.jpg',
    colClass: 'col-lg-3 col-md-6',
    height: '360px',
  },
  {
    chapter: 'Haldi',
    caption: 'Sunlit marigold courtyards & brass urlis',
    image: '/images/indian-haldi-ceremony.jpg',
    colClass: 'col-lg-4 col-md-6',
    height: '360px',
  },
  {
    chapter: 'Sangeet',
    caption: 'Evening courtyard stages & illuminated music',
    image: '/images/indian-sangeet-evening.jpg',
    colClass: 'col-lg-4 col-md-6',
    height: '320px',
  },
  {
    chapter: 'Wedding',
    caption: 'Sacred mandap pheras & varmala garlands',
    image: '/images/indian-wedding-pheras.jpg',
    colClass: 'col-lg-5 col-md-6',
    height: '320px',
  },
  {
    chapter: 'Reception',
    caption: 'Candlelit floral tablescapes & evening grandeur',
    image: '/images/indian-ceremony-decor.jpg',
    colClass: 'col-lg-3',
    height: '320px',
  },
];

const howItWorksSteps = [
  { num: '01', title: 'Explore wedding services', copy: 'Browse mandap venues, culinary kitchens, floral decorators, and bridal specialists.' },
  { num: '02', title: 'Discover trusted vendors', copy: 'Review approved portfolios, capacity, past experience, and transparent starting rates.' },
  { num: '03', title: 'Send enquiries', copy: 'Share your multi-day ceremony dates, guest count, and preferred hospitality details.' },
  { num: '04', title: 'Compare quotations', copy: 'Schedule venue visits or food tastings and compare formal itemized quotes side by side.' },
  { num: '05', title: 'Plan and manage wedding events', copy: 'Confirm vendors and organize every function inside your private Wedora timeline.' },
];

export default function HomePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [featuredVenues, setFeaturedVenues] = useState([]);
  const [vendorPortfolio, setVendorPortfolio] = useState([]);
  const [activeVendorTab, setActiveVendorTab] = useState('all');

  const [venueLoading, setVenueLoading] = useState(true);
  const [venueError, setVenueError] = useState('');
  const [vendorLoading, setVendorLoading] = useState(true);
  const [vendorError, setVendorError] = useState('');
  const [cityQuery, setCityQuery] = useState('');

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace('#', '');
      const timer = setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 80);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [location.hash]);

  useEffect(() => {
    let active = true;

    const loadMarketplace = async () => {
      try {
        const [venuesRes, vendorsRes] = await Promise.all([
          searchVenues().catch((err) => {
            if (active) setVenueError(err.response?.data?.message || 'Featured venues are temporarily unavailable.');
            return [];
          }),
          fetchRealVendorDirectory().catch((err) => {
            if (active) setVendorError(err.response?.data?.message || 'Approved wedding vendors could not be loaded.');
            return [];
          }),
        ]);

        if (!active) return;

        const safeVenues = Array.isArray(venuesRes) ? venuesRes : [];
        setFeaturedVenues(safeVenues.slice(0, 4));
        setVendorPortfolio(Array.isArray(vendorsRes) ? vendorsRes : []);
      } catch (err) {
        if (active) {
          setVendorError(err.response?.data?.message || 'Approved wedding vendors could not be loaded.');
        }
      } finally {
        if (active) {
          setVenueLoading(false);
          setVendorLoading(false);
        }
      }
    };

    loadMarketplace();

    return () => {
      active = false;
    };
  }, []);

  const availableVendorTabs = useMemo(() => {
    const map = new Map();
    vendorPortfolio.forEach((v) => {
      v.categories.forEach((cat, idx) => {
        const key = v.categoryKeys[idx] || cat.toLowerCase();
        if (!map.has(key)) map.set(key, cat);
      });
    });
    return Array.from(map.entries());
  }, [vendorPortfolio]);

  const filteredVendors = useMemo(() => {
    const list =
      activeVendorTab === 'all'
        ? vendorPortfolio
        : vendorPortfolio.filter((v) => v.categoryKeys.includes(activeVendorTab));
    return list.slice(0, 6);
  }, [vendorPortfolio, activeVendorTab]);

  const planningTarget = isAuthenticated && user?.role ? `/${user.role}/dashboard` : '/register';
  const servicesTarget = isAuthenticated && user?.role === 'user' ? '/user/explore' : '/venues';

  const handleQuickCitySearch = (event) => {
    event.preventDefault();
    const trimmed = cityQuery.trim();
    navigate(trimmed ? `/venues?city=${encodeURIComponent(trimmed)}` : '/venues');
  };

  return (
    <UserPublicShell>
      {/* HERO BANNER — Editorial Indian Wedding Portfolio Composition */}
      <section className="vvh-hero-editorial" id="home">
        <div className="container">
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <span className="vvh-kicker mb-3 d-inline-flex align-items-center gap-2">
                <LotusCrest size={18} />
                Indian Wedding Planning Atelier
              </span>
              <h1 className="vvh-hero-title mb-3">
                Your Wedding Story Begins Here.
              </h1>
              <p className="vvh-hero-subtitle mb-4">
                Discover beautiful venues, talented wedding professionals and everything you need to create your perfect celebration.
              </p>

              <div className="d-flex flex-wrap gap-3 mb-4">
                <Link className="vvh-btn-primary px-4" to={servicesTarget}>
                  Explore Wedding Services
                </Link>
                <Link className="vvh-btn-secondary px-4" to={planningTarget}>
                  Start Planning
                </Link>
              </div>

              <form
                onSubmit={handleQuickCitySearch}
                className="d-flex flex-wrap flex-sm-nowrap gap-2 p-2 rounded-3 bg-white border"
                style={{ borderColor: '#EFE8ED', maxWidth: '460px' }}
                aria-label="Quick venue city search"
              >
                <input
                  type="text"
                  className="form-control border-0 shadow-none"
                  placeholder="Search wedding venues by city (e.g. Udaipur, Surat)"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                />
                <button type="submit" className="vvh-btn-rose flex-shrink-0">
                  Find Venues
                </button>
              </form>
            </div>

            <div className="col-lg-6">
              <div className="vvh-hero-collage">
                <img
                  src="/images/indian-mandap-hero.jpg"
                  alt="Indian wedding mandap decorated with florals and warm evening light"
                  className="vvh-hero-main-photo"
                />
                <img
                  src="/images/indian-couple-editorial.jpg"
                  alt="Indian bride and groom in traditional wedding attire"
                  className="vvh-hero-inset-photo d-none d-sm-block"
                />
                <div className="vvh-hero-caption-pill d-none d-md-block">
                  <span className="d-block fw-semibold" style={{ color: '#493449' }}>Curated Across India</span>
                  <small style={{ color: '#817A83' }}>Verified Venues · Culinary · Floral Decor</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION A — WELCOME / ABOUT WEDORA (Pure White, Overlapping Editorial Collage) */}
      <section className="vvh-sec-white py-5" id="about">
        <div className="container py-lg-4">
          <div className="row align-items-center g-5">
            <div className="col-lg-6">
              <div className="vvh-about-collage">
                <img
                  src="/images/indian-wedding-pheras.jpg"
                  alt="Traditional Indian wedding pheras under a floral mandap"
                  className="vvh-about-img-lg"
                />
                <img
                  src="/images/indian-mehndi-artistry.jpg"
                  alt="Indian bride displaying intricate mehndi in pastel pink attire"
                  className="vvh-about-img-sm d-none d-sm-block"
                />
              </div>
            </div>

            <div className="col-lg-6">
              <span className="vvh-kicker mb-2">Welcome to Wedora</span>
              <h2 className="display-6 mb-3">
                Thoughtful Curation for Modern Indian Celebrations
              </h2>
              <p className="mb-3" style={{ color: '#343039', lineHeight: 1.75 }}>
                From intimate morning Haldi gatherings and garden Mehndi lounges to multi-day palace receptions, Wedora brings trusted wedding hospitality together with serene organization.
              </p>
              <p className="mb-4" style={{ color: '#817A83', lineHeight: 1.7 }}>
                Compare approved properties, schedule guided venue visits or pre-event food tastings, and review formal itemized quotations—all without guesswork.
              </p>

              <div className="d-flex flex-wrap gap-3 align-items-center">
                <Link to="/venues" className="vvh-btn-primary">
                  Explore Curated Spaces
                </Link>
                <Link to="/venues/compare" className="vvh-btn-secondary">
                  Compare Venues
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION B — WEDDING SERVICES (Soft Sky Blue #E6F2F8, Varied Editorial Layout) */}
      <section className="vvh-sec-sky py-5" id="services">
        <div className="container py-lg-4">
          <div className="row align-items-end mb-4 g-3">
            <div className="col-lg-7">
              <span className="vvh-kicker vvh-kicker--sky mb-2">Wedding Services</span>
              <h2 className="display-6 mb-0">Every Discipline of Your Celebration</h2>
            </div>
            <div className="col-lg-5 text-lg-end">
              <p className="small mb-0" style={{ color: '#343039' }}>
                Artisanal venues, regional catering kitchens, floral mandaps, photography, bridal styling, and end-to-end event coordination.
              </p>
            </div>
          </div>

          <div className="row g-4">
            {/* Large Primary Service Tiles */}
            <div className="col-lg-5">
              <Link to="/venues" className="vvh-editorial-service h-100" style={{ minHeight: '420px' }}>
                <img src="/images/indian-mandap-hero.jpg" alt="Indian wedding venues and mandap halls" />
                <div className="vvh-editorial-overlay">
                  <span className="small text-uppercase mb-1" style={{ letterSpacing: '0.14em', color: '#F8E9EF' }}>01 · Spaces</span>
                  <h3>Wedding Venues</h3>
                  <p className="small mb-0 mt-1" style={{ color: 'rgba(255,255,255,0.88)' }}>
                    Heritage courtyards, garden lawns &amp; banquet halls with real-time availability.
                  </p>
                </div>
              </Link>
            </div>

            <div className="col-lg-7">
              <div className="row g-4 h-100">
                <div className="col-md-6">
                  <Link to="/catering" className="vvh-editorial-service" style={{ height: '200px' }}>
                    <img src="/images/indian-catering-feast.jpg" alt="Indian wedding banquet and culinary catering" />
                    <div className="vvh-editorial-overlay">
                      <span className="small text-uppercase" style={{ letterSpacing: '0.12em', color: '#F8E9EF', fontSize: '0.68rem' }}>02 · Culinary</span>
                      <h3 style={{ fontSize: '1.3rem' }}>Catering &amp; Tastings</h3>
                    </div>
                  </Link>
                </div>
                <div className="col-md-6">
                  <Link to="/decorators" className="vvh-editorial-service" style={{ height: '200px' }}>
                    <img src="/images/indian-ceremony-decor.jpg" alt="Floral Indian wedding mandap decoration" />
                    <div className="vvh-editorial-overlay">
                      <span className="small text-uppercase" style={{ letterSpacing: '0.12em', color: '#F8E9EF', fontSize: '0.68rem' }}>03 · Styling</span>
                      <h3 style={{ fontSize: '1.3rem' }}>Decoration &amp; Mandaps</h3>
                    </div>
                  </Link>
                </div>

                {/* Editorial List Strip for Photography, Makeup, Entertainment & Planning */}
                <div className="col-12">
                  <div className="row g-3">
                    {[
                      {
                        label: '04 · Storytelling',
                        title: 'Photography',
                        copy: 'Candid editorial coverage across pheras & portraits.',
                        img: '/images/indian-couple-editorial.jpg',
                        to: '/venues',
                      },
                      {
                        label: '05 · Bridal Couture',
                        title: 'Makeup & Mehndi',
                        copy: 'Timeless bridal draping, jewellery & henna artistry.',
                        img: '/images/indian-bridal-celebration.jpg',
                        to: '/decorators',
                      },
                      {
                        label: '06 · Sangeet & Dhol',
                        title: 'Entertainment',
                        copy: 'Acoustic sangeet evenings, lighting & live ensembles.',
                        img: '/images/indian-sangeet-evening.jpg',
                        to: '/decorators',
                      },
                      {
                        label: '07 · Concierge Suite',
                        title: 'Wedding Planning',
                        copy: 'Personal ceremony timeline, visits, quotes & budget.',
                        img: '/images/indian-haldi-ceremony.jpg',
                        to: planningTarget,
                      },
                    ].map((svc) => (
                      <div className="col-sm-6" key={svc.title}>
                        <Link
                          to={svc.to}
                          className="vvh-card p-3 d-flex align-items-center gap-3 text-decoration-none h-100"
                        >
                          <img
                            src={svc.img}
                            alt={svc.title}
                            className="rounded-2 flex-shrink-0"
                            style={{ width: '74px', height: '74px', objectFit: 'cover' }}
                          />
                          <div className="min-w-0">
                            <span className="d-block text-uppercase" style={{ fontSize: '0.66rem', letterSpacing: '0.12em', color: '#BD7894', fontWeight: 600 }}>
                              {svc.label}
                            </span>
                            <h3 className="h5 mb-1">{svc.title}</h3>
                            <p className="small mb-0" style={{ color: '#817A83', lineHeight: 1.4 }}>{svc.copy}</p>
                          </div>
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION C — EXPLORE VENDORS & PORTFOLIOS (Pure White #FFFFFF, Live Approved Partners) */}
      <section className="vvh-sec-white py-5" id="vendors">
        <div className="container py-lg-4">
          <div className="d-flex justify-content-between align-items-end flex-wrap gap-3 mb-4">
            <div>
              <span className="vvh-kicker mb-1">Approved Partner Portfolios</span>
              <h2 className="display-6 mb-1">Explore Wedding Vendors</h2>
              <p className="small mb-0" style={{ color: '#817A83' }}>
                Verified hospitality partners actively showcasing real wedding portfolios on Wedora.
              </p>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2" role="tablist" aria-label="Filter wedding partners">
              <button
                type="button"
                role="tab"
                aria-selected={activeVendorTab === 'all'}
                className={`vvh-tab-btn ${activeVendorTab === 'all' ? 'active' : ''}`}
                onClick={() => setActiveVendorTab('all')}
              >
                All Partners
              </button>
              {availableVendorTabs.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={activeVendorTab === key}
                  className={`vvh-tab-btn ${activeVendorTab === key ? 'active' : ''}`}
                  onClick={() => setActiveVendorTab(key)}
                >
                  {label}
                </button>
              ))}
              <Link to="/vendors" className="vvh-btn-secondary vvh-btn-sm">
                View All Vendors →
              </Link>
            </div>
          </div>

          {vendorLoading && (
            <div className="vvh-card p-5 text-center" style={{ color: '#817A83' }}>
              Loading approved wedding partners…
            </div>
          )}

          {!vendorLoading && vendorError && (
            <div className="alert alert-danger small" role="alert">{vendorError}</div>
          )}

          {!vendorLoading && !vendorError && filteredVendors.length === 0 && (
            <div className="vvh-card p-5 text-center" style={{ backgroundColor: '#FFFBFD' }}>
              <h3 className="h4 mb-2">No approved partners in this category yet</h3>
              <p className="small mb-3" style={{ color: '#817A83' }}>
                Verified vendor profiles appear here automatically once approved by moderation.
              </p>
              <Link to="/vendors" className="vvh-btn-secondary vvh-btn-sm">
                Browse Vendor Directory
              </Link>
            </div>
          )}

          {!vendorLoading && !vendorError && filteredVendors.length > 0 && (
            <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
              {filteredVendors.map((partner) => (
                <div className="col" key={partner.id}>
                  <VendorPortfolioCard vendor={partner} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION D — BEAUTIFUL WEDDING VENUES (Pastel Blush Pink #F8E9EF, Asymmetric Showcase) */}
      <section className="vvh-sec-blush py-5" id="venues-showcase">
        <div className="container py-lg-4">
          <div className="d-flex justify-content-between align-items-end flex-wrap gap-3 mb-4">
            <div>
              <span className="vvh-kicker mb-1">Verified Wedding Spaces</span>
              <h2 className="display-6 mb-0">Beautiful Wedding Venues</h2>
            </div>
            <Link className="vvh-btn-secondary vvh-btn-sm" to="/venues">
              View All Venues →
            </Link>
          </div>

          {venueLoading && (
            <div className="vvh-card p-4 text-center" style={{ color: '#817A83' }}>
              Loading approved venues…
            </div>
          )}
          {!venueLoading && venueError && (
            <div className="alert alert-danger small" role="alert">{venueError}</div>
          )}
          {!venueLoading && !venueError && featuredVenues.length === 0 && (
            <div className="vvh-card p-5 text-center">
              <h3 className="h4 mb-1">No approved venues yet</h3>
              <p className="small mb-0" style={{ color: '#817A83' }}>
                Approved Indian wedding venues will appear here once reviewed.
              </p>
            </div>
          )}
          {!venueLoading && !venueError && featuredVenues.length > 0 && (
            <div className="row g-4">
              {/* Spotlight First Venue (Asymmetric Lead) */}
              <div className="col-lg-6">
                <article className="vvh-card h-100 overflow-hidden d-flex flex-column">
                  <div className="position-relative" style={{ height: '320px' }}>
                    <VenueImage
                      src={featuredVenues[0].coverImage}
                      alt={`${featuredVenues[0].venueName} wedding venue`}
                      className="vvh-cover-img"
                    />
                    <span
                      className="position-absolute top-0 start-0 m-3 px-3 py-1 rounded-pill small fw-medium"
                      style={{ backgroundColor: '#493449', color: '#FFFFFF', fontSize: '0.73rem' }}
                    >
                      Featured Space · {featuredVenues[0].venueType}
                    </span>
                  </div>
                  <div className="p-4 d-flex flex-column flex-grow-1">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <h3 className="h3 mb-1">{featuredVenues[0].venueName}</h3>
                        <span className="small" style={{ color: '#817A83' }}>
                          {featuredVenues[0].city}, {featuredVenues[0].state}
                        </span>
                      </div>
                      <span className="vv-status-badge vv-status-approved">Approved</span>
                    </div>
                    <p className="small mb-3" style={{ color: '#343039' }}>
                      {featuredVenues[0].minimumGuests}–{Math.min(featuredVenues[0].maximumGuests, featuredVenues[0].seatingCapacity)} guests · Dedicated ceremony &amp; dining arrangements.
                    </p>
                    <div className="mt-auto pt-3 border-top d-flex justify-content-between align-items-center" style={{ borderColor: '#EFE8ED' }}>
                      <div>
                        <small className="d-block" style={{ color: '#817A83', fontSize: '0.72rem' }}>Starting at</small>
                        <strong style={{ color: '#493449' }}>
                          {formatPrice(featuredVenues[0].startingPrice)} · {featuredVenues[0].priceType}
                        </strong>
                      </div>
                      <Link className="vvh-btn-primary vvh-btn-sm" to={`/venues/${featuredVenues[0]._id}`}>
                        Explore Venue
                      </Link>
                    </div>
                  </div>
                </article>
              </div>

              {/* Supporting Venues */}
              <div className="col-lg-6">
                <div className="d-grid gap-3 h-100">
                  {featuredVenues.slice(1, 4).map((venue) => (
                    <article className="vvh-card overflow-hidden p-3 d-flex flex-column flex-sm-row gap-3 align-items-sm-center" key={venue._id}>
                      <div className="flex-shrink-0 rounded-2 overflow-hidden" style={{ width: '160px', height: '124px' }}>
                        <VenueImage
                          src={venue.coverImage}
                          alt={`${venue.venueName} wedding venue`}
                          className="vvh-cover-img"
                        />
                      </div>
                      <div className="flex-grow-1 min-w-0">
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <h3 className="h5 mb-0 text-truncate">{venue.venueName}</h3>
                          <span className="small flex-shrink-0" style={{ color: '#BD7894', fontWeight: 500 }}>{venue.venueType}</span>
                        </div>
                        <p className="small mb-2" style={{ color: '#817A83' }}>
                          {venue.city}, {venue.state} · {venue.minimumGuests}–{Math.min(venue.maximumGuests, venue.seatingCapacity)} guests
                        </p>
                        <div className="d-flex justify-content-between align-items-center gap-2">
                          <strong className="small" style={{ color: '#493449' }}>
                            {formatPrice(venue.startingPrice)} <span className="fw-normal text-muted">· {venue.priceType}</span>
                          </strong>
                          <Link className="vvh-btn-secondary vvh-btn-sm" to={`/venues/${venue._id}`}>
                            View
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SECTION E — HOW WEDORA WORKS (Soft White #FFFBFD, Minimal 5-Step Flow) */}
      <section className="vvh-sec-soft py-5" id="how-it-works">
        <div className="container py-lg-4">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: '640px' }}>
            <span className="vvh-kicker mb-2">Planning Journey</span>
            <h2 className="display-6 mb-2">How Wedora Works</h2>
            <p className="small mb-0" style={{ color: '#817A83' }}>
              Five structured steps from discovering your dream mandap to confirming every celebration vendor.
            </p>
          </div>

          <div className="row row-cols-1 row-cols-md-3 row-cols-lg-5 g-3">
            {howItWorksSteps.map((step) => (
              <div className="col" key={step.num}>
                <div
                  className="h-100 p-4 rounded-3 border bg-white d-flex flex-column"
                  style={{ borderColor: '#EFE8ED' }}
                >
                  <span
                    className="mb-3 d-inline-block"
                    style={{
                      fontFamily: "'Cormorant Garamond', Georgia, serif",
                      fontSize: '1.85rem',
                      color: '#BD7894',
                      lineHeight: 1,
                    }}
                  >
                    {step.num}
                  </span>
                  <h3 className="h5 mb-2">{step.title}</h3>
                  <p className="small mb-0" style={{ color: '#817A83', lineHeight: 1.55 }}>{step.copy}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION F — INDIAN WEDDING INSPIRATION (Soft Sky Blue #E6F2F8, Asymmetric 6-Chapter Gallery) */}
      <section className="vvh-sec-sky py-5" id="inspiration">
        <div className="container py-lg-4">
          <div className="d-flex justify-content-between align-items-end flex-wrap gap-3 mb-4">
            <div>
              <span className="vvh-kicker vvh-kicker--sky mb-1">Editorial Lookbook</span>
              <h2 className="display-6 mb-0">Indian Wedding Inspiration</h2>
            </div>
            <p className="small mb-0" style={{ color: '#343039', maxWidth: '400px' }}>
              Authentic moments from Engagement &amp; Mehndi afternoons to sacred Wedding pheras and Reception evenings.
            </p>
          </div>

          <div className="row g-3">
            {ceremonyGallery.map((item) => (
              <div className={item.colClass} key={item.chapter}>
                <article className="vvh-editorial-service" style={{ height: item.height }}>
                  <img src={item.image} alt={`${item.chapter} Indian wedding celebration`} />
                  <div className="vvh-editorial-overlay">
                    <span className="small text-uppercase mb-1" style={{ letterSpacing: '0.14em', color: '#F8E9EF', fontSize: '0.7rem' }}>
                      {item.caption}
                    </span>
                    <h3>{item.chapter}</h3>
                  </div>
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION G — FINAL CTA (Pastel Blush Pink #F8E9EF) */}
      <section className="vvh-sec-white py-5">
        <div className="container py-lg-3">
          <OrnamentalDivider />
          <div
            className="rounded-4 p-4 p-md-5 mt-4 position-relative overflow-hidden"
            style={{ backgroundColor: '#FFF3F6', border: '1px solid #FFCED8' }}
          >
            <MandalaFiligree size={210} className="vv-hero-mandala d-none d-md-block" />
            <div className="row align-items-center g-4 position-relative">
              <div className="col-lg-8">
                <span className="vvh-kicker mb-2">Begin With Confidence</span>
                <h2 className="display-6 mb-2">
                  Ready to Plan Every Ceremony Beautifully?
                </h2>
                <p className="mb-0" style={{ color: '#343039', maxWidth: '580px' }}>
                  Create your couple workspace to shortlist venues, coordinate food tastings, compare formal quotations, and track every celebration date.
                </p>
              </div>
              <div className="col-lg-4 d-flex justify-content-lg-end gap-2 flex-wrap">
                <Link className="vvh-btn-primary px-4" to={planningTarget}>
                  Start Planning
                </Link>
                <Link className="vvh-btn-secondary px-4" to="/venues">
                  Explore Venues
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </UserPublicShell>
  );
}
