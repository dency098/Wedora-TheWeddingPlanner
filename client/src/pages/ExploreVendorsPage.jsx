import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import UserPublicShell from '../components/user/UserPublicShell';
import VendorPortfolioCard from '../components/user/VendorPortfolioCard';
import WedoraPageBanner from '../components/user/WedoraPageBanner';
import { fetchRealVendorDirectory } from '../utils/vendorDirectory';

export default function ExploreVendorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all');
  const [selectedLocation, setSelectedLocation] = useState(searchParams.get('location') || '');

  useEffect(() => {
    let active = true;
    fetchRealVendorDirectory()
      .then((data) => {
        if (active) setVendors(data);
      })
      .catch((apiError) => {
        if (active) setError(apiError.response?.data?.message || 'Unable to load wedding vendors right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const availableCategories = useMemo(() => {
    const map = new Map();
    vendors.forEach((v) => {
      v.categories.forEach((cat, idx) => {
        const key = v.categoryKeys[idx] || cat.toLowerCase();
        if (!map.has(key)) map.set(key, cat);
      });
    });
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [vendors]);

  const availableLocations = useMemo(() => {
    const set = new Set();
    vendors.forEach((v) => {
      if (v.location) set.add(v.location);
      v.cities.forEach((c) => {
        if (c) set.add(c);
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [vendors]);

  const filteredVendors = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return vendors.filter((v) => {
      const matchesCategory =
        selectedCategory === 'all' || v.categoryKeys.includes(selectedCategory);

      const matchesLocation =
        !selectedLocation ||
        v.location.toLowerCase() === selectedLocation.toLowerCase() ||
        v.cities.some((c) => c.toLowerCase() === selectedLocation.toLowerCase());

      if (!matchesCategory || !matchesLocation) return false;
      if (!query) return true;

      const haystack = [
        v.businessName,
        v.location,
        v.description,
        ...v.categories,
        ...v.cities,
        ...v.venues.map((x) => `${x.venueName} ${x.venueType}`),
        ...v.caterings.map((x) => `${x.companyName} ${(x.cuisines || []).join(' ')}`),
        ...v.decorators.map((x) => `${x.businessName} ${(x.decorationStyles || []).join(' ')}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [vendors, selectedCategory, selectedLocation, searchQuery]);

  const syncParams = (nextCategory, nextLocation, nextQuery) => {
    const params = {};
    if (nextCategory && nextCategory !== 'all') params.category = nextCategory;
    if (nextLocation) params.location = nextLocation;
    if (nextQuery.trim()) params.q = nextQuery.trim();
    setSearchParams(params, { replace: true });
  };

  const handleCategoryChange = (key) => {
    setSelectedCategory(key);
    syncParams(key, selectedLocation, searchQuery);
  };

  const handleLocationChange = (value) => {
    setSelectedLocation(value);
    syncParams(selectedCategory, value, searchQuery);
  };

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    syncParams(selectedCategory, selectedLocation, value);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedLocation('');
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters = Boolean(searchQuery.trim() || selectedCategory !== 'all' || selectedLocation);

  return (
    <UserPublicShell>
      <WedoraPageBanner
        theme="photography"
        tone="duo"
        image="/images/indian-ceremony-decor.jpg"
        imageAlt="Wedding venue and floral decoration"
        kicker="Curated Wedding Professionals"
        title="Explore Verified Wedding Vendors"
        subtitle="Discover approved venues, culinary kitchens, and decor studios on Wedora. Browse real wedding portfolios, verified ratings, and service pricing before sending an enquiry."
        badges={
          <>
            <span className="wd-pill wd-pill--pink">Approved Partners Only</span>
            <span className="wd-pill wd-pill--blue">Real Event Portfolios</span>
            <span className="wd-pill wd-pill--peach">Transparent Starting Rates</span>
            <span className="wd-pill wd-pill--yellow">Direct Enquiries</span>
          </>
        }
      />

      <section className="container py-2 pb-5">
        <div className="vv-card p-3 p-md-4 mb-4">
          <div className="row g-3 align-items-end">
            <div className="col-12 col-lg-5">
              <label className="form-label small fw-semibold mb-1" htmlFor="vendor-search-input">
                Search by vendor name, service, or city
              </label>
              <input
                id="vendor-search-input"
                type="search"
                className="form-control"
                placeholder="e.g. Royal Palace, floral decor, Surat…"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>

            <div className="col-12 col-sm-6 col-lg-4">
              <label className="form-label small fw-semibold mb-1" htmlFor="vendor-location-select">
                Filter by location
              </label>
              <select
                id="vendor-location-select"
                className="form-select"
                value={selectedLocation}
                onChange={(e) => handleLocationChange(e.target.value)}
              >
                <option value="">All Locations</option>
                {availableLocations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-12 col-sm-6 col-lg-3 d-flex justify-content-lg-end gap-2">
              {hasActiveFilters && (
                <button type="button" className="vvh-btn-secondary w-100" onClick={clearFilters}>
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {availableCategories.length > 0 && (
            <div className="d-flex flex-wrap gap-2 mt-3 pt-3 border-top" style={{ borderColor: '#EFE8ED' }} role="tablist" aria-label="Filter vendors by category">
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === 'all'}
                className={`vvh-tab-btn ${selectedCategory === 'all' ? 'active' : ''}`}
                onClick={() => handleCategoryChange('all')}
              >
                All Categories ({vendors.length})
              </button>
              {availableCategories.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === cat.key}
                  className={`vvh-tab-btn ${selectedCategory === cat.key ? 'active' : ''}`}
                  onClick={() => handleCategoryChange(cat.key)}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
          <p className="small mb-0" style={{ color: '#6C656E' }}>
            {loading
              ? 'Loading verified vendors…'
              : `Showing ${filteredVendors.length} ${filteredVendors.length === 1 ? 'verified vendor' : 'verified vendors'}`}
          </p>
          <div className="d-flex gap-2">
            <Link to="/venues" className="small fw-semibold text-decoration-none" style={{ color: '#493449' }}>
              Venues Marketplace →
            </Link>
          </div>
        </div>

        {loading && (
          <div className="vvh-card p-5 text-center" style={{ color: '#6C656E' }}>
            Loading approved vendor profiles and portfolios…
          </div>
        )}

        {!loading && error && (
          <div className="alert alert-danger small" role="alert">
            {error}
          </div>
        )}

        {!loading && !error && filteredVendors.length === 0 && (
          <div className="vvh-card p-5 text-center">
            <h2 className="h4 mb-2">No matching vendors found</h2>
            <p className="small mb-3" style={{ color: '#6C656E' }}>
              {hasActiveFilters
                ? 'Try clearing your search or choosing another category or location.'
                : 'Approved wedding vendors will appear here once published.'}
            </p>
            {hasActiveFilters && (
              <button type="button" className="vvh-btn-primary vvh-btn-sm" onClick={clearFilters}>
                Show All Vendors
              </button>
            )}
          </div>
        )}

        {!loading && !error && filteredVendors.length > 0 && (
          <div className="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
            {filteredVendors.map((vendor) => (
              <div className="col" key={vendor.id}>
                <VendorPortfolioCard vendor={vendor} />
              </div>
            ))}
          </div>
        )}
      </section>
    </UserPublicShell>
  );
}
