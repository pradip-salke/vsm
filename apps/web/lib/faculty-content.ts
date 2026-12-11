import 'server-only';
import { facultyMasterDefaults, facultyPageDefaults, type FacultyPageContent, type FacultyPageMasters, type FacultyProfileItem } from '@vsmedu/contracts/academics-faculty';

export async function getFacultyContent(): Promise<{ sections: FacultyPageContent; masters: Pick<FacultyPageMasters, 'hero' | 'profiles'> }> {
  try {
    const response = await fetch(`${process.env.API_BASE_URL ?? 'http://localhost:4000'}/api/v1/public/academics/faculty`, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`Faculty CMS API returned ${response.status}`);
    const payload = (await response.json()).data;
    return { sections: { ...facultyPageDefaults, ...payload.sections }, masters: { hero: payload.masters?.hero ?? facultyMasterDefaults.hero, profiles: payload.masters?.profiles ?? facultyMasterDefaults.profiles } };
  } catch (error) {
    console.error('Faculty CMS unavailable; using bundled defaults.', error instanceof Error ? error.message : 'Unknown error');
    return { sections: facultyPageDefaults, masters: { hero: facultyMasterDefaults.hero, profiles: facultyMasterDefaults.profiles as { items: FacultyProfileItem[] } } };
  }
}

/** Carousel heading for the Visiting Faculty switch: the Visiting Faculty page intro (Visiting Faculty CMS). */
export async function getVisitingFacultyHeading(): Promise<{ eyebrow: string; title: string; description: string }> {
  const { sections } = await getFacultyContent();
  const intro = { ...facultyPageDefaults.visitingIntro, ...sections.visitingIntro };
  const plain = (value: string) => value.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/\s+/g, ' ').trim();
  return { eyebrow: plain(intro.eyebrow), title: plain(intro.title), description: plain(intro.description) };
}
