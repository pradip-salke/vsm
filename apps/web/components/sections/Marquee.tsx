import styles from './Marquee.module.css';

type MarqueeWord = { text: string; highlight?: boolean; imageSrc?: string };

const WORDS: MarqueeWord[] = [
  { text: 'Discover' },
  { text: 'Learn', highlight: true },
  { text: 'Lead' },
  { text: 'Innovate', highlight: true },
  { text: 'Grow' },
];

function WordRow({ hidden = false, items = WORDS }: { hidden?: boolean; items?: MarqueeWord[] }) {
  const words = items.length ? [...items, { ...items[0] }] : [];

  return (
    <ul className={styles.row} role="list" aria-hidden={hidden || undefined}>
      {words.map((word, index) => word.imageSrc?.trim() ? (
        <li key={`${word.imageSrc}-${index}`} className={styles.imageItem}>
          <span className={styles.badge}>
            {/* eslint-disable-next-line @next/next/no-img-element -- logos (often SVG) keep their own aspect ratio */}
            <img src={word.imageSrc} alt="" />
          </span>
        </li>
      ) : (
        <li key={`${word.text}-${index}`} className={word.highlight ? styles.highlight : undefined}>
          {word.text}
        </li>
      ))}
    </ul>
  );
}

export function Marquee({ items = WORDS }: { items?: MarqueeWord[] }) {
  return (
    <div className={styles.marquee}>
      <p className="visually-hidden">{items.map(item => item.text).join(', ')}</p>
      <div className={styles.track} aria-hidden>
        <WordRow hidden items={items} />
        <WordRow hidden items={items} />
      </div>
    </div>
  );
}
