import { useState } from 'react';
import VenueImage from './VenueImage';
import '../styles/DecoratorMultiStep.css';

const DECORATION_SERVICES_OPTIONS = [
  'Wedding Decoration',
  'Engagement Decoration',
  'Reception Decoration',
  'Mehendi Decoration',
  'Haldi Decoration',
  'Sangeet Decoration',
  'Mandap Decoration',
  'Stage Decoration',
  'Entrance Decoration',
  'Table Decoration',
  'Ceiling Decoration',
  'Floral Decoration',
  'Lighting Decoration',
  'Car Decoration',
  'Room Decoration',
  'Outdoor Decoration',
  'Indoor Decoration',
  'Tent Decoration',
];

const DECORATION_STYLES_OPTIONS = [
  'Traditional',
  'Modern',
  'Luxury',
  'Minimal',
  'Royal',
  'Floral',
  'Bohemian',
  'Rustic',
  'Elegant',
  'Pastel',
  'Bollywood',
  'Theme Based',
];

const EVENT_TYPES_OPTIONS = [
  'Wedding',
  'Reception',
  'Engagement',
  'Mehendi',
  'Haldi',
  'Sangeet',
  'Cocktail',
  'Birthday / Other Events',
];

const VENUE_TYPES_OPTIONS = [
  'Banquet Hall',
  'Hotel',
  'Resort',
  'Farmhouse',
  'Lawn',
  'Outdoor',
  'Indoor',
  'Temple',
  'Home',
];

const ADD_ON_OPTIONS = [
  'Photo Booth',
  'LED Wall',
  'Cold Pyro',
  'Entry Gate',
  'Welcome Board',
  'Artificial Flowers',
  'Fresh Flowers',
  'Fairy Lights',
  'Chandeliers',
  'Smoke Effect',
  'Stage Props',
  'Sofa Seating',
  'Carpet',
  'Umbrella Decoration',
];

const SECTIONS = [
  {
    index: 0,
    letter: 'A',
    title: 'Basic Information',
    subtitle: 'Enter your decorator business details and contact info',
  },
  {
    index: 1,
    letter: 'B',
    title: 'Decoration Services',
    subtitle: 'Select all decoration services you provide to clients',
  },
  {
    index: 2,
    letter: 'C',
    title: 'Decoration Styles',
    subtitle: 'Themes, aesthetics, and styles you specialize in',
  },
  {
    index: 3,
    letter: 'D',
    title: 'Decor Requirements & Elements',
    subtitle: 'Mandap, stage, lighting, floral, and structural setups',
  },
  {
    index: 4,
    letter: 'E',
    title: 'Event Types Supported',
    subtitle: 'Weddings, receptions, sangeet, and other ceremonies',
  },
  {
    index: 5,
    letter: 'F',
    title: 'Venue Type Support',
    subtitle: 'Banquets, lawns, hotels, outdoor, and resort environments',
  },
  {
    index: 6,
    letter: 'G',
    title: 'Pricing & Budget',
    subtitle: 'Starting prices, pricing models, and budget limits',
  },
  {
    index: 7,
    letter: 'H',
    title: 'Decoration Packages',
    subtitle: 'Pre-configured decoration packages with inclusions',
  },
  {
    index: 8,
    letter: 'I',
    title: 'Add-on Services',
    subtitle: 'Special effects, photo booths, and custom additions',
  },
  {
    index: 9,
    letter: 'J',
    title: 'Guest / Event Capacity',
    subtitle: 'Guest volume and event scale you can accommodate',
  },
  {
    index: 10,
    letter: 'K',
    title: 'Operational Service Areas',
    subtitle: 'Cities, districts, and regions where you travel and operate',
  },
  {
    index: 11,
    letter: 'L',
    title: 'Availability Settings',
    subtitle: 'Enable or disable booking requests for this service',
  },
  {
    index: 12,
    letter: 'M',
    title: 'Media & Portfolio',
    subtitle: 'Showcase cover photo and decoration gallery images',
  },
  {
    index: 13,
    letter: 'N',
    title: 'Policies & Final Submit',
    subtitle: 'Payment terms, cancellation policy, terms & conditions',
  },
];

