import { searchVenues } from '../services/venueService';
import { getPublicCatering } from '../services/cateringService';
import { getPublicDecorators } from '../services/decoratorService';
import { getPublicVendorProfile, getVendorReviews } from '../services/vendorService';
import { getVendorPortfolio } from '../services/portfolioService';

const dedupeUrls = (urls) => {
  const seen = new Set();
  const result = [];
  for (const url of urls) {
    if (typeof url === 'string' && url.trim() && !seen.has(url.trim())) {
      seen.add(url.trim());
      result.push(url.trim());
    }
  }
  return result;
};

/**
 * Aggregates approved vendor profiles, service categories, real portfolio
 * imagery, pricing, and verified reviews from existing backend endpoints.
 */
export async function fetchRealVendorDirectory() {
  const [venuesRes, cateringsRes, decoratorsRes] = await Promise.all([
    searchVenues().catch(() => []),
    getPublicCatering().catch(() => []),
    getPublicDecorators().catch(() => []),
  ]);

  const venues = Array.isArray(venuesRes) ? venuesRes : [];
  const caterings = Array.isArray(cateringsRes) ? cateringsRes : [];
  const decorators = Array.isArray(decoratorsRes) ? decoratorsRes : [];

  const vendorMap = new Map();

  const ensureEntry = (key, initial) => {
    if (!vendorMap.has(key)) {
      vendorMap.set(key, {
        key,
        vendorId: initial.vendorId || null,
        businessName: initial.businessName || 'Wedding Partner',
        categories: [],
        categoryKeys: [],
        locations: [],
        descriptions: [],
        listingImages: [],
        venues: [],
        caterings: [],
        decorators: [],
        startingPrices: [],
        yearsOfExperience: null,
        fallbackProfileRoute: initial.fallbackProfileRoute || null,
      });
    }
    return vendorMap.get(key);
  };

  const addCategory = (entry, label, key) => {
    if (!entry.categories.includes(label)) entry.categories.push(label);
    if (!entry.categoryKeys.includes(key)) entry.categoryKeys.push(key);
  };

  const addLocation = (entry, value) => {
    const clean = typeof value === 'string' ? value.trim() : '';
    if (clean && !entry.locations.includes(clean)) {
      entry.locations.push(clean);
    }
  };

  venues.forEach((v) => {
    const vId = v.vendor?._id || (typeof v.vendor === 'string' ? v.vendor : null);
    const key = vId || `venue-${v._id}`;
    const entry = ensureEntry(key, {
      vendorId: vId,
      businessName: v.vendor?.businessName || v.vendor?.name || v.venueName,
      fallbackProfileRoute: `/venues/${v._id}`,
    });
    addCategory(entry, 'Venue', 'venues');
    addLocation(entry, [v.city, v.state].filter(Boolean).join(', '));
    if (v.city) addLocation(entry, v.city);
    if (v.description) entry.descriptions.push(v.description);
    entry.venues.push(v);
    if (v.coverImage) entry.listingImages.push(v.coverImage);
    if (Array.isArray(v.gallery)) entry.listingImages.push(...v.gallery);
    if (Number.isFinite(Number(v.startingPrice))) {
      entry.startingPrices.push({
        amount: Number(v.startingPrice),
        label: v.priceType || 'Per Event',
      });
    }
  });

  caterings.forEach((c) => {
    const vId = c.vendor?._id || (typeof c.vendor === 'string' ? c.vendor : null);
    const key = vId || `catering-${c._id}`;
    const entry = ensureEntry(key, {
      vendorId: vId,
      businessName: c.vendor?.businessName || c.companyName || c.vendor?.name,
      fallbackProfileRoute: '/catering',
    });
    addCategory(entry, 'Catering', 'catering');
    if (c.city) addLocation(entry, c.city);
    if (c.description) entry.descriptions.push(c.description);
    entry.caterings.push(c);
    if (c.coverImage) entry.listingImages.push(c.coverImage);
    if (Array.isArray(c.gallery)) entry.listingImages.push(...c.gallery);
    if (entry.yearsOfExperience === null && c.yearsOfExperience != null) {
      entry.yearsOfExperience = c.yearsOfExperience;
    }
    if (Number.isFinite(Number(c.pricePerPlate))) {
      entry.startingPrices.push({
        amount: Number(c.pricePerPlate),
        label: 'per plate',
      });
    }
  });

  decorators.forEach((d) => {
    const vId = d.vendor?._id || (typeof d.vendor === 'string' ? d.vendor : null);
    const key = vId || `decorator-${d._id}`;
    const entry = ensureEntry(key, {
      vendorId: vId,
      businessName: d.vendor?.businessName || d.businessName || d.vendor?.name,
      fallbackProfileRoute: `/decorators/${d._id}`,
    });
    addCategory(entry, 'Decoration', 'decoration');
    if (d.city) addLocation(entry, d.city);
    if (d.description) entry.descriptions.push(d.description);
    entry.decorators.push(d);
    if (d.coverImage) entry.listingImages.push(d.coverImage);
    if (Array.isArray(d.gallery)) entry.listingImages.push(...d.gallery);
    if (entry.yearsOfExperience === null && d.yearsOfExperience != null) {
      entry.yearsOfExperience = d.yearsOfExperience;
    }
    if (Number.isFinite(Number(d.startingPrice))) {
      entry.startingPrices.push({
        amount: Number(d.startingPrice),
        label: d.pricingType || 'onwards',
      });
    }
  });

  const entries = Array.from(vendorMap.values());
  const uniqueVendorIds = [...new Set(entries.map((e) => e.vendorId).filter(Boolean))];

  const [profiles, portfolios, reviewsList] = await Promise.all([
    Promise.all(uniqueVendorIds.map((id) => getPublicVendorProfile(id).catch(() => null))),
    Promise.all(uniqueVendorIds.map((id) => getVendorPortfolio(id).catch(() => []))),
    Promise.all(uniqueVendorIds.map((id) => getVendorReviews(id).catch(() => []))),
  ]);

  const profileMap = new Map();
  const portfolioMap = new Map();
  const reviewsMap = new Map();

  uniqueVendorIds.forEach((id, index) => {
    if (profiles[index]) profileMap.set(id, profiles[index]);
    portfolioMap.set(id, Array.isArray(portfolios[index]) ? portfolios[index] : []);
    reviewsMap.set(id, Array.isArray(reviewsList[index]) ? reviewsList[index] : []);
  });

  return entries.map((entry) => {
    const profile = entry.vendorId ? profileMap.get(entry.vendorId) : null;
    const portfolioItems = entry.vendorId ? portfolioMap.get(entry.vendorId) || [] : [];
    const reviews = entry.vendorId ? reviewsMap.get(entry.vendorId) || [] : [];

    const portfolioItemImages = portfolioItems.flatMap((item) =>
      Array.isArray(item.images) ? item.images : []
    );
    const portfolioImages = dedupeUrls([...portfolioItemImages, ...entry.listingImages]);

    const reviewCount = reviews.length;
    const averageRating =
      reviewCount > 0
        ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(1))
        : null;

    const lowestPrice =
      entry.startingPrices.length > 0
        ? [...entry.startingPrices].sort((a, b) => a.amount - b.amount)[0]
        : null;

    const primaryLocation = profile?.businessLocation || entry.locations[0] || '';
    const description = profile?.businessDescription || entry.descriptions[0] || '';

    return {
      id: entry.vendorId || entry.key,
      vendorId: entry.vendorId,
      businessName: profile?.businessName || entry.businessName,
      profileImage: profile?.profileImage || '',
      categories: entry.categories,
      categoryKeys: entry.categoryKeys,
      primaryCategory: entry.categories[0] || 'Wedding Partner',
      location: primaryLocation,
      cities: entry.locations,
      description,
      yearsOfExperience: profile?.yearsOfExperience ?? entry.yearsOfExperience ?? null,
      coverImage: portfolioImages[0] || '',
      portfolioImages,
      portfolioItems,
      venues: entry.venues,
      caterings: entry.caterings,
      decorators: entry.decorators,
      serviceCount: entry.venues.length + entry.caterings.length + entry.decorators.length,
      startingPrice: lowestPrice?.amount ?? null,
      priceLabel: lowestPrice?.label || '',
      averageRating,
      reviewCount,
      profileRoute: entry.vendorId ? `/vendors/${entry.vendorId}` : entry.fallbackProfileRoute,
    };
  });
}
