// Shared mobile + desktop outreach helpers for Atlas Craft Pulse

export const CATALOGUE_URL = 'https://marrakech-collective-catalogue.vercel.app';

export function isMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent);
}

/**
 * Opens Gmail cleanly on BOTH devices:
 * - On Mobile (Android / iOS): uses `mailto:` which directly launches the native Gmail / Mail app!
 * - On Laptop / Desktop: opens Gmail Web Compose in a new browser tab (`mail.google.com/mail/?view=cm`).
 */
export function buildSmartEmailHref({ to = '', subject = '', body = '', forceMailto = false }) {
  const cleanTo = String(to || '').trim();
  if (forceMailto || isMobileDevice()) {
    return `mailto:${encodeURIComponent(cleanTo)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(cleanTo)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function launchSmartEmail({ to = '', subject = '', body = '', forceMailto = false }) {
  const href = buildSmartEmailHref({ to, subject, body, forceMailto });
  if (forceMailto || isMobileDevice()) {
    window.location.href = href;
  } else {
    window.open(href, '_blank', 'noopener,noreferrer');
  }
}

export function buildWhatsAppHref({ phone = '', body = '' }) {
  const cleanPhone = String(phone || '').replace(/[^0-9]/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(body)}`;
}
