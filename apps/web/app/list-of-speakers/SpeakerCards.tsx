'use client';

import { useEffect, useRef, useState } from 'react';
import styles from '../events/events.module.css';

export type Speaker = { name: string; role?: string; designation?: string; company?: string; topic?: string; description?: string; date?: string; photoUrl?: string; enabled?: boolean };

const DESIGNATION_LIMIT = 50;
const designationOf = (speaker: Speaker) => (speaker.designation || speaker.role || '').trim();
const isLongDesignation = (text: string) => text.length > DESIGNATION_LIMIT;
/** Cards on the main page show at most 50 characters of the designation (cut at a word); the popup shows all of it. */
const shortDesignation = (text: string) => {
  if (!isLongDesignation(text)) return text;
  const cut = text.slice(0, DESIGNATION_LIMIT + 1);
  const atWord = cut.lastIndexOf(' ');
  return `${(atWord > DESIGNATION_LIMIT * 0.6 ? cut.slice(0, atWord) : text.slice(0, DESIGNATION_LIMIT)).replace(/[\s,;:–-]+$/, '')}…`;
};
/** The popup only adds something when there is more than the name and designation shown on the card. */
const hasMore = (speaker: Speaker) => Boolean(isLongDesignation(designationOf(speaker)) || speaker.description?.replace(/<[^>]*>/g, '').trim() || speaker.company?.trim() || speaker.topic?.trim() || speaker.date?.trim());

function Photo({ speaker, modal = false }: { speaker: Speaker; modal?: boolean }) {
  const className = modal ? styles.speakerModalPhoto : styles.speakerPhoto;
  return speaker.photoUrl?.trim() ? <img className={className} src={speaker.photoUrl.trim()} alt={speaker.name} loading="lazy" /> : null;
}

export function SpeakerCards({ items, title, description }: { items: Speaker[]; title: string; description: string }) {
  const [selected, setSelected] = useState<Speaker | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal();
    else if (!selected && dialog.current?.open) dialog.current.close();
  }, [selected]);
  function close() { setSelected(null); returnFocus.current?.focus(); }
  return <>
    <div className={styles.speakerGrid} role="list" aria-label="Guest speakers">{items.map((speaker, index) => {
      const copy = <>
        <Photo speaker={speaker} />
        <span className={styles.speakerCopy}><strong className={styles.speakerName}>{speaker.name}</strong>{designationOf(speaker) && <span className={styles.speakerCardRole} title={isLongDesignation(designationOf(speaker)) ? designationOf(speaker) : undefined}><span className={styles.speakerCardLabel}>Designation :</span> {shortDesignation(designationOf(speaker))}</span>}{hasMore(speaker) && <span className={styles.speakerReadMore} aria-hidden="true">Read more <span>→</span></span>}</span>
      </>;
      return <div role="listitem" className={styles.speakerItem} key={`${speaker.name}-${index}`}>
        {hasMore(speaker)
          ? <button type="button" className={styles.speaker} aria-haspopup="dialog" aria-label={`Read more about ${speaker.name}`} onClick={event => { returnFocus.current = event.currentTarget; setSelected(speaker); }}>{copy}</button>
          : <div className={`${styles.speaker} ${styles.speakerStatic}`}>{copy}</div>}
      </div>;
    })}</div>
    <dialog ref={dialog} className={styles.speakerDialog} aria-labelledby="speaker-dialog-name" onClose={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      {selected && <div className={styles.speakerModalContent}>
        <header className={styles.speakerModalIntro}><p>Guest Speakers</p><h2>{title}</h2><div>{description}</div></header>
        <div className={`${styles.speakerModalCard} ${!selected.photoUrl?.trim() ? styles.speakerModalCardNoPhoto : ''}`}>
        <button type="button" className={styles.speakerModalClose} onClick={close} aria-label="Close speaker profile">×</button>
        <Photo speaker={selected} modal />
        <div className={styles.speakerModalBody} tabIndex={0} aria-label={`${selected.name} profile`}>
          <h2 id="speaker-dialog-name">{selected.name}</h2>
          <dl className={styles.speakerFacts}>
            {(selected.designation || selected.role)?.trim() && <div><dt>Designation</dt><dd>{selected.designation || selected.role}</dd></div>}
            {selected.company?.trim() && <div><dt>Company</dt><dd>{selected.company}</dd></div>}
            {selected.date && <div><dt>Date</dt><dd><time dateTime={selected.date}>{new Date(`${selected.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time></dd></div>}
            {selected.topic?.trim() && <div><dt>Topic</dt><dd className={styles.speakerFactTopic}>{selected.topic}</dd></div>}
          </dl>
          {selected.description && <div className={styles.speakerDescription} dangerouslySetInnerHTML={{ __html: selected.description }} />}
        </div>
        </div>
      </div>}
    </dialog>
  </>;
}
