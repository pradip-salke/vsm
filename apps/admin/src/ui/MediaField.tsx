import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { recropExistingImage } from './crop/ImageCropper';
import { resolveCropSlot } from './crop/cropSlots';
import './media-field.css';

type Props<T> = {
  value: T;
  /** Image path of the current value (empty when there is none). */
  src: (value: T) => string;
  /** Full URL for previewing a stored path. */
  previewUrl: (src: string) => string;
  /** Uploads a (cropped) file and returns the new value. */
  upload: (file: File) => Promise<T>;
  onChange: (value: T) => void;
  /** Value used by Remove; leave out to hide Remove. */
  empty?: T;
  disabled?: boolean;
  /** Logos and icons get a checkerboard so transparency shows. */
  kind?: 'photo' | 'logo';
  accept?: string;
  label?: string;
  children?: ReactNode;
};

const CROPPABLE = /\.(png|jpe?g|webp|avif)(\?|$)/i;

/** Image field laid out like the reference CMS: preview, file details, help line and Upload / View / Edit / Undo / Remove. */
export function MediaField<T>({ value, src, previewUrl, upload, onChange, empty, disabled = false, kind = 'photo', accept = 'image/png,image/jpeg,image/webp,image/avif,image/svg+xml', label = 'Image', children }: Props<T>) {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [natural, setNatural] = useState('');
  const [history, setHistory] = useState<T[]>([]);
  const [cropNote, setCropNote] = useState('');
  const current = src(value);
  const url = current ? previewUrl(current) : '';
  const fileName = current ? decodeURIComponent(current.split('/').pop()?.split('?')[0] || current) : 'No image yet';

  useEffect(() => {
    const slot = resolveCropSlot(input.current);
    setCropNote(slot ? `crop ${slot.width} × ${slot.height}` : 'crop free');
  }, []);
  useEffect(() => { setNatural(''); }, [url]);

  const replace = (next: T, markNew: boolean) => {
    setHistory((list) => [...list, value]);
    setIsNew(markNew);
    onChange(next);
  };

  async function take(file?: File) {
    if (!file || disabled) return;
    setError('');
    setBusy(true);
    try { replace(await upload(file), true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Image upload failed'); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  }

  const view = () => { if (url) viewer.current?.showModal(); else input.current?.click(); };
  const undo = () => {
    const previous = history[history.length - 1];
    if (previous === undefined) return;
    setHistory((list) => list.slice(0, -1));
    setIsNew(false);
    onChange(previous);
  };
  const remove = () => {
    if (empty === undefined || !window.confirm('Remove this image? Save the page to apply it.')) return;
    replace(empty, false);
  };

  return (
    <div
      ref={root}
      className={`cms-media${over ? ' is-drop' : ''}${busy ? ' is-busy' : ''}`}
      data-crop-scope
      onDragOver={(event) => { if (!disabled) { event.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => { event.preventDefault(); setOver(false); void take(event.dataTransfer.files[0]); }}
    >
      <button type="button" className={`cms-media__preview${kind === 'logo' ? ' is-checker' : ''}`} onClick={view} disabled={disabled && !url} aria-label={url ? `View ${label.toLowerCase()} full size` : `Upload ${label.toLowerCase()}`}>
        {url
          ? <img src={url} alt="" onLoad={(event) => setNatural(`${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight}`)} />
          : <span className="cms-media__empty">Drop an image here or click Upload</span>}
        {busy && <span className="cms-media__busy"><span className="button-spinner" /> Uploading…</span>}
      </button>
      <div className="cms-media__meta">
        <strong className="cms-media__name" title={current}>{fileName}</strong>
        <span className={`cms-chip${isNew ? ' is-new' : ''}`}>{current ? (isNew ? 'New' : 'Current') : 'Empty'}</span>
        {natural && <span className="cms-chip">{natural}</span>}
      </div>
      <p className="cms-media__help">JPG, PNG, WebP or SVG · {cropNote} · editable any time · saved as WebP</p>
      <div className="cms-media__actions">
        <button type="button" className="cms-media__upload" disabled={disabled || busy} onClick={() => input.current?.click()}>
          Upload
        </button>
        <input ref={input} type="file" accept={accept} hidden disabled={disabled || busy} onChange={(event) => void take(event.target.files?.[0])} />
        <button type="button" className="cms-media__icon" title="View" aria-label="View image" disabled={!url} onClick={view}><Icon name="eye" size={17} /></button>
        <button type="button" className="cms-media__icon" title="Edit (crop, rotate, resize)" aria-label="Edit image: crop, rotate, resize" disabled={disabled || busy || !url || !CROPPABLE.test(current)} onClick={(event) => void recropExistingImage(url, event.currentTarget)}><Icon name="edit" size={17} /></button>
        {history.length > 0 && <button type="button" className="cms-media__icon" title="Undo last change" aria-label="Undo last image change" disabled={disabled || busy} onClick={undo}><Icon name="rotateCcw" size={17} /></button>}
        {empty !== undefined && <button type="button" className="cms-media__icon is-danger" title="Remove" aria-label="Remove image" disabled={disabled || busy || !current} onClick={remove}><Icon name="trash" size={17} /></button>}
      </div>
      {error && <p className="cms-error" role="alert">{error}</p>}
      {children}
      <dialog ref={viewer} className="cms-media-viewer" aria-label={`${label} preview`} onClick={(event) => { if (event.target === event.currentTarget) viewer.current?.close(); }}>
        <button type="button" className="cms-media-viewer__x" aria-label="Close" onClick={() => viewer.current?.close()}><Icon name="x" size={18} /></button>
        {url && <img src={url} alt="" />}
      </dialog>
    </div>
  );
}