export default function DecoratorFields({
  form,
  setForm,
  fieldErrors = {},
  selectCover,
  selectGallery,
  coverPreview,
  galleryPreviews = [],
  saving = false,
  editing = false,
}) {
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [stepErrors, setStepErrors] = useState({});
  const [visitedSections, setVisitedSections] = useState(new Set([0]));

  const [customAddOnInput, setCustomAddOnInput] = useState('');
  const [serviceAreaInput, setServiceAreaInput] = useState('');
  const [newPackage, setNewPackage] = useState({ packageName: '', price: '', description: '' });

  const currentSection = SECTIONS[currentSectionIndex];
  const progressPercent = Math.round(((currentSectionIndex + 1) / SECTIONS.length) * 100);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    // Clear field-specific step error when user types
    if (stepErrors[name]) {
      setStepErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleRequirementChange = (reqKey) => {
    setForm((prev) => ({
      ...prev,
      decorRequirements: {
        ...prev.decorRequirements,
        [reqKey]: !prev.decorRequirements?.[reqKey],
      },
    }));
  };

  const toggleArrayItem = (arrayName, item) => {
    setForm((prev) => {
      const currentList = prev[arrayName] || [];
      const updated = currentList.includes(item)
        ? currentList.filter((i) => i !== item)
        : [...currentList, item];
      return { ...prev, [arrayName]: updated };
    });
    if (stepErrors[arrayName]) {
      setStepErrors((prev) => {
        const next = { ...prev };
        delete next[arrayName];
        return next;
      });
    }
  };

  const addCustomAddOn = () => {
    if (!customAddOnInput.trim()) return;
    const trimmed = customAddOnInput.trim();
    if (!form.addOns?.includes(trimmed)) {
      setForm((prev) => ({ ...prev, addOns: [...(prev.addOns || []), trimmed] }));
    }
    setCustomAddOnInput('');
  };

  const removeAddOn = (item) => {
    setForm((prev) => ({ ...prev, addOns: prev.addOns.filter((i) => i !== item) }));
  };

  const addServiceArea = () => {
    if (!serviceAreaInput.trim()) return;
    const trimmed = serviceAreaInput.trim();
    if (!form.serviceAreas?.includes(trimmed)) {
      setForm((prev) => ({ ...prev, serviceAreas: [...(prev.serviceAreas || []), trimmed] }));
    }
    setServiceAreaInput('');
  };

  const removeServiceArea = (area) => {
    setForm((prev) => ({ ...prev, serviceAreas: prev.serviceAreas.filter((a) => a !== area) }));
  };

  const handleAddPackage = () => {
    if (!newPackage.packageName.trim() || !newPackage.price) return;
    setForm((prev) => ({
      ...prev,
      packages: [
        ...(prev.packages || []),
        {
          packageName: newPackage.packageName.trim(),
          price: Number(newPackage.price),
          description: newPackage.description.trim(),
          includes: newPackage.description.split(',').map((s) => s.trim()).filter(Boolean),
        },
      ],
    }));
    setNewPackage({ packageName: '', price: '', description: '' });
  };

  const handleRemovePackage = (index) => {
    setForm((prev) => ({
      ...prev,
      packages: prev.packages.filter((_, i) => i !== index),
    }));
  };

  // Section Validation Logic
  const validateCurrentSection = (index) => {
    const errors = {};

    if (index === 0) {
      // Section A: Basic Info
      if (!form.businessName || !form.businessName.trim()) {
        errors.businessName = 'Decoration business name is required.';
      }
      if (!form.contactNumber || !form.contactNumber.trim()) {
        errors.contactNumber = 'Contact phone number is required.';
      }
      if (!form.email || !form.email.trim()) {
        errors.email = 'Email address is required.';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        errors.email = 'Please provide a valid email address.';
      }
      if (!form.city || !form.city.trim()) {
        errors.city = 'City is required.';
      }
      if (form.yearsOfExperience === undefined || form.yearsOfExperience === '' || Number(form.yearsOfExperience) < 0) {
        errors.yearsOfExperience = 'Years of experience must be 0 or more.';
      }
      if (!form.description || !form.description.trim()) {
        errors.description = 'Business description is required.';
      } else if (form.description.trim().length < 15) {
        errors.description = 'Description should be at least 15 characters.';
      }
    } else if (index === 1) {
      // Section B: Services
      if (!form.decorationServices || form.decorationServices.length === 0) {
        errors.decorationServices = 'Please select at least one decoration service to proceed.';
      }
    } else if (index === 6) {
      // Section G: Pricing
      if (form.startingPrice === undefined || form.startingPrice === '' || Number(form.startingPrice) < 0) {
        errors.startingPrice = 'Starting price is required and must be 0 or more.';
      }
      if (form.minBudget && form.maxBudget && Number(form.maxBudget) < Number(form.minBudget)) {
        errors.maxBudget = 'Maximum budget must be greater than or equal to minimum budget.';
      }
    } else if (index === 9) {
      // Section J: Capacity
      if (form.minGuests && form.maxGuests && Number(form.maxGuests) < Number(form.minGuests)) {
        errors.maxGuests = 'Maximum guests must be greater than or equal to minimum guests.';
      }
    }

    return errors;
  };

  const handleNext = () => {
    const errors = validateCurrentSection(currentSectionIndex);
    if (Object.keys(errors).length > 0) {
      setStepErrors(errors);
      window.scrollTo({ top: 120, behavior: 'smooth' });
      return;
    }

    setStepErrors({});
    const nextIndex = Math.min(currentSectionIndex + 1, SECTIONS.length - 1);
    setVisitedSections((prev) => new Set([...prev, nextIndex]));
    setCurrentSectionIndex(nextIndex);
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  const handlePrevious = () => {
    setStepErrors({});
    const prevIndex = Math.max(currentSectionIndex - 1, 0);
    setCurrentSectionIndex(prevIndex);
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  const handleJumpToSection = (targetIndex) => {
    // If going forward past current, validate current step first
    if (targetIndex > currentSectionIndex) {
      const errors = validateCurrentSection(currentSectionIndex);
      if (Object.keys(errors).length > 0) {
        setStepErrors(errors);
        return;
      }
    }
    setStepErrors({});
    setVisitedSections((prev) => new Set([...prev, targetIndex]));
    setCurrentSectionIndex(targetIndex);
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  return (
    <div className="decorator-multistep-container">
      {/* STEPPER HEADER CARD */}
      <div className="decorator-stepper-header">
        <div className="stepper-meta-row">
          <div className="stepper-title-wrap">
            <span className="stepper-section-badge">
              Section {currentSection.letter} of N
            </span>
            <h2 className="stepper-section-title">
              Section {currentSection.letter}: {currentSection.title}
            </h2>
            <p className="stepper-section-subtitle">{currentSection.subtitle}</p>
          </div>

          <div className="stepper-metric-wrap">
            <div className="stepper-step-count">
              Step {currentSectionIndex + 1} of {SECTIONS.length}
            </div>
            <span className="stepper-percent-pill">{progressPercent}% Completed</span>
          </div>
        </div>

        {/* PROGRESS BAR */}
        <div className="stepper-progress-track">
          <div
            className="stepper-progress-fill"
            style={{ width: `${progressPercent}%` }}
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin="0"
            aria-valuemax="100"
          />
        </div>

        {/* STEPPER PILLS (A to N) */}
        <div className="stepper-pills-scroll" role="tablist" aria-label="Decoration Form Steps">
          {SECTIONS.map((sec, idx) => {
            const isActive = idx === currentSectionIndex;
            const isCompleted = idx < currentSectionIndex;
            return (
              <button
                key={sec.letter}
                type="button"
                className={`stepper-pill-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
                onClick={() => handleJumpToSection(idx)}
                title={`Section ${sec.letter}: ${sec.title}`}
              >
                <span className="stepper-pill-letter">
                  {isCompleted ? '✓' : sec.letter}
                </span>
                <span className="stepper-pill-name">{sec.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* VALIDATION ERROR ALERT (if any) */}
      {(Object.keys(stepErrors).length > 0 || Object.keys(fieldErrors).length > 0) && (
        <div className="stepper-alert-error" role="alert">
          <span style={{ fontSize: '1.2rem' }}>⚠️</span>
          <div>
            <strong>Please check the required fields before proceeding:</strong>
            <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
              {Object.values(stepErrors).map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
              {Object.values(fieldErrors).map((msg, i) => (
                <li key={`server-${i}`}>{msg}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ACTIVE SECTION CONTENT CARD */}
      <div className="decorator-section-card">
        {/* =================================================================== */}
        {/* SECTION A — BASIC INFORMATION */}
        {/* =================================================================== */}
        {currentSectionIndex === 0 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section A — Basic Information</h3>
              <p>Enter your wedding decoration business identity and primary contact info.</p>
            </div>
            <div className="venue-form-grid">
              <label>
                Decoration Business Name *
                <input
                  name="businessName"
                  value={form.businessName || ''}
                  onChange={handleChange}
                  placeholder="e.g. Royal Blooms & Decor"
                  required
                />
                {(stepErrors.businessName || fieldErrors.businessName) && (
                  <small className="field-error">{stepErrors.businessName || fieldErrors.businessName}</small>
                )}
              </label>

              <label>
                Contact Number *
                <input
                  name="contactNumber"
                  value={form.contactNumber || ''}
                  onChange={handleChange}
                  placeholder="e.g. +91 9876543210"
                  required
                />
                {(stepErrors.contactNumber || fieldErrors.contactNumber) && (
                  <small className="field-error">{stepErrors.contactNumber || fieldErrors.contactNumber}</small>
                )}
              </label>

              <label>
                Email Address *
                <input
                  type="email"
                  name="email"
                  value={form.email || ''}
                  onChange={handleChange}
                  placeholder="e.g. contact@royalblooms.com"
                  required
                />
                {(stepErrors.email || fieldErrors.email) && (
                  <small className="field-error">{stepErrors.email || fieldErrors.email}</small>
                )}
              </label>

              <label>
                City *
                <input
                  name="city"
                  value={form.city || ''}
                  onChange={handleChange}
                  placeholder="e.g. Surat"
                  required
                />
                {(stepErrors.city || fieldErrors.city) && (
                  <small className="field-error">{stepErrors.city || fieldErrors.city}</small>
                )}
              </label>

              <label>
                Area / Local Neighborhood
                <input
                  name="area"
                  value={form.area || ''}
                  onChange={handleChange}
                  placeholder="e.g. Vesu / Adajan"
                />
              </label>

              <label>
                Years of Experience *
                <input
                  type="number"
                  name="yearsOfExperience"
                  min="0"
                  value={form.yearsOfExperience || ''}
                  onChange={handleChange}
                  placeholder="e.g. 5"
                  required
                />
                {(stepErrors.yearsOfExperience || fieldErrors.yearsOfExperience) && (
                  <small className="field-error">{stepErrors.yearsOfExperience || fieldErrors.yearsOfExperience}</small>
                )}
              </label>

              <label className="form-full">
                Business Description *
                <textarea
                  name="description"
                  value={form.description || ''}
                  onChange={handleChange}
                  rows="4"
                  placeholder="We provide complete luxury wedding decoration services including mandap, stage, floral styling, atmospheric lighting, and thematic entries."
                  required
                />
                {(stepErrors.description || fieldErrors.description) && (
                  <small className="field-error">{stepErrors.description || fieldErrors.description}</small>
                )}
              </label>
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION B — DECORATION SERVICES */}
        {/* =================================================================== */}
        {currentSectionIndex === 1 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section B — Decoration Services</h3>
              <p>Select all wedding & event decoration services you offer to clients.</p>
            </div>
            {(stepErrors.decorationServices || fieldErrors.decorationServices) && (
              <div className="alert alert-danger py-2 mb-3">
                {stepErrors.decorationServices || fieldErrors.decorationServices}
              </div>
            )}
            <div className="facility-checkbox-grid">
              {DECORATION_SERVICES_OPTIONS.map((service) => {
                const isChecked = form.decorationServices?.includes(service);
                return (
                  <label key={service} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleArrayItem('decorationServices', service)}
                    />
                    <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                    {service}
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION C — DECORATION STYLES */}
        {/* =================================================================== */}
        {currentSectionIndex === 2 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section C — Decoration Styles & Themes</h3>
              <p>Select the aesthetic concepts and design themes you specialize in creating.</p>
            </div>
            <div className="facility-checkbox-grid">
              {DECORATION_STYLES_OPTIONS.map((style) => {
                const isChecked = form.decorationStyles?.includes(style);
                return (
                  <label key={style} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleArrayItem('decorationStyles', style)}
                    />
                    <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                    {style}
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION D — WEDDING DECOR REQUIREMENTS */}
        {/* =================================================================== */}
        {currentSectionIndex === 3 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section D — Decor Requirements & Elements</h3>
              <p>Specify the major structural elements and decor setups your team executes.</p>
            </div>
            <div className="facility-checkbox-grid">
              {[
                ['mandapAvailable', 'Mandap Decoration Available'],
                ['stageAvailable', 'Stage Decoration Available'],
                ['floralDecoration', 'Floral Decoration Setup'],
                ['lighting', 'Architectural & Mood Lighting'],
                ['entrance', 'Grand Entrance Setup'],
                ['tablesChairs', 'Tables & Banquet Seating Decor'],
                ['ceilingDecoration', 'Ceiling Drapes & Hanging Decor'],
                ['backdrop', 'Photo Backdrop Setup'],
                ['welcomeArea', 'Welcome & Signage Area Decor'],
              ].map(([key, label]) => {
                const isChecked = Boolean(form.decorRequirements?.[key]);
                return (
                  <label key={key} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleRequirementChange(key)}
                    />
                    <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                    {label}
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION E — EVENT TYPES */}
        {/* =================================================================== */}
        {currentSectionIndex === 4 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section E — Event Types Supported</h3>
              <p>Select which ceremonies and celebration types you provide decor for.</p>
            </div>
            <div className="facility-checkbox-grid">
              {EVENT_TYPES_OPTIONS.map((event) => {
                const isChecked = form.eventTypes?.includes(event);
                return (
                  <label key={event} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleArrayItem('eventTypes', event)}
                    />
                    <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                    {event}
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION F — VENUE TYPE SUPPORT */}
        {/* =================================================================== */}
        {currentSectionIndex === 5 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section F — Venue Type Support</h3>
              <p>Select venue environments where you are experienced setting up decorations.</p>
            </div>
            <div className="facility-checkbox-grid">
              {VENUE_TYPES_OPTIONS.map((vType) => {
                const isChecked = form.venueTypes?.includes(vType);
                return (
                  <label key={vType} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleArrayItem('venueTypes', vType)}
                    />
                    <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                    {vType}
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION G — PRICING & BUDGET */}
        {/* =================================================================== */}
        {currentSectionIndex === 6 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section G — Pricing & Budget Models</h3>
              <p>Set your starting pricing, price calculation model, and acceptable budget ranges.</p>
            </div>
            <div className="venue-form-grid">
              <label>
                Starting Price (₹) *
                <input
                  type="number"
                  name="startingPrice"
                  min="0"
                  value={form.startingPrice || ''}
                  onChange={handleChange}
                  placeholder="e.g. 25000"
                  required
                />
                {(stepErrors.startingPrice || fieldErrors.startingPrice) && (
                  <small className="field-error">{stepErrors.startingPrice || fieldErrors.startingPrice}</small>
                )}
              </label>

              <label>
                Pricing Model *
                <select name="pricingType" value={form.pricingType || 'Custom Quote'} onChange={handleChange} required>
                  <option value="Per Event">Per Event</option>
                  <option value="Decoration Package">Decoration Package</option>
                  <option value="Custom Quote">Custom Quote</option>
                </select>
              </label>

              <label>
                Minimum Budget (₹)
                <input
                  type="number"
                  name="minBudget"
                  min="0"
                  value={form.minBudget || ''}
                  onChange={handleChange}
                  placeholder="e.g. 25000"
                />
              </label>

              <label>
                Maximum Budget (₹)
                <input
                  type="number"
                  name="maxBudget"
                  min="0"
                  value={form.maxBudget || ''}
                  onChange={handleChange}
                  placeholder="e.g. 300000"
                />
                {stepErrors.maxBudget && <small className="field-error">{stepErrors.maxBudget}</small>}
              </label>

              <label className="facility-checkbox form-full">
                <input
                  type="checkbox"
                  name="customQuoteAvailable"
                  checked={Boolean(form.customQuoteAvailable)}
                  onChange={handleChange}
                />
                <span className="custom-check" aria-hidden="true">{form.customQuoteAvailable ? '✓' : ''}</span>
                Custom Quote Available for bespoke or multi-day requirements
              </label>
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION H — DECORATION PACKAGES */}
        {/* =================================================================== */}
        {currentSectionIndex === 7 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section H — Decoration Packages</h3>
              <p>Add pre-configured decoration packages that couples can readily book or select.</p>
            </div>

            <div className="packages-manager">
              {form.packages && form.packages.length > 0 ? (
                <div className="packages-list" style={{ display: 'grid', gap: '15px', marginBottom: '20px' }}>
                  {form.packages.map((pkg, idx) => (
                    <div
                      key={idx}
                      className="package-card"
                      style={{
                        padding: '15px',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        background: '#f8fafc',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '1.05rem', color: '#1e293b' }}>
                          {pkg.packageName} — ₹{Number(pkg.price).toLocaleString('en-IN')}
                        </strong>
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleRemovePackage(idx)}>
                          Delete
                        </button>
                      </div>
                      {pkg.description && <p style={{ margin: '8px 0 0', color: '#64748b', fontSize: '0.9rem' }}>{pkg.description}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="dashboard-empty" style={{ marginBottom: '15px' }}>No packages added yet.</p>
              )}

              <div className="venue-form-grid" style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                <label>
                  Package Name
                  <input
                    value={newPackage.packageName}
                    onChange={(e) => setNewPackage((prev) => ({ ...prev, packageName: e.target.value }))}
                    placeholder="e.g. Elegant Mandap & Stage"
                  />
                </label>
                <label>
                  Package Price (₹)
                  <input
                    type="number"
                    min="0"
                    value={newPackage.price}
                    onChange={(e) => setNewPackage((prev) => ({ ...prev, price: e.target.value }))}
                    placeholder="e.g. 50000"
                  />
                </label>
                <label className="form-full">
                  Inclusions (comma separated)
                  <input
                    value={newPackage.description}
                    onChange={(e) => setNewPackage((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="e.g. Mandap Setup, Stage Backdrop, Entrance Arch, LED Lights"
                  />
                </label>
                <div className="form-full">
                  <button type="button" className="btn btn-outline-primary btn-sm fw-semibold" onClick={handleAddPackage}>
                    + Add This Package
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION I — ADD-ON SERVICES */}
        {/* =================================================================== */}
        {currentSectionIndex === 8 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section I — Add-on Services</h3>
              <p>Select popular add-on elements or specify unique extras you can arrange.</p>
            </div>
            <div className="facility-checkbox-grid">
              {ADD_ON_OPTIONS.map((addon) => {
                const isChecked = form.addOns?.includes(addon);
                return (
                  <label key={addon} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleArrayItem('addOns', addon)}
                    />
                    <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                    {addon}
                  </label>
                );
              })}
            </div>

            <div className="blocked-date-editor" style={{ marginTop: '20px' }}>
              <label>Add Custom Add-on Element</label>
              <input
                value={customAddOnInput}
                onChange={(e) => setCustomAddOnInput(e.target.value)}
                placeholder="e.g. Custom Flower Waterfall"
              />
              <button type="button" className="btn btn-secondary btn-sm" onClick={addCustomAddOn}>
                Add Add-on
              </button>
            </div>

            {form.addOns && form.addOns.length > 0 && (
              <div className="blocked-date-tags" style={{ marginTop: '10px' }}>
                {form.addOns.map((item) => (
                  <button key={item} type="button" onClick={() => removeAddOn(item)}>
                    {item} ×
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION J — GUEST / EVENT CAPACITY */}
        {/* =================================================================== */}
        {currentSectionIndex === 9 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section J — Guest / Event Capacity Range</h3>
              <p>Define the guest volume and event size range you comfortably handle.</p>
            </div>
            <div className="venue-form-grid">
              <label>
                Minimum Guests
                <input
                  type="number"
                  name="minGuests"
                  min="1"
                  value={form.minGuests || ''}
                  onChange={handleChange}
                  placeholder="e.g. 50"
                />
              </label>
              <label>
                Maximum Guests
                <input
                  type="number"
                  name="maxGuests"
                  min="1"
                  value={form.maxGuests || ''}
                  onChange={handleChange}
                  placeholder="e.g. 1500"
                />
                {stepErrors.maxGuests && <small className="field-error">{stepErrors.maxGuests}</small>}
              </label>
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION K — SERVICE AREA */}
        {/* =================================================================== */}
        {currentSectionIndex === 10 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section K — Operational Service Areas</h3>
              <p>Add specific cities, nearby towns, or districts where you take decoration projects.</p>
            </div>
            <div className="blocked-date-editor">
              <label>Add Service City / Area</label>
              <input
                value={serviceAreaInput}
                onChange={(e) => setServiceAreaInput(e.target.value)}
                placeholder="e.g. Surat, Navsari, Bardoli, Ahmedabad"
              />
              <button type="button" className="btn btn-secondary btn-sm" onClick={addServiceArea}>
                Add Area
              </button>
            </div>
            <div className="blocked-date-tags" style={{ marginTop: '12px' }}>
              {form.serviceAreas && form.serviceAreas.length > 0 ? (
                form.serviceAreas.map((area) => (
                  <button key={area} type="button" onClick={() => removeServiceArea(area)}>
                    {area} ×
                  </button>
                ))
              ) : (
                <p className="dashboard-empty">No service areas added yet (defaults to your base city).</p>
              )}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION L — AVAILABILITY */}
        {/* =================================================================== */}
        {currentSectionIndex === 11 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section L — Availability & Enquiry Acceptance</h3>
              <p>Control whether clients can currently send booking requests and enquiries.</p>
            </div>
            <div className="venue-form-grid">
              <label className="facility-checkbox form-full">
                <input
                  type="checkbox"
                  name="availableForBooking"
                  checked={Boolean(form.availableForBooking)}
                  onChange={handleChange}
                />
                <span className="custom-check" aria-hidden="true">{form.availableForBooking ? '✓' : ''}</span>
                Open & Available for Booking / Enquiry Requests
              </label>
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION M — MEDIA & PORTFOLIO */}
        {/* =================================================================== */}
        {currentSectionIndex === 12 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section M — Media & Portfolio Showcase</h3>
              <p>Upload a cover image and gallery pictures of your completed decoration projects.</p>
            </div>
            <div className="venue-form-grid">
              <label className="form-full">
                Cover Image Direct URL (Optional if uploading file)
                <input
                  name="coverImage"
                  type="url"
                  value={form.coverImage || ''}
                  onChange={handleChange}
                  placeholder="https://..."
                />
              </label>
              <label>
                Upload Cover Image File
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectCover} />
              </label>
              <label>
                Upload Gallery Image Files
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selectGallery} />
              </label>
            </div>

            {(coverPreview || form.coverImage) && (
              <div className="upload-preview" style={{ marginTop: '15px' }}>
                <p className="fw-semibold small text-muted">Cover Image Preview</p>
                <VenueImage src={coverPreview || form.coverImage} alt="Decorator cover preview" />
              </div>
            )}

            {((form.gallery && form.gallery.length > 0) || (galleryPreviews && galleryPreviews.length > 0)) && (
              <div className="upload-gallery-preview" style={{ marginTop: '15px' }}>
                <p className="fw-semibold small text-muted">Gallery Preview</p>
                <div>
                  {form.gallery?.map((img) => (
                    <VenueImage key={img} src={img} alt="Gallery item" />
                  ))}
                  {galleryPreviews?.map((img) => (
                    <VenueImage key={img} src={img} alt="New upload preview" />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* =================================================================== */}
        {/* SECTION N — POLICIES & SUBMIT */}
        {/* =================================================================== */}
        {currentSectionIndex === 13 && (
          <section className="venue-form-section" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="decorator-section-intro">
              <h3>Section N — Policies & Terms Review</h3>
              <p>Specify advance payment terms, cancellation terms, and review before final submission.</p>
            </div>

            {/* Decoration Service Summary Card */}
            <div className="decorator-summary-box">
              <div className="summary-heading">
                <span>📋</span> Decoration Service Summary Review
              </div>
              <div className="summary-grid">
                <div className="summary-item">
                  <div className="summary-label">Business Name</div>
                  <div className="summary-val">{form.businessName || '—'}</div>
                </div>
                <div className="summary-item">
                  <div className="summary-label">City & Experience</div>
                  <div className="summary-val">{form.city || '—'} ({form.yearsOfExperience || 0} yrs)</div>
                </div>
                <div className="summary-item">
                  <div className="summary-label">Starting Price</div>
                  <div className="summary-val">₹{Number(form.startingPrice || 0).toLocaleString('en-IN')}</div>
                </div>
                <div className="summary-item">
                  <div className="summary-label">Pricing Type</div>
                  <div className="summary-val">{form.pricingType || 'Custom Quote'}</div>
                </div>
                <div className="summary-item">
                  <div className="summary-label">Services Selected</div>
                  <div className="summary-val">{form.decorationServices?.length || 0} services</div>
                </div>
                <div className="summary-item">
                  <div className="summary-label">Styles Selected</div>
                  <div className="summary-val">{form.decorationStyles?.length || 0} styles</div>
                </div>
                <div className="summary-item">
                  <div className="summary-label">Packages Configured</div>
                  <div className="summary-val">{form.packages?.length || 0} packages</div>
                </div>
                <div className="summary-item">
                  <div className="summary-label">Booking Acceptance</div>
                  <div className="summary-val" style={{ color: form.availableForBooking ? '#059669' : '#dc2626' }}>
                    {form.availableForBooking ? 'Open for bookings' : 'Closed'}
                  </div>
                </div>
              </div>
            </div>

            <div className="venue-form-grid">
              <label>
                Advance Payment (% or terms)
                <input
                  name="advancePayment"
                  value={form.advancePayment || ''}
                  onChange={handleChange}
                  placeholder="e.g. 30% advance on booking, balance on event day"
                />
              </label>

              <label className="form-full">
                Cancellation & Refund Policy
                <textarea
                  name="cancellationPolicy"
                  value={form.cancellationPolicy || ''}
                  onChange={handleChange}
                  rows="3"
                  placeholder="e.g. Full advance refund if cancelled at least 20 days prior to event date."
                />
              </label>

              <label className="form-full">
                Terms & Conditions
                <textarea
                  name="termsAndConditions"
                  value={form.termsAndConditions || ''}
                  onChange={handleChange}
                  rows="3"
                  placeholder="e.g. Venue access must be granted at least 6 hours before function start time."
                />
              </label>
            </div>
          </section>
        )}
      </div>

      {/* STEPPER NAVIGATION BUTTONS */}
      <div className="decorator-stepper-actions">
        <div>
          <button
            type="button"
            className="btn-stepper-prev"
            onClick={handlePrevious}
            disabled={currentSectionIndex === 0}
            style={{ visibility: currentSectionIndex === 0 ? 'hidden' : 'visible' }}
          >
            &larr; Previous (Section {SECTIONS[Math.max(0, currentSectionIndex - 1)].letter})
          </button>
        </div>

        <div className="d-flex align-items-center gap-3">
          <span className="text-muted small d-none d-md-inline">
            Section {currentSection.letter} of N
          </span>

          {currentSectionIndex < SECTIONS.length - 1 ? (
            <button
              type="button"
              className="btn-stepper-next"
              onClick={handleNext}
            >
              Next: Section {SECTIONS[currentSectionIndex + 1].letter} &rarr;
            </button>
          ) : (
            <button
              type="submit"
              className="btn-stepper-submit"
              disabled={saving}
            >
              {saving ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                  Saving to Database…
                </>
              ) : editing ? (
                '✓ Update Decoration Service'
              ) : (
                '✓ Submit Decoration Service'
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
