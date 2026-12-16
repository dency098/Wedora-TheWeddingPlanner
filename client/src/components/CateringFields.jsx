import { useState } from 'react';
import CateringImage from './CateringImage';
import { uploadFileToServer } from '../services/uploadService';
import PdfPreviewModal from './PdfPreviewModal';

const CATERING_TYPES_OPTIONS = [
  'Full Service Catering',
  'Buffet Catering',
  'Traditional Catering',
  'Premium Catering',
  'Outdoor Catering',
  'Corporate Catering',
  'Wedding Catering',
];

const CUISINES_OPTIONS = [
  'Gujarati',
  'Punjabi',
  'South Indian',
  'Chinese',
  'Maharashtrian',
  'Jain Food',
  'Fast Food',
  'North Indian',
  'Rajasthani',
  'Continental',
  'Italian',
  'Mexican',
  'Mughlai',
  'Other',
];

const FOOD_PREFERENCES_OPTIONS = [
  'Vegetarian',
  'Jain',
  'Swaminarayan',
  'Vegan',
  'Non-Vegetarian',
  'Custom',
];

const MEAL_TYPES_OPTIONS = [
  'Breakfast',
  'Lunch',
  'Dinner',
  'High Tea',
  'Snacks',
  'Welcome Drinks',
];

const PDF_MENU_CATEGORIES = [
  'Breakfast Menu',
  'Standard Lunch Menu',
  'Mocktail Party Menu',
  'Premium Dinner Menu',
  'High Tea & Snacks Menu',
  'Custom / Special Event Menu',
];

const LIVE_COUNTERS_OPTIONS = [
  'Dosa Counter',
  'Chaat Counter',
  'Pasta Counter',
  'Pizza Counter',
  'Jalebi Counter',
  'Pani Puri Counter',
  'Chinese Counter',
  'Live Tandoor',
  'Mocktail Bar',
];

const SERVICE_INCLUSIONS_OPTIONS = [
  'Serving Staff',
  'Crockery',
  'Cutlery',
  'Buffet Setup',
  'Food Counter Setup',
  'Kitchen Setup',
  'Cleaning & Waste Disposal',
];

const STAFFING_OPTIONS = [
  'Catering Boys',
  'Food Warmers',
  'Uniformed Servers',
  'Male Staff',
  'Female Staff',
  'Waste Management & Cleaning',
];

