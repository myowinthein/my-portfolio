export const EXTERNAL_ICON_PATH = 'M14 3h7v7m0-7L10 14M10 3H3v18h18v-7';

// Feed HTML stays outside React; preserve its authored child nodes and wording.
export function decorateExternalTextLink(link) {
  if (link.querySelector('.article-external-icon')) return;
  const doc = link.ownerDocument;
  const icon = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('class', 'external-link-icon article-external-icon');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '1.8');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', EXTERNAL_ICON_PATH);
  icon.append(path);

  // Block/media links keep their existing layout; only phrasing links get a
  // text wrapper so their underline cannot extend beneath the arrow or gap.
  if (!link.querySelector('img, picture, figure, div, p, table, ul, ol, pre, video')) {
    const label = doc.createElement('span');
    label.className = 'external-link-label';
    label.append(...link.childNodes);
    link.append(label);
    link.classList.add('external-text-link', 'external-text-link--article');
  }
  link.append(icon);
}
