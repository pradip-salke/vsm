import type { Metadata } from 'next';
import { EventsShell } from '../EventsShell';
import { getSpeakerVideoContent } from '@/lib/video-content';
import { SpeakerVideos } from '../../videos-of-speakers/SpeakerVideos';
import { EventsPagination, paginate } from '../EventsPagination';
import styles from '../events.module.css';
import { withSeo } from '@/lib/seo';
import { getEventsPageContent } from '@/lib/cms-content';

const path = '/events/student-bytes/';
const metadata: Metadata = { title: { absolute: '1st Year Student Bytes | Valia School of Management' }, description: 'Watch first-year PGDM students share their experiences at Valia School of Management.', alternates: { canonical: path } };

export async function generateMetadata(): Promise<Metadata> {
  return withSeo(path, metadata);
}

/** Same layout as Speaker Bytes, fed by the Events → 1st Year Student Bytes CMS page. */
export default async function StudentBytesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const content = await getSpeakerVideoContent('student-bytes');
  const cms = await getEventsPageContent('student-bytes');
  const { page, pageCount, items: videos } = await paginate(content.videos, searchParams, 9);
  return <EventsShell title="1st Year Student Bytes" active="1st Year Student Bytes" cms={cms}><section id="events-list" className={`container ${styles.section} ${styles.speakerVideosSection}`}>
    <header className={styles.heading}><h2>{content.title}</h2><p>{content.description}</p></header>
    {videos.length > 0
      ? <SpeakerVideos videos={videos} />
      : <p className={styles.emptyState}>Student videos will be added soon.</p>}
    <EventsPagination page={page} pageCount={pageCount} basePath={path} label="1st Year Student Bytes pages" />
  </section></EventsShell>;
}
