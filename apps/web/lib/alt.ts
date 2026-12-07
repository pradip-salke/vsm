export const SITE_NAME = 'Valia School of Management';

const plain = (text?: string | null) => (text ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** Alt text is optional in the CMS: an empty alt falls back to the item / page name, then the site name. */
export function imageAlt(alt?: string | null, ...fallbacks: (string | null | undefined)[]) {
  for (const candidate of [alt, ...fallbacks]) {
    const text = plain(candidate);
    if (text) return text;
  }
  return SITE_NAME;
}
