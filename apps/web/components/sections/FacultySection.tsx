'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Carousel } from '@/components/ui/Carousel';
import { Icon } from '@/components/ui/Icon';
import { icons } from '@/components/ui/icons';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { faculty, facultyIntro, type FacultyMember } from '@/content/shared';
import styles from './FacultySection.module.css';
import { facultyProfileHtml, type HomeHeading } from '@vsmedu/contracts/home';
import { imageAlt } from '@/lib/alt';

type FacultySectionProps = {
  items?: FacultyMember[];
  heading?: HomeHeading;
  /** Heading shown while the switch is on Visiting Faculty (Visiting Faculty CMS intro). */
  visitingHeading?: HomeHeading;
  id?: string;
  /** `page` = dark Home section with intro; `column` = light Academics variant. */
  variant?: 'page' | 'column';
};

export function FacultyProfilePopup({
  member,
  onClose,
  returnFocusRef,
  headingId,
  heading,
}: {
  member: FacultyMember | null;
  onClose: () => void;
  returnFocusRef: { current: HTMLButtonElement | null };
  headingId: string;
  heading?: HomeHeading;
}) {
  const pageDialogRef = useRef<HTMLDialogElement>(null);
  const popupIntroRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = pageDialogRef.current;
    if (!dialog) return;

    if (member && !dialog.open) {
      dialog.showModal();
      dialog.scrollTop = 0;
      popupIntroRef.current?.focus({ preventScroll: true });
      dialog.scrollTop = 0;
    } else if (!member && dialog.open) {
      dialog.close();
      returnFocusRef.current?.focus();
    }
  }, [member, returnFocusRef]);

  useEffect(() => {
    if (!member) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [member]);

  if (!member) return null;

  return (
    <dialog
      ref={pageDialogRef}
      className={styles.profileOverlay}
      aria-labelledby="faculty-modal-name"
      onClose={onClose}
    >
      <div ref={popupIntroRef} className={styles.popupIntro} tabIndex={-1}>
        <FacultyIntroduction id={headingId} isPage popup heading={heading} />
      </div>
      <div className={styles.modalCard}>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close profile">
          <Icon src={icons.closeX} size="100%" />
        </button>
        <Image
          className={styles.modalPhoto}
          src={member.image.src}
          alt={imageAlt(member.image.alt, "Faculty")}
          width={member.image.width}
          height={member.image.height}
          sizes="(max-width: 767px) 45vw, 16.93vw"
        />
        <div className={styles.modalBody}>
          <h3 id="faculty-modal-name" className={styles.modalName}>
            {member.name}
          </h3>
          <p className={styles.modalRole}>{member.role}</p>
          {(member.company?.trim() || member.subject?.trim()) && <p className={styles.modalFacts}>
            {member.company?.trim() && <span><b>Company</b> : {member.company}</span>}
            {member.subject?.trim() && <span><b>Subject</b> : {member.subject}</span>}
          </p>}
          <div className={styles.details} dangerouslySetInnerHTML={{ __html: member.profileHtml ?? facultyProfileHtml(member.details) }} />
        </div>
      </div>
    </dialog>
  );
}

function FacultyIntroduction({ id, isPage, popup = false, heading }: { id: string; isPage: boolean; popup?: boolean; heading?: HomeHeading }) {
  return (
    <SectionHeading
      id={id}
      className={popup ? styles.popupHeading : undefined}
      eyebrow={heading?.eyebrow ?? (isPage ? 'Masters of Their Craft, Mentors for the Future' : 'Our Faculties')}
      eyebrowTone="plain"
      title={heading?.title ?? 'Meet Our Industry-Oriented PGDM Faculty'}
      tone={isPage ? 'light' : 'dark'}
    >
      {isPage && <p>{heading?.description ?? facultyIntro}</p>}
    </SectionHeading>
  );
}

type FacultyCategory = 'full-time' | 'visiting';
const CATEGORY_LABELS: Record<FacultyCategory, string> = { 'full-time': 'Full-time Faculty', visiting: 'Visiting Faculty' };

export function FacultySection({ id = 'faculties', variant = 'page', items = faculty, heading: fullTimeHeading, visitingHeading }: FacultySectionProps) {
  const [selected, setSelected] = useState<FacultyMember | null>(null);
  const groups: Record<FacultyCategory, FacultyMember[]> = {
    'full-time': items.filter((member) => member.facultyType !== 'visiting'),
    visiting: items.filter((member) => member.facultyType === 'visiting'),
  };
  // Every faculty carousel (Home, AICTE, AIMA, specialisations) offers both categories.
  const showSwitch = items.length > 0;
  const [category, setCategory] = useState<FacultyCategory>(groups['full-time'].length || !groups.visiting.length ? 'full-time' : 'visiting');
  const shown = showSwitch ? groups[category] : items;
  // The heading text follows the selected category.
  const heading = category === 'visiting' && visitingHeading ? visitingHeading : fullTimeHeading;
  const returnFocusRef = useRef<HTMLButtonElement>(null);
  const closeProfile = useCallback(() => {
    setSelected(null);
  }, []);
  const isPage = variant === 'page';
  const headingId = `${id}-title`;

  const slides = shown.map((member) => (
    <button key={member.name} type="button" className={styles.card} onClick={(event) => {
      returnFocusRef.current = event.currentTarget;
      setSelected(member);
    }} aria-haspopup="dialog">
      <span className={styles.photo}>
        <Image
          src={member.image.src}
          alt={imageAlt(member.image.alt, "Faculty")}
          width={member.image.width}
          height={member.image.height}
          sizes="(max-width: 767px) 80vw, (max-width: 1279px) 40vw, 22vw"
        />
      </span>
      <span className={styles.name}>{member.name}</span>
      <span className={styles.role}>{isPage ? member.role : member.shortRole ?? member.role}</span>
    </button>
  ));

  return (
    <section id={id} className={styles[variant]} aria-labelledby={headingId}>
      <div className={isPage ? 'container' : undefined}>
        {!selected && <div className={styles.headingRow}>
          <FacultyIntroduction id={headingId} isPage={isPage} heading={heading} />
          {showSwitch && <div className={styles.switch} role="group" aria-label="Faculty category">
            {(Object.keys(CATEGORY_LABELS) as FacultyCategory[]).map((key) => (
              <button key={key} type="button" aria-pressed={category === key} onClick={() => setCategory(key)}>
                {CATEGORY_LABELS[key]}
              </button>
            ))}
          </div>}
        </div>}
        {showSwitch && shown.length === 0 ? <p className={styles.emptyCategory}>{CATEGORY_LABELS[category]} profiles will be added soon.</p> : <Carousel
          key={category}
          label={showSwitch ? CATEGORY_LABELS[category] : 'Faculty'}
          slides={slides}
          className={styles.carousel}
          dotsTone={isPage ? 'light' : 'dark'}
          dotsAlign={isPage ? 'center' : 'start'}
        />}
      </div>
      <FacultyProfilePopup member={selected} onClose={closeProfile} returnFocusRef={returnFocusRef} headingId={headingId} heading={heading} />
    </section>
  );
}
