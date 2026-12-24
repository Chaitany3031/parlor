import { SiteCms } from '../types/cms';

export function applySiteMeta(cms: SiteCms): void {
  if (typeof document === 'undefined') return;

  if (cms.page_title?.trim()) {
    document.title = cms.page_title.trim();
  } else if (cms.brand_name?.trim()) {
    document.title = cms.brand_name.trim();
  }

  const iconHref = cms.favicon_url?.trim() || cms.logo_url?.trim();
  if (iconHref) {
    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = iconHref;

    let appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (!appleLink) {
      appleLink = document.createElement('link');
      appleLink.rel = 'apple-touch-icon';
      document.head.appendChild(appleLink);
    }
    appleLink.href = iconHref;
  }
}
