import type { AdminProduct } from '@trendly/shared';
import { useId, useRef, useState } from 'react';
import { api } from '../api';
import { messageOf, NoticeLine } from '../ui';

const count = (number: number, one: string, many: string) => `${number} ${number === 1 ? one : many}`;

/** A Delete button that asks first, then deletes the product and its photos for good (A3). */
export function DeleteProduct({
  product,
  label,
  onDeleted,
}: {
  product: AdminProduct;
  label: string;
  onDeleted: (product: AdminProduct) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function remove() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await api.deleteProduct(product.id);
      dialog.current?.close();
      onDeleted(product);
    } catch (error) {
      setProblem(messageOf(error));
      setBusy(false);
    }
  }

  const goes = [
    'its details and prices',
    count(product.variants.length, 'item with its stock history', 'items with their stock history'),
    product.photos.length > 0 && count(product.photos.length, 'photo', 'photos'),
  ].filter(Boolean);

  return (
    <>
      <button
        type="button"
        className="danger"
        onClick={() => {
          setProblem(null);
          dialog.current?.showModal();
        }}
      >
        {label}
        <span className="visually-hidden">: {product.name}</span>
      </button>
      <dialog ref={dialog} aria-labelledby={titleId} onCancel={(event) => busy && event.preventDefault()}>
        <h2 id={titleId}>Delete {product.name}?</h2>
        <p>This deletes {goes.join(', ')}. It cannot be undone.</p>
        {product.status !== 'ARCHIVED' && (
          <p className="hint">To only take it off the website, cancel and set its status to Archived.</p>
        )}
        <NoticeLine notice={problem ? { kind: 'problem', text: problem } : null} />
        <div className="filters">
          {/* First, so it has the focus when the box opens. */}
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()}>
            Keep it
          </button>
          <button type="button" className="primary" onClick={remove}>
            {busy ? 'Deleting…' : 'Delete for good'}
          </button>
        </div>
      </dialog>
    </>
  );
}
