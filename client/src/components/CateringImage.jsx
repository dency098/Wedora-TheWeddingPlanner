import { useState } from 'react';

const resolveImageUrl = (source) => {
  const value = typeof source === 'string' ? source.trim() : '';
  if (!value) return '';
  if (/^(https?:|data:|blob:|\/\/)/i.test(value)) {
    return value.startsWith('//') ? `${window.location.protocol}${value}` : value;
  }

  const apiUrl = import.meta.env.VITE_API_URL || '/api';
  const apiOrigin = new URL(apiUrl, window.location.origin).origin;
  return new URL(value.startsWith('/') ? value : `/${value}`, apiOrigin).toString();
};

export default function CateringImage({ src, alt = 'Catering service', className = '' }) {
  const imageUrl = resolveImageUrl(src);
  const [failedUrl, setFailedUrl] = useState('');

  if (!imageUrl || failedUrl === imageUrl) {
    return (
      <div className={`catering-image-placeholder ${className}`} role="img" aria-label={alt}>
        <span>Catering photography</span>
      </div>
    );
  }

  return (
    <img
      className={className}
      src={imageUrl}
      alt={alt}
      loading="lazy"
      onError={() => setFailedUrl(imageUrl)}
    />
  );
}
