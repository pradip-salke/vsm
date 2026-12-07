import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { resolveCropSlot, type CropSlot } from './cropSlots';
import './image-cropper.css';

/** What the cropper hands back: a ready-to-upload WebP file. */
export type CropResult = { file: File; width: number; height: number };
type CropRequest = { source: string; fileName: string; fileSize: number; slot: CropSlot | null; resolve: (result: CropResult | null) => void };

const MAX_OUTPUT = 2560;
const CROPPABLE = /^image\/(png|jpeg|webp|avif)$/;
let openRequest: ((request: CropRequest) => void) | null = null;

/** Opens the cropper for a file and resolves with the cropped WebP, or null when the admin cancels. */
export function cropImageFile(file: File, slot: CropSlot | null): Promise<CropResult | null> {
  if (!openRequest) return Promise.resolve({ file, width: 0, height: 0 });
  const source = URL.createObjectURL(file);
  return new Promise<CropResult | null>((resolve) => openRequest!({ source, fileName: file.name, fileSize: file.size, slot, resolve }))
    .finally(() => URL.revokeObjectURL(source));
}

/** Re-crop an image that is already saved: loads it, crops it and feeds the result to the field's own file input. */
export async function recropExistingImage(url: string, trigger: Element) {
  // The nearest wrapper that holds the field's own file input.
  let input: HTMLInputElement | null = null;
  for (let node = trigger.parentElement; node && !input; node = node.parentElement) input = node.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) return;
  let blob: Blob;
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) throw new Error();
    blob = await response.blob();
  } catch {
    window.alert('This image cannot be edited here. Upload the original image file instead.');
    return;
  }
  if (!CROPPABLE.test(blob.type)) { window.alert('Only JPG, PNG, WebP and AVIF images can be cropped.'); return; }
  const type = blob.type;
  const name = decodeURIComponent(url.split('/').pop()?.split('?')[0] || 'image.webp');
  const result = await cropImageFile(new File([blob], name, { type }), resolveCropSlot(input));
  if (result) deliverToInput(input, [result.file]);
}

const bypass = new WeakSet<object>();

function deliverToInput(input: HTMLInputElement, files: File[]) {
  const transfer = new DataTransfer();
  files.forEach((file) => transfer.items.add(file));
  input.files = transfer.files;
  bypass.add(input);
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

async function cropAll(files: File[], context: Element) {
  const slot = resolveCropSlot(context);
  const output: File[] = [];
  for (const file of files) {
    if (!CROPPABLE.test(file.type)) { output.push(file); continue; }
    const result = await cropImageFile(file, slot);
    if (!result) return null;
    output.push(result.file);
  }
  return output;
}

/**
 * Every image picked or dropped anywhere in the admin goes through the cropper
 * before the field sees it, so all upload fields get the same crop step.
 * SVG, GIF, video and PDF files pass straight through.
 */
function useGlobalCropInterception() {
  useEffect(() => {
    const onChange = (event: Event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'file') return;
      if (bypass.has(input)) { bypass.delete(input); return; }
      const files = Array.from(input.files ?? []);
      if (!files.some((file) => CROPPABLE.test(file.type))) return;
      event.stopImmediatePropagation();
      event.stopPropagation();
      void cropAll(files, input).then((cropped) => {
        if (cropped) deliverToInput(input, cropped);
        else input.value = '';
      });
    };
    const onDrop = (event: DragEvent) => {
      if (bypass.has(event)) return;
      const files = Array.from(event.dataTransfer?.files ?? []);
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !files.some((file) => CROPPABLE.test(file.type))) return;
      if (target.closest('.cms-rich-content, [contenteditable="true"]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      event.stopPropagation();
      void cropAll(files, target).then((cropped) => {
        if (!target.isConnected) return;
        if (!cropped) { target.dispatchEvent(new DragEvent('dragleave', { bubbles: true })); return; }
        const transfer = new DataTransfer();
        cropped.forEach((file) => transfer.items.add(file));
        const replay = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer });
        bypass.add(replay);
        target.dispatchEvent(replay);
      });
    };
    document.addEventListener('change', onChange, true);
    document.addEventListener('drop', onDrop, true);
    return () => {
      document.removeEventListener('change', onChange, true);
      document.removeEventListener('drop', onDrop, true);
    };
  }, []);
}

