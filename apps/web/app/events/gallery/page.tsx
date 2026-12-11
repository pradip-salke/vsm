import type { Metadata } from 'next';
import type { ImageAsset } from '@/content/types';
import { EventsShell } from '../EventsShell';
import { GalleryImages } from '../GalleryImages';
import { EventsPagination, paginate } from '../EventsPagination';
import { galleryEvents, archiveEvents } from '@/content/events';
import styles from '../events.module.css';
import { withSeo } from '@/lib/seo';
import { cmsString, getEventsPageContent } from '@/lib/cms-content';
import { getGalleryAlbums } from '@/lib/gallery-content';

const metadata: Metadata = { title: { absolute: 'Photo Gallery | Valia School of Management' }, description: 'Browse events and student experiences at Valia School of Management.', alternates: { canonical: '/events/gallery/' } };

export async function generateMetadata(): Promise<Metadata> {
  return withSeo('/events/gallery/', metadata);
}

export default async function EventGalleryPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const cms = await getEventsPageContent('gallery');
  const intro = cms?.sections.intro;
  const cmsAlbums = await getGalleryAlbums('events-gallery');
  const albums: { title: string; image: ImageAsset; images?: ImageAsset[] }[] = cmsAlbums ? cmsAlbums.filter((item) => item.enabled !== false) : [...galleryEvents, ...archiveEvents];
  const { page, pageCount, items } = await paginate(albums, searchParams, 12);
  return <EventsShell title="Photo Gallery" active="Photo Gallery" cms={cms}><section id="events-list" className={`container ${styles.section}`}>
    <header className={styles.heading}><h2>{cmsString(intro?.title, 'Event Gallery')}</h2><p>{cmsString(intro?.description, "Navigating Today's Business World with Tomorrow's Leaders")}</p></header>
    <div className={styles.photoGallery}><GalleryImages items={items} /></div>
    <EventsPagination page={page} pageCount={pageCount} basePath="/events/gallery/" label="Gallery pages" />
  </section></EventsShell>;
}
