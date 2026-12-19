import { categoryCreateSchema, type AdminCategory } from '@trendly/shared';
import { useRef, useState, type SyntheticEvent } from 'react';
import { api, photoUrl } from '../api';
import { useStaff } from '../session';
import { Field, Loaded, messageOf, NoticeLine, useLoad, type Notice } from '../ui';
import { checkPhotos, maxMegabytes, photoTypes } from './PhotoPicker';

const countOf = ({ products }: AdminCategory) => `${products} ${products === 1 ? 'product' : 'products'}`;

/** Add, rename, reorder and hide categories, and set their images (A7). */
export function CategoriesScreen() {
  const { state, reload, setData } = useLoad(api.listCategories);
  return (
    <>
      <div className="page-top">
        <h1>Categories</h1>
      </div>
      <p className="hint">
        Customers see them in this order. A category appears on the website once it has a product on sale. Its image
        is shown on the home page.
      </p>
      <Loaded state={state} reload={reload}>
        {(categories) => <CategoryList categories={categories} onChange={setData} onReload={reload} />}
      </Loaded>
    </>
  );
}

function CategoryList({
  categories,
  onChange,
  onReload,
}: {
  categories: AdminCategory[];
  onChange: (categories: AdminCategory[]) => void;
  onReload: () => void;
}) {
  const mayEdit = useStaff().can('edit', 'catalogue');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);

  /** Runs one change at a time. Buttons stay enabled, so the keyboard does not lose its place. */
  async function run(done: string, work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await work();
      setNotice({ kind: 'done', text: done });
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
      onReload();
    } finally {
      setBusy(false);
    }
  }

  const replace = (saved: AdminCategory) => onChange(categories.map((item) => (item.id === saved.id ? saved : item)));

  function move(index: number, by: 1 | -1) {
    const next = [...categories];
    const [category] = next.splice(index, 1);
    next.splice(index + by, 0, category!);
    void run(`${category!.name} is now number ${index + by + 1}.`, async () => {
      onChange(next);
      onChange(await api.orderCategories(next.map(({ id }) => id)));
    });
  }

  function toggle(category: AdminCategory) {
    const { id, name, hidden, products } = category;
    if (!hidden && products > 0 && !window.confirm(`Hide ${name}? Its ${countOf(category)} will leave the website too.`)) return;
    void run(`${name} is ${hidden ? 'shown' : 'hidden'}.`, async () => replace(await api.updateCategory(id, { name, hidden: !hidden })));
  }

  async function setImage({ id, name }: AdminCategory, file: File) {
    if (busy) return;
    const { problems } = checkPhotos([file], 1);
    if (problems.length > 0) return setNotice({ kind: 'problem', text: `Not changed: ${problems[0]}` });
    setUploading(id);
    await run(`The image of ${name} is saved.`, async () => replace(await api.setCategoryImage(id, file)));
    setUploading(null);
  }

  return (
    <>
      {mayEdit && (
        <section className="card" aria-labelledby="new-category">
          <h2 id="new-category">Add a category</h2>
          <CategoryNameForm
            button="Add category"
            onSave={async (name) => {
              const saved = await api.createCategory(name);
              onChange([...categories, saved]);
              setNotice({ kind: 'done', text: `${saved.name} is added. You can add its image in the list.` });
            }}
          />
        </section>
      )}
      <NoticeLine notice={notice} />
      {mayEdit && (
        <p className="hint">
          Images: JPG, PNG or WebP, up to {maxMegabytes} MB. 1,500 pixels wide or more looks best. Keep the piece in the middle, because the
          home page trims the edges.
        </p>
      )}
      <ol className="categories" aria-label="Categories">
        {categories.map((category, index) => (
          <li key={category.id}>
            {category.imageUrl ? (
              <img className="category-image" src={photoUrl(category.imageUrl)} alt="" width={96} height={96} loading="lazy" />
            ) : (
              <span className="category-image">No image</span>
            )}
            {renaming === category.id ? (
              <CategoryNameForm
                name={category.name}
                button="Save"
                onCancel={() => setRenaming(null)}
                onSave={async (name) => {
                  const saved = await api.updateCategory(category.id, { name, hidden: category.hidden });
                  replace(saved);
                  setRenaming(null);
                  setNotice({ kind: 'done', text: `Saved as ${saved.name}.` });
                }}
              />
            ) : (
              <>
                <div className="category-name">
                  <strong>{category.name}</strong>
                  <span className="hint">{countOf(category)}</span>
                </div>
                {category.hidden && <span className="badge">Hidden</span>}
                {mayEdit && (
                  <>
                    <div className="move">
                      <IconButton label={`Move ${category.name} up`} icon="M6 14l6-6 6 6" off={index === 0} onClick={() => move(index, -1)} />
                      <IconButton
                        label={`Move ${category.name} down`}
                        icon="M6 10l6 6 6-6"
                        off={index === categories.length - 1}
                        onClick={() => move(index, 1)}
                      />
                    </div>
                    <div className="filters">
                      <ImageButton
                        label={uploading === category.id ? 'Uploading…' : category.imageUrl ? 'Change image' : 'Add image'}
                        name={category.name}
                        onFile={(file) => void setImage(category, file)}
                      />
                      <button type="button" onClick={() => setRenaming(category.id)}>
                        Rename<span className="visually-hidden"> {category.name}</span>
                      </button>
                      <button type="button" onClick={() => toggle(category)}>
                        {category.hidden ? 'Show' : 'Hide'}
                        <span className="visually-hidden"> {category.name}</span>
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}

/** Opens the computer's file window and hands over the chosen image. */
function ImageButton({ label, name, onFile }: { label: string; name: string; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" onClick={() => input.current?.click()}>
        {label}
        <span className="visually-hidden"> of {name}</span>
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={photoTypes.join(',')}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
}

function IconButton({ label, icon, off, onClick }: { label: string; icon: string; off: boolean; onClick: () => void }) {
  return (
    <button type="button" className="icon" aria-label={label} aria-disabled={off} onClick={() => !off && onClick()}>
      <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
        <path d={icon} />
      </svg>
    </button>
  );
}

/**
 * One box for a category's name. Not a <form>, because it is also used inside the product
 * form, where Enter must save the category and not the product.
 */
export function CategoryNameForm({
  name = '',
  button,
  onSave,
  onCancel,
}: {
  name?: string;
  button: string;
  onSave: (name: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(name);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save(event: SyntheticEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = categoryCreateSchema.safeParse({ name: text });
    if (!parsed.success) return setError(parsed.error.issues[0]!.message);
    setError(undefined);
    setBusy(true);
    try {
      await onSave(parsed.data.name);
      setText(name);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="name-form"
      role="group"
      aria-label={button}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) void save(event);
        if (event.key === 'Escape') onCancel?.();
      }}
    >
      <Field
        label="Category name"
        placeholder="Such as Rings"
        maxLength={60}
        autoComplete="off"
        autoFocus={onCancel !== undefined}
        error={error}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="filters">
        <button type="button" className="primary" onClick={save}>
          {busy ? 'Saving…' : button}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

/** Choose a category, or add one without leaving the product. */
export function CategoryPicker({
  categories,
  value,
  error,
  onChange,
  onCreated,
}: {
  categories: AdminCategory[];
  value: string;
  error?: string;
  onChange: (id: string) => void;
  onCreated: (category: AdminCategory) => void;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="field">
      <span id="category-label" className="field-label">
        Category
      </span>
      <div
        role="radiogroup"
        aria-labelledby="category-label"
        aria-describedby={error ? 'category-error' : undefined}
        aria-invalid={error ? true : undefined}
        tabIndex={-1}
        className="chips"
      >
        {categories.map(({ id, name, hidden }) => (
          <label key={id} className="chip">
            <input type="radio" name="category" className="visually-hidden" checked={value === id} onChange={() => onChange(id)} />
            {name}
            {hidden && ' (hidden)'}
          </label>
        ))}
        {!adding && (
          <button type="button" className="chip-add" onClick={() => setAdding(true)}>
            + New category
          </button>
        )}
      </div>
      {error && (
        <p id="category-error" className="field-error">
          {error}
        </p>
      )}
      {adding && (
        <CategoryNameForm
          button="Add category"
          onCancel={() => setAdding(false)}
          onSave={async (name) => {
            const category = await api.createCategory(name);
            onCreated(category);
            onChange(category.id);
            setAdding(false);
          }}
        />
      )}
    </div>
  );
}
