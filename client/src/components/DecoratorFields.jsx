import { useState } from 'react';
import VenueImage from './VenueImage';
import PdfPreviewModal from './PdfPreviewModal';
import { uploadFileToServer } from '../services/uploadService';

const BROCHURE_CATEGORIES = ['Decoration Brochure', 'Package Catalog', 'Portfolio', 'Other'];
const DECORATION_SERVICE_OPTIONS = [
  'Wedding Decor',
  'Mandap',
  'Stage',
  'Floral Design',
  'Lighting',
  'Entrance Gate',
  'Table Centerpieces',
  'Car Decoration',
  'Ceiling Decoration',
  'Backdrop',
  'Welcome Area',
  'Haldi Decor',
  'Mehendi Decor',
  'Reception Decor',
  'Sangeet Decor',
  'Tent / Outdoor Decor',
  'Room Decoration',
];
const DECORATION_STYLE_OPTIONS = [
  'Traditional',
  'Modern',
  'Floral',
  'Royal / Vintage',
  'Minimalist',
  'Bohemian',
  'Destination / Beach',
  'Rustic',
  'Luxury',
  'Pastel',
  'Contemporary',
  'Theme-Based',
];
const EVENT_TYPE_OPTIONS = [
  'Wedding',
  'Reception',
  'Mehendi',
  'Sangeet',
  'Haldi',
  'Engagement',
  'Roka',
  'Cocktail',
  'Ceremony',
  'Birthday / Other Events',
];

