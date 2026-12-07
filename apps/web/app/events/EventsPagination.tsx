import { Link } from '@/components/navigation/Link';
import styles from './events.module.css';

/** Splits a list into pages from the `?page=` value; out-of-range pages snap to the first / last page. */
export async function paginate<T>(items: T[], searchParams: Promise<{ page?: string }> | undefined, perPage: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  const requested = Number((await searchParams)?.page);
  const page = Number.isInteger(requested) ? Math.min(pageCount, Math.max(1, requested)) : 1;
  return { page, pageCount, items: items.slice((page - 1) * perPage, page * perPage) };
}

/** Numbered page links shared by the Events pages (Guest Speakers, Photo Gallery, Achievements, Speaker Bytes). */
export function EventsPagination({ page, pageCount, basePath, label }: { page: number; pageCount: number; basePath: string; label: string }) {
  if (pageCount <= 1) return null;
  // Jump back to the top of the list (the section carries id="events-list"), not the top of the page.
  const pageLink = (number: number) => `${number === 1 ? basePath : `${basePath}?page=${number}`}#events-list`;
  return (
    <nav className={styles.pagination} aria-label={label}>
      {page > 1 ? <Link href={pageLink(page - 1)} aria-label="Previous page">‹</Link> : <span className={styles.paginationDisabled} aria-disabled="true" aria-label="Previous page">‹</span>}
      {Array.from({ length: pageCount }, (_, index) => (
        <Link key={index + 1} href={pageLink(index + 1)} aria-current={page === index + 1 ? 'page' : undefined} aria-label={`Page ${index + 1}`}>{index + 1}</Link>
      ))}
      {page < pageCount ? <Link href={pageLink(page + 1)} aria-label="Next page">›</Link> : <span className={styles.paginationDisabled} aria-disabled="true" aria-label="Next page">›</span>}
    </nav>
  );
}