type Box = { x: number; y: number; w: number; h: number };
type RatioChoice = 'required' | 'free' | 'original' | '1' | '1.3333' | '1.7778' | '0.75';
const RATIOS: { id: RatioChoice; label: string }[] = [
  { id: 'free', label: 'Free' }, { id: 'original', label: 'Original' }, { id: '1', label: '1:1' },
  { id: '1.3333', label: '4:3' }, { id: '1.7778', label: '16:9' }, { id: '0.75', label: '3:4' },
];

const icon = (path: string) => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
const ICONS = {
  rotl: icon('M3 12a9 9 0 1 0 3-6.7M3 4v5h5'),
  rotr: icon('M21 12a9 9 0 1 1-3-6.7M21 4v5h-5'),
  fliph: icon('M12 3v18M8 7l-5 5 5 5V7zM16 7l5 5-5 5V7z'),
  flipv: icon('M3 12h18M7 8l5-5 5 5H7zM7 16l5 5 5-5H7z'),
  zin: icon('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3M11 8v6M8 11h6'),
  zout: icon('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3M8 11h6'),
  reset: icon('M3 12a9 9 0 1 0 9-9 9.7 9.7 0 0 0-6.7 2.7L3 8M3 3v5h5'),
  fit: icon('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'),
  link: icon('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'),
  close: icon('M18 6 6 18M6 6l12 12'),
  check: icon('M20 6 9 17l-5-5'),
};

