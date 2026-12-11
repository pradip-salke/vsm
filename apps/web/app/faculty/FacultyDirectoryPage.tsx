import { PageHero } from '@/components/sections/PageHero';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { AcademicsTabs } from '@/features/academics/AcademicsTabs';
import layout from '@/features/academics/AcademicsLayout.module.css';
import { FacultyDirectoryCards } from './FacultyDirectoryCards';
import type { FacultyMember } from '@/content/shared';
import styles from './FacultyPage.module.css';
import { getFacultyContent } from '@/lib/faculty-content';
import { getHomeContent } from '@/lib/home-content';
import { facultyPageDefaults } from '@vsmedu/contracts/academics-faculty';

export type FacultyGroup = 'all' | 'full-time' | 'visiting';

export const FACULTY_GROUPS = {
  'full-time': { title: 'Full-time Faculty', path: '/faculty/full-time-faculty/' },
  visiting: { title: 'Visiting Faculty', path: '/faculty/visiting-faculty/' },
} as const;

/** Teaching Faculty page; `group` limits it to Full-time or Visiting faculty (each has its own menu page). */
export async function FacultyDirectoryPage({ group = 'all' }: { group?: FacultyGroup }) {
  const [{ sections, masters: facultyPageMasters }, { masters: homeMasters }] = await Promise.all([
    getFacultyContent(),
    getHomeContent(),
  ]);
  const profiles: FacultyMember[] = homeMasters.faculty.items.filter(item => item.enabled !== false);
  const visiting = group === 'full-time' ? [] : profiles.filter(item => item.facultyType === 'visiting');
  const fullTime = group === 'visiting' ? [] : profiles.filter(item => item.facultyType !== 'visiting');
  const groupInfo = group === 'all' ? null : FACULTY_GROUPS[group];
  // Visiting Faculty has its own CMS text; Full-time Faculty and the combined page share the main sections.
  const isVisiting = group === 'visiting';
  const defaults = facultyPageDefaults;
  const text = {
    banner: isVisiting ? { ...defaults.visitingBanner, ...sections.visitingBanner } : group === 'full-time' ? { ...defaults.fullTimeBanner, ...sections.fullTimeBanner } : null,
    glance: isVisiting ? { ...defaults.visitingGlance, ...sections.visitingGlance } : sections.glance,
    intro: isVisiting ? { ...defaults.visitingIntro, ...sections.visitingIntro } : sections.intro,
    experience: isVisiting ? { ...defaults.visitingExperience, ...sections.visitingExperience } : sections.experience,
  };
  // On a group page the banner title and breadcrumb name the group; the CMS breadcrumb's last crumb links back to /faculty/.
  const breadcrumb = groupInfo
    ? [...sections.hero.breadcrumb.slice(0, -1), { label: sections.hero.breadcrumb.at(-1)?.label || 'Teaching Faculty', href: '/faculty/' }, { label: groupInfo.title, href: '' }]
    : sections.hero.breadcrumb;
  const tabs = sections.tabs.links.map(({ label, anchor }) => ({ label, id: anchor }));
  return (
    <div className={layout.page}>
      <PageHero
        size="inner"
        slides={facultyPageMasters.hero.items.filter(item => item.enabled !== false).map(item => ({ ...sections.hero, ...item, ...(text.banner ? { title: text.banner.title || groupInfo?.title, ...(text.banner.subtitle ? { subtitle: text.banner.subtitle } : {}) } : {}) }))}
        breadcrumb={breadcrumb}
        actions={<a className={styles.heroLink} href={sections.hero.linkHref}>{sections.hero.linkText} <span aria-hidden="true">↓</span></a>}
      />
      <AcademicsTabs tabs={tabs} className={styles.facultyTabs} />
      <div className={`${layout.layout} ${styles.layout}`}>
        <aside className={`${layout.sidebar} ${styles.sidebar}`} aria-label="Faculty overview">
          <div className={styles.summary}>
            <p className={styles.eyebrow}>{text.glance.eyebrow}</p>
            <h2>{text.glance.title}</h2>
            <p>{text.glance.description}</p>
            <dl><div><dt>{text.glance.profilesLabel}</dt><dd>{fullTime.length + visiting.length}</dd></div><div><dt>{text.glance.experienceLabel}</dt><dd>{text.glance.experienceValue}</dd></div></dl>
          </div>
        </aside>
        <main className={layout.main}>
          <section id={tabs[0]?.id ?? 'our-faculty'} className={`${layout.block} ${styles.section} ${styles.firstSection}`}>
            <SectionHeading className={styles.facultyHeading} eyebrow={text.intro.eyebrow} title={text.intro.title}>
              <p>{text.intro.description}</p>
            </SectionHeading>
            {fullTime.length > 0 && <div id="full-time-faculty" className={styles.facultyGroup}>
              <h3 className={styles.groupTitle}>{FACULTY_GROUPS['full-time'].title}</h3>
              <FacultyDirectoryCards profiles={fullTime} />
            </div>}
            {visiting.length > 0 && <div id="visiting-faculty" className={styles.facultyGroup}>
              <h3 className={styles.groupTitle}>{FACULTY_GROUPS.visiting.title}</h3>
              <FacultyDirectoryCards profiles={visiting} />
            </div>}
            {groupInfo && fullTime.length + visiting.length === 0 && <p className={styles.emptyGroup}>{groupInfo.title} profiles will be added soon.</p>}
          </section>
          <section id={tabs[1]?.id ?? 'faculty-experience'} className={`${layout.block} ${styles.section}`}>
            <SectionHeading title={text.experience.title} />
            <div className={styles.closing} dangerouslySetInnerHTML={{ __html: text.experience.body }} />
          </section>
        </main>
      </div>
    </div>
  );
}
