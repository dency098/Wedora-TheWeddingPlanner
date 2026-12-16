import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import VenueFields from '../components/VenueFields';
import CateringFields from '../components/CateringFields';
import DecoratorFields from '../components/DecoratorFields';
import VenueImage from '../components/VenueImage';
import CateringImage from '../components/CateringImage';
import FeatherIcon from '../components/adminkit/FeatherIcon';
import AdminStatusBadge from '../components/admin/AdminStatusBadge';
import {
  AdminEmptyState,
  AdminFeedbackBanner,
  AdminLoadingState,
  AdminModal,
} from '../components/admin/AdminPageStates';
import {
  formatDate,
  formatINR,
  formatList,
  formatText,
} from '../components/admin/adminFormatters';
import {
  createVenue,
  deleteVenue,
  getVendorVenue,
  getVendorVenues,
  setVenueActive,
  updateBlockedDates,
  updateVenue,
} from '../services/venueService';
import {
  createCatering,
  deleteCatering,
  getVendorCatering,
  setCateringActive,
  updateCatering,
} from '../services/cateringService';
import {
  createDecorator,
  deleteDecorator,
  getVendorDecorator,
  getVendorDecorators,
  setDecoratorActive,
  updateDecorator,
} from '../services/decoratorService';
import { uploadVenueImages, validateVenueImages } from '../services/venueImageService';

const emptyVenueForm = {
  venueName: '',
  venueType: '',
  tagline: '',
  establishmentYear: '',
  description: '',
  contactPhone: '',
  whatsappNumber: '',
  primaryContactName: '',
  contactEmail: '',
  address: '',
  city: '',
  state: 'Gujarat',
  area: '',
  landmark: '',
  location: '',
  pincode: '',
  googleMapsLink: '',
  minimumGuests: '100',
  maximumGuests: '1000',
  floatingCapacity: '1500',
  diningSeatingCapacity: '500',
  seatingCapacity: '500',
  availableSpaces: ['Indoor AC Hall', 'Outdoor Lawn'],
  parking: { carCapacity: 100, bikeCapacity: 200, valetService: 'Available' },
  parkingCapacity: '100',
  numberOfRooms: '2',
  complimentaryRooms: { bridalAcRooms: 1, guestRooms: 2 },
  startingPrice: '300000',
  baseRentalAmount: '300000',
  priceType: 'Per Day / Per Event',
  gstApplicable: { applicable: true, percentage: 18 },
  advancePaymentPercentage: '30%',
  additionalChargeName: '',
  additionalChargeAmount: '',
  baseRentalFee: '300000',
  cateringPolicy: 'In-House Only',
  decorationPolicy: 'Panel Decorators Only',
  djPolicy: { policy: 'Permitted up to specific time', timingLimit: '10:00 PM' },
  alcoholPolicy: '',
  eventTypes: ['Wedding', 'Reception', 'Engagement', 'Sangeet / Mehendi'],
  facilities: ['AC', 'Parking', 'Rooms', 'Power Backup', 'Changing Room'],
  generalAmenities: { powerBackup247: true, centralAc: true, changingRoomsWithLockers: true, wheelchairAccessible: true, securityCctv: true },
  coverImage: '',
  gallery: [],
  venueVideo: '',
  legalProof: '',
  cancellationPolicy: '100% refund if cancelled 60+ days before event. 50% refund between 30-60 days. Non-refundable within 30 days of event date.',
  advancePayment: '0',
  eventDuration: '8',
  termsAndConditions: 'Crackers permitted only outside the gate. Setup allowed from 6:00 AM on event day.',
  blockedDates: [],
  spaces: [],
  amenities: { changingRooms: 2, generatorBackup: true, valetParking: 1, acRooms: 1, wheelchairAccessible: true },
};

const demoVenueForm = {
  venueName: 'Royal Palace Lawns & Banquet',
  venueType: 'Banquet Hall',
  tagline: 'A luxurious destination for unforgettable royal weddings.',
  establishmentYear: '2015',
  description:
    'A premium wedding venue offering an elegant indoor AC banquet hall, beautiful outdoor lawn, spacious dining facilities and comfortable guest accommodation. (Demo showcase listing)',
  contactPhone: '+91 9876543210',
  whatsappNumber: '+91 9876543210',
  primaryContactName: 'Rajesh Patel',
  contactEmail: 'royalpalace.demo@example.com',
  address: 'Plot 42, Dumas Road, Near Piplod Junction',
  city: 'Surat',
  state: 'Gujarat',
  area: 'Piplod',
  landmark: 'Near Piplod Junction',
  location: 'Piplod, Surat, Gujarat',
  pincode: '395007',
  googleMapsLink: '',
  minimumGuests: '100',
  maximumGuests: '2000',
  floatingCapacity: '2000',
  diningSeatingCapacity: '600',
  seatingCapacity: '600',
  availableSpaces: ['Indoor AC Hall', 'Outdoor Lawn'],
  parking: { carCapacity: 150, bikeCapacity: 200, valetService: 'Available' },
  parkingCapacity: '150',
  numberOfRooms: '5',
  complimentaryRooms: { bridalAcRooms: 2, guestRooms: 5 },
  startingPrice: '300000',
  baseRentalAmount: '300000',
  priceType: 'Per Day / Per Event',
  gstApplicable: { applicable: true, percentage: 18 },
  advancePaymentPercentage: '30%',
  additionalChargeName: 'Extra Decoration Setup',
  additionalChargeAmount: '15000',
  baseRentalFee: '300000',
  cateringPolicy: 'In-House Only',
  decorationPolicy: 'Panel Decorators Only',
  djPolicy: { policy: 'Permitted up to specific time', timingLimit: '10:00 PM' },
  alcoholPolicy: '',
  eventTypes: ['Wedding', 'Reception', 'Engagement', 'Sangeet', 'Mehendi'],
  facilities: [
    'AC',
    'Parking',
    'Rooms',
    'Catering',
    'Decoration Allowed',
    'DJ Allowed',
    'Bridal Room',
    'Power Backup',
    'Valet Parking',
    'Changing Room',
    'Indoor Space',
    'Outdoor Space',
  ],
  generalAmenities: {
    powerBackup247: true,
    centralAc: true,
    changingRoomsWithLockers: true,
    wheelchairAccessible: true,
    securityCctv: true,
  },
  coverImage: '/uploads/demo/venues/venue-1-cover.jpg',
  gallery: [
    '/uploads/demo/venues/venue-6-cover.jpg',
    '/uploads/demo/venues/venue-gallery-entrance.jpg',
    '/uploads/demo/venues/venue-8-cover.jpg',
    '/uploads/demo/decorators/decorator-gallery-tables.jpg',
  ],
  venueVideo: '',
  legalProof: '',
  cancellationPolicy:
    '100% refund if cancelled 60 or more days before event; 50% refund between 30 and 60 days; non-refundable within 30 days of the event date.',
  advancePayment: '90000',
  eventDuration: '8',
  termsAndConditions:
    'Decoration and catering setup permitted from 6:00 AM on the event day. DJ permitted up to 10:00 PM per local guidelines. (Demo Listing)',
  blockedDates: [],
  spaces: [],
  amenities: { changingRooms: 2, generatorBackup: true, valetParking: 150, acRooms: 5, wheelchairAccessible: true },
};

const emptyCateringForm = {
  companyName: '',
  contactPerson: '',
  contactPhone: '',
  contactEmail: '',
  city: 'Surat',
  area: '',
  address: '',
  kitchenAddress: '',
  description: '',
  minCapacity: '',
  maxCapacity: '',
  capacityPerDay: '',
  destinationCatering: false,
  dietaryType: 'Veg',
  pricePerPlate: '',
  extraTravelCharge: '0',
  customQuoteAvailable: true,
  termsAndConditions: '',
  cancellationPolicy: '50% refund if cancelled 15+ days before event. Non-refundable within 7 days.',
  advancePayment: '30% advance on booking confirmation, balance 7 days prior to event date.',
  cutleryPolicy: 'Complete bone china/melamine crockery and premium stainless steel cutlery with croc-bag service.',
  staffGuidelines: 'Uniformed catering staff, food warmers, gloves & hygiene protocols strictly enforced.',
  serviceConditions: 'Live food counters setup 3 hours prior to guest arrival. Post-event cleanup included.',
  policiesChecklist: {
    advancePaymentTerms: false,
    cancellationPolicyAgreed: false,
    cutleryTermsAgreed: false,
    staffGuidelinesAgreed: false,
    serviceConditionsAgreed: false,
  },
  cateringTypes: [],
  cuisines: [],
  foodPreferences: [],
  mealTypes: [],
  eventTypes: [],
  liveCounters: [],
  serviceInclusions: [],
  additionalServices: [],
  staffingOptions: [],
  packages: [],
  menuItems: [],
  coverImage: '',
  gallery: [],
  menuPdf: '',
  pdfMenus: [],
  operationalLocations: '',
  yearsOfExperience: '',
  fssaiLicense: '',
  fssaiValidityDate: '',
  awards: '',
};