const parseList = (value) =>
  (Array.isArray(value) ? value : String(value || '').split(','))
    .map((item) => item.trim())
    .filter(Boolean);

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
  const [newPackage, setNewPackage] = useState({ packageName: '', price: '', includes: '' });
  const [pendingTags, setPendingTags] = useState({
    decorationServices: '',
    decorationStyles: '',
    eventTypes: '',
  });
  const [newBrochure, setNewBrochure] = useState({
    category: BROCHURE_CATEGORIES[0],
    title: '',
    fileUrl: '',
    fileName: '',
  });
  const [pdfUploadError, setPdfUploadError] = useState('');
  const [pdfUploading, setPdfUploading] = useState(false);
  const [previewPdf, setPreviewPdf] = useState(null);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox'
        ? checked
        : name === 'availableForBooking'
        ? value === 'true'
        : value,
    }));
  };

  const handlePdfFileSelect = async (event) => {
    const file = event.target.files?.[0];
    setPdfUploadError('');
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setPdfUploadError('Please select a PDF document.');
      event.target.value = '';
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setPdfUploadError('PDF file size exceeds the 15MB limit.');
      event.target.value = '';
      return;
    }

    const suggestedTitle = file.name.replace(/\.[^/.]+$/, '').replaceAll('_', ' ');
    setPdfUploading(true);
    try {
      const result = await uploadFileToServer(file, 'decoration-catalogs');
      if (!result?.url) throw new Error('The upload did not return a file URL.');
      setNewBrochure((current) => ({
        ...current,
        fileUrl: result.url,
        fileName: result.fileName || file.name,
        title: current.title || suggestedTitle,
      }));
    } catch (error) {
      setPdfUploadError(error.response?.data?.message || error.message || 'Could not upload the PDF.');
    } finally {
      setPdfUploading(false);
      event.target.value = '';
    }
  };

  const addBrochure = () => {
    if (!newBrochure.title.trim()) {
      setPdfUploadError('Enter a title for this brochure.');
      return;
    }
    if (!newBrochure.fileUrl.trim()) {
      setPdfUploadError('Upload a PDF or enter a PDF link.');
      return;
    }

    const brochure = {
      category: newBrochure.category,
      title: newBrochure.title.trim(),
      fileUrl: newBrochure.fileUrl.trim(),
      fileName: newBrochure.fileName.trim() || `${newBrochure.title.trim()}.pdf`,
      uploadedAt: new Date(),
    };
    setForm((current) => ({
      ...current,
      pdfBrochures: [...(Array.isArray(current.pdfBrochures) ? current.pdfBrochures : []), brochure],
    }));
    setNewBrochure({ category: BROCHURE_CATEGORIES[0], title: '', fileUrl: '', fileName: '' });
    setPdfUploadError('');
  };

  const removeBrochure = (index) => {
    setForm((current) => ({
      ...current,
      pdfBrochures: (current.pdfBrochures || []).filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const addPackage = () => {
    const price = Number(newPackage.price);
    if (!newPackage.packageName.trim() || newPackage.price === '' || !Number.isFinite(price) || price < 0) return;
    const includes = parseList(newPackage.includes);
    setForm((current) => ({
      ...current,
      packages: [
        ...(Array.isArray(current.packages) ? current.packages : []),
        {
          packageName: newPackage.packageName.trim(),
          price,
          description: includes.join(', '),
          includes,
        },
      ],
    }));
    setNewPackage({ packageName: '', price: '', includes: '' });
  };

  const removePackage = (index) => {
    setForm((current) => ({
      ...current,
      packages: (current.packages || []).filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const addTag = (field) => {
    const tag = pendingTags[field];
    if (!tag) return;
    setForm((current) => {
      const selected = Array.isArray(current[field]) ? current[field] : [];
      return selected.includes(tag) ? current : { ...current, [field]: [...selected, tag] };
    });
    setPendingTags((current) => ({ ...current, [field]: '' }));
  };

  const removeTag = (field, tag) => {
    setForm((current) => ({
      ...current,
      [field]: (Array.isArray(current[field]) ? current[field] : []).filter((item) => item !== tag),
    }));
  };

  return (
    <div className="catering-form-sections">
      {Object.keys(fieldErrors).length > 0 && (
        <div className="venue-alert error" role="alert">
          Please correct the highlighted fields before submitting.
        </div>
      )}

      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>01</span>
          <div>
            <h2>Basic Information</h2>
            <p>Share your studio, contact, and experience details.</p>
          </div>
        </div>
        <div className="venue-form-grid">
          <label>
            Decoration Business Name *
            <input name="businessName" value={form.businessName || ''} onChange={handleChange} maxLength="120" placeholder="e.g. Royal Blooms & Decor" required />
            <FieldError value={fieldErrors.businessName} />
          </label>
          <label>
            Years of Experience
            <input type="number" name="yearsOfExperience" min="0" value={form.yearsOfExperience ?? ''} onChange={handleChange} placeholder="e.g. 5" />
            <FieldError value={fieldErrors.yearsOfExperience} />
          </label>
          <label>
            Contact Number *
            <input name="contactNumber" value={form.contactNumber || ''} onChange={handleChange} placeholder="e.g. +91 98765 43210" required />
            <FieldError value={fieldErrors.contactNumber} />
          </label>
          <label>
            Email Address *
            <input type="email" name="email" value={form.email || ''} onChange={handleChange} placeholder="e.g. hello@royalblooms.com" required />
            <FieldError value={fieldErrors.email} />
          </label>
          <label>
            City *
            <input name="city" value={form.city || ''} onChange={handleChange} placeholder="e.g. Surat" required />
            <FieldError value={fieldErrors.city} />
          </label>
          <label>Area<input name="area" value={form.area || ''} onChange={handleChange} placeholder="e.g. Vesu" /></label>
          <label className="form-full">
            Business Description *
            <textarea name="description" value={form.description || ''} onChange={handleChange} rows="3" maxLength="5000" placeholder="Describe your decoration services, experience, and signature designs..." required />
            <FieldError value={fieldErrors.description} />
          </label>
        </div>
      </section>

      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>02</span>
          <div>
            <h2>Services &amp; Pricing</h2>
            <p>Describe your specialties and the events you serve. Separate multiple items with commas.</p>
          </div>
        </div>
        <div className="venue-form-grid">
          <div className="form-full">
            <TagPicker
              label="Decoration Services *"
              field="decorationServices"
              options={DECORATION_SERVICE_OPTIONS}
              selected={form.decorationServices || []}
              value={pendingTags.decorationServices}
              error={fieldErrors.decorationServices}
              onChange={(value) => setPendingTags((current) => ({ ...current, decorationServices: value }))}
              onAdd={() => addTag('decorationServices')}
              onRemove={(tag) => removeTag('decorationServices', tag)}
            />
          </div>
          <div className="form-full">
            <TagPicker
              label="Styles & Themes"
              field="decorationStyles"
              options={DECORATION_STYLE_OPTIONS}
              selected={form.decorationStyles || []}
              value={pendingTags.decorationStyles}
              onChange={(value) => setPendingTags((current) => ({ ...current, decorationStyles: value }))}
              onAdd={() => addTag('decorationStyles')}
              onRemove={(tag) => removeTag('decorationStyles', tag)}
            />
          </div>
          <div className="form-full">
            <TagPicker
              label="Event Types"
              field="eventTypes"
              options={EVENT_TYPE_OPTIONS}
              selected={form.eventTypes || []}
              value={pendingTags.eventTypes}
              onChange={(value) => setPendingTags((current) => ({ ...current, eventTypes: value }))}
              onAdd={() => addTag('eventTypes')}
              onRemove={(tag) => removeTag('eventTypes', tag)}
            />
          </div>
          <label>
            Starting Price (₹) *
            <input type="number" name="startingPrice" min="0" value={form.startingPrice ?? ''} onChange={handleChange} required />
            <FieldError value={fieldErrors.startingPrice} />
          </label>
          <label>
            Pricing Model
            <select name="pricingType" value={form.pricingType || 'Custom Quote'} onChange={handleChange}>
              <option value="Per Event">Per Event</option>
              <option value="Decoration Package">Decoration Package</option>
              <option value="Custom Quote">Custom Quote</option>
            </select>
          </label>
          <label>
            Minimum Guests
            <input type="number" name="minGuests" min="1" value={form.minGuests ?? ''} onChange={handleChange} />
          </label>
          <label>
            Maximum Guests
            <input type="number" name="maxGuests" min="1" value={form.maxGuests ?? ''} onChange={handleChange} />
            <FieldError value={fieldErrors.maxGuests} />
          </label>
          <label>
            Booking Availability
            <select name="availableForBooking" value={String(form.availableForBooking !== false)} onChange={handleChange}>
              <option value="true">Available</option>
              <option value="false">Unavailable</option>
            </select>
          </label>
        </div>
      </section>

      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>03</span>
          <div>
            <h2>PDF Brochure &amp; Catalog</h2>
            <p>Upload or link brochures for clients to preview and download.</p>
          </div>
        </div>

        {(form.pdfBrochures || []).length > 0 ? (
          <div className="d-grid gap-2 mb-3">
            {form.pdfBrochures.map((brochure, index) => (
              <div className="p-3 rounded border d-flex justify-content-between align-items-center flex-wrap gap-2" key={`${brochure.fileUrl}-${index}`}>
                <div>
                  <strong className="d-block">{brochure.title}</strong>
                  <small className="text-muted">{brochure.category} · {brochure.fileName || 'PDF document'}</small>
                </div>
                <div className="d-flex gap-2">
                  <button type="button" className="secondary-button" onClick={() => setPreviewPdf(brochure)}>Preview</button>
                  <button type="button" className="danger-link" onClick={() => removeBrochure(index)}>Remove</button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted small">No brochures added yet. PDF upload is optional.</p>
        )}

        {pdfUploadError && <div className="venue-alert error" role="alert">{pdfUploadError}</div>}
        <div className="venue-form-grid">
          <label>
            Catalog Type
            <select
              value={newBrochure.category}
              onChange={(event) => setNewBrochure((current) => ({ ...current, category: event.target.value }))}
            >
              {BROCHURE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
          <label>
            Brochure Title *
            <input
              value={newBrochure.title}
              onChange={(event) => setNewBrochure((current) => ({ ...current, title: event.target.value }))}
              placeholder="e.g. Wedding Decor Collection"
            />
          </label>
          <label>
            Upload PDF (maximum 15MB)
            <input type="file" accept="application/pdf,.pdf" onChange={handlePdfFileSelect} disabled={pdfUploading || saving} />
            <small>{pdfUploading ? 'Uploading PDF…' : 'Choose a PDF from your device.'}</small>
          </label>
          <label>
            Or PDF Link
            <input
              type="url"
              value={newBrochure.fileUrl}
              onChange={(event) => setNewBrochure((current) => ({
                ...current,
                fileUrl: event.target.value,
                fileName: event.target.value.split('/').pop() || 'catalog.pdf',
              }))}
              placeholder="https://..."
            />
          </label>
          <div className="form-full d-flex gap-2 flex-wrap align-items-center">
            <button type="button" className="primary-button" onClick={addBrochure} disabled={pdfUploading || saving}>
              {pdfUploading ? 'Uploading…' : 'Add PDF to Service'}
            </button>
            {newBrochure.fileUrl && (
              <button type="button" className="secondary-button" onClick={() => setPreviewPdf(newBrochure)}>
                Preview Selected PDF
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>04</span>
          <div>
            <h2>Decoration Packages</h2>
            <p>Add optional fixed-price packages and list what each includes.</p>
          </div>
        </div>

        {(form.packages || []).length > 0 && (
          <div className="d-grid gap-2 mb-3">
            {form.packages.map((pkg, index) => (
              <div className="p-3 rounded border d-flex justify-content-between align-items-start gap-2" key={`${pkg.packageName}-${index}`}>
                <div>
                  <strong>{pkg.packageName} — ₹{Number(pkg.price || 0).toLocaleString('en-IN')}</strong>
                  {(pkg.description || pkg.includes?.length > 0) && (
                    <p className="small text-muted mb-0 mt-1">{pkg.description || pkg.includes.join(', ')}</p>
                  )}
                </div>
                <button type="button" className="danger-link" onClick={() => removePackage(index)}>Remove</button>
              </div>
            ))}
          </div>
        )}

        <div className="venue-form-grid p-3 rounded" style={{ background: '#f8fafc' }}>
          <label>
            Package Name
            <input
              value={newPackage.packageName}
              onChange={(event) => setNewPackage((current) => ({ ...current, packageName: event.target.value }))}
              placeholder="e.g. Elegant Mandap & Stage"
            />
          </label>
          <label>
            Package Price (₹)
            <input
              type="number"
              min="0"
              value={newPackage.price}
              onChange={(event) => setNewPackage((current) => ({ ...current, price: event.target.value }))}
              placeholder="e.g. 50000"
            />
          </label>
          <label className="form-full">
            Inclusions (comma separated)
            <input
              value={newPackage.includes}
              onChange={(event) => setNewPackage((current) => ({ ...current, includes: event.target.value }))}
              placeholder="e.g. Mandap Setup, Stage Backdrop, Entrance Arch"
            />
          </label>
          <div className="form-full">
            <button type="button" className="secondary-button" onClick={addPackage} disabled={saving}>+ Add Package</button>
          </div>
        </div>
      </section>

      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>05</span>
          <div>
            <h2>Portfolio &amp; Policies</h2>
            <p>Optionally add project images, service areas, and booking terms.</p>
          </div>
        </div>
        <div className="venue-form-grid">
          <label className="form-full">
            Service Areas (comma separated)
            <input
              name="serviceAreasText"
              value={form.serviceAreasText ?? parseList(form.serviceAreas).join(', ')}
              onChange={handleChange}
              placeholder="e.g. Surat, Navsari, Ahmedabad"
            />
          </label>
          <label className="form-full">
            Cover Image URL (optional)
            <input type="text" name="coverImage" value={form.coverImage || ''} onChange={handleChange} placeholder="https://... or /uploads/demo/..." />
          </label>
          <label>
            Upload Cover Image
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectCover} />
          </label>
          <label>
            Upload Gallery Images
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selectGallery} />
          </label>
          <label>
            Advance Payment Terms
            <input name="advancePayment" value={form.advancePayment || ''} onChange={handleChange} placeholder="e.g. 30% advance on confirmation" />
          </label>
          <label className="form-full">
            Cancellation Policy
            <textarea name="cancellationPolicy" value={form.cancellationPolicy || ''} onChange={handleChange} rows="2" />
          </label>
          <label className="form-full">
            Terms &amp; Conditions
            <textarea name="termsAndConditions" value={form.termsAndConditions || ''} onChange={handleChange} rows="2" />
          </label>
        </div>

        {(coverPreview || form.coverImage) && (
          <div className="upload-preview mt-3">
            <p className="small text-muted">Cover Preview</p>
            <VenueImage src={coverPreview || form.coverImage} alt="Decoration service cover" />
          </div>
        )}
        {((form.gallery || []).length > 0 || galleryPreviews.length > 0) && (
          <div className="upload-gallery-preview mt-3">
            <p className="small text-muted">Gallery Preview</p>
            <div>
              {(form.gallery || []).map((image) => <VenueImage key={image} src={image} alt="Decoration project" />)}
              {galleryPreviews.map((image) => <VenueImage key={image} src={image} alt="New decoration project" />)}
            </div>
          </div>
        )}
      </section>

      <div className="venue-form-submit-row">
        <p>New or edited listings will be submitted for admin review.</p>
        <button className="primary-button" type="submit" data-service-submit disabled={saving}>
          {saving ? 'Saving service…' : editing ? 'Save Decoration Service' : 'Submit Decoration Service'}
        </button>
      </div>

      <PdfPreviewModal
        isOpen={Boolean(previewPdf)}
        onClose={() => setPreviewPdf(null)}
        pdfUrl={previewPdf?.fileUrl || ''}
        title={previewPdf?.title || 'Decoration Catalog'}
        category={previewPdf?.category || 'Decoration Catalog'}
        fileName={previewPdf?.fileName || 'decoration-catalog.pdf'}
      />
    </div>
  );
}

function FieldError({ value }) {
  return value ? <small className="field-error">{value}</small> : null;
}

function TagPicker({ label, field, options, selected, value, error, onChange, onAdd, onRemove }) {
  const selectedValues = Array.isArray(selected) ? selected : [];
  return (
    <div>
      <label htmlFor={`${field}-select`}>{label}</label>
      <div className="d-flex gap-2 align-items-end">
        <select
          id={`${field}-select`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Choose an option</option>
          {options.map((option) => (
            <option key={option} value={option} disabled={selectedValues.includes(option)}>
              {option}{selectedValues.includes(option) ? ' (Added)' : ''}
            </option>
          ))}
        </select>
        <button type="button" className="secondary-button" onClick={onAdd} disabled={!value || selectedValues.includes(value)}>
          Add
        </button>
      </div>
      {selectedValues.length > 0 ? (
        <div className="d-flex flex-wrap gap-2 mt-2" aria-label={`Selected ${label}`}>
          {selectedValues.map((tag) => (
            <span className="vv-tag d-inline-flex align-items-center gap-1" key={tag}>
              {tag}
              <button
                type="button"
                onClick={() => onRemove(tag)}
                aria-label={`Remove ${tag}`}
                style={{ border: 0, padding: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', lineHeight: 1 }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : (
        <small className="text-muted d-block mt-2">No options selected yet.</small>
      )}
      <FieldError value={error} />
    </div>
  );
}
