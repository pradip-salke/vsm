/**
 * Default crop size for each image slot = the size the image is drawn at on the
 * website at the 1920 px desktop design width (measured on the live pages).
 * The cropper opens at this size; admins can still pick Free / another ratio or
 * type a different output size.
 */
export type CropSlot = { width: number; height: number; label: string };

type Rule = { route: RegExp; section?: RegExp; field?: RegExp; slot: CropSlot };

const slot = (width: number, height: number, label: string): CropSlot => ({ width, height, label });

// First match wins, so specific rules come before general ones.
const RULES: Rule[] = [
  // Banners
  { route: /^\/masters\/hero(\/|$)/, slot: slot(1920, 820, 'Homepage banner') },
  { route: /\/hero(\/|$)/, slot: slot(1920, 559, 'Page banner') },

  // Gallery: album photos open in the 16:9 lightbox, covers sit in the grid / Life @ VSM carousel.
  { route: /^\/masters\/gallery/, field: /^images$/, slot: slot(1280, 720, 'Album photo (lightbox)') },
  { route: /^\/masters\/gallery\/life/, slot: slot(535, 426, 'Life @ VSM slide') },
  { route: /^\/masters\/gallery/, slot: slot(535, 301, 'Gallery album cover') },

  // Shared slider masters
  { route: /^\/masters\/faculty/, slot: slot(406, 413, 'Faculty photo') },
  { route: /^\/masters\/recruiters/, slot: slot(200, 83, 'Recruiter logo') },
  { route: /^\/masters\/internships/, slot: slot(549, 620, 'Summer internship card') },
  { route: /^\/masters\/testimonials/, field: /^(photo|avatar|personImage|person)$/i, slot: slot(69, 69, 'Testimonial person photo') },
  { route: /^\/masters\/testimonials/, slot: slot(1052, 562, 'Testimonial video cover') },

  // Homepage sections
  { route: /^\/website\/home-sections/, section: /^section-why$/, slot: slot(868, 715, 'Why VSM image') },
  { route: /^\/website\/home-sections/, section: /^section-program$/, slot: slot(955, 816, 'PGDM programme video cover') },
  { route: /^\/website\/home-sections/, section: /^section-cta$/, slot: slot(1920, 496, 'Call-to-action banner') },
  { route: /^\/website\/home-sections/, section: /^section-events$/, slot: slot(688, 454, 'Events slide') },
  { route: /^\/website\/home-sections/, section: /^section-life$/, slot: slot(535, 426, 'Life @ VSM slide') },
  { route: /^\/website\/home-sections/, section: /^section-faculty$/, slot: slot(406, 413, 'Faculty photo') },
  { route: /^\/website\/home-sections/, section: /^section-internships$/, slot: slot(549, 620, 'Summer internship card') },

  // Academics pages
  { route: /^\/website\/academics/, section: /^section-why$/, slot: slot(440, 546, 'Why VSM image') }, // rendered size at 1920px, beside At a Glance
  { route: /^\/website\/academics/, section: /gallery/, slot: slot(535, 426, 'Gallery slide') },

  // About Us
  { route: /^\/website\/about-us\/trustee-message/, slot: slot(240, 300, 'Trustee photo') },
  { route: /^\/website\/about-us\//, field: /^(image|photo)$/, slot: slot(406, 413, 'Profile photo') },

  // Events
  { route: /^\/website\/events\/gallery/, slot: slot(535, 301, 'Gallery album cover') },
  { route: /^\/website\/events\/list-of-speakers/, slot: slot(406, 300, 'Speaker photo') },

  // Blogs and SEO
  { route: /^\/website\/blogs\/posts/, field: /^(featuredImage|image|cover|coverImage)$/i, slot: slot(1070, 669, 'Blog featured image') },
  { route: /^\/seo/, slot: slot(1200, 630, 'Social share image') },
];

const SIZE_HINT = /(\d{2,4})\s*[×x]\s*(\d{2,4})\s*(?:px)?/i;

/** Field names of the CMS form fields that wrap the element, innermost first. */
function fieldKeys(element: Element) {
  const keys: string[] = [];
  let node = element.closest('[data-crop-key]');
  while (node) {
    keys.push(node.getAttribute('data-crop-key') ?? '');
    node = node.parentElement?.closest('[data-crop-key]') ?? null;
  }
  return keys;
}

export function resolveCropSlot(element: Element | null, route = window.location.pathname): CropSlot | null {
  if (!element) return null;

  // 1. Explicit size on the field.
  const explicit = element.closest('[data-crop-size]')?.getAttribute('data-crop-size')?.match(/^(\d+)x(\d+)$/);
  if (explicit) return slot(Number(explicit[1]), Number(explicit[2]), element.closest('[data-crop-size]')?.getAttribute('data-crop-label') ?? 'Required size');

  // 2. Known website slot for this admin page / section / field.
  const section = element.closest('[id^="section-"]')?.id ?? '';
  const keys = fieldKeys(element);
  const rule = RULES.find((candidate) =>
    candidate.route.test(route) &&
    (!candidate.section || candidate.section.test(section)) &&
    (!candidate.field || keys.some((key) => candidate.field!.test(key))));
  if (rule) return rule.slot;

  // 3. A "Recommended W × H" hint printed next to the field.
  const scope = element.closest('.cms-field, fieldset, .cms-hero-image, .cms-compact-image, [data-crop-scope]');
  const hint = scope?.textContent?.match(SIZE_HINT);
  if (hint && /recommend/i.test(scope?.textContent ?? '')) return slot(Number(hint[1]), Number(hint[2]), 'Recommended size');

  // 4. Keep the shape of the image currently in the field.
  const current = scope?.querySelector('img');
  if (current && current.naturalWidth > 0 && current.naturalHeight > 0) return slot(current.naturalWidth, current.naturalHeight, 'Current image size');

  return null;
}