const demoCateringForm = {
  companyName: 'Royal Feast Wedding Caterers',
  contactPerson: 'Amit Shah',
  contactPhone: '+91 9876543211',
  contactEmail: 'royalfeast.demo@example.com',
  city: 'Surat',
  area: 'Adajan',
  address: '104, Royal Culinary Hub, Adajan Main Road, Surat, Gujarat – 395009',
  kitchenAddress: '104, Royal Culinary Hub, Adajan Main Road, Surat, Gujarat – 395009',
  description:
    'Professional wedding catering service offering Gujarati, Punjabi and multi-cuisine vegetarian food with experienced chefs and trained service staff. (Demo showcase listing)',
  minCapacity: '100',
  maxCapacity: '2000',
  capacityPerDay: '4000',
  destinationCatering: true,
  dietaryType: 'Veg',
  pricePerPlate: '850',
  extraTravelCharge: '5000',
  customQuoteAvailable: true,
  termsAndConditions:
    'Filtered mineral water, hygienic stainless steel cookware, and continuous buffet replenishment included. (Demo Listing)',
  cancellationPolicy:
    '50% refund if cancelled 15 or more days before the event; non-refundable within 7 days.',
  advancePayment: '30% on confirmation.',
  cutleryPolicy: 'Premium crockery and stainless-steel cutlery included.',
  staffGuidelines: 'Uniformed staff, gloves, chef caps and hygiene protocols.',
  serviceConditions: 'Setup 3 hours before guest arrival and post-event cleanup included.',
  policiesChecklist: {
    advancePaymentTerms: true,
    cancellationPolicyAgreed: true,
    cutleryTermsAgreed: true,
    staffGuidelinesAgreed: true,
    serviceConditionsAgreed: true,
  },
  cateringTypes: ['Wedding Catering', 'Buffet Catering', 'Full Service Catering'],
  cuisines: ['Gujarati', 'Punjabi', 'South Indian', 'Chinese', 'Rajasthani'],
  foodPreferences: ['Vegetarian', 'Jain'],
  mealTypes: ['Breakfast', 'Lunch', 'Dinner', 'Snacks'],
  eventTypes: ['Wedding', 'Reception', 'Engagement', 'Sangeet', 'Mehendi'],
  liveCounters: ['Chaat Counter', 'Dosa Counter', 'Pasta Counter', 'Jalebi Counter', 'Mocktail Bar'],
  serviceInclusions: [
    'Serving Staff',
    'Crockery',
    'Cutlery',
    'Buffet Setup',
    'Food Counter Setup',
    'Kitchen Setup',
    'Cleaning & Waste Disposal',
  ],
  additionalServices: ['Ice Cream Counter', 'Traditional Thali Service'],
  staffingOptions: ['Uniformed Servers', 'Catering Boys', 'Food Warmers', 'Waste Management & Cleaning'],
  packages: [
    {
      packageName: 'Royal Gujarati Wedding Package',
      description:
        'Welcome Drinks, Starters, Gujarati Main Course, Punjabi Dishes, Rice, Rotis, Sweets and Desserts.',
      pricePerPlate: 850,
      includedItems: [
        'Welcome Drinks',
        'Starters',
        'Gujarati Main Course',
        'Punjabi Dishes',
        'Rice',
        'Rotis',
        'Sweets and Desserts',
      ],
    },
  ],
  menuItems: [
    { name: 'Royal Gujarati Wedding Thali', category: 'Main Course', description: 'Undhiyu, Khaman, Patra, Dal-Kadhi, Phulka & Puran Poli', isVeg: true, isJain: true, price: 850 },
    { name: 'Punjabi Paneer Lababdar & Dal Makhani', category: 'Main Course', description: 'Rich tomato-cashew cottage cheese & overnight slow-cooked dal', isVeg: true, isJain: true, price: 320 },
    { name: 'Wedding Starters & Chaat', category: 'Starters', description: 'Hara Bhara Kabab, Paneer Tikka & Live Chaat Counters', isVeg: true, isJain: true, price: 220 },
    { name: 'Sweets, Hot Jalebi & Ice Cream', category: 'Desserts', description: 'Kesar Basundi, Gulab Jamun & Dessert Bar', isVeg: true, isJain: true, price: 180 },
    { name: 'Welcome Drinks & Masala Chaas', category: 'Beverages', description: 'Rose mocktails and spiced buttermilk', isVeg: true, isJain: true, price: 110 },
  ],
  coverImage: '/uploads/demo/catering/catering-1-cover.jpg',
  gallery: [
    '/uploads/demo/catering/catering-2-cover.jpg',
    '/uploads/demo/catering/catering-5-cover.jpg',
    '/uploads/demo/catering/catering-7-cover.jpg',
    '/uploads/demo/catering/catering-8-cover.jpg',
  ],
  menuPdf: '',
  pdfMenus: [],
  operationalLocations: 'Surat, Adajan, Vesu, Navsari, Bharuch',
  yearsOfExperience: '10',
  fssaiLicense: 'DEMO-FSSAI-SAMPLE-001',
  fssaiValidityDate: '2028-12-31',
  awards: 'Demo Recognition – Best Wedding Catering Concept',
};

const emptyDecoratorForm = {
  businessName: '',
  description: '',
  contactNumber: '',
  email: '',
  city: '',
  area: '',
  yearsOfExperience: '0',
  decorationServices: [],
  decorationStyles: [],
  decorRequirements: { mandapAvailable: false, stageAvailable: false, floralDecoration: false, lighting: false, entrance: false, tablesChairs: false, ceilingDecoration: false, backdrop: false, welcomeArea: false },
  eventTypes: [],
  venueTypes: [],
  startingPrice: '',
  pricingType: 'Custom Quote',
  minBudget: '',
  maxBudget: '',
  customQuoteAvailable: true,
  packages: [],
  addOns: [],
  minGuests: '50',
  maxGuests: '1000',
  serviceAreas: [],
  availableForBooking: true,
  coverImage: '',
  gallery: [],
  cancellationPolicy: '',
  advancePayment: '',
  termsAndConditions: '',
  serviceAreasText: '',
  pdfBrochures: [],
};

const demoDecoratorForm = {
  businessName: 'Dream Wedding Decorations',
  description:
    'Professional wedding decoration team specializing in elegant mandap designs, floral arrangements, stage decoration, entrance arches and lighting. (Demo showcase listing)',
  contactNumber: '+91 9876543212',
  email: 'dreamdecor.demo@example.com',
  city: 'Surat',
  area: 'Vesu',
  yearsOfExperience: '8',
  decorationServices: [
    'Mandap',
    'Stage',
    'Floral Design',
    'Entrance Gate',
    'Lighting',
    'Table Centerpieces',
    'Backdrop',
  ],
  decorationStyles: ['Royal / Vintage', 'Traditional', 'Modern', 'Floral', 'Minimalist'],
  decorRequirements: {
    mandapAvailable: true,
    stageAvailable: true,
    floralDecoration: true,
    lighting: true,
    entrance: true,
    tablesChairs: true,
    ceilingDecoration: true,
    backdrop: true,
    welcomeArea: true,
  },
  eventTypes: ['Wedding', 'Reception', 'Engagement', 'Sangeet', 'Haldi'],
  venueTypes: ['Banquet Hall', 'Party Plot', 'Resort', 'Heritage Venue'],
  startingPrice: '75000',
  pricingType: 'Custom Quote',
  minBudget: '75000',
  maxBudget: '500000',
  customQuoteAvailable: true,
  packages: [
    {
      packageName: 'Royal Wedding Decoration Package',
      price: 150000,
      description: 'Mandap Setup, Stage Backdrop, Floral Decoration, Entrance Arch, Lighting and Table Decoration',
      includes: [
        'Mandap Setup',
        'Stage Backdrop',
        'Floral Decoration',
        'Entrance Arch',
        'Lighting',
        'Table Decoration',
      ],
    },
  ],
  addOns: ['Premium Flowers', 'LED Lighting', 'Welcome Area Setup'],
  minGuests: '50',
  maxGuests: '1500',
  serviceAreas: ['Surat', 'Navsari', 'Bharuch', 'Ahmedabad'],
  availableForBooking: true,
  coverImage: '/uploads/demo/decorators/decorator-1-cover.jpg',
  gallery: [
    '/uploads/demo/decorators/decorator-7-cover.jpg',
    '/uploads/demo/decorators/decorator-2-cover.jpg',
    '/uploads/demo/decorators/decorator-3-cover.jpg',
    '/uploads/demo/decorators/decorator-gallery-tables.jpg',
  ],
  cancellationPolicy: 'Refund according to cancellation timing and confirmed agreement.',
  advancePayment: '30% advance on confirmation.',
  termsAndConditions:
    'Venue structural access and power backup required 8 hours prior to ceremony. All details are demonstration values.',
  serviceAreasText: 'Surat, Navsari, Bharuch, Ahmedabad',
  pdfBrochures: [],
};

