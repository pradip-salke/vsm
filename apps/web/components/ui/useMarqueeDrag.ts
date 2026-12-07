'use client';

import { useEffect, type RefObject } from 'react';

type Row = {
  ref: RefObject<HTMLElement | null>;
  /** 1 when the CSS animation moves the row left as time runs, -1 when it moves right. */
  direction: 1 | -1;
};

/**
 * Lets people swipe (touch) or drag (mouse / pen) a CSS-animated logo or card
 * marquee. The rows hold three identical copies and animate by one copy
 * (-33.333%), so a drag of one copy's width equals one animation cycle.
 */
export function useMarqueeDrag(viewportRef: RefObject<HTMLElement | null>, rows: Row[], durationMs: number, onMove?: () => void) {
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || durationMs <= 0) return;

    let drag: { id: number; x: number; y: number; started: boolean; times: (number | null)[] } | null = null;
    let suppressClick = false;
    const animationOf = (row: Row) => row.ref.current?.getAnimations()[0] ?? null;

    const down = (event: PointerEvent) => {
      if (event.button !== 0 || (event.target as Element).closest('input, textarea, select, iframe, [data-no-drag]')) return;
      const times = rows.map((row) => {
        const time = animationOf(row)?.currentTime;
        return typeof time === 'number' ? time : null;
      });
      if (times.every((time) => time === null)) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, started: false, times };
    };

    const move = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      if (!drag.started) {
        if (Math.abs(dx) < 6) return;
        if (Math.abs(event.clientY - drag.y) > Math.abs(dx)) { drag = null; return; }
        drag.started = true;
        try { viewport.setPointerCapture(event.pointerId); } catch { /* pointer already released */ }
        viewport.dataset.dragging = '';
        rows.forEach((row) => animationOf(row)?.pause());
      }
      event.preventDefault();
      rows.forEach((row, index) => {
        const animation = animationOf(row);
        const start = drag!.times[index];
        const copyWidth = (row.ref.current?.scrollWidth ?? 0) / 3;
        if (!animation || start === null || copyWidth <= 0) return;
        const shift = (-dx * row.direction / copyWidth) * durationMs;
        animation.currentTime = (((start + shift) % durationMs) + durationMs) % durationMs;
      });
      onMove?.();
    };

    const up = (event: PointerEvent) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.started) {
        suppressClick = true;
        window.setTimeout(() => { suppressClick = false; }, 0);
        rows.forEach((row) => animationOf(row)?.play());
        delete viewport.dataset.dragging;
      }
      drag = null;
    };

    const click = (event: MouseEvent) => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const noNativeDrag = (event: DragEvent) => event.preventDefault();

    viewport.addEventListener('pointerdown', down);
    viewport.addEventListener('pointermove', move);
    viewport.addEventListener('pointerup', up);
    viewport.addEventListener('pointercancel', up);
    viewport.addEventListener('click', click, true);
    viewport.addEventListener('dragstart', noNativeDrag);
    return () => {
      viewport.removeEventListener('pointerdown', down);
      viewport.removeEventListener('pointermove', move);
      viewport.removeEventListener('pointerup', up);
      viewport.removeEventListener('pointercancel', up);
      viewport.removeEventListener('click', click, true);
      viewport.removeEventListener('dragstart', noNativeDrag);
    };
    // rows are stable ref objects; re-bind when the timing changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewportRef, durationMs]);
}
