import {
  maxPhotoBytes,
  maxPhotos,
  photosUpdateSchema,
  type AdminPhoto,
  type AdminProduct,
} from '@trendly/shared';
import { useId, useState, type ChangeEvent } from 'react';
import { api, photoUrl } from '../api';
import { useStaff } from '../session';
import { Field, messageOf, NoticeLine, type Notice } from '../ui';

const maxMegabytes = maxPhotoBytes / 1024 / 1024;

/** Upload, describe, reorder and remove a product's photos (A4). */
export function Photos({ product, onSaved }: { product: AdminProduct; onSaved: (product: AdminProduct) => void }) {
  const mayEdit = useStaff().can('edit', 'catalogue');
  const uploadId = useId();
  const [photos, setPhotos] = useState<AdminPhoto[]>(product.photos);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const changed = JSON.stringify(photos) !== JSON.stringify(product.photos);

  const edit = (id: string, change: Partial<AdminPhoto>) =>
    setPhotos(photos.map((photo) => (photo.id === id ? { ...photo, ...change } : photo)));

  function move(index: number, by: 1 | -1) {
    const next = [...photos];
    const [photo] = next.splice(index, 1);
    next.splice(index + by, 0, photo!);
    setPhotos(next);
  }

  /** Takes the saved photos, keeping edits that are not saved yet on the ones still there. */
  function accept(saved: AdminProduct) {
    setPhotos((current) => {
      const left = new Map(saved.photos.map((photo) => [photo.id, photo]));
      const kept = current.filter((photo) => left.delete(photo.id));
      return [...kept, ...left.values()];
    });
    onSaved(saved);
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    if (files.length === 0) return;
    setNotice(null);
    const problems: string[] = [];
    let added = 0;
    // One at a time, so they keep the order they were picked in.
    for (const [index, file] of files.entries()) {
      setBusy(`Uploading ${index + 1} of ${files.length}…`);
      if (file.size > maxPhotoBytes) {
        problems.push(`${file.name}: larger than ${maxMegabytes} MB.`);
        continue;
      }
      try {
        accept(await api.addPhoto(product.id, file));
        added += 1;
      } catch (error) {
        problems.push(`${file.name}: ${messageOf(error)}.`);
      }
    }
    setBusy(null);
    const done = added > 0 ? `${added} ${added === 1 ? 'photo' : 'photos'} added. ` : '';
    setNotice(
      problems.length > 0
        ? { kind: 'problem', text: `${done}Not added: ${problems.join(' ')}` }
        : { kind: 'done', text: `${done}Describe each one, then save.` },
    );
  }

  async function run(label: string, done: string, work: () => Promise<void>) {
    setBusy(label);
    setNotice(null);
    try {
      await work();
      setNotice({ kind: 'done', text: done });
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
    } finally {
      setBusy(null);
    }
  }

  function save() {
    const parsed = photosUpdateSchema.safeParse(
      photos.map(({ id, alt, worn, optionValueId }) => ({ id, alt, worn, optionValueId })),
    );
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(parsed.error.issues.map((issue) => [photos[Number(issue.path[0])]?.id ?? '', issue.message])),
      );
      setNotice({ kind: 'problem', text: 'Not saved. Check the marked boxes.' });
      return;
    }
    setErrors({});
    void run('Saving…', 'Photos saved.', async () => {
      const saved = await api.updatePhotos(product.id, parsed.data);
      setPhotos(saved.photos);
      onSaved(saved);
    });
  }

  function remove(photo: AdminPhoto) {
    if (!window.confirm(`Remove this photo (${photo.alt})? It is deleted for good.`)) return;
    void run('Removing…', 'Photo removed.', async () => accept(await api.removePhoto(product.id, photo.id)));
  }

  const full = photos.length >= maxPhotos;
  return (
    <section className="card" aria-labelledby={`${uploadId}-title`}>
      <h2 id={`${uploadId}-title`}>Photos</h2>
      <p className="hint">
        Customers see them in this order; the first plain photo is also on the product card. JPG, PNG or WebP, up to{' '}
        {maxMegabytes} MB. Square photos of 1,500 pixels or more look best.
      </p>
      {photos.length === 0 && <p>No photos yet.</p>}
      <ol className="photos">
        {photos.map((photo, index) => (
          <li key={photo.id}>
            {photo.url ? <img src={photoUrl(photo.url)} alt="" /> : <span className="no-photo">Not available here</span>}
            <fieldset disabled={!mayEdit || busy !== null}>
              <legend className="visually-hidden">Photo {index + 1}</legend>
              <Field
                label="Description"
                hint="For people who cannot see it, and for Google."
                maxLength={150}
                error={errors[photo.id]}
                value={photo.alt}
                onChange={(event) => edit(photo.id, { alt: event.target.value })}
              />
              <label className="check">
                <input type="checkbox" checked={photo.worn} onChange={(event) => edit(photo.id, { worn: event.target.checked })} />
                Shown being worn
              </label>
              {product.optionValues.length > 0 && (
                <div className="field">
                  <label htmlFor={`${uploadId}-${photo.id}`}>Shows</label>
                  <select
                    id={`${uploadId}-${photo.id}`}
                    value={photo.optionValueId ?? ''}
                    onChange={(event) => edit(photo.id, { optionValueId: event.target.value || null })}
                  >
                    <option value="">The whole product</option>
                    {product.optionValues.map((value) => (
                      <option key={value.id} value={value.id}>
                        {value.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {mayEdit && (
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
              )}
            </fieldset>
          </li>
        ))}
      </ol>
      {mayEdit && (
        <div className="tools">
          <label className={`upload${busy !== null || full ? ' off' : ''}`}>
            <input
              type="file"
              className="visually-hidden"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={busy !== null || full}
              onChange={upload}
            />
            {full ? `${maxPhotos} photos is the most` : 'Add photos'}
          </label>
          <button type="button" className="primary" disabled={!changed || busy !== null} onClick={save}>
            Save photos
          </button>
        </div>
      )}
      <NoticeLine notice={busy ? { kind: 'done', text: busy } : notice} />
    </section>
  );
}