const getError = (error) => error.response?.data?.message || error.message || 'Something went wrong. Please try again.';
const parseCommaSeparated = (value) =>
  (Array.isArray(value) ? value : String(value || '').split(','))
    .map((item) => item.trim())
    .filter(Boolean);

export default function VendorServicesPage() {
  const { serviceTypeParam, id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const requestedServiceType = new URLSearchParams(location.search).get('serviceType');
  const routeKey = `${location.pathname}${location.search}`;

  // Route paths matching
  const isAddRoute = location.pathname.includes('/add');
  const isEditRoute = location.pathname.includes('/edit');
  const showForm = isAddRoute || isEditRoute;
  const editing = isEditRoute && Boolean(id);

  // Determine initial serviceType from route URL if provided
  let initialType = ['venue', 'catering', 'decorator'].includes(requestedServiceType)
    ? requestedServiceType
    : 'venue';
  if (location.pathname.includes('/catering') || serviceTypeParam === 'catering') initialType = 'catering';
  else if (location.pathname.includes('/decorator') || serviceTypeParam === 'decorator') initialType = 'decorator';
  else if (location.pathname.includes('/venue') || serviceTypeParam === 'venue') initialType = 'venue';

  const [serviceSelection, setServiceSelection] = useState(() => ({
    routeKey,
    serviceType: initialType,
  }));
  const serviceType = serviceSelection.routeKey === routeKey
    ? serviceSelection.serviceType
    : initialType;
  const setServiceType = (nextServiceType) => setServiceSelection({
    routeKey,
    serviceType: nextServiceType,
  });
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [workingId, setWorkingId] = useState('');
  const [inspectingService, setInspectingService] = useState(null);
  const [deletingService, setDeletingService] = useState(null);
  const [availabilityVenue, setAvailabilityVenue] = useState(null);
  const [blockedEntries, setBlockedEntries] = useState([]);
  const [newBlockedDate, setNewBlockedDate] = useState('');
  const [newBlockedReason, setNewBlockedReason] = useState('');
  const [savingAvailability, setSavingAvailability] = useState(false);

  // Lists
  const [venues, setVenues] = useState([]);
  const [caterings, setCaterings] = useState([]);
  const [decorators, setDecorators] = useState([]);

  // Forms (prefilled with editable demo data in Add mode; loaded from DB in Edit mode)
  const [venueForm, setVenueForm] = useState(() => (editing ? emptyVenueForm : demoVenueForm));
  const [cateringForm, setCateringForm] = useState(() => (editing ? emptyCateringForm : demoCateringForm));
  const [decoratorForm, setDecoratorForm] = useState(() => (editing ? emptyDecoratorForm : demoDecoratorForm));

  // Image Upload state
  const [coverFile, setCoverFile] = useState(null);
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [coverPreview, setCoverPreview] = useState('');
  const [galleryPreviews, setGalleryPreviews] = useState([]);
  const [legalProofFile, setLegalProofFile] = useState(null);
  const [legalProofPreview, setLegalProofPreview] = useState('');
  const previewUrls = useRef([]);
  const activeCoverPreview = useRef('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    const urlsToRevoke = previewUrls.current;
    return () => {
      urlsToRevoke.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Load services or single edit service
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        if (editing) {
          if (serviceType === 'venue') {
            const venue = await getVendorVenue(id);
            if (!active) return;
            setVenueForm({
              ...emptyVenueForm,
              ...venue,
              tagline: venue.tagline || '',
              establishmentYear: venue.establishmentYear ? String(venue.establishmentYear) : '',
              pincode: venue.pincode || '',
              googleMapsLink: venue.googleMapsLink || '',
              primaryContactName: venue.primaryContactName || '',
              whatsappNumber: venue.whatsappNumber || '',
              floatingCapacity: venue.floatingCapacity ? String(venue.floatingCapacity) : '',
              diningSeatingCapacity: venue.diningSeatingCapacity ? String(venue.diningSeatingCapacity) : String(venue.seatingCapacity ?? ''),
              availableSpaces: Array.isArray(venue.availableSpaces)
                ? venue.availableSpaces
                : ['Indoor AC Hall', 'Outdoor Lawn'],
              parking: venue.parking || { carCapacity: Number(venue.parkingCapacity || 0), bikeCapacity: 0, valetService: 'Available' },
              complimentaryRooms: venue.complimentaryRooms || { bridalAcRooms: 1, guestRooms: Number(venue.numberOfRooms || 2) },
              baseRentalAmount: String(venue.baseRentalAmount || venue.startingPrice || ''),
              gstApplicable: venue.gstApplicable || { applicable: true, percentage: 18 },
              cateringPolicy: venue.cateringPolicy || 'In-House Only',
              decorationPolicy: venue.decorationPolicy || 'Panel Decorators Only',
              djPolicy: venue.djPolicy || { policy: 'Permitted up to specific time', timingLimit: '10:00 PM' },
              generalAmenities: venue.generalAmenities || { powerBackup247: true, centralAc: true, changingRoomsWithLockers: true, wheelchairAccessible: true, securityCctv: true },
              minimumGuests: String(venue.minimumGuests ?? ''),
              maximumGuests: String(venue.maximumGuests ?? ''),
              seatingCapacity: String(venue.seatingCapacity ?? ''),
              parkingCapacity: String(venue.parkingCapacity ?? '0'),
              numberOfRooms: String(venue.numberOfRooms ?? '0'),
              startingPrice: String(venue.startingPrice ?? ''),
              baseRentalFee: String(venue.baseRentalFee ?? '0'),
              advancePayment: String(venue.advancePayment ?? '0'),
              eventDuration: String(venue.eventDuration ?? '8'),
              facilities: venue.facilities || [],
              eventTypes: venue.eventTypes || [],
              gallery: venue.gallery || [],
              legalProof: venue.legalProof || '',
              spaces: venue.spaces || [],
              amenities: venue.amenities || { changingRooms: 0, generatorBackup: false, valetParking: 0, acRooms: 0, wheelchairAccessible: false },
              blockedDates: (venue.blockedDates || []).map((date) => new Date(date).toISOString().slice(0, 10)),
              additionalChargeName: venue.additionalCharges?.[0]?.name || '',
              additionalChargeAmount: venue.additionalCharges?.[0]?.amount !== undefined ? String(venue.additionalCharges[0].amount) : '',
            });
          } else if (serviceType === 'catering') {
            const caterList = await getVendorCatering();
            const cater = caterList.find((c) => c._id === id);
            if (!active) return;
            if (cater) {
              setCateringForm({
                ...emptyCateringForm,
                ...cater,
                minCapacity: String(cater.minCapacity ?? ''),
                maxCapacity: String(cater.maxCapacity ?? ''),
                capacityPerDay: cater.capacityPerDay ? String(cater.capacityPerDay) : '',
                pricePerPlate: String(cater.pricePerPlate ?? ''),
                staffingOptions: cater.staffingOptions || [],
                cuisines: Array.isArray(cater.cuisines) ? cater.cuisines : (cater.cuisines ? cater.cuisines.split(',').map(s=>s.trim()).filter(Boolean) : []),
                cateringTypes: cater.cateringTypes || [],
                foodPreferences: cater.foodPreferences || [],
                mealTypes: cater.mealTypes || [],
                eventTypes: cater.eventTypes || [],
                liveCounters: cater.liveCounters || [],
                serviceInclusions: cater.serviceInclusions || [],
                additionalServices: cater.additionalServices || [],
                packages: cater.packages || [],
                menuItems: cater.menuItems || [],
                pdfMenus: cater.pdfMenus || [],
                kitchenAddress: cater.kitchenAddress || '',
                cutleryPolicy: cater.cutleryPolicy || emptyCateringForm.cutleryPolicy,
                staffGuidelines: cater.staffGuidelines || emptyCateringForm.staffGuidelines,
                serviceConditions: cater.serviceConditions || emptyCateringForm.serviceConditions,
                policiesChecklist: cater.policiesChecklist || emptyCateringForm.policiesChecklist,
                operationalLocations: Array.isArray(cater.operationalLocations) ? cater.operationalLocations.join(', ') : (cater.operationalLocations || ''),
                yearsOfExperience: cater.yearsOfExperience ? String(cater.yearsOfExperience) : '',
                fssaiLicense: cater.fssaiLicense || '',
                fssaiValidityDate: cater.fssaiValidityDate ? new Date(cater.fssaiValidityDate).toISOString().slice(0, 10) : '',
                awards: Array.isArray(cater.awards) ? cater.awards.join(', ') : (cater.awards || ''),
              });
            }
          } else if (serviceType === 'decorator') {
            const dec = await getVendorDecorator(id);
            if (!active) return;
            setDecoratorForm({
              ...emptyDecoratorForm,
              ...dec,
              yearsOfExperience: String(dec.yearsOfExperience || 0),
              startingPrice: String(dec.startingPrice || ''),
              minBudget: dec.minBudget ? String(dec.minBudget) : '',
              maxBudget: dec.maxBudget ? String(dec.maxBudget) : '',
              minGuests: String(dec.minGuests || 50),
              maxGuests: String(dec.maxGuests || 1000),
              decorationServices: dec.decorationServices || [],
              decorationStyles: dec.decorationStyles || [],
              eventTypes: dec.eventTypes || [],
              venueTypes: dec.venueTypes || [],
              packages: dec.packages || [],
              addOns: dec.addOns || [],
              serviceAreas: dec.serviceAreas || [],
              serviceAreasText: (dec.serviceAreas || []).join(', '),
              pdfBrochures: dec.pdfBrochures || [],
              gallery: dec.gallery || [],
              decorRequirements: dec.decorRequirements || emptyDecoratorForm.decorRequirements,
            });
          }
        } else if (isAddRoute) {
          setVenueForm(demoVenueForm);
          setCateringForm(demoCateringForm);
          setDecoratorForm(demoDecoratorForm);
          setMessage('');
          setFieldErrors({});
          setCoverFile(null);
          setGalleryFiles([]);
          setCoverPreview('');
          setGalleryPreviews([]);
          setLegalProofFile(null);
          setLegalProofPreview('');
        } else {
          // List view — load all vendor services in parallel
          const [venueList, cateringList, decoratorList] = await Promise.all([
            getVendorVenues().catch(() => []),
            getVendorCatering().catch(() => []),
            getVendorDecorators().catch(() => []),
          ]);
          if (active) {
            setVenues(venueList);
            setCaterings(cateringList);
            setDecorators(decoratorList);
          }
        }
      } catch (apiError) {
        if (active) setError(getError(apiError));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [editing, isAddRoute, id, serviceType]);

  const refreshAllLists = async () => {
    const [venueList, cateringList, decoratorList] = await Promise.all([
      getVendorVenues().catch(() => []),
      getVendorCatering().catch(() => []),
      getVendorDecorators().catch(() => []),
    ]);
    setVenues(venueList);
    setCaterings(cateringList);
    setDecorators(decoratorList);
  };

  const handleServiceTypeChange = (newType) => {
    setServiceType(newType);
    setFieldErrors({});
    setError('');
  };

  // Image selection
  const selectCover = (event) => {
    const file = event.target.files?.[0] || null;
    try {
      if (file) validateVenueImages([file]);
      setCoverFile(file);
      if (activeCoverPreview.current) URL.revokeObjectURL(activeCoverPreview.current);
      const preview = file ? URL.createObjectURL(file) : '';
      activeCoverPreview.current = preview;
      if (preview) previewUrls.current.push(preview);
      setCoverPreview(preview);
      setError('');
    } catch (validationError) {
      setError(validationError.message);
      event.target.value = '';
    }
  };

  const selectGallery = (event) => {
    const files = [...(event.target.files || [])];
    try {
      validateVenueImages(files);
      setGalleryFiles((current) => [...current, ...files]);
      const previewsForFiles = files.map((file) => URL.createObjectURL(file));
      previewUrls.current.push(...previewsForFiles);
      setGalleryPreviews((current) => [...current, ...previewsForFiles]);
      setError('');
    } catch (validationError) {
      setError(validationError.message);
      event.target.value = '';
    }
  };

  const selectLegalProof = (event) => {
    const file = event.target.files?.[0] || null;
    setLegalProofFile(file);
    if (file) {
      const preview = URL.createObjectURL(file);
      previewUrls.current.push(preview);
      setLegalProofPreview(preview);
      setError('');
    }
  };

  // Form Submissions
  const handleVenueSubmit = async () => {
    if (Number(venueForm.maximumGuests) < Number(venueForm.minimumGuests)) {
      setFieldErrors({ maximumGuests: 'Maximum guests must be greater than or equal to minimum guests.' });
      return;
    }
    let coverImage = venueForm.coverImage;
    if (coverFile) [coverImage] = await uploadVenueImages([coverFile]);
    if (!coverImage && !editing) {
      setFieldErrors({ coverImage: 'Add a cover image or enter an image URL.' });
      return;
    }
    const uploadedGallery = galleryFiles.length ? await uploadVenueImages(galleryFiles) : [];
    let legalProof = venueForm.legalProof || '';
    if (legalProofFile) {
      [legalProof] = await uploadVenueImages([legalProofFile]);
    }

    const additionalCharges = venueForm.additionalChargeName
      ? [{ name: venueForm.additionalChargeName, amount: Number(venueForm.additionalChargeAmount || 0) }]
      : [];

    const baseRental = Number(venueForm.baseRentalAmount || venueForm.startingPrice || 0);
    const seating = Number(venueForm.diningSeatingCapacity || venueForm.seatingCapacity || 100);

    const payload = {
      venueName: venueForm.venueName.trim(),
      venueType: venueForm.venueType,
      tagline: venueForm.tagline ? venueForm.tagline.trim() : '',
      establishmentYear: venueForm.establishmentYear ? Number(venueForm.establishmentYear) : undefined,
      description: venueForm.description.trim(),
      primaryContactName: venueForm.primaryContactName ? venueForm.primaryContactName.trim() : '',
      contactPhone: venueForm.contactPhone ? venueForm.contactPhone.trim() : '',
      whatsappNumber: venueForm.whatsappNumber ? venueForm.whatsappNumber.trim() : '',
      contactEmail: venueForm.contactEmail ? venueForm.contactEmail.trim() : '',
      address: venueForm.address.trim(),
      city: venueForm.city.trim(),
      state: venueForm.state ? venueForm.state.trim() : 'Gujarat',
      area: venueForm.area ? venueForm.area.trim() : '',
      landmark: venueForm.landmark ? venueForm.landmark.trim() : '',
      location: venueForm.location ? venueForm.location.trim() : '',
      pincode: venueForm.pincode ? venueForm.pincode.trim() : '',
      googleMapsLink: venueForm.googleMapsLink ? venueForm.googleMapsLink.trim() : '',
      minimumGuests: Number(venueForm.minimumGuests),
      maximumGuests: Number(venueForm.maximumGuests),
      floatingCapacity: venueForm.floatingCapacity ? Number(venueForm.floatingCapacity) : undefined,
      diningSeatingCapacity: seating,
      seatingCapacity: seating,
      availableSpaces: venueForm.availableSpaces || [],
      parking: venueForm.parking || {
        carCapacity: Number(venueForm.parkingCapacity || 0),
        bikeCapacity: 0,
        valetService: 'Not Available',
      },
      parkingCapacity: Number(venueForm.parking?.carCapacity ?? venueForm.parkingCapacity ?? 0),
      numberOfRooms: Number(venueForm.complimentaryRooms?.guestRooms ?? venueForm.numberOfRooms ?? 2),
      complimentaryRooms: venueForm.complimentaryRooms || { bridalAcRooms: 1, guestRooms: 2 },
      baseRentalAmount: baseRental,
      startingPrice: baseRental,
      baseRentalFee: baseRental,
      priceType: venueForm.priceType || 'Per Day / Per Event',
      gstApplicable: venueForm.gstApplicable || { applicable: true, percentage: 18 },
      advancePaymentPercentage: venueForm.advancePaymentPercentage ? venueForm.advancePaymentPercentage.trim() : '30%',
      additionalCharges,
      cateringPolicy: venueForm.cateringPolicy || 'In-House Only',
      decorationPolicy: venueForm.decorationPolicy || 'Panel Decorators Only',
      djPolicy: venueForm.djPolicy || { policy: 'Permitted up to specific time', timingLimit: '10:00 PM' },
      generalAmenities: venueForm.generalAmenities || {},
      eventTypes: venueForm.eventTypes || [],
      facilities: venueForm.facilities || [],
      coverImage: coverImage || '',
      gallery: [...(venueForm.gallery || []), ...uploadedGallery],
      venueVideo: venueForm.venueVideo ? venueForm.venueVideo.trim() : '',
      legalProof,
      cancellationPolicy: venueForm.cancellationPolicy ? venueForm.cancellationPolicy.trim() : '',
      advancePayment: Number(venueForm.advancePayment || 0),
      eventDuration: Number(venueForm.eventDuration || 8),
      termsAndConditions: venueForm.termsAndConditions ? venueForm.termsAndConditions.trim() : '',
      blockedDates: venueForm.blockedDates || [],
    };
    const response = editing ? await updateVenue(id, payload) : await createVenue(payload);
    navigate('/vendor/services', {
      state: { notice: response.message || (editing ? 'Venue listing updated successfully!' : 'Venue created successfully!') },
    });
  };

  const handleCateringSubmit = async () => {
    if (Number(cateringForm.maxCapacity) < Number(cateringForm.minCapacity)) {
      setFieldErrors({ maxCapacity: 'Maximum capacity must be greater than or equal to minimum capacity.' });
      return;
    }
    let coverImage = cateringForm.coverImage;
    if (coverFile) [coverImage] = await uploadVenueImages([coverFile]);
    const uploadedGallery = galleryFiles.length ? await uploadVenueImages(galleryFiles) : [];

    const payload = {
      companyName: cateringForm.companyName.trim(),
      contactPerson: cateringForm.contactPerson.trim(),
      contactPhone: cateringForm.contactPhone ? cateringForm.contactPhone.trim() : '',
      contactEmail: cateringForm.contactEmail ? cateringForm.contactEmail.trim() : '',
      city: cateringForm.city ? cateringForm.city.trim() : '',
      area: cateringForm.area ? cateringForm.area.trim() : '',
      address: cateringForm.address ? cateringForm.address.trim() : '',
      description: cateringForm.description.trim(),
      minCapacity: Number(cateringForm.minCapacity),
      maxCapacity: Number(cateringForm.maxCapacity),
      capacityPerDay: cateringForm.capacityPerDay ? Number(cateringForm.capacityPerDay) : undefined,
      destinationCatering: Boolean(cateringForm.destinationCatering),
      dietaryType: cateringForm.dietaryType || 'Veg',
      pricePerPlate: Number(cateringForm.pricePerPlate),
      extraTravelCharge: Number(cateringForm.extraTravelCharge || 0),
      customQuoteAvailable: Boolean(cateringForm.customQuoteAvailable),
      termsAndConditions: cateringForm.termsAndConditions ? cateringForm.termsAndConditions.trim() : '',
      cancellationPolicy: cateringForm.cancellationPolicy ? cateringForm.cancellationPolicy.trim() : '',
      advancePayment: cateringForm.advancePayment ? cateringForm.advancePayment.trim() : '',
      cateringTypes: cateringForm.cateringTypes || [],
      cuisines: Array.isArray(cateringForm.cuisines) ? cateringForm.cuisines : [],
      foodPreferences: cateringForm.foodPreferences || [],
      mealTypes: cateringForm.mealTypes || [],
      eventTypes: cateringForm.eventTypes || [],
      liveCounters: cateringForm.liveCounters || [],
      serviceInclusions: cateringForm.serviceInclusions || [],
      additionalServices: cateringForm.additionalServices || [],
      staffingOptions: cateringForm.staffingOptions || [],
      packages: cateringForm.packages || [],
      menuItems: cateringForm.menuItems || [],
      coverImage: coverImage || '',
      gallery: [...(cateringForm.gallery || []), ...uploadedGallery],
      menuPdf: cateringForm.menuPdf ? cateringForm.menuPdf.trim() : '',
      operationalLocations: cateringForm.operationalLocations
        ? (Array.isArray(cateringForm.operationalLocations) ? cateringForm.operationalLocations : cateringForm.operationalLocations.split(',').map((s) => s.trim()).filter(Boolean))
        : [],
      kitchenAddress: cateringForm.kitchenAddress ? cateringForm.kitchenAddress.trim() : '',
      cutleryPolicy: cateringForm.cutleryPolicy ? cateringForm.cutleryPolicy.trim() : '',
      staffGuidelines: cateringForm.staffGuidelines ? cateringForm.staffGuidelines.trim() : '',
      serviceConditions: cateringForm.serviceConditions ? cateringForm.serviceConditions.trim() : '',
      policiesChecklist: cateringForm.policiesChecklist || {},
      pdfMenus: Array.isArray(cateringForm.pdfMenus) ? cateringForm.pdfMenus : [],
      yearsOfExperience: cateringForm.yearsOfExperience ? Number(cateringForm.yearsOfExperience) : undefined,
      fssaiLicense: cateringForm.fssaiLicense ? cateringForm.fssaiLicense.trim() : '',
      fssaiValidityDate: cateringForm.fssaiValidityDate ? new Date(cateringForm.fssaiValidityDate) : undefined,
      awards: cateringForm.awards
        ? (Array.isArray(cateringForm.awards) ? cateringForm.awards : cateringForm.awards.split(',').map((s) => s.trim()).filter(Boolean))
        : [],
    };
    const response = editing ? await updateCatering(id, payload) : await createCatering(payload);
    navigate('/vendor/services', {
      state: { notice: response.message || (editing ? 'Catering service updated successfully!' : 'Catering service created successfully!') },
    });
  };

  const handleDecoratorSubmit = async () => {
    let coverImage = decoratorForm.coverImage;
    if (coverFile) [coverImage] = await uploadVenueImages([coverFile]);
    const uploadedGallery = galleryFiles.length ? await uploadVenueImages(galleryFiles) : [];

    const payload = {
      businessName: decoratorForm.businessName.trim(),
      description: decoratorForm.description.trim(),
      contactNumber: decoratorForm.contactNumber.trim(),
      email: decoratorForm.email.trim(),
      city: decoratorForm.city.trim(),
      area: decoratorForm.area ? decoratorForm.area.trim() : '',
      yearsOfExperience: Number(decoratorForm.yearsOfExperience || 0),
      decorationServices: parseCommaSeparated(decoratorForm.decorationServices),
      decorationStyles: parseCommaSeparated(decoratorForm.decorationStyles),
      decorRequirements: decoratorForm.decorRequirements,
      eventTypes: parseCommaSeparated(decoratorForm.eventTypes),
      venueTypes: decoratorForm.venueTypes,
      startingPrice: Number(decoratorForm.startingPrice),
      pricingType: decoratorForm.pricingType,
      minBudget: decoratorForm.minBudget ? Number(decoratorForm.minBudget) : undefined,
      maxBudget: decoratorForm.maxBudget ? Number(decoratorForm.maxBudget) : undefined,
      customQuoteAvailable: Boolean(decoratorForm.customQuoteAvailable),
      packages: decoratorForm.packages,
      addOns: decoratorForm.addOns,
      minGuests: Number(decoratorForm.minGuests || 50),
      maxGuests: Number(decoratorForm.maxGuests || 1000),
      serviceAreas: parseCommaSeparated(decoratorForm.serviceAreasText ?? decoratorForm.serviceAreas),
      availableForBooking: Boolean(decoratorForm.availableForBooking),
      pdfBrochures: Array.isArray(decoratorForm.pdfBrochures) ? decoratorForm.pdfBrochures : [],
      coverImage: coverImage || '',
      gallery: [...(decoratorForm.gallery || []), ...uploadedGallery],
      cancellationPolicy: decoratorForm.cancellationPolicy ? decoratorForm.cancellationPolicy.trim() : '',
      advancePayment: decoratorForm.advancePayment ? decoratorForm.advancePayment.trim() : '',
      termsAndConditions: decoratorForm.termsAndConditions ? decoratorForm.termsAndConditions.trim() : '',
    };

    const response = editing ? await updateDecorator(id, payload) : await createDecorator(payload);
    navigate('/vendor/services', {
      state: { notice: response.message || (editing ? 'Wedding Decoration service updated successfully!' : 'Wedding Decoration service created successfully!') },
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!event.nativeEvent.submitter?.matches('[data-service-submit]')) return;
    setSaving(true);
    setError('');
    setMessage('');
    setFieldErrors({});
    try {
      if (serviceType === 'venue') {
        await handleVenueSubmit();
      } else if (serviceType === 'catering') {
        await handleCateringSubmit();
      } else if (serviceType === 'decorator') {
        await handleDecoratorSubmit();
      }
    } catch (apiError) {
      setError(getError(apiError));
      setFieldErrors(apiError.response?.data?.errors || {});
    } finally {
      setSaving(false);
    }
  };

  // Toggle active status
  const toggleItemActive = async (item, type) => {
    setWorkingId(item._id);
    setError('');
    setMessage('');
    try {
      if (type === 'venue') await setVenueActive(item._id, !item.isActive);
      else if (type === 'catering') await setCateringActive(item._id, !item.isActive);
      else if (type === 'decorator') await setDecoratorActive(item._id, !item.isActive);
      setMessage(`"${item.venueName || item.companyName || item.businessName}" ${item.isActive ? 'paused' : 'activated'}.`);
      await refreshAllLists();
    } catch (apiError) {
      setError(getError(apiError));
    } finally {
      setWorkingId('');
    }
  };

  // Delete item (with confirmation modal)
  const confirmDeleteItem = async () => {
    if (!deletingService) return;
    const { item, type } = deletingService;
    setWorkingId(item._id);
    setError('');
    setMessage('');
    try {
      if (type === 'venue') await deleteVenue(item._id);
      else if (type === 'catering') await deleteCatering(item._id);
      else if (type === 'decorator') await deleteDecorator(item._id);
      setMessage(`"${item.venueName || item.companyName || item.businessName}" deleted.`);
      setDeletingService(null);
      setInspectingService(null);
      await refreshAllLists();
    } catch (apiError) {
      setError(getError(apiError));
    } finally {
      setWorkingId('');
    }
  };

  // Venue availability modal helpers
  const openAvailabilityModal = (venue) => {
    const initial = Array.isArray(venue.blockedDateDetails) && venue.blockedDateDetails.length > 0
      ? venue.blockedDateDetails.map((d) => ({
          date: new Date(d.date).toISOString().slice(0, 10),
          reason: d.reason || 'Manually blocked',
        }))
      : (venue.blockedDates || []).map((d) => ({
          date: new Date(d).toISOString().slice(0, 10),
          reason: 'Manually blocked',
        }));
    setBlockedEntries(initial.sort((a, b) => a.date.localeCompare(b.date)));
    setNewBlockedDate('');
    setNewBlockedReason('');
    setAvailabilityVenue(venue);
  };

  const addBlockedEntry = () => {
    if (!newBlockedDate) return;
    if (blockedEntries.some((entry) => entry.date === newBlockedDate)) return;
    setBlockedEntries((prev) =>
      [...prev, { date: newBlockedDate, reason: newBlockedReason.trim() || 'Manually blocked' }].sort((a, b) =>
        a.date.localeCompare(b.date)
      )
    );
    setNewBlockedDate('');
    setNewBlockedReason('');
  };

  const removeBlockedEntry = (dateStr) => {
    setBlockedEntries((prev) => prev.filter((entry) => entry.date !== dateStr));
  };

  const saveVenueAvailability = async () => {
    if (!availabilityVenue) return;
    setSavingAvailability(true);
    setError('');
    setMessage('');
    try {
      const dates = blockedEntries.map((e) => e.date);
      await updateBlockedDates(availabilityVenue._id, dates, blockedEntries);
      setMessage(`Availability updated for "${availabilityVenue.venueName}".`);
      setAvailabilityVenue(null);
      await refreshAllLists();
    } catch (apiError) {
      setError(getError(apiError));
    } finally {
      setSavingAvailability(false);
    }
  };

  const allServicesCombined = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [
      ...venues.map((v) => ({ type: 'venue', label: 'Venue', name: v.venueName, city: v.city, data: v })),
      ...caterings.map((c) => ({ type: 'catering', label: 'Catering', name: c.companyName, city: c.city, data: c })),
      ...decorators.map((d) => ({ type: 'decorator', label: 'Decorator', name: d.businessName, city: d.city, data: d })),
    ];
    return list.filter((entry) => {
      if (activeTab !== 'all' && entry.type !== activeTab) return false;
      if (!q) return true;
      return (
        entry.name?.toLowerCase().includes(q) ||
        entry.city?.toLowerCase().includes(q) ||
        entry.label.toLowerCase().includes(q)
      );
    });
  }, [venues, caterings, decorators, activeTab, search]);

  const serviceSummary = useMemo(() => {
    const all = [...venues, ...caterings, ...decorators];
    return {
      total: all.length,
      approved: all.filter((s) => s.approvalStatus === 'approved' && s.isActive).length,
      pending: all.filter((s) => s.approvalStatus === 'pending').length,
      attention: all.filter((s) => s.approvalStatus === 'rejected' || !s.isActive).length,
    };
  }, [venues, caterings, decorators]);

  // Render List View if not add/edit form
  if (!showForm) {
    const noticeMsg = message || location.state?.notice || '';
    return (
      <main className="venue-management-page">
        <header className="admin-page-header">
          <div>
            <span className="admin-page-eyebrow">
              <FeatherIcon name="briefcase" size={13} />
              Vendor Workspace
            </span>
            <h1 className="admin-page-title">My Services</h1>
            <p className="admin-page-subtitle">
              Manage your wedding venues, catering packages, and decoration studios, plus venue date availability.
            </p>
          </div>
          <div className="admin-page-actions">
            <button
              type="button"
              className="admin-btn admin-btn-secondary"
              onClick={() => {
                setLoading(true);
                refreshAllLists().finally(() => setLoading(false));
              }}
              disabled={loading}
            >
              <FeatherIcon name="refresh-cw" size={15} />
              <span>Refresh</span>
            </button>
            <Link className="admin-btn admin-btn-primary" to="/vendor/services/add">
              <FeatherIcon name="plus" size={15} />
              <span>Add Service</span>
            </Link>
          </div>
        </header>

        {/* Summary KPIs */}
        <div className="admin-kpi-grid cols-4">
          <div className="admin-kpi-card">
            <div>
              <div className="admin-kpi-label">Total Listings</div>
              <div className="admin-kpi-value">{loading ? '—' : serviceSummary.total}</div>
            </div>
            <div className="admin-kpi-icon"><FeatherIcon name="briefcase" size={18} /></div>
          </div>
          <div className="admin-kpi-card tone-green">
            <div>
              <div className="admin-kpi-label">Approved &amp; Live</div>
              <div className="admin-kpi-value">{loading ? '—' : serviceSummary.approved}</div>
            </div>
            <div className="admin-kpi-icon"><FeatherIcon name="check-circle" size={18} /></div>
          </div>
          <div className="admin-kpi-card tone-amber">
            <div>
              <div className="admin-kpi-label">Pending Approval</div>
              <div className="admin-kpi-value">{loading ? '—' : serviceSummary.pending}</div>
            </div>
            <div className="admin-kpi-icon"><FeatherIcon name="clock" size={18} /></div>
          </div>
          <div className="admin-kpi-card">
            <div>
              <div className="admin-kpi-label">Inactive / Rejected</div>
              <div className="admin-kpi-value">{loading ? '—' : serviceSummary.attention}</div>
            </div>
            <div className="admin-kpi-icon"><FeatherIcon name="alert-circle" size={18} /></div>
          </div>
        </div>

        <AdminFeedbackBanner type="success" message={noticeMsg} onDismiss={() => setMessage('')} />
        <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />

        {/* Filter & Search Toolbar */}
        <div className="admin-toolbar">
          <div className="admin-segmented-tabs" role="group" aria-label="Filter services by category">
            <button
              type="button"
              className={`admin-segmented-tab ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => setActiveTab('all')}
            >
              <span>All Services</span>
              <span className="admin-tab-count">{venues.length + caterings.length + decorators.length}</span>
            </button>
            <button
              type="button"
              className={`admin-segmented-tab ${activeTab === 'venue' ? 'active' : ''}`}
              onClick={() => setActiveTab('venue')}
            >
              <FeatherIcon name="map-pin" size={13} />
              <span>Venues</span>
              <span className="admin-tab-count">{venues.length}</span>
            </button>
            <button
              type="button"
              className={`admin-segmented-tab ${activeTab === 'catering' ? 'active' : ''}`}
              onClick={() => setActiveTab('catering')}
            >
              <FeatherIcon name="coffee" size={13} />
              <span>Catering</span>
              <span className="admin-tab-count">{caterings.length}</span>
            </button>
            <button
              type="button"
              className={`admin-segmented-tab ${activeTab === 'decorator' ? 'active' : ''}`}
              onClick={() => setActiveTab('decorator')}
            >
              <FeatherIcon name="palette" size={13} />
              <span>Decorators</span>
              <span className="admin-tab-count">{decorators.length}</span>
            </button>
          </div>

          <div className="admin-toolbar-right">
            <div className="admin-search-input-wrap">
              <FeatherIcon name="search" size={15} />
              <input
                type="search"
                className="form-control form-control-sm"
                placeholder="Search service name or city…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {loading ? (
          <AdminLoadingState message="Loading your services…" />
        ) : allServicesCombined.length === 0 ? (
          <AdminEmptyState
            icon="briefcase"
            title="No services found"
            description={
              search || activeTab !== 'all'
                ? 'Try clearing your search filter or switching service category tabs.'
                : 'Add your first wedding venue, catering package, or decorator studio to start receiving enquiries.'
            }
            action={
              <Link className="admin-btn admin-btn-primary admin-btn-sm" to="/vendor/services/add">
                <FeatherIcon name="plus" size={14} />
                <span>Add New Service</span>
              </Link>
            }
          />
        ) : (
          <div className="admin-entity-list">
            {allServicesCombined.map(({ type, label, name, data }) => {
              const isBusy = workingId === data._id;
              return (
                <article className="admin-entity-card" key={`${type}-${data._id}`}>
                  <div className={`admin-entity-layout ${type === 'decorator' && !data.coverImage ? 'no-media' : ''}`}>
                    {type === 'catering' ? (
                      <CateringImage className="admin-entity-thumb" src={data.coverImage} alt={name} />
                    ) : (type === 'venue' || data.coverImage) ? (
                      <VenueImage className="admin-entity-thumb" src={data.coverImage} alt={name} />
                    ) : null}

                    <div className="min-w-0">
                      <div className="admin-entity-head">
                        <div className="min-w-0">
                          <div className="admin-entity-subline mb-1">
                            <span className={`admin-category-pill pill-${type}`}>{label}</span>
                            {data.city && (
                              <span className="d-inline-flex align-items-center gap-1">
                                <FeatherIcon name="map-pin" size={12} />
                                {data.city}{data.state ? `, ${data.state}` : data.area ? `, ${data.area}` : ''}
                              </span>
                            )}
                            <span className="d-inline-flex align-items-center gap-1">
                              <FeatherIcon name="calendar" size={12} />
                              Updated {formatDate(data.updatedAt || data.createdAt)}
                            </span>
                          </div>
                          <h2 className="admin-entity-title">{name}</h2>
                        </div>

                        <div className="d-flex flex-column align-items-end gap-1 flex-shrink-0">
                          <AdminStatusBadge status={data.approvalStatus} />
                          <AdminStatusBadge
                            status={data.isActive ? 'active' : 'inactive'}
                            label={data.isActive ? 'Visible' : 'Paused'}
                          />
                        </div>
                      </div>

                      {/* Metadata Grid */}
                      {type === 'venue' && (
                        <div className="admin-meta-grid">
                          <div>
                            <span className="admin-meta-item-label">Venue Type</span>
                            <span className="admin-meta-item-value">{formatText(data.venueType)}</span>
                          </div>
                          <div>
                            <span className="admin-meta-item-label">Starting Price</span>
                            <span className="admin-meta-item-value">
                              {formatINR(data.baseRentalAmount ?? data.startingPrice)} · {formatText(data.priceType, 'Per Event')}
                            </span>
                          </div>
                          <div>
                            <span className="admin-meta-item-label">Guest Capacity</span>
                            <span className="admin-meta-item-value">
                              {data.minimumGuests ?? 0}–{data.maximumGuests ?? 0} guests
                            </span>
                          </div>
                          <div>
                            <span className="admin-meta-item-label">Blocked Dates</span>
                            <span className="admin-meta-item-value">
                              {data.blockedDates?.length || 0} date(s)
                            </span>
                          </div>
                        </div>
                      )}

                      {type === 'catering' && (
                        <div className="admin-meta-grid">
                          <div>
                            <span className="admin-meta-item-label">Dietary Type</span>
                            <span className="admin-meta-item-value">{formatText(data.dietaryType, 'Veg')}</span>
                          </div>
                          <div>
                            <span className="admin-meta-item-label">Price Per Plate</span>
                            <span className="admin-meta-item-value">{formatINR(data.pricePerPlate)} / plate</span>
                          </div>
                          <div>
                            <span className="admin-meta-item-label">Guest Range</span>
                            <span className="admin-meta-item-value">
                              {data.minCapacity ?? 0}–{data.maxCapacity ?? 0} guests
                            </span>
                          </div>
                          <div>
                            <span className="admin-meta-item-label">FSSAI License</span>
                            <span className="admin-meta-item-value">{formatText(data.fssaiLicense, 'Not provided')}</span>
                          </div>
                        </div>
                      )}

                      {type === 'decorator' && (
                        <div className="admin-meta-grid">
                          <div>
                            <span className="admin-meta-item-label">Pricing Model</span>
                            <span className="admin-meta-item-value">{formatText(data.pricingType, 'Custom Quote')}</span>
                          </div>
                          <div>
                            <span className="admin-meta-item-label">Starting Price</span>
                            <span className="admin-meta-item-value">{formatINR(data.startingPrice)}</span>
                          </div>
                          <div>
                            <span className="admin-meta-item-label">Services</span>
                            <span className="admin-meta-item-value">{formatList(data.decorationServices)}</span>
                          </div>
                          <div>
                            <span className="admin-meta-item-label">Categories / Styles</span>
                            <span className="admin-meta-item-value">{formatList(data.decorationStyles)}</span>
                          </div>
                        </div>
                      )}

                      {data.approvalStatus === 'rejected' && data.rejectionReason && (
                        <div className="admin-callout admin-callout-danger">
                          <span><strong>Rejection Reason:</strong> {data.rejectionReason}</span>
                        </div>
                      )}

                      <div className="admin-entity-actions">
                        <button
                          type="button"
                          className="admin-btn admin-btn-view admin-btn-sm"
                          onClick={() => setInspectingService({ type, label, name, data })}
                        >
                          <FeatherIcon name="eye" size={14} />
                          <span>View Details</span>
                        </button>

                        <div className="d-flex flex-wrap gap-2">
                          {type === 'venue' && (
                            <button
                              type="button"
                              className="admin-btn admin-btn-secondary admin-btn-sm"
                              onClick={() => openAvailabilityModal(data)}
                            >
                              <FeatherIcon name="calendar" size={14} />
                              <span>Update Availability</span>
                            </button>
                          )}
                          <Link
                            to={`/vendor/services/edit/${type}/${data._id}`}
                            className="admin-btn admin-btn-edit admin-btn-sm"
                          >
                            <FeatherIcon name="edit" size={14} />
                            <span>Edit</span>
                          </Link>
                          <button
                            type="button"
                            className="admin-btn admin-btn-secondary admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => toggleItemActive(data, type)}
                          >
                            <FeatherIcon name={data.isActive ? 'slash' : 'check-circle'} size={14} />
                            <span>{data.isActive ? 'Pause' : 'Activate'}</span>
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger-outline admin-btn-sm"
                            disabled={isBusy}
                            onClick={() => setDeletingService({ item: data, type, name })}
                          >
                            <FeatherIcon name="trash-2" size={14} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* VIEW SERVICE DETAILS MODAL */}
        {inspectingService && (
          <AdminModal
            title={inspectingService.name}
            subtitle={`${inspectingService.label} Listing · ${formatText(inspectingService.data.city)}`}
            size="lg"
            onClose={() => setInspectingService(null)}
            footer={
              <>
                <button
                  type="button"
                  className="admin-btn admin-btn-cancel"
                  onClick={() => setInspectingService(null)}
                >
                  Close
                </button>
                <Link
                  to={`/vendor/services/edit/${inspectingService.type}/${inspectingService.data._id}`}
                  className="admin-btn admin-btn-primary"
                >
                  <FeatherIcon name="edit" size={14} />
                  <span>Edit Service</span>
                </Link>
              </>
            }
          >
            <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
              <AdminStatusBadge status={inspectingService.data.approvalStatus} />
              <AdminStatusBadge
                status={inspectingService.data.isActive ? 'active' : 'inactive'}
                label={inspectingService.data.isActive ? 'Visible in Marketplace' : 'Paused'}
              />
            </div>

            <div className="admin-section-box">
              <div className="admin-section-box-title">
                <FeatherIcon name="info" size={14} />
                Description
              </div>
              <p className="small text-dark mb-0" style={{ whiteSpace: 'pre-line' }}>
                {formatText(inspectingService.data.description, 'No description provided.')}
              </p>
            </div>

            <div className="admin-section-box mb-0">
              <div className="admin-section-box-title">
                <FeatherIcon name="layers" size={14} />
                Key Listing Information
              </div>
              <div className="admin-kv-grid small">
                <div>
                  <span className="admin-kv-label">Location</span>
                  <span className="admin-kv-value">
                    {[inspectingService.data.address, inspectingService.data.area, inspectingService.data.city, inspectingService.data.state]
                      .filter(Boolean)
                      .join(', ') || 'Not provided'}
                  </span>
                </div>
                <div>
                  <span className="admin-kv-label">Contact</span>
                  <span className="admin-kv-value">
                    {formatText(inspectingService.data.contactPhone || inspectingService.data.contactNumber)} ·{' '}
                    {formatText(inspectingService.data.contactEmail || inspectingService.data.email)}
                  </span>
                </div>
                {inspectingService.type === 'venue' && (
                  <>
                    <div>
                      <span className="admin-kv-label">Available Spaces</span>
                      <span className="admin-kv-value">{formatList(inspectingService.data.availableSpaces)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Facilities</span>
                      <span className="admin-kv-value">{formatList(inspectingService.data.facilities)}</span>
                    </div>
                  </>
                )}
                {inspectingService.type === 'catering' && (
                  <>
                    <div>
                      <span className="admin-kv-label">Cuisines</span>
                      <span className="admin-kv-value">{formatList(inspectingService.data.cuisines)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Operational Locations</span>
                      <span className="admin-kv-value">{formatList(inspectingService.data.operationalLocations)}</span>
                    </div>
                  </>
                )}
                {inspectingService.type === 'decorator' && (
                  <>
                    <div>
                      <span className="admin-kv-label">Services Offered</span>
                      <span className="admin-kv-value">{formatList(inspectingService.data.decorationServices)}</span>
                    </div>
                    <div>
                      <span className="admin-kv-label">Decoration Styles</span>
                      <span className="admin-kv-value">{formatList(inspectingService.data.decorationStyles)}</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </AdminModal>
        )}

        {/* UPDATE VENUE AVAILABILITY MODAL */}
        {availabilityVenue && (
          <AdminModal
            title="Update Venue Availability"
            subtitle={availabilityVenue.venueName}
            onClose={() => {
              if (!savingAvailability) setAvailabilityVenue(null);
            }}
            footer={
              <>
                <button
                  type="button"
                  className="admin-btn admin-btn-cancel"
                  disabled={savingAvailability}
                  onClick={() => setAvailabilityVenue(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-primary"
                  disabled={savingAvailability}
                  onClick={saveVenueAvailability}
                >
                  <FeatherIcon name="check-circle" size={14} />
                  <span>{savingAvailability ? 'Saving…' : 'Save Availability'}</span>
                </button>
              </>
            }
          >
            <p className="small text-muted mb-3">
              Block dates when your venue is unavailable for bookings. Couples will not be able to request these dates.
            </p>
            <div className="row g-2 align-items-end mb-3">
              <div className="col-sm-5">
                <label className="form-label small fw-semibold mb-1" htmlFor="avail-date">Date</label>
                <input
                  id="avail-date"
                  type="date"
                  className="form-control form-control-sm"
                  min={new Date().toISOString().slice(0, 10)}
                  value={newBlockedDate}
                  onChange={(e) => setNewBlockedDate(e.target.value)}
                />
              </div>
              <div className="col-sm-5">
                <label className="form-label small fw-semibold mb-1" htmlFor="avail-reason">Reason (optional)</label>
                <input
                  id="avail-reason"
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="e.g. Maintenance / Private event"
                  value={newBlockedReason}
                  onChange={(e) => setNewBlockedReason(e.target.value)}
                />
              </div>
              <div className="col-sm-2">
                <button
                  type="button"
                  className="admin-btn admin-btn-secondary admin-btn-sm w-100"
                  onClick={addBlockedEntry}
                  disabled={!newBlockedDate}
                >
                  <FeatherIcon name="plus" size={14} />
                  <span>Add</span>
                </button>
              </div>
            </div>

            {blockedEntries.length === 0 ? (
              <div className="admin-callout">
                <span>No blocked dates set. All future dates are currently open.</span>
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {blockedEntries.map((entry) => (
                  <div
                    key={entry.date}
                    className="d-flex justify-content-between align-items-center p-2 rounded border bg-light small"
                  >
                    <div>
                      <strong className="text-dark">{formatDate(entry.date, { utc: true })}</strong>
                      <span className="text-muted ms-2">{entry.reason}</span>
                    </div>
                    <button
                      type="button"
                      className="admin-btn admin-btn-danger-outline admin-btn-sm"
                      onClick={() => removeBlockedEntry(entry.date)}
                      title="Remove blocked date"
                    >
                      <FeatherIcon name="trash-2" size={13} />
                      <span>Remove</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </AdminModal>
        )}

        {/* DELETE CONFIRMATION MODAL */}
        {deletingService && (
          <AdminModal
            title="Delete Service Listing"
            subtitle={deletingService.name}
            tone="danger"
            onClose={() => {
              if (!workingId) setDeletingService(null);
            }}
            footer={
              <>
                <button
                  type="button"
                  className="admin-btn admin-btn-cancel"
                  disabled={Boolean(workingId)}
                  onClick={() => setDeletingService(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="admin-btn admin-btn-danger"
                  disabled={Boolean(workingId)}
                  onClick={confirmDeleteItem}
                >
                  <FeatherIcon name="trash-2" size={14} />
                  <span>{workingId ? 'Deleting…' : 'Confirm Delete'}</span>
                </button>
              </>
            }
          >
            <p className="small text-dark mb-0">
              Are you sure you want to permanently delete <strong>{deletingService.name}</strong>? This action cannot be undone.
            </p>
          </AdminModal>
        )}
      </main>
    );
  }

  // Common Add / Edit Service Form
  return (
    <main className="venue-management-page venue-form-page w-100" style={{ width: '100%', maxWidth: '100%', margin: 0, padding: 0 }}>
      <header className="admin-page-header">
        <div>
          <span className="admin-page-eyebrow">
            <FeatherIcon name="briefcase" size={13} />
            Service Workspace
          </span>
          <h1 className="admin-page-title">{editing ? 'Edit Service Listing' : 'Add New Service'}</h1>
          <p className="admin-page-subtitle">
            Complete the service details below. New or updated listings are submitted for admin moderation.
          </p>
        </div>
        <div className="admin-page-actions">
          <Link className="admin-btn admin-btn-secondary" to="/vendor/services">
            <FeatherIcon name="arrow-left" size={14} />
            <span>Back to My Services</span>
          </Link>
        </div>
      </header>

      <AdminFeedbackBanner type="error" message={error} onDismiss={() => setError('')} />
      <AdminFeedbackBanner type="success" message={message} onDismiss={() => setMessage('')} />

      <form className="venue-edit-form w-100" style={{ width: '100%', maxWidth: '100%' }} onSubmit={handleSubmit}>
        <section className="card mb-4">
          <div className="card-body">
            <label className="form-label small fw-bold text-uppercase text-muted mb-1" htmlFor="vendor-service-type">
              Service Category
            </label>
            <select
              id="vendor-service-type"
              className="form-select"
              value={serviceType}
              onChange={(e) => handleServiceTypeChange(e.target.value)}
              disabled={editing}
            >
              <option value="venue">Wedding Venue</option>
              <option value="catering">Catering Service</option>
              <option value="decorator">Wedding Decorator</option>
            </select>
            {editing && (
              <small className="text-muted d-block mt-1">
                Editing existing {serviceType} listing.
              </small>
            )}
          </div>
        </section>

        {serviceType === 'venue' && (
          <VenueFields
            form={venueForm}
            setForm={setVenueForm}
            fieldErrors={fieldErrors}
            selectCover={selectCover}
            selectGallery={selectGallery}
            coverPreview={coverPreview}
            galleryPreviews={galleryPreviews}
            selectLegalProof={selectLegalProof}
            legalProofPreview={legalProofPreview}
          />
        )}

        {serviceType === 'catering' && (
          <CateringFields
            form={cateringForm}
            setForm={setCateringForm}
            fieldErrors={fieldErrors}
            selectCover={selectCover}
            selectGallery={selectGallery}
            coverPreview={coverPreview}
            galleryPreviews={galleryPreviews}
          />
        )}

        {serviceType === 'decorator' && (
          <DecoratorFields
            form={decoratorForm}
            setForm={setDecoratorForm}
            fieldErrors={fieldErrors}
            selectCover={selectCover}
            selectGallery={selectGallery}
            coverPreview={coverPreview}
            galleryPreviews={galleryPreviews}
            saving={saving}
            editing={editing}
          />
        )}

        {serviceType !== 'decorator' && (
          <div className="admin-entity-actions bg-white p-3 rounded border mt-4">
            <span className="small text-muted">New or edited listings will be submitted for admin review.</span>
            <button className="admin-btn admin-btn-primary" type="submit" data-service-submit disabled={saving}>
              <FeatherIcon name="check-circle" size={15} />
              <span>{saving ? 'Saving Service…' : 'Save Service'}</span>
            </button>
          </div>
        )}
      </form>
    </main>
  );
}
