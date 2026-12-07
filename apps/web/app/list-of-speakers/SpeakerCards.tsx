'use client';

import { useEffect, useRef, useState } from 'react';
import styles from '../events/events.module.css';

export type Speaker = { name: string; role?: string; designation?: string; company?: string; topic?: string; description?: string; date?: string; photoUrl?: string; enabled?: boolean };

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
    <div className={styles.speakerGrid}>{items.map((speaker, index) => <button type="button" className={styles.speaker} key={`${speaker.name}-${index}`} aria-haspopup="dialog" aria-label={`Read more about ${speaker.name}`} onClick={event => { returnFocus.current = event.currentTarget; setSelected(speaker); }}>
      <Photo speaker={speaker} />
      <span className={styles.speakerCopy}><strong className={styles.speakerName}>{speaker.name}</strong>{(speaker.designation || speaker.role) && <span className={styles.speakerCardRole}><span className={styles.speakerCardLabel}>Designation :</span> {speaker.designation || speaker.role}</span>}<span className={styles.speakerReadMore} aria-hidden="true">Read more <span>→</span></span></span>
    </button>)}</div>
    <dialog ref={dialog} className={styles.speakerDialog} aria-labelledby="speaker-dialog-name" onClose={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      {selected && <div className={styles.speakerModalContent}>
        <header className={styles.speakerModalIntro}><p>Guest Speakers</p><h2>{title}</h2><div>{description}</div></header>
        <div className={`${styles.speakerModalCard} ${!selected.photoUrl?.trim() ? styles.speakerModalCardNoPhoto : ''}`}>
        <button type="button" className={styles.speakerModalClose} onClick={close} aria-label="Close speaker profile">×</button>
        <Photo speaker={selected} modal />
        <div className={styles.speakerModalBody}>
          <h2 id="speaker-dialog-name">{selected.name}</h2>
          <dl className={styles.speakerFacts}>
            {(selected.designation || selected.role)?.trim() && <div><dt>Designation</dt><dd>{selected.designation || selected.role}</dd></div>}
            {selected.company?.trim() && <div><dt>Company</dt><dd>{selected.company}</dd></div>}
            {selected.date && <div><dt>Date</dt><dd><time dateTime={selected.date}>{new Date(`${selected.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time></dd></div>}
            {selected.topic?.trim() && <div><dt>Topic</dt><dd className={styles.speakerFactTopic}>{selected.topic}</dd></div>}
          </dl>
          {selected.description && <div className={styles.speakerDescription} tabIndex={0} aria-label="Speaker description" dangerouslySetInnerHTML={{ __html: selected.description }} />}
        </div>
        </div>
      </div>}
    </dialog>
  </>;
}