export default function CateringFields({
  form = {},
  setForm,
  fieldErrors = {},
  selectCover,
  selectGallery,
  coverPreview,
  galleryPreviews = [],
}) {
  const [newPackage, setNewPackage] = useState({ packageName: '', description: '', pricePerPlate: '', includedItems: '' });
  
  // PDF Menu Upload State
  const [newPdfMenu, setNewPdfMenu] = useState({
    category: 'Breakfast Menu',
    title: '',
    fileUrl: '',
    fileName: '',
  });
  const [pdfUploadError, setPdfUploadError] = useState('');
  const [pdfUploading, setPdfUploading] = useState(false);
  const [previewModal, setPreviewModal] = useState({
    isOpen: false,
    pdfUrl: '',
    title: '',
    category: '',
    fileName: '',
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handlePolicyChecklistChange = (policyKey, checked) => {
    setForm((prev) => {
      const currentChecklist =
        prev.policiesChecklist && typeof prev.policiesChecklist === 'object' && !Array.isArray(prev.policiesChecklist)
          ? prev.policiesChecklist
          : {};
      return {
        ...prev,
        policiesChecklist: {
          ...currentChecklist,
          [policyKey]: checked,
        },
      };
    });
  };

  const toggleArrayItem = (arrayName, item) => {
    setForm((prev) => {
      const currentList = Array.isArray(prev[arrayName]) ? prev[arrayName] : [];
      const updated = currentList.includes(item)
        ? currentList.filter((i) => i !== item)
        : [...currentList, item];
      return { ...prev, [arrayName]: updated };
    });
  };

  const handlePdfFileSelect = async (e) => {
    const file = e.target.files?.[0];
    setPdfUploadError('');
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setPdfUploadError('Please select a valid PDF document (.pdf).');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setPdfUploadError('PDF file size exceeds 15MB limit.');
      return;
    }

    const suggestedTitle = file.name.replace(/\.[^/.]+$/, '').replaceAll('_', ' ');
    setPdfUploading(true);

    try {
      // Upload directly to server to prevent massive base64 payload
      const result = await uploadFileToServer(file, 'menus');
      if (result && result.url) {
        setNewPdfMenu((prev) => ({
          ...prev,
          fileUrl: result.url,
          fileName: result.fileName || file.name,
          title: prev.title || suggestedTitle,
        }));
      } else {
        throw new Error('Upload returned no URL');
      }
    } catch (uploadErr) {
      console.warn('Server upload failed, falling back to local reader:', uploadErr.message);
      // Fallback to local base64 reader if offline or server error
      const reader = new FileReader();
      reader.onload = () => {
        setNewPdfMenu((prev) => ({
          ...prev,
          fileUrl: reader.result,
          fileName: file.name,
          title: prev.title || suggestedTitle,
        }));
      };
      reader.onerror = () => {
        setPdfUploadError('Failed to read the PDF file locally.');
      };
      reader.readAsDataURL(file);
    } finally {
      setPdfUploading(false);
    }
  };

  const addPdfMenu = () => {
    if (!newPdfMenu.title.trim()) {
      setPdfUploadError('Please provide a title for this PDF menu.');
      return;
    }
    if (!newPdfMenu.fileUrl.trim()) {
      setPdfUploadError('Please choose a PDF file or enter a valid PDF link.');
      return;
    }

    const itemToAdd = {
      category: newPdfMenu.category || 'General Menu',
      title: newPdfMenu.title.trim(),
      fileUrl: newPdfMenu.fileUrl.trim(),
      fileName: newPdfMenu.fileName.trim() || `${newPdfMenu.title.trim()}.pdf`,
      uploadedAt: new Date(),
    };

    setForm((prev) => ({
      ...prev,
      pdfMenus: [...(Array.isArray(prev.pdfMenus) ? prev.pdfMenus : []), itemToAdd],
      // If legacy menuPdf is empty, set it to the first uploaded PDF
      menuPdf: prev.menuPdf || itemToAdd.fileUrl,
    }));

    setNewPdfMenu({
      category: 'Standard Lunch Menu',
      title: '',
      fileUrl: '',
      fileName: '',
    });
    setPdfUploadError('');
  };

  const removePdfMenu = (idx) => {
    setForm((prev) => ({
      ...prev,
      pdfMenus: (Array.isArray(prev.pdfMenus) ? prev.pdfMenus : []).filter((_, i) => i !== idx),
    }));
  };

  const addPackage = () => {
    if (!newPackage.packageName.trim() || !newPackage.pricePerPlate) return;
    setForm((prev) => ({
      ...prev,
      packages: [
        ...(Array.isArray(prev.packages) ? prev.packages : []),
        {
          packageName: newPackage.packageName.trim(),
          description: newPackage.description.trim(),
          pricePerPlate: Number(newPackage.pricePerPlate),
          includedItems: newPackage.includedItems.split(',').map((s) => s.trim()).filter(Boolean),
        },
      ],
    }));
    setNewPackage({ packageName: '', description: '', pricePerPlate: '', includedItems: '' });
  };

  const removePackage = (idx) => {
    setForm((prev) => ({
      ...prev,
      packages: (Array.isArray(prev.packages) ? prev.packages : []).filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="catering-form-sections">
      {/* 01 BASIC INFORMATION */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>01</span>
          <div>
            <h2>Basic Information</h2>
            <p>Submit your catering company details and official kitchen location.</p>
          </div>
        </div>
        <div className="venue-form-grid">
          <label>
            Catering Company / Brand Name *
            <input
              name="companyName"
              value={form.companyName || ''}
              onChange={handleChange}
              placeholder="e.g. Royal Surat Banquet & Caterers"
              required
            />
            {fieldErrors.companyName && <small className="field-error">{fieldErrors.companyName}</small>}
          </label>

          <label>
            Contact Person Name *
            <input
              name="contactPerson"
              value={form.contactPerson || ''}
              onChange={handleChange}
              placeholder="e.g. Ramesh Patel"
              required
            />
            {fieldErrors.contactPerson && <small className="field-error">{fieldErrors.contactPerson}</small>}
          </label>

          <label>
            Contact Phone Number *
            <input
              name="contactPhone"
              value={form.contactPhone || ''}
              onChange={handleChange}
              placeholder="e.g. +91 98251 00000"
              required
            />
          </label>

          <label>
            Official Email Address *
            <input
              type="email"
              name="contactEmail"
              value={form.contactEmail || ''}
              onChange={handleChange}
              placeholder="e.g. contact@royalcaterers.com"
              required
            />
          </label>

          <label>
            City *
            <input
              name="city"
              value={form.city || 'Surat'}
              onChange={handleChange}
              placeholder="e.g. Surat"
              required
            />
          </label>

          <label>
            Area / Locality in Surat *
            <input
              name="area"
              value={form.area || ''}
              onChange={handleChange}
              placeholder="e.g. Adajan / Vesu / Piplod / Varachha"
              required
            />
          </label>

          <label className="form-full">
            Kitchen / Office Address (Full Details) *
            <textarea
              name="kitchenAddress"
              value={form.kitchenAddress || form.address || ''}
              onChange={(e) => {
                handleChange(e);
                setForm((prev) => ({ ...prev, address: e.target.value }));
              }}
              rows="2"
              placeholder="e.g. 104, Royal Culinary Hub, Behind Central Mall, Piplod Main Road, Surat - 395007"
              required
            />
          </label>

          <label className="form-full">
            Brand Story & Culinary Description
            <textarea
              name="description"
              value={form.description || ''}
              onChange={handleChange}
              rows="3"
              placeholder="Describe your catering experience, heritage recipes, kitchen hygiene certifications, and wedding banquet expertise..."
            />
          </label>
        </div>
      </section>

      {/* 02 CREDENTIALS & EXPERIENCE */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>02</span>
          <div>
            <h2>Credentials & Experience (Trust & Food Safety)</h2>
            <p>Provide legal credentials and awards crucial for food safety verification.</p>
          </div>
        </div>
        <div className="venue-form-grid">
          <label>
            Years of Experience *
            <input
              type="number"
              name="yearsOfExperience"
              min="0"
              value={form.yearsOfExperience || ''}
              onChange={handleChange}
              placeholder="e.g. 10"
              required
            />
            <small style={{ color: '#64748b', fontSize: '0.8rem' }}>Display badge: {form.yearsOfExperience ? `${form.yearsOfExperience}+ Years Experience` : 'e.g. 5+ Years'}</small>
          </label>

          <label>
            FSSAI License Number *
            <input
              name="fssaiLicense"
              value={form.fssaiLicense || ''}
              onChange={handleChange}
              placeholder="e.g. 10723001000123 (14-digit FSSAI #)"
              required
            />
            <small style={{ color: '#16a34a', fontWeight: 'bold', fontSize: '0.8rem' }}>
              🛡️ Food Safety & Standards Authority Verification
            </small>
          </label>

          <label>
            FSSAI Validity Date *
            <input
              type="date"
              name="fssaiValidityDate"
              value={form.fssaiValidityDate || ''}
              onChange={handleChange}
              required
            />
            <small style={{ color: '#64748b', fontSize: '0.8rem' }}>License expiry/renewal date</small>
          </label>

          <label className="form-full">
            Awards & Industry Achievements
            <input
              name="awards"
              value={Array.isArray(form.awards) ? form.awards.join(', ') : form.awards || ''}
              onChange={(e) => setForm((prev) => ({ ...prev, awards: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }))}
              placeholder="e.g. Best Wedding Caterer Surat 2024, ISO 22000 Certified, Times Food Award"
            />
          </label>
        </div>
      </section>

      {/* 03 SPECIALIZATION & CAPACITY */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>03</span>
          <div>
            <h2>Specialization & Capacity</h2>
            <p>Select specialized cuisines and guest count handling capacities.</p>
          </div>
        </div>

        <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>
          Cuisine Types (Multi-Select) *:
        </label>
        <div className="facility-checkbox-grid" style={{ marginBottom: '20px' }}>
          {CUISINES_OPTIONS.map((cuisine) => {
            const isChecked = Array.isArray(form.cuisines) && form.cuisines.includes(cuisine);
            return (
              <label key={cuisine} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={Boolean(isChecked)}
                  onChange={() => toggleArrayItem('cuisines', cuisine)}
                />
                <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                {cuisine}
              </label>
            );
          })}
        </div>

        <div className="venue-form-grid">
          <label>
            Starting Price Per Plate (₹) *
            <input
              type="number"
              name="pricePerPlate"
              min="0"
              value={form.pricePerPlate || ''}
              onChange={handleChange}
              placeholder="e.g. 500"
              required
            />
          </label>

          <label>
            Dietary Type *
            <select name="dietaryType" value={form.dietaryType || 'Veg'} onChange={handleChange} required>
              <option value="Veg">100% Pure Vegetarian</option>
              <option value="Non-Veg">Non-Vegetarian</option>
              <option value="Both">Both (Veg & Non-Veg)</option>
            </select>
          </label>

          <label>
            Minimum Guest Capacity *
            <input
              type="number"
              name="minCapacity"
              min="1"
              value={form.minCapacity || ''}
              onChange={handleChange}
              placeholder="e.g. 100"
              required
            />
          </label>

          <label>
            Maximum Serving Capacity per Event *
            <input
              type="number"
              name="maxCapacity"
              min="1"
              value={form.maxCapacity || ''}
              onChange={handleChange}
              placeholder="e.g. 2500"
              required
            />
          </label>

          <label>
            Total Capacity Per Day (All events)
            <input
              type="number"
              name="capacityPerDay"
              min="1"
              value={form.capacityPerDay || ''}
              onChange={handleChange}
              placeholder="e.g. 4000"
            />
          </label>

          <label className="facility-checkbox form-full">
            <input
              type="checkbox"
              name="destinationCatering"
              checked={Boolean(form.destinationCatering)}
              onChange={handleChange}
            />
            <span className="custom-check" aria-hidden="true">{form.destinationCatering ? '✓' : ''}</span>
            Destination Wedding Catering Available (Across Gujarat & Rajasthan)
          </label>
        </div>

        <label style={{ fontWeight: 600, display: 'block', marginTop: '16px', marginBottom: '8px' }}>
          Dietary / Food Preferences Supported:
        </label>
        <div className="facility-checkbox-grid">
          {FOOD_PREFERENCES_OPTIONS.map((fp) => {
            const isChecked = Array.isArray(form.foodPreferences) && form.foodPreferences.includes(fp);
            return (
              <label key={fp} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={Boolean(isChecked)}
                  onChange={() => toggleArrayItem('foodPreferences', fp)}
                />
                <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                {fp}
              </label>
            );
          })}
        </div>
      </section>

      {/* 04 MULTIPLE PDF MENU UPLOADS */}
      <section className="venue-form-section" style={{ border: '2px solid #0284c7', background: '#f0f9ff', borderRadius: '10px', padding: '20px' }}>
        <div className="venue-form-section-heading">
          <span style={{ background: '#0284c7' }}>04</span>
          <div>
            <h2 style={{ color: '#0369a1' }}>Multiple PDF Menu Uploads</h2>
            <p style={{ color: '#0f172a' }}>
              Unlike venue listings, a single PDF cannot hold all catering menus. Upload categorized PDF documents so users can explore detailed breakfast, lunch, mocktail, or dinner menus.
            </p>
          </div>
        </div>

        {/* List of uploaded PDF menus */}
        {Array.isArray(form.pdfMenus) && form.pdfMenus.length > 0 ? (
          <div style={{ display: 'grid', gap: '12px', marginBottom: '20px' }}>
            {form.pdfMenus.map((menu, idx) => (
              <div
                key={idx}
                style={{
                  padding: '14px 18px',
                  background: '#ffffff',
                  border: '1px solid #bae6fd',
                  borderRadius: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '1.8rem' }}>📄</span>
                  <div>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 'bold',
                        textTransform: 'uppercase',
                        padding: '2px 8px',
                        background: '#e0f2fe',
                        color: '#0369a1',
                        borderRadius: '4px',
                      }}
                    >
                      {menu.category}
                    </span>
                    <h4 style={{ margin: '4px 0 2px', fontSize: '1rem', color: '#0f172a' }}>{menu.title}</h4>
                    <small style={{ color: '#64748b' }}>{menu.fileName || 'PDF Document'}</small>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() =>
                      setPreviewModal({
                        isOpen: true,
                        pdfUrl: menu.fileUrl,
                        title: menu.title,
                        category: menu.category,
                        fileName: menu.fileName,
                      })
                    }
                    style={{ fontSize: '0.85rem', padding: '6px 12px', cursor: 'pointer' }}
                  >
                    👁️ Preview PDF
                  </button>
                  <button
                    type="button"
                    className="danger-link"
                    onClick={() => removePdfMenu(idx)}
                    style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#dc2626', fontWeight: 600 }}
                  >
                    🗑️ Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ padding: '16px', background: '#ffffff', borderRadius: '8px', border: '1px dashed #7dd3fc', marginBottom: '20px', textAlign: 'center', color: '#0369a1' }}>
            No categorized PDF menus added yet. Use the form below to upload your menu files (e.g. Breakfast_Menu.pdf, Standard_Lunch_Menu.pdf, Mocktail_Party_Menu.pdf, Premium_Dinner_Menu.pdf).
          </div>
        )}

        {/* Add new PDF menu card */}
        <div style={{ background: '#ffffff', padding: '20px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
          <h4 style={{ margin: '0 0 12px', fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>+ Add Categorized PDF Menu</h4>
          
          {pdfUploadError && (
            <div style={{ padding: '8px 12px', background: '#fee2e2', color: '#b91c1c', borderRadius: '6px', marginBottom: '12px', fontSize: '0.85rem' }}>
              {pdfUploadError}
            </div>
          )}

          <div className="venue-form-grid">
            <label>
              Menu Category *
              <select
                value={newPdfMenu.category}
                onChange={(e) => setNewPdfMenu({ ...newPdfMenu, category: e.target.value })}
              >
                {PDF_MENU_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </label>

            <label>
              Menu Title / Display Name *
              <input
                value={newPdfMenu.title}
                onChange={(e) => setNewPdfMenu({ ...newPdfMenu, title: e.target.value })}
                placeholder="e.g. Royal Breakfast Buffet Menu"
              />
            </label>

            <label>
              Upload PDF File (.pdf)
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handlePdfFileSelect}
                disabled={pdfUploading}
              />
              <small style={{ color: pdfUploading ? '#0284c7' : '#64748b', fontSize: '0.8rem', fontWeight: pdfUploading ? 600 : 400 }}>
                {pdfUploading ? '⏳ Uploading and processing PDF file…' : 'Upload from your computer (Max 15MB)'}
              </small>
            </label>

            <label>
              OR Direct PDF URL / Cloud Link
              <input
                type="url"
                value={newPdfMenu.fileUrl}
                onChange={(e) => setNewPdfMenu({ ...newPdfMenu, fileUrl: e.target.value, fileName: e.target.value.split('/').pop() || 'menu.pdf' })}
                placeholder="https://..."
              />
              <small style={{ color: '#64748b', fontSize: '0.8rem' }}>Google Drive, Cloudinary, or website link</small>
            </label>

            <div className="form-full" style={{ marginTop: '8px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="primary-button"
                onClick={addPdfMenu}
                disabled={pdfUploading}
                style={{ background: '#0284c7', borderColor: '#0284c7' }}
              >
                {pdfUploading ? '⏳ Uploading…' : '📑 Attach PDF Menu to Profile'}
              </button>
              {newPdfMenu.fileUrl && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() =>
                    setPreviewModal({
                      isOpen: true,
                      pdfUrl: newPdfMenu.fileUrl,
                      title: newPdfMenu.title || 'Selected Menu',
                      category: newPdfMenu.category,
                      fileName: newPdfMenu.fileName,
                    })
                  }
                  style={{ fontSize: '0.85rem', padding: '8px 14px', cursor: 'pointer' }}
                >
                  👁️ Preview Selected PDF
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 05 MENU PACKAGES & LIVE COUNTERS */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>05</span>
          <div>
            <h2>Menu Packages & Live Food Stalls</h2>
            <p>Add fixed per-plate packages and interactive live stalls.</p>
          </div>
        </div>

        {Array.isArray(form.packages) && form.packages.length > 0 && (
          <div style={{ display: 'grid', gap: '10px', marginBottom: '15px' }}>
            {form.packages.map((pkg, idx) => (
              <div key={idx} style={{ padding: '12px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{pkg.packageName} — ₹{pkg.pricePerPlate} / plate</strong>
                  <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.85rem' }}>{pkg.description || pkg.includedItems?.join(', ')}</p>
                </div>
                <button type="button" className="danger-link" onClick={() => removePackage(idx)}>Delete</button>
              </div>
            ))}
          </div>
        )}

        <div className="venue-form-grid" style={{ background: '#f8fafc', padding: '15px', borderRadius: '6px', marginBottom: '20px' }}>
          <label>
            Package Name
            <input value={newPackage.packageName} onChange={(e) => setNewPackage({ ...newPackage, packageName: e.target.value })} placeholder="e.g. Royal Gujarati Package" />
          </label>
          <label>
            Price Per Plate (₹)
            <input type="number" min="0" value={newPackage.pricePerPlate} onChange={(e) => setNewPackage({ ...newPackage, pricePerPlate: e.target.value })} placeholder="e.g. 750" />
          </label>
          <label className="form-full">
            Inclusions / Courses (comma separated)
            <input value={newPackage.includedItems} onChange={(e) => setNewPackage({ ...newPackage, includedItems: e.target.value })} placeholder="e.g. 2 Welcome Drinks, 3 Starters, 4 Mains, 2 Traditional Sweets" />
          </label>
          <div className="form-full">
            <button type="button" className="secondary-button" onClick={addPackage}>+ Add Package</button>
          </div>
        </div>

        <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>Live Counters Offered:</label>
        <div className="facility-checkbox-grid">
          {LIVE_COUNTERS_OPTIONS.map((lc) => {
            const isChecked = Array.isArray(form.liveCounters) && form.liveCounters.includes(lc);
            return (
              <label key={lc} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                <input type="checkbox" checked={Boolean(isChecked)} onChange={() => toggleArrayItem('liveCounters', lc)} />
                <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                {lc}
              </label>
            );
          })}
        </div>
      </section>

      {/* 06 TERMS, CONDITIONS & SERVICE CHECKBOXES */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>06</span>
          <div>
            <h2>Terms, Conditions & Service Checkboxes</h2>
            <p>Advance payment, cancellation policies, cutlery/croc-bag terms, and staff guidelines.</p>
          </div>
        </div>

        <div className="venue-form-grid">
          <label className="form-full">
            Advance Booking Payment Policy *
            <textarea
              name="advancePayment"
              value={form.advancePayment || ''}
              onChange={handleChange}
              rows="2"
              placeholder="e.g. 30% advance deposit required upon confirmation. Remaining balance 7 days prior to event."
              required
            />
          </label>

          <label className="form-full">
            Cancellation & Refund Policy *
            <textarea
              name="cancellationPolicy"
              value={form.cancellationPolicy || ''}
              onChange={handleChange}
              rows="2"
              placeholder="e.g. Full advance refund if cancelled 30+ days prior. 50% refund between 15-30 days. Non-refundable within 14 days."
              required
            />
          </label>

          <label className="form-full">
            Cutlery, Crockery & Croc-Bag Terms *
            <textarea
              name="cutleryPolicy"
              value={form.cutleryPolicy || ''}
              onChange={handleChange}
              rows="2"
              placeholder="e.g. Premium Bone China / Melamine crockery with stainless steel cutlery included. Croc-bag collection and cleaning handled by our team."
            />
          </label>

          <label className="form-full">
            Staff Management & Hygiene Guidelines *
            <textarea
              name="staffGuidelines"
              value={form.staffGuidelines || ''}
              onChange={handleChange}
              rows="2"
              placeholder="e.g. Professional waitstaff in clean black & white uniform, chef hats, and food safety gloves. Ratio of 1 staff per 25 guests."
            />
          </label>

          <label className="form-full">
            Event Service Conditions & Setup Guidelines *
            <textarea
              name="serviceConditions"
              value={form.serviceConditions || ''}
              onChange={handleChange}
              rows="2"
              placeholder="e.g. Kitchen setup commences 4 hours prior. Food warmers and live counters maintained throughout event duration."
            />
          </label>
        </div>

        {/* Staffing and Service Checkboxes */}
        <div style={{ marginTop: '20px' }}>
          <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>Staffing Options Provided:</label>
          <div className="facility-checkbox-grid" style={{ marginBottom: '20px' }}>
            {STAFFING_OPTIONS.map((staff) => {
              const isChecked = Array.isArray(form.staffingOptions) && form.staffingOptions.includes(staff);
              return (
                <label key={staff} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                  <input type="checkbox" checked={Boolean(isChecked)} onChange={() => toggleArrayItem('staffingOptions', staff)} />
                  <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                  {staff}
                </label>
              );
            })}
          </div>

          <label style={{ fontWeight: 600, display: 'block', marginBottom: '8px' }}>Service Inclusions:</label>
          <div className="facility-checkbox-grid" style={{ marginBottom: '20px' }}>
            {SERVICE_INCLUSIONS_OPTIONS.map((si) => {
              const isChecked = Array.isArray(form.serviceInclusions) && form.serviceInclusions.includes(si);
              return (
                <label key={si} className={`facility-checkbox ${isChecked ? 'checked' : ''}`}>
                  <input type="checkbox" checked={Boolean(isChecked)} onChange={() => toggleArrayItem('serviceInclusions', si)} />
                  <span className="custom-check" aria-hidden="true">{isChecked ? '✓' : ''}</span>
                  {si}
                </label>
              );
            })}
          </div>

          {/* Verification Agreements Checkboxes */}
          <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <h4 style={{ margin: '0 0 10px', fontSize: '0.9rem', color: '#1e293b' }}>Vendor Compliance Declarations:</h4>
            
            <div style={{ display: 'grid', gap: '8px' }}>
              <label className="facility-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(form.policiesChecklist?.advancePaymentTerms)}
                  onChange={(e) => handlePolicyChecklistChange('advancePaymentTerms', e.target.checked)}
                />
                <span className="custom-check" aria-hidden="true">{form.policiesChecklist?.advancePaymentTerms ? '✓' : ''}</span>
                Advance booking payment milestone policy agreed
              </label>

              <label className="facility-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(form.policiesChecklist?.cancellationPolicyAgreed)}
                  onChange={(e) => handlePolicyChecklistChange('cancellationPolicyAgreed', e.target.checked)}
                />
                <span className="custom-check" aria-hidden="true">{form.policiesChecklist?.cancellationPolicyAgreed ? '✓' : ''}</span>
                Cancellation and refund policy terms confirmed
              </label>

              <label className="facility-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(form.policiesChecklist?.cutleryTermsAgreed)}
                  onChange={(e) => handlePolicyChecklistChange('cutleryTermsAgreed', e.target.checked)}
                />
                <span className="custom-check" aria-hidden="true">{form.policiesChecklist?.cutleryTermsAgreed ? '✓' : ''}</span>
                Cutlery, crockery, and croc-bag management protocol accepted
              </label>

              <label className="facility-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(form.policiesChecklist?.staffGuidelinesAgreed)}
                  onChange={(e) => handlePolicyChecklistChange('staffGuidelinesAgreed', e.target.checked)}
                />
                <span className="custom-check" aria-hidden="true">{form.policiesChecklist?.staffGuidelinesAgreed ? '✓' : ''}</span>
                Staff management and kitchen hygiene guidelines affirmed
              </label>

              <label className="facility-checkbox">
                <input
                  type="checkbox"
                  checked={Boolean(form.policiesChecklist?.serviceConditionsAgreed)}
                  onChange={(e) => handlePolicyChecklistChange('serviceConditionsAgreed', e.target.checked)}
                />
                <span className="custom-check" aria-hidden="true">{form.policiesChecklist?.serviceConditionsAgreed ? '✓' : ''}</span>
                Event banquet service conditions accepted
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* 07 MEDIA GALLERY */}
      <section className="venue-form-section">
        <div className="venue-form-section-heading">
          <span>07</span>
          <div>
            <h2>Media Gallery</h2>
            <p>Upload catering photos, buffet spreads, and live counter pictures.</p>
          </div>
        </div>
        <div className="venue-form-grid">
          <label className="form-full">
            Cover Image URL
            <input name="coverImage" type="text" value={form.coverImage || ''} onChange={handleChange} placeholder="https://... or /uploads/demo/..." />
          </label>
          <label>
            Upload Cover Image
            <input type="file" accept="image/*" onChange={selectCover} />
          </label>
          <label>
            Upload Gallery Images
            <input type="file" accept="image/*" multiple onChange={selectGallery} />
          </label>
        </div>

        {(coverPreview || form.coverImage) && (
          <div className="upload-preview" style={{ marginTop: '15px' }}>
            <p>Cover Preview</p>
            <CateringImage
              className="catering-detail-image"
              src={coverPreview || form.coverImage}
              alt="Catering cover preview"
            />
          </div>
        )}
        {((Array.isArray(form.gallery) && form.gallery.length > 0) || galleryPreviews.length > 0) && (
          <div className="upload-gallery-preview mt-3">
            <p>Gallery Preview</p>
            <div className="catering-gallery-preview">
              {(Array.isArray(form.gallery) ? form.gallery : []).map((image) => (
                <CateringImage key={image} src={image} alt="Catering service gallery" />
              ))}
              {galleryPreviews.map((image) => (
                <CateringImage key={image} src={image} alt="New catering service gallery" />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Interactive PDF Preview Modal */}
      <PdfPreviewModal
        isOpen={previewModal.isOpen}
        onClose={() => setPreviewModal((prev) => ({ ...prev, isOpen: false }))}
        pdfUrl={previewModal.pdfUrl}
        title={previewModal.title}
        category={previewModal.category}
        fileName={previewModal.fileName}
      />
    </div>
  );
}
