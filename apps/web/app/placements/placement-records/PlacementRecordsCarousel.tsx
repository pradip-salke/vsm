'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { CarouselDots } from '@/components/ui/CarouselDots';
import styles from './PlacementRecordsCarousel.module.css';
import { imageAlt } from '@/lib/alt';

type PlacementRecord = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export function PlacementRecordsCarousel({ records }: { records: PlacementRecord[] }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<(HTMLAnchorElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [physicalIndex, setPhysicalIndex] = useState(records.length);
  const [trackOffset, setTrackOffset] = useState(0);
  const [noTransition, setNoTransition] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const drag = useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [hovered, setHovered] = useState(false);

  const moveTo = useCallback((index: number, logicalIndex = index % records.length) => {
    const slide = slidesRef.current[index];
    if (!slide) return;
    setPhysicalIndex(index);
    setTrackOffset(slide.offsetLeft);
    setActive(logicalIndex);
  }, [records.length]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const measure = () => {
      const slide = slidesRef.current[physicalIndex];
      if (slide) setTrackOffset(slide.offsetLeft);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [physicalIndex]);

  useEffect(() => {
    if (records.length < 2 || dragOffset !== 0 || hovered) return;
    const timer = window.setInterval(() => {
      if (active === records.length - 1) {
        moveTo(records.length * 2, 0);
      } else {
        moveTo(records.length + active + 1, active + 1);
      }
    }, 3500);
    return () => window.clearInterval(timer);
  }, [active, moveTo, records.length, dragOffset, hovered]);

  // Slides are repeated three times; after landing on a copy, jump back to the middle copy without animating.
  const handleTransitionEnd = () => {
    const count = records.length;
    if (physicalIndex >= count && physicalIndex < count * 2) return;
    setNoTransition(true);
    moveTo(physicalIndex >= count * 2 ? physicalIndex - count : physicalIndex + count);
    requestAnimationFrame(() => setNoTransition(false));
  };

  const step = (direction: 1 | -1) => {
    const next = physicalIndex + direction;
    moveTo(next, ((next % records.length) + records.length) % records.length);
  };

  // Mouse, pen and touch: drag the track and let go to move one slide.
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (records.length < 2 || (event.pointerType === 'mouse' && event.button !== 0)) return;
    drag.current = { x: event.clientX, y: event.clientY, id: event.pointerId, moved: false };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const dx = event.clientX - current.x;
    if (!current.moved) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(event.clientY - current.y)) return;
      current.moved = true;
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* pointer already released */ }
      setNoTransition(true);
    }
    setDragOffset(dx);
  };
  const onPointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (!current.moved) return;
    suppressClick.current = true;
    const dx = event.clientX - current.x;
    const threshold = Math.min(80, (viewportRef.current?.clientWidth ?? 300) * 0.15);
    setNoTransition(false);
    setDragOffset(0);
    if (Math.abs(dx) > threshold) step(dx < 0 ? 1 : -1);
  };

  const repeatedRecords = [...records, ...records, ...records];

  return (
    <div
      className={styles.carousel}
      role="region"
      aria-roledescription="carousel"
      aria-label="Summer Internship 2025–27 placement records"
    >
      <div
        ref={viewportRef}
        className={`${styles.viewport}${dragOffset !== 0 ? ` ${styles.dragging}` : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true); }}
        onPointerLeave={() => setHovered(false)}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; } }}
      >
        <div
          className={`${styles.track} ${noTransition ? styles.noTransition : ''}`}
          style={{ transform: `translateX(${dragOffset - trackOffset}px)` }}
          onTransitionEnd={handleTransitionEnd}
        >
          {repeatedRecords.map((record, index) => {
            const copy = Math.floor(index / records.length);
            const originalIndex = index % records.length;
            const isDuplicate = copy !== 1;
            return (
              <a
                key={`${copy}-${record.src}`}
                ref={(element) => { slidesRef.current[index] = element; }}
                className={styles.slide}
                href={record.src}
                target="_blank"
                rel="noreferrer"
                draggable={false}
                aria-hidden={isDuplicate || undefined}
                tabIndex={isDuplicate ? -1 : undefined}
                aria-label={`Open placement record ${originalIndex + 1} in a new tab`}
              >
                <Image
                  draggable={false}
                  src={record.src}
                  alt={isDuplicate ? '' : imageAlt(record.alt, "Placement Records")}
                  width={record.width}
                  height={record.height}
                  sizes="(max-width: 599px) 90vw, (max-width: 900px) 45vw, 30vw"
                />
              </a>
            );
          })}
        </div>
      </div>
      {records.length > 1 && (
        <div className={styles.controls}>
          <CarouselDots
            count={records.length}
            active={active}
            onSelect={(index) => moveTo(records.length + index, index)}
            tone="dark"
            label="Summer Internship 2025–27"
          />
        </div>
      )}
    </div>
  );
}
