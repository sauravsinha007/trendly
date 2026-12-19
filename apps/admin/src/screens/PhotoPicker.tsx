import { maxPhotoBytes, maxPhotos, type AdminProduct } from '@trendly/shared';
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { Field, messageOf, NoticeLine } from '../ui';

export const maxMegabytes = maxPhotoBytes / 1024 / 1024;
export const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];

/** Splits picked files into photos that can be uploaded and messages about the rest. */
export function checkPhotos(files: File[], room: number): { good: File[]; problems: string[] } {
  const good: File[] = [];
  const problems: string[] = [];
  for (const file of files) {
    if (!photoTypes.includes(file.type)) problems.push(`${file.name}: not a JPG, PNG or WebP photo.`);
    else if (file.size > maxPhotoBytes) problems.push(`${file.name}: larger than ${maxMegabytes} MB.`);
    else if (good.length >= room) problems.push(`${file.name}: ${maxPhotos} photos is the most.`);
    else good.push(file);
  }
  return { good, problems };
}

/** A box to drop photos on, or to click and choose them. */
export function DropZone({ label, off, onFiles }: { label: string; off: boolean; onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false);

  // A photo dropped beside the box would open in the browser and lose everything typed.
  useEffect(() => {
    const stop = (event: DragEvent) => event.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  return (
    <label
      className={`dropzone${over && !off ? ' over' : ''}${off ? ' off' : ''}`}
      onDragOver={() => setOver(true)}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        setOver(false);
        if (!off) onFiles([...event.dataTransfer.files]);
      }}
    >
      <input
        type="file"
        className="visually-hidden"
        accept={photoTypes.join(',')}
        multiple
        disabled={off}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
      <svg viewBox="0 0 24 24" width={32} height={32} aria-hidden="true">
        <path d="M4 5h16v14H4z M4 16l4.5-4.5 3.5 3.5 3-3 5 5 M14.5 9a1.25 1.25 0 1 0 2.5 0a1.25 1.25 0 1 0-2.5 0" />
      </svg>
      <strong>{label}</strong>
      <span className="hint">Drop them here, or click to choose. JPG, PNG or WebP, up to {maxMegabytes} MB each.</span>
    </label>
  );
}

/** A photo picked for a product that is not saved yet. */
export interface NewPhoto {
  id: number;
  file: File;
  /** Address of a preview, only in this browser tab. */
  preview: string;
  alt: string;
  worn: boolean;
}

/** The one on the product card: the first that is not worn, as in the store. */
export const mainPhoto = <T extends { worn: boolean }>(photos: T[]): T | undefined => photos.find((photo) => !photo.worn) ?? photos[0];

/** Choose, describe and order photos before the product is saved (A4). */
export function PhotoPicker({ photos, onChange }: { photos: NewPhoto[]; onChange: (photos: NewPhoto[]) => void }) {
  const nextId = useRef(1);
  const [problems, setProblems] = useState<string[]>([]);
  const latest = useRef(photos);
  useEffect(() => void (latest.current = photos), [photos]);
  // Frees the previews' memory on leaving the page.
  useEffect(() => () => latest.current.forEach(({ preview }) => URL.revokeObjectURL(preview)), []);

  function add(files: File[]) {
    const checked = checkPhotos(files, maxPhotos - photos.length);
    setProblems(checked.problems);
    onChange([
      ...photos,
      ...checked.good.map((file) => ({ id: nextId.current++, file, preview: URL.createObjectURL(file), alt: '', worn: false })),
    ]);
  }
  const edit = (id: number, change: Partial<NewPhoto>) =>
    onChange(photos.map((photo) => (photo.id === id ? { ...photo, ...change } : photo)));
  function move(index: number, by: 1 | -1) {
    const next = [...photos];
    const [photo] = next.splice(index, 1);
    next.splice(index + by, 0, photo!);
    onChange(next);
  }
  function remove(photo: NewPhoto) {
    URL.revokeObjectURL(photo.preview);
    onChange(photos.filter(({ id }) => id !== photo.id));
  }

  const main = mainPhoto(photos);
  return (
    <>
      <p className="hint">Square photos of 1,500 pixels or more look best. Customers see them in this order.</p>
      <DropZone
        label={photos.length >= maxPhotos ? `${maxPhotos} photos is the most` : photos.length > 0 ? 'Add more photos' : 'Add product photos'}
        off={photos.length >= maxPhotos}
        onFiles={add}
      />
      <NoticeLine notice={problems.length > 0 ? { kind: 'problem', text: `Not added: ${problems.join(' ')}` } : null} />
      {photos.length > 0 && (
        <ol className="photos new">
          {photos.map((photo, index) => (
            <li key={photo.id}>
              <div className="photo-frame">
                <img src={photo.preview} alt="" />
                {photo === main && <span className="badge low">Main photo</span>}
              </div>
              <fieldset>
                <legend className="visually-hidden">
                  Photo {index + 1}: {photo.file.name}
                </legend>
                <Field
                  label="Description"
                  hint="Leave empty to use the product’s name."
                  maxLength={150}
                  value={photo.alt}
                  onChange={(event) => edit(photo.id, { alt: event.target.value })}
                />
                <label className="check">
                  <input type="checkbox" checked={photo.worn} onChange={(event) => edit(photo.id, { worn: event.target.checked })} />
                  Shown being worn
                </label>
                <div className="filters">
                  <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>
                    Earlier<span className="visually-hidden">: photo {index + 1}</span>
                  </button>
                  <button type="button" disabled={index === photos.length - 1} onClick={() => move(index, 1)}>
                    Later<span className="visually-hidden">: photo {index + 1}</span>
                  </button>
                  <button type="button" onClick={() => remove(photo)}>
                    Remove<span className="visually-hidden">: photo {index + 1}</span>
                  </button>
                </div>
              </fieldset>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/**
 * Uploads the picked photos to a product that was just added, in order. The product stays
 * even when a photo fails, so this reports problems and never throws.
 */
export async function uploadPhotos(
  product: AdminProduct,
  photos: NewPhoto[],
  onProgress: (text: string) => void,
): Promise<string[]> {
  const problems: string[] = [];
  const uploaded = new Map<string, NewPhoto>();
  let current = product;
  // One at a time, so they keep their order.
  for (const [index, photo] of photos.entries()) {
    onProgress(`Uploading photo ${index + 1} of ${photos.length}…`);
    try {
      const known = new Set(current.photos.map(({ id }) => id));
      current = await api.addPhoto(product.id, photo.file);
      const added = current.photos.find(({ id }) => !known.has(id));
      if (added) uploaded.set(added.id, photo);
    } catch (error) {
      problems.push(`${photo.file.name}: ${messageOf(error)}.`);
    }
  }
  if ([...uploaded.values()].some(({ alt, worn }) => alt.trim() || worn)) {
    try {
      await api.updatePhotos(
        product.id,
        current.photos.map(({ id, alt, worn, optionValueId }) => {
          const photo = uploaded.get(id);
          return { id, alt: photo?.alt.trim() || alt, worn: photo?.worn ?? worn, optionValueId };
        }),
      );
    } catch (error) {
      problems.push(`The descriptions were not saved: ${messageOf(error)}.`);
    }
  }
  return problems;
}
