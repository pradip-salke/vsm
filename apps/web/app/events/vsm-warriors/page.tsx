import type { Metadata } from 'next';
import Image from 'next/image';
import { EventsShell } from '../EventsShell';
import { EventsPagination, paginate } from '../EventsPagination';
import styles from '../events.module.css';
import warriors from './warriors.module.css';
import { withSeo } from '@/lib/seo';
import { cmsString, getEventsPageContent } from '@/lib/cms-content';
import { imageAlt } from '@/lib/alt';

const path = '/events/vsm-warriors/';
const metadata: Metadata = { title: { absolute: 'VSM Warriors | Valia School of Management' }, description: 'VSM Warriors: Valia School of Management students who brought home the win.', alternates: { canonical: path } };
export async function generateMetadata(): Promise<Metadata> { return withSeo(path, metadata); }

type Warrior = { name?: string; team?: string; src?: string; alt?: string; width?: number; height?: number; enabled?: boolean };

const plain = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export default async function VsmWarriorsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const cms = await getEventsPageContent('vsm-warriors');
  const intro = cms?.sections.intro;
  const description = plain(cmsString(intro?.description));
  const cards = (cms?.masters.photos as { items?: Warrior[] } | undefined)?.items?.filter((item) => item.enabled !== false && (item.src || item.name)) ?? [];
  const { page, pageCount, items: shown } = await paginate(cards, searchParams, 12);
  return <EventsShell title="VSM Warriors" active="VSM Warriors" cms={cms}><section id="events-list" className={`container ${styles.section}`}>
    <header className={styles.heading}><h2>{cmsString(intro?.title, 'VSM Warriors')}</h2>{description && <p>{description}</p>}</header>
    {shown.length > 0
      ? <ul className={warriors.cards}>{shown.map((card, index) => {
        const name = cmsString(card.name).trim();
        const team = cmsString(card.team).trim();
        return <li className={`${styles.card} ${warriors.card}`} key={`${card.src}-${name}-${index}`}>
          <div className={warriors.photo}>
            {card.src
              ? <Image src={card.src} alt={imageAlt(card.alt, name || 'VSM Warrior')} fill sizes="(max-width: 599px) 100vw, (max-width: 1023px) 50vw, 33vw" referrerPolicy="no-referrer" />
              : <span className={warriors.initial} aria-hidden="true">{name.charAt(0) || 'V'}</span>}
          </div>
          <div className={warriors.body}>
            {name && <h3>{name}</h3>}
            {team && <p>{team}</p>}
          </div>
        </li>;
      })}</ul>
      : <p>Details will be added soon.</p>}
    <EventsPagination page={page} pageCount={pageCount} basePath={path} label="VSM Warriors pages" />
  </section></EventsShell>;
}