function formatBytes(bytes: number) {
  if (!bytes) return '—';
  return bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

function CropDialog({ request, onDone }: { request: CropRequest; onDone: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const required = request.slot ? request.slot.width / request.slot.height : null;
  const [ratioChoice, setRatioChoice] = useState<RatioChoice>(required ? 'required' : 'free');
  const [quality, setQuality] = useState(86);
  const [lock, setLock] = useState(true);
  const [custom, setCustom] = useState<{ w: number; h: number } | null>(request.slot ? { w: request.slot.width, h: request.slot.height } : null);
  const [sizeInput, setSizeInput] = useState({ w: '', h: '' });
  const [info, setInfo] = useState({ source: '—', selection: '—', saved: '—', small: false });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  // Mutable editor state lives in a ref so pointer moves don't re-render React.
  const state = useRef({
    img: null as HTMLImageElement | null, work: null as HTMLCanvasElement | null,
    sw: 0, sh: 0, rot: 0, fx: 1, fy: 1, zoom: 1, pan: { x: 0, y: 0 },
    ratio: required as number | null, box: { x: 0, y: 0, w: 0, h: 0 } as Box, view: { x: 0, y: 0, s: 1 },
  });
  const customRef = useRef(custom);
  customRef.current = custom;
  const lockRef = useRef(lock);
  lockRef.current = lock;

  const toSource = useCallback(() => {
    const { box, view, work } = state.current;
    if (!work) return { x: 0, y: 0, w: 1, h: 1 };
    return {
      x: Math.max(0, Math.round((box.x - view.x) / view.s)), y: Math.max(0, Math.round((box.y - view.y) / view.s)),
      w: Math.max(1, Math.min(work.width, Math.round(box.w / view.s))), h: Math.max(1, Math.min(work.height, Math.round(box.h / view.s))),
    };
  }, []);

  const finalSize = useCallback((sel: { w: number; h: number }) => {
    const target = customRef.current;
    let w: number; let h: number;
    if (!target) { w = sel.w; h = sel.h; }
    else { w = target.w; h = lockRef.current ? Math.round(target.w * sel.h / sel.w) : target.h; }
    const k = Math.min(1, MAX_OUTPUT / Math.max(w, h));
    return { w: Math.max(16, Math.round(w * k)), h: Math.max(16, Math.round(h * k)) };
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current; const s = state.current;
    if (!canvas || !s.work || !s.img) return;
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(s.work, s.view.x, s.view.y, s.work.width * s.view.s, s.work.height * s.view.s);
    if (boxRef.current) Object.assign(boxRef.current.style, { left: `${s.box.x}px`, top: `${s.box.y}px`, width: `${s.box.w}px`, height: `${s.box.h}px` });
    const sel = toSource();
    const out = finalSize(sel);
    setInfo({ source: `${s.img.naturalWidth || s.sw} × ${s.img.naturalHeight || s.sh}`, selection: `${sel.w} × ${sel.h}`, saved: `${out.w} × ${out.h} WebP`, small: sel.w < out.w * 0.98 });
    const active = document.activeElement;
    if (!active?.matches('[data-crop-size-input]')) setSizeInput({ w: String(out.w), h: String(out.h) });
  }, [finalSize, toSource]);

  const imgRect = () => { const s = state.current; return { x: s.view.x, y: s.view.y, w: s.work!.width * s.view.s, h: s.work!.height * s.view.s }; };
  const clampBox = () => {
    const s = state.current; const r = imgRect(); const b = s.box;
    b.w = Math.max(24, Math.min(b.w, r.w)); b.h = Math.max(24, Math.min(b.h, r.h));
    if (s.ratio) { if (b.w / b.h > s.ratio) b.w = b.h * s.ratio; else b.h = b.w / s.ratio; }
    b.x = Math.min(Math.max(b.x, r.x), r.x + r.w - b.w);
    b.y = Math.min(Math.max(b.y, r.y), r.y + r.h - b.h);
  };
  const resetBox = (full = false) => {
    const s = state.current; const r = imgRect();
    let w = r.w * (full ? 1 : 0.9); let h = r.h * (full ? 1 : 0.9);
    if (s.ratio) { if (w / h > s.ratio) w = h * s.ratio; else h = w / s.ratio; }
    s.box = { w, h, x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2 };
    clampBox(); draw();
  };
  const rebuild = () => {
    const s = state.current;
    const w = s.rot % 180 === 0 ? s.sw : s.sh; const h = s.rot % 180 === 0 ? s.sh : s.sw;
    const work = document.createElement('canvas'); work.width = w; work.height = h;
    const c = work.getContext('2d')!;
    c.translate(w / 2, h / 2); c.rotate((s.rot * Math.PI) / 180); c.scale(s.fx, s.fy);
    c.drawImage(s.img!, -s.sw / 2, -s.sh / 2, s.sw, s.sh);
    s.work = work;
  };
  const layout = () => {
    const stage = stageRef.current; const canvas = canvasRef.current; const s = state.current;
    if (!stage || !canvas || !s.work) return;
    const r = stage.getBoundingClientRect();
    canvas.width = r.width * devicePixelRatio; canvas.height = r.height * devicePixelRatio;
    const fit = Math.min((r.width - 40) / s.work.width, (r.height - 40) / s.work.height);
    s.view.s = fit * s.zoom;
    s.view.x = (r.width - s.work.width * s.view.s) / 2 + s.pan.x;
    s.view.y = (r.height - s.work.height * s.view.s) / 2 + s.pan.y;
  };
  const relayoutKeepingBox = () => { const keep = { ...state.current.box }; layout(); state.current.box = keep; clampBox(); draw(); };

  const applyRatio = (choice: RatioChoice) => {
    const s = state.current;
    setRatioChoice(choice);
    s.ratio = choice === 'free' ? null : choice === 'required' ? required : choice === 'original' ? s.work!.width / s.work!.height : Number(choice);
    resetBox(true);
  };

  // Load the image and open the dialog.
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const s = state.current;
      s.img = img; s.sw = img.naturalWidth || 1200; s.sh = img.naturalHeight || 600;
      if (dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
      rebuild();
      // After the dialog has laid out. A timer backs up the animation frame, which browsers pause in background tabs.
      let started = false;
      const start = () => { if (started) return; started = true; layout(); resetBox(true); setReady(true); };
      requestAnimationFrame(start);
      window.setTimeout(start, 60);
    };
    img.onerror = () => { window.alert('That image could not be opened.'); request.resolve(null); onDone(); };
    img.src = request.source;
    const onResize = () => { if (dialogRef.current?.open) { layout(); resetBox(true); } };
    window.addEventListener('resize', onResize);
    return () => { img.onload = null; img.onerror = null; window.removeEventListener('resize', onResize); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (ready) draw(); }, [custom, lock, ready, draw]);

  // Drag to move / resize the crop box, or pan the image.
  const drag = useRef<null | { mode: string; sx: number; sy: number; box: Box; pan: { x: number; y: number } }>(null);
  const onPointerDown = (event: React.PointerEvent) => {
    const target = event.target as HTMLElement;
    const handle = target.dataset.h;
    const inBox = target.closest('[data-crop-box]');
    drag.current = { mode: handle ? `resize:${handle}` : inBox ? 'move' : 'pan', sx: event.clientX, sy: event.clientY, box: { ...state.current.box }, pan: { ...state.current.pan } };
    stageRef.current?.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent) => {
    const d = drag.current; const s = state.current;
    if (!d) return;
    const dx = event.clientX - d.sx; const dy = event.clientY - d.sy;
    if (d.mode === 'move') { s.box.x = d.box.x + dx; s.box.y = d.box.y + dy; }
    else if (d.mode === 'pan') { s.pan = { x: d.pan.x + dx, y: d.pan.y + dy }; const keep = { ...s.box }; layout(); s.box = keep; }
    else {
      const h = d.mode.split(':')[1]!; const b = { ...d.box };
      if (h.includes('e')) b.w = d.box.w + dx;
      if (h.includes('s')) b.h = d.box.h + dy;
      if (h.includes('w')) { b.w = d.box.w - dx; b.x = d.box.x + dx; }
      if (h.includes('n')) { b.h = d.box.h - dy; b.y = d.box.y + dy; }
      if (s.ratio) {
        if (h === 'n' || h === 's') b.w = b.h * s.ratio; else b.h = b.w / s.ratio;
        if (h.includes('n')) b.y = d.box.y + d.box.h - b.h;
        if (h.includes('w')) b.x = d.box.x + d.box.w - b.w;
      }
      if (b.w > 20 && b.h > 20) s.box = b;
    }
    clampBox(); draw();
  };
  const onPointerUp = () => { drag.current = null; };
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const s = state.current;
      s.zoom = Math.min(6, Math.max(1, s.zoom * (event.deltaY < 0 ? 1.1 : 0.9)));
      relayoutKeepingBox();
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const operate = (op: keyof typeof ICONS) => {
    const s = state.current;
    if (op === 'rotl' || op === 'rotr') { s.rot = (s.rot + (op === 'rotl' ? 270 : 90)) % 360; rebuild(); s.pan = { x: 0, y: 0 }; s.zoom = 1; layout(); if (ratioChoice === 'original') s.ratio = s.work!.width / s.work!.height; resetBox(true); return; }
    if (op === 'fliph') { s.fx *= -1; rebuild(); draw(); return; }
    if (op === 'flipv') { s.fy *= -1; rebuild(); draw(); return; }
    if (op === 'zin' || op === 'zout') { s.zoom = Math.min(6, Math.max(1, s.zoom * (op === 'zin' ? 1.2 : 1 / 1.2))); relayoutKeepingBox(); return; }
    if (op === 'reset') {
      s.rot = 0; s.fx = 1; s.fy = 1; s.zoom = 1; s.pan = { x: 0, y: 0 };
      rebuild(); layout();
      setCustom(request.slot ? { w: request.slot.width, h: request.slot.height } : null); setLock(true);
      applyRatio(required ? 'required' : 'free');
      return;
    }
    if (op === 'fit') resetBox(true);
  };

  const onSize = (which: 'w' | 'h', raw: string) => {
    const sel = toSource();
    let w = which === 'w' ? Number.parseInt(raw, 10) || 0 : Number.parseInt(sizeInput.w, 10) || 0;
    let h = which === 'h' ? Number.parseInt(raw, 10) || 0 : Number.parseInt(sizeInput.h, 10) || 0;
    if (lock) { if (which === 'h' && h) w = Math.round(h * sel.w / sel.h); else if (w) h = Math.round(w * sel.h / sel.w); }
    setSizeInput({ w: String(w || ''), h: String(h || '') });
    if (w >= 16 && h >= 16) setCustom({ w, h });
  };

  const close = (result: CropResult | null) => {
    request.resolve(result);
    dialogRef.current?.close();
    onDone();
  };

  const encode = (canvas: HTMLCanvasElement) => new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) { window.alert('The image could not be saved. Try a smaller output size.'); resolve(); return; }
      const name = `${request.fileName.replace(/\.[a-z0-9]+$/i, '') || 'image'}.webp`;
      close({ file: new File([blob], name, { type: 'image/webp' }), width: canvas.width, height: canvas.height });
      resolve();
    }, 'image/webp', quality / 100);
  });

  const finish = async (full: boolean) => {
    const s = state.current;
    if (!s.work) return;
    setBusy(true);
    const sel = full ? { x: 0, y: 0, w: s.work.width, h: s.work.height } : toSource();
    const out = finalSize(sel);
    const c = document.createElement('canvas'); c.width = out.w; c.height = out.h;
    const cx = c.getContext('2d')!; cx.imageSmoothingQuality = 'high';
    cx.drawImage(s.work, sel.x, sel.y, sel.w, sel.h, 0, 0, out.w, out.h);
    await encode(c);
    setBusy(false);
  };

  /** Whole image, uncropped, centred on white at the required shape (e.g. a logo in a fixed box). */
  const finishPadded = async () => {
    const s = state.current;
    if (!s.work) return;
    setBusy(true);
    const r = required ?? s.work.width / s.work.height; const pad = 1.08;
    let W = customRef.current?.w ?? Math.max(s.work.width * pad, s.work.height * pad * r);
    let H = W / r;
    const k = Math.min(1, MAX_OUTPUT / Math.max(W, H)); W = Math.round(W * k); H = Math.round(H * k);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const cx = c.getContext('2d')!; cx.imageSmoothingQuality = 'high';
    cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, W, H);
    const scale = Math.min(W / (s.work.width * pad), H / (s.work.height * pad));
    const dw = s.work.width * scale; const dh = s.work.height * scale;
    cx.drawImage(s.work, (W - dw) / 2, (H - dh) / 2, dw, dh);
    await encode(c);
    setBusy(false);
  };

  const slot = request.slot;
  return (
    <dialog ref={dialogRef} className="cms-crop" aria-labelledby="cms-crop-title" onCancel={(event) => { event.preventDefault(); close(null); }}>
      <header className="cms-crop__head">
        <div>
          <h2 id="cms-crop-title">Edit image</h2>
          <p>{slot ? <>Default size matches the website: <strong>{slot.label}</strong> ({slot.width} × {slot.height} px). Choose Free for a custom shape.</> : 'Crop, rotate or resize the image before it is uploaded.'}</p>
        </div>
        <button type="button" className="cms-crop__x" aria-label="Close" onClick={() => close(null)}>{ICONS.close}</button>
      </header>
      <div className="cms-crop__body">
        <div ref={stageRef} className="cms-crop__stage" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          <canvas ref={canvasRef} />
          <div ref={boxRef} className="cms-crop__box" data-crop-box hidden={!ready}>
            <span className="cms-crop__grid" />
            {['nw', 'ne', 'sw', 'se', 'n', 's', 'w', 'e'].map((h) => <i key={h} data-h={h} />)}
          </div>
        </div>
        <aside className="cms-crop__panel">
          <h3>Aspect ratio</h3>
          <div className="cms-crop__ratios">
            <button type="button" className={`is-wide${ratioChoice === 'required' ? ' is-active' : ''}`} disabled={!required} onClick={() => applyRatio('required')}>
              {slot ? `Website size ${slot.width} × ${slot.height}` : 'No required size'}
            </button>
            {RATIOS.map((ratio) => <button type="button" key={ratio.id} className={ratioChoice === ratio.id ? 'is-active' : ''} onClick={() => applyRatio(ratio.id)}>{ratio.label}</button>)}
          </div>
          <h3>Adjust</h3>
          <div className="cms-crop__tools">
            {([['rotl', 'Rotate left'], ['rotr', 'Rotate right'], ['fliph', 'Flip horizontally'], ['flipv', 'Flip vertically'], ['zin', 'Zoom in'], ['zout', 'Zoom out'], ['reset', 'Reset'], ['fit', 'Select all']] as const).map(([op, title]) => (
              <button type="button" key={op} title={title} aria-label={title} onClick={() => operate(op)}>{ICONS[op]}</button>
            ))}
          </div>
          <h3>Resize <small>(output, max {MAX_OUTPUT} px)</small></h3>
          <div className="cms-crop__size">
            <label><span>W</span><input data-crop-size-input type="number" min={16} max={MAX_OUTPUT} aria-label="Output width in pixels" value={sizeInput.w} onChange={(event) => onSize('w', event.target.value)} /></label>
            <button type="button" className={lock ? 'is-active' : ''} aria-pressed={lock} title="Keep proportions" aria-label="Keep proportions" onClick={() => setLock(!lock)}>{ICONS.link}</button>
            <label><span>H</span><input data-crop-size-input type="number" min={16} max={MAX_OUTPUT} aria-label="Output height in pixels" value={sizeInput.h} onChange={(event) => onSize('h', event.target.value)} /></label>
            <button type="button" className="cms-crop__auto" title={slot ? 'Back to the website size' : 'Use the selection size'} onClick={() => setCustom(slot ? { w: slot.width, h: slot.height } : null)}>{slot ? 'Default' : 'Auto'}</button>
          </div>
          <h3>WebP quality <output>{quality}%</output></h3>
          <input type="range" min={50} max={100} value={quality} aria-label="Quality" onChange={(event) => setQuality(Number(event.target.value))} />
          <h3>Output</h3>
          <dl className="cms-crop__out">
            <dt>Source</dt><dd>{info.source}</dd>
            <dt>Selection</dt><dd>{info.selection}</dd>
            <dt>Saved as</dt><dd>{info.saved}</dd>
            <dt>Original file</dt><dd>{formatBytes(request.fileSize)}</dd>
          </dl>
          {info.small && <p className="cms-crop__warn" role="status">The selection is smaller than the output size, so the image will be enlarged and may look soft.</p>}
        </aside>
      </div>
      <footer className="cms-crop__foot">
        <span className="cms-crop__help">Saved as an optimised WebP file.</span>
        <button type="button" className="cms-secondary" disabled={busy} onClick={() => close(null)}>Cancel</button>
        {required && <button type="button" className="cms-secondary" disabled={busy || !ready} title="Keep the whole image and add white space to reach the website shape" onClick={() => void finishPadded()}>Fit whole image</button>}
        <button type="button" className="cms-secondary" disabled={busy || !ready} onClick={() => void finish(true)}>Use full image</button>
        <button type="button" className="cms-primary cms-crop__apply" disabled={busy || !ready} onClick={() => void finish(false)}>{ICONS.check} {busy ? 'Saving…' : 'Apply & use'}</button>
      </footer>
    </dialog>
  );
}

/** Mount once at the app root: provides the cropper dialog and routes every image upload through it. */
export function ImageCropHost() {
  const [queue, setQueue] = useState<CropRequest[]>([]);
  useGlobalCropInterception();
  useEffect(() => {
    openRequest = (request) => setQueue((current) => [...current, request]);
    return () => { openRequest = null; };
  }, []);
  const current = queue[0];
  if (!current) return null;
  return createPortal(<CropDialog key={current.source} request={current} onDone={() => setQueue((list) => list.slice(1))} />, document.body);
}
