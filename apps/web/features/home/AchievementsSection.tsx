import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { imageAlt } from '@/lib/alt';
import { homeDefaults, type HomeContent } from '@vsmedu/contracts/home';
import styles from './AchievementsSection.module.css';

export type AchievementPhoto = { src?: string; alt?: string; width?: number; height?: number; enabled?: boolean };

/** Home page: the latest achievement photos (managed in Events → Achievements) with a link to the full page. */
export function AchievementsSection({ content = homeDefaults.achievements, photos }: { content?: HomeContent['achievements']; photos: AchievementPhoto[] }) {
  const href = content.buttonHref?.trim() || '/events/achievements/';
  return (
    <section id="achievements" className={styles.section} aria-labelledby="achievements-title">
      <div className="container">
        <div className={styles.header}>
          <SectionHeading id="achievements-title" eyebrow={content.eyebrow} title={content.title} className={styles.heading} />
          {content.description?.trim() && <p className={styles.description}>{content.description}</p>}
        </div>
        <ul className={styles.grid}>
          {photos.map((photo, index) => (
            <li key={`${photo.src}-${index}`}>
              <Link href={href} className={styles.card} aria-label={`${imageAlt(photo.alt, 'Achievement')} – ${content.buttonText || 'View all achievements'}`}>
                <Image src={photo.src!} alt="" fill sizes="(max-width: 599px) 100vw, (max-width: 1023px) 50vw, 25vw" referrerPolicy="no-referrer" />
              </Link>
            </li>
          ))}
        </ul>
        {content.buttonText?.trim() && <div className={styles.actions}><Button variant="arrow" href={href}>{content.buttonText}</Button></div>}
      </div>
    </section>
  );
}
