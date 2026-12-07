import type { Metadata } from 'next';
import { EventsShell } from '../events/EventsShell';
import { speakers } from '@/content/events';
import styles from '../events/events.module.css';
import { withSeo } from '@/lib/seo';
import { cmsString, getEventsPageContent } from '@/lib/cms-content';
import { SpeakerCards, type Speaker } from './SpeakerCards';
import { EventsPagination, paginate } from '../events/EventsPagination';

const metadata: Metadata = { title: 'List of Speakers | Valia School of Management', description: 'Meet corporate leaders and industry experts who have engaged with Valia School of Management students.', alternates: { canonical: '/list-of-speakers/' } };

export async function generateMetadata(): Promise<Metadata> {
  return withSeo('/list-of-speakers/', metadata);
}

export default async function SpeakersPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const cms = await getEventsPageContent('list-of-speakers');
  const intro = cms?.sections.intro;
  const items: Speaker[] = ((cms?.masters.speakers as { items?: Speaker[] } | undefined)?.items?.filter((item) => item.enabled !== false) ?? speakers.map(([name, role]) => ({name, role})))
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (b.item.date || '').localeCompare(a.item.date || '') || a.index - b.index)
    .map(({ item }) => item);
  const { page, pageCount, items: pageItems } = await paginate(items, searchParams, 12);
  return <EventsShell title="Guest Speakers" active="Guest Speakers" cms={cms}><section id="events-list" className={`container ${styles.section} ${styles.speakersSection}`}>
    <header className={styles.heading}><h2>{cmsString(intro?.title, 'Campus-Corporate Connect')}</h2><p>{cmsString(intro?.description, 'Industry leaders share practical perspectives and experience with VSM students.')}</p></header>
    <SpeakerCards items={pageItems} title={cmsString(intro?.title, 'Campus-Corporate Connect')} description={cmsString(intro?.description, 'Industry leaders share practical perspectives and experience with VSM students.')} />
    <EventsPagination page={page} pageCount={pageCount} basePath="/list-of-speakers/" label="Guest speaker pages" />
  </section></EventsShell>;
}
