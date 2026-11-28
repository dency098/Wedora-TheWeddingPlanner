const DEFAULT_THEME_IMAGES = {
  floral: '/images/indian-bridal-celebration.jpg',
  photography: '/images/indian-ceremony-decor.jpg',
  calendar: '/images/indian-mandap-hero.jpg',
  document: '/images/indian-engagement-ceremony.jpg',
  location: '/images/indian-wedding-pheras.jpg',
  culinary: '/images/indian-catering-feast.jpg',
  decor: '/images/indian-haldi-ceremony.jpg',
  bell: '/images/indian-sangeet-evening.jpg',
};

const TONE_MAP = {
  'dusty-pink': 'pink',
  'deep-rose': 'duo',
  'muted-blue': 'blue',
  'deep-peach': 'peach',
  'soft-plum': 'yellow',
  pink: 'pink',
  blue: 'blue',
  peach: 'peach',
  yellow: 'yellow',
  duo: 'duo',
};

export default function WedoraPageBanner({
  theme = 'floral',
  tone = 'pink',
  image = '',
  imageAlt = 'Indian wedding celebration',
  kicker = '',
  title = '',
  titleAs = 'h1',
  subtitle = '',
  actions = null,
  leading = null,
  badges = null,
  insideContainer = false,
  compact = false,
  className = '',
}) {
  const TitleTag = titleAs;
  const resolvedTone = TONE_MAP[tone] || 'pink';
  const bannerImage = image || DEFAULT_THEME_IMAGES[theme] || DEFAULT_THEME_IMAGES.floral;

  const bannerNode = (
    <section
      className={`wd-page-banner wd-page-banner--${resolvedTone} ${compact ? 'wd-page-banner--compact' : ''} ${className}`.trim()}
    >
      <img
        src={bannerImage}
        alt={imageAlt}
        className="wd-page-banner-bg"
        loading="eager"
      />
      <div className="wd-page-banner-overlay" aria-hidden="true" />

      <div className="wd-page-banner-body d-flex justify-content-between align-items-center flex-wrap gap-3">
        <div className="d-flex align-items-center gap-3 min-w-0" style={{ maxWidth: '680px' }}>
          {leading && <div className="flex-shrink-0">{leading}</div>}
          <div className="min-w-0">
            {kicker && <span className="wd-banner-kicker">{kicker}</span>}
            {title && (
              <TitleTag className={`${compact ? 'h3' : 'h2'} wd-banner-title fw-bold mt-1 mb-1`}>
                {title}
              </TitleTag>
            )}
            {subtitle && (
              <p className="wd-banner-subtitle small mb-0">
                {subtitle}
              </p>
            )}
            {badges && <div className="d-flex flex-wrap gap-2 mt-2">{badges}</div>}
          </div>
        </div>

        {actions && <div className="wd-banner-actions d-flex flex-wrap gap-2 flex-shrink-0">{actions}</div>}
      </div>
    </section>
  );

  if (insideContainer) {
    return bannerNode;
  }

  return (
    <div className="container pt-3 pt-md-4">
      {bannerNode}
    </div>
  );
}
