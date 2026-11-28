/**
 * PDF Preview and Helper Utilities
 * Solves top-level navigation blocks (about:blank#blocked) in Chromium browsers
 * when attempting to open data:application/pdf URLs directly in a new tab.
 */

export function dataUrlToBlob(dataUrl) {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null;
  try {
    const parts = dataUrl.split(',');
    const header = parts[0];
    const base64Data = parts[1] || '';
    const mimeMatch = header.match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/pdf';

    const byteCharacters = atob(base64Data);
    const byteNumbers = new Uint8Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    return new Blob([byteNumbers], { type: mime });
  } catch (err) {
    console.error('Failed to convert data URL to Blob:', err);
    return null;
  }
}

export function getSafePdfUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:')) {
    const blob = dataUrlToBlob(url);
    if (blob) {
      return URL.createObjectURL(blob);
    }
  }
  return url;
}

export function openPdfPreview(url, fileName = 'Menu_Document.pdf') {
  if (!url) return;

  if (url.startsWith('data:')) {
    try {
      const blob = dataUrlToBlob(url);
      if (blob) {
        const blobUrl = URL.createObjectURL(blob);
        const win = window.open(blobUrl, '_blank');
        if (!win) {
          // If popup blocker caught window.open, trigger anchor click
          const link = document.createElement('a');
          link.href = blobUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
        // Revoke after 2 minutes to free browser memory
        setTimeout(() => URL.revokeObjectURL(blobUrl), 120000);
        return;
      }
    } catch (e) {
      console.error('Error opening blob PDF preview:', e);
    }
  }

  // For static server uploads (/uploads/...) or standard web URLs
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

export function downloadPdf(url, fileName = 'Menu_Document.pdf') {
  if (!url) return;
  let targetUrl = url;
  let shouldRevoke = false;

  if (url.startsWith('data:')) {
    const blob = dataUrlToBlob(url);
    if (blob) {
      targetUrl = URL.createObjectURL(blob);
      shouldRevoke = true;
    }
  }

  const link = document.createElement('a');
  link.href = targetUrl;
  link.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  if (shouldRevoke) {
    setTimeout(() => URL.revokeObjectURL(targetUrl), 60000);
  }
}
