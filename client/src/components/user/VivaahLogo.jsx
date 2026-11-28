import wedoraLogo from '../../assets/wedora-logo.png (2).png';
import wedoraFooterLogo from '../../assets/wedora-footer.png';
import './VivaahLogo.css';

const PLACEMENT_CONFIG = {
  navbar: {
    className: 'wedora-logo-img--navbar',
    src: wedoraLogo,
  },
  auth: {
    className: 'wedora-logo-img--auth',
    src: wedoraLogo,
  },
  sidebar: {
    className: 'wedora-logo-img--sidebar',
    src: wedoraFooterLogo,
  },
  footer: {
    className: 'wedora-logo-img--footer',
    src: wedoraFooterLogo,
  },
};

/**
 * Shared Wedora brand logo component used across the user-facing navbar,
 * authentication pages, couple dashboard sidebar, and footer.
 */
export default function VivaahLogo({ placement = 'auth', compact = false, className = '' }) {
  const resolvedPlacement =
    placement && PLACEMENT_CONFIG[placement]
      ? placement
      : compact
      ? 'sidebar'
      : 'auth';
  const { className: sizeClass, src } = PLACEMENT_CONFIG[resolvedPlacement];

  return (
    <span className={`wedora-logo-wrap ${className}`.trim()}>
      <img
        src={src}
        alt="Wedora Weddings"
        className={`wedora-logo-img ${sizeClass}`}
      />
    </span>
  );
}
