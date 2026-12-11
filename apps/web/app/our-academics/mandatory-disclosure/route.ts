import { NextResponse } from 'next/server';
import { ACADEMICS_PGDM_PATH } from '@/content/site';
import { getAcademicsContent } from '@/lib/academics-content';

export const dynamic = 'force-dynamic';

/** Menu link Academics → AICTE → Mandatory Disclosure: sends visitors to the PDF uploaded in the admin. */
export async function GET() {
  const { sections } = await getAcademicsContent();
  const pdfHref = (sections as { mandatoryDisclosure?: { pdfHref?: string } }).mandatoryDisclosure?.pdfHref?.trim();
  const safe = pdfHref && /^(\/(?!\/)|https?:\/\/)/.test(pdfHref) ? pdfHref : ACADEMICS_PGDM_PATH;
  // Relative Location: the browser resolves it against the address the visitor used.
  // (request.url is the server's internal localhost address under `next start`.)
  return new NextResponse(null, { status: 307, headers: { Location: safe } });
}
