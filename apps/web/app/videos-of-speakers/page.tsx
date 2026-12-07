import type { Metadata } from 'next';
import { EventsShell } from '../events/EventsShell';
import { getSpeakerVideoContent } from '@/lib/video-content';
import { SpeakerVideos } from './SpeakerVideos';
import { EventsPagination, paginate } from '../events/EventsPagination';
import styles from '../events/events.module.css';
import { withSeo } from '@/lib/seo';
import { getEventsPageContent } from '@/lib/cms-content';

const metadata: Metadata = { title: 'Videos of Speakers | Valia School of Management', description: 'Watch speaker sessions and campus-corporate conversations at Valia School of Management.', alternates: { canonical: '/videos-of-speakers/' } };

export async function generateMetadata(): Promise<Metadata> {
  return withSeo('/videos-of-speakers/', metadata);
}

export default async function SpeakerVideosPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const content = await getSpeakerVideoContent();
  const cms = await getEventsPageContent('videos-of-speakers');
  const { page, pageCount, items: videos } = await paginate(content.videos, searchParams, 9);
  return <EventsShell title="Speaker Bytes" active="Speaker Bytes" cms={cms}><section id="events-list" className={`container ${styles.section} ${styles.speakerVideosSection}`}>
    <header className={styles.heading}><h2>{content.title}</h2><p>{content.description}</p></header>
    <SpeakerVideos videos={videos} />
    <EventsPagination page={page} pageCount={pageCount} basePath="/videos-of-speakers/" label="Speaker Bytes pages" />
  </section></EventsShell>;
}
