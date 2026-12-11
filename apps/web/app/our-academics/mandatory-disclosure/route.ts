import { NextResponse } from 'next/server';
import { ACADEMICS_PGDM_PATH } from '@/content/site';
import { getAcademicsContent } from '@/lib/academics-content';

export const dynamic = 'force-dynamic';

/** Menu link Academics → AICTE → Mandatory Disclosure: sends visitors to the PDF uploaded in the admin. */
export async function GET(request: Request) {
  const { sections } = await getAcademicsContent();
  const pdfHref = (sections as { mandatoryDisclosure?: { pdfHref?: string } }).mandatoryDisclosure?.pdfHref?.trim();
  const safe = pdfHref && /^(\/(?!\/)|https?:\/\/)/.test(pdfHref) ? pdfHref : ACADEMICS_PGDM_PATH;
  return NextResponse.redirect(new URL(safe, request.url), 307);
}
