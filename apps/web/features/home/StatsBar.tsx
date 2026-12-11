import { stats } from '@/content/home';
import { CountUpValue } from '@/components/ui/CountUpValue';
import styles from './StatsBar.module.css';

export function StatsBar({ items = stats }: { items?: typeof stats }) {
  return (
    <section className={styles.stats} aria-label="Programme at a glance">
      <dl className={`container ${styles.grid}`}>
        {items.map((stat) => (
          <div key={stat.label} className={styles.item}>
            <dt className={styles.label}>{stat.label}</dt>
            <dd className={styles.value}><CountUpValue value={stat.value} /></dd>
            <dd className={styles.description}>{stat.description}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
