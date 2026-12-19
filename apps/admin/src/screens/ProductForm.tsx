import {
  combinations,
  finishNames,
  formatPaise,
  maxOptions,
  maxVariants,
  parseRupees,
  productCreateSchema,
  productDetailsSchema,
  suggestSku,
  type AdminCategory,
  type AdminProduct,
  type Finish,
  type ProductStatus,
} from '@trendly/shared';
import { useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api';
import { useStaff } from '../session';
import { Field, Loaded, messageOf, NoticeLine, Select, TextArea, useLoad, whole, type Errors, type Notice } from '../ui';
import { CategoryPicker } from './Categories';
import { mainPhoto, PhotoPicker, uploadPhotos, type NewPhoto } from './PhotoPicker';

/** The boxes for each amount of a variant, used when adding a product and when changing its prices. */
export const amounts = [
  ['pricePaise', 'Selling price', 'Shown to customers in the store.'],
  ['mrpPaise', 'MRP', 'Printed price. Shown crossed out when it is higher.'],
  ['wholesalePricePaise', 'Wholesale price', 'Only staff see this.'],
  ['amazonPricePaise', 'Amazon price', 'Only staff see this.'],
  ['flipkartPricePaise', 'Flipkart price', 'Only staff see this.'],
  ['deliveryChargePaise', 'Delivery charge', 'Only staff see this. 0 means free.'],
] as const;

export const statusNames: Record<ProductStatus, string> = { DRAFT: 'Draft', ACTIVE: 'On sale', ARCHIVED: 'Archived' };
const statusHints: Record<ProductStatus, string> = {
  DRAFT: 'Only staff see it.',
  ACTIVE: 'Customers see it on the website.',
  ARCHIVED: 'Taken off the website and kept for your records.',
};

const wrongAmount = 'Enter an amount, such as 499 or 499.50';
const wrongCount = 'Enter a whole number, 0 or more';

/** Every message by its full path, such as "variants.0.sku". The first one for a box wins. */
const pathErrors = (issues: { path: PropertyKey[]; message: string }[]): Errors =>
  Object.fromEntries(issues.toReversed().map((issue) => [issue.path.join('.'), issue.message]));

const emptyDetails = { name: '', categoryId: '', finish: 'GOLD' as Finish, description: '', stone: '', material: '', care: '' };
type Details = typeof emptyDetails;

function DetailFields({
  details,
  categories,
  errors,
  onChange,
  onCategory,
}: {
  details: Details;
  categories: AdminCategory[];
  errors: Errors;
  /** A category was added from here. */
  onCategory: (category: AdminCategory) => void;
  onChange: (change: Partial<Details>) => void;
}) {
  return (
    <>
      <div className="stack">
        <Field label="Name" maxLength={120} autoComplete="off" error={errors.name} value={details.name} onChange={(e) => onChange({ name: e.target.value })} />
        <CategoryPicker
          categories={categories}
          value={details.categoryId}
          error={errors.categoryId}
          onChange={(categoryId) => onChange({ categoryId })}
          onCreated={onCategory}
        />
      </div>
      <div className="grid">
        <Select label="Finish" value={details.finish} onChange={(e) => onChange({ finish: e.target.value as Finish })}>
          {Object.entries(finishNames).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </Select>
        <Field label="Stone (optional)" hint="Such as Green or Pearl." maxLength={80} error={errors.stone} value={details.stone} onChange={(e) => onChange({ stone: e.target.value })} />
        <Field label="Material (optional)" hint="Such as Brass, gold plated." maxLength={200} error={errors.material} value={details.material} onChange={(e) => onChange({ material: e.target.value })} />
      </div>
      <TextArea
        label="Description (optional)"
        hint="Customers and Google read this."
        rows={5}
        maxLength={5000}
        error={errors.description}
        value={details.description}
        onChange={(e) => onChange({ description: e.target.value })}
      />
      <TextArea
        label="Care (optional)"
        hint="Such as: Keep away from water and perfume."
        rows={2}
        maxLength={1000}
        error={errors.care}
        value={details.care}
        onChange={(e) => onChange({ care: e.target.value })}
      />
    </>
  );
}

/** Moves to the first marked box, once React has drawn the messages. */
function useFocusFirstError() {
  const form = useRef<HTMLFormElement>(null);
  const focusFirstError = () =>
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  return { form, focusFirstError };
}

/** What customers read, and whether the product is on the website (A3). */
export function DetailsForm({ product, onSaved }: { product: AdminProduct; onSaved: (product: AdminProduct) => void }) {
  const { state, reload, setData } = useLoad(api.listCategories);
  return (
    <section className="card" aria-labelledby="details-title">
      <h2 id="details-title">Details</h2>
      <Loaded state={state} reload={reload}>
        {(categories) => (
          <DetailsFields product={product} categories={categories} onSaved={onSaved} onCategory={(added) => setData([...categories, added])} />
        )}
      </Loaded>
    </section>
  );
}

function DetailsFields({
  product,
  categories,
  onSaved,
  onCategory,
}: {
  product: AdminProduct;
  categories: AdminCategory[];
  onSaved: (product: AdminProduct) => void;
  onCategory: (category: AdminCategory) => void;
}) {
  const mayEdit = useStaff().can('edit', 'catalogue');
  const { form, focusFirstError } = useFocusFirstError();
  const [status, setStatus] = useState(product.status);
  const [details, setDetails] = useState<Details>({
    name: product.name,
    categoryId: product.categoryId,
    finish: product.finish,
    description: product.description ?? '',
    stone: product.stone ?? '',
    material: product.material ?? '',
    care: product.care ?? '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  const missing = [
    product.photos.length === 0 && 'a photo',
    product.variants.every((variant) => variant.pricePaise === null) && 'a selling price',
  ].filter(Boolean);

  async function save(event: SyntheticEvent) {
    event.preventDefault();
    const parsed = productDetailsSchema.safeParse({ ...details, status });
    setErrors(parsed.success ? {} : pathErrors(parsed.error.issues));
    if (!parsed.success) {
      setNotice({ kind: 'problem', text: 'Not saved. Check the marked boxes.' });
      return focusFirstError();
    }
    setBusy(true);
    setNotice(null);
    try {
      const saved = await api.updateProduct(product.id, parsed.data);
      onSaved(saved);
      setNotice({ kind: 'done', text: saved.status === product.status ? 'Details saved.' : `Saved. ${saved.name} is now: ${statusNames[saved.status]}.` });
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={save} noValidate>
      <fieldset disabled={!mayEdit || busy} className="first">
        <legend className="visually-hidden">Details</legend>
        <div className="grid">
          <Select
            label="Status"
            hint={status === 'ACTIVE' && missing.length > 0 ? `${statusHints.ACTIVE} It still needs ${missing.join(' and ')}.` : statusHints[status]}
            value={status}
            onChange={(event) => setStatus(event.target.value as ProductStatus)}
          >
            {Object.entries(statusNames).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </Select>
        </div>
        <DetailFields details={details} categories={categories} errors={errors} onChange={(change) => setDetails((old) => ({ ...old, ...change }))} onCategory={onCategory} />
        {mayEdit && (
          <button type="submit" className="primary">
            Save details
          </button>
        )}
      </fieldset>
      <NoticeLine notice={notice} />
    </form>
  );
}

/** Adds a product with its photos, as a draft (A3, A4). */
export function NewProductScreen() {
  const { state, reload, setData } = useLoad(api.listCategories);
  return (
    <>
      <p>
        <Link to="/products">Back to products</Link>
      </p>
      <h1>Add product</h1>
      <p className="hint">It is saved as a draft, so you can check it before customers see it.</p>
      <Loaded state={state} reload={reload}>
        {(categories) => <NewProductForm categories={categories} onCategory={(added) => setData([...categories, added])} />}
      </Loaded>
    </>
  );
}

interface Choice {
  id: number;
  name: string;
  values: string;
}
/** What was typed for one combination. Anything missing follows the shared boxes. */
interface Row {
  sku?: string;
  price?: string;
  stock?: string;
  skip?: boolean;
}

const stockFields = ['onHand', 'amazonBuffer', 'lowStockLevel'] as const;
/** A typed count: empty is 0, and anything that is not a whole number is NaN. */
const countOf = (text = '') => (text.trim() === '' ? 0 : whole(text));

const splitValues = (text: string) => text.split(',').map((value) => value.trim()).filter(Boolean);

function NewProductForm({ categories, onCategory }: { categories: AdminCategory[]; onCategory: (category: AdminCategory) => void }) {
  const navigate = useNavigate();
  const { form, focusFirstError } = useFocusFirstError();
  const [details, setDetails] = useState(emptyDetails);
  const [choices, setChoices] = useState<Choice[]>([]);
  const nextChoice = useRef(1);
  const [shared, setShared] = useState<Record<string, string>>({ lowStockLevel: '2' });
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [photos, setPhotos] = useState<NewPhoto[]>([]);
  /** What is being saved right now, in words. */
  const [busy, setBusy] = useState<string | null>(null);

  // Closing the tab by mistake would lose what was typed, or stop the uploads.
  const unsaved = details.name !== '' || photos.length > 0;
  useEffect(() => {
    if (!unsaved) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [unsaved]);

  const options = choices.map(({ name, values }) => ({ name: name.trim(), values: splitValues(values) }));
  const size = options.reduce((total, { values }) => total * values.length, 1);
  const tooMany = size > maxVariants;
  // Each combination keeps what was typed for it, even when others come and go.
  const all = (tooMany ? [] : combinations(options)).map((values) => {
    const key = JSON.stringify(values);
    const row = rows[key] ?? {};
    return { key, values, row, sku: row.sku ?? suggestSku(details.name, values) };
  });

  const editRow = (key: string, change: Row) => setRows({ ...rows, [key]: { ...rows[key], ...change } });
  const editChoice = (id: number, change: Partial<Choice>) =>
    setChoices(choices.map((choice) => (choice.id === id ? { ...choice, ...change } : choice)));
  const box = (field: string) => ({
    value: shared[field] ?? '',
    error: errors[field],
    onChange: (event: { target: { value: string } }) => setShared({ ...shared, [field]: event.target.value }),
  });

  async function save(event: SyntheticEvent) {
    event.preventDefault();
    const wrong: Errors = {};
    const typed: Record<string, number | null> = {};
    for (const [field] of amounts) {
      const value = parseRupees(shared[field] ?? '');
      if (value === undefined) wrong[field] = wrongAmount;
      typed[field] = value ?? null;
    }
    const weight = (shared.weightGrams ?? '').trim() === '' ? null : whole(shared.weightGrams!);
    if (Number.isNaN(weight)) wrong.weightGrams = 'Enter the weight in whole grams, such as 35';
    typed.weightGrams = Number.isNaN(weight) ? null : weight;

    const stock: Record<string, number> = {};
    for (const field of stockFields) {
      const value = countOf(shared[field]);
      if (Number.isNaN(value)) wrong[field] = wrongCount;
      stock[field] = value || 0;
    }

    const sold = all.filter(({ row }) => !row.skip);
    const variants = sold.map(({ key, values, row, sku }) => {
      const ownPrice = row.price?.trim() ? parseRupees(row.price) : null;
      if (ownPrice === undefined) wrong[`${key}.price`] = wrongAmount;
      const ownStock = row.stock?.trim() ? whole(row.stock) : stock.onHand!;
      if (Number.isNaN(ownStock)) wrong[`${key}.stock`] = wrongCount;
      return { ...typed, ...stock, pricePaise: ownPrice ?? typed.pricePaise, values, sku, onHand: ownStock || 0 };
    });
    const parsed = productCreateSchema.safeParse({ ...details, options, variants });

    const problems: Errors = {};
    for (const [path, message] of Object.entries(parsed.success ? {} : pathErrors(parsed.error.issues))) {
      const [, index, field] = /^variants\.(\d+)\.(\w+)/.exec(path) ?? [];
      const item = index === undefined ? undefined : sold[Number(index)];
      if (!item) problems[path] = message;
      else if (field === 'sku' || field === 'values') problems[`${item.key}.sku`] = message;
      else if (field === 'onHand' && item.row.stock?.trim()) problems[`${item.key}.stock`] = message;
      else if (field === 'pricePaise' && item.row.price?.trim()) problems[`${item.key}.price`] = message;
      // The shared box is wrong, so every combination says the same thing.
      else problems[field!] = message;
    }
    Object.assign(problems, wrong);
    setErrors(problems);
    if (tooMany || !parsed.success || Object.keys(problems).length > 0) {
      const none = !tooMany && sold.length === 0 && all.length > 0;
      setNotice({ kind: 'problem', text: none ? 'Not saved. Tick at least one combination you sell.' : 'Not saved. Check the marked boxes.' });
      return focusFirstError();
    }
    setBusy('Adding the product…');
    setNotice(null);
    try {
      const saved = await api.createProduct(parsed.data);
      const failed = await uploadPhotos(saved, photos, setBusy);
      const next = photos.length > failed.length ? 'Check it' : 'Add its photos';
      await navigate(`/products/${saved.id}`, {
        replace: true,
        state: {
          notice:
            failed.length > 0
              ? { kind: 'problem', text: `${saved.name} is added as a draft, but some photos need another try below. ${failed.join(' ')}` }
              : { kind: 'done', text: `${saved.name} is added as a draft. ${next}, then set its status to “On sale”.` },
        },
      });
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
      setBusy(null);
    }
  }

  const single = choices.length === 0 ? all[0] : undefined;
  const sellable = all.filter(({ row }) => !row.skip);
  const counts = sellable.map(({ row }) => (row.stock?.trim() ? whole(row.stock) : countOf(shared.onHand)) || 0);
  const pieces = counts.reduce((sum, count) => sum + count, 0);
  // Website stock is what is in hand minus what is kept for Amazon (R10), for each combination.
  const left = counts.map((count) => Math.max(0, count - (countOf(shared.amazonBuffer) || 0)));
  const canSell = left.reduce((sum, count) => sum + count, 0);
  const low = left.filter((count) => count > 0 && count <= (countOf(shared.lowStockLevel) || 0)).length;
  const priced = [...new Set(sellable.map(({ row }) => parseRupees(row.price ?? '') ?? parseRupees(shared.pricePaise ?? '')))]
    .filter((paise) => paise != null)
    .sort((a, b) => a - b);
  const cover = mainPhoto(photos);
  const checks: [name: string, done: boolean][] = [
    ['Name', details.name.trim().length > 1],
    ['Category', details.categoryId !== ''],
    ['Photos', photos.length > 0],
    ['Selling price', priced.length > 0],
    ['Stock', canSell > 0],
  ];
  return (
    <form ref={form} onSubmit={save} noValidate>
      <fieldset disabled={busy !== null} className="first editor">
        <legend className="visually-hidden">New product</legend>
        <div className="editor-main">
        <Card title="Details">
          <DetailFields details={details} categories={categories} errors={errors} onChange={(change) => setDetails((old) => ({ ...old, ...change }))} onCategory={onCategory} />
        </Card>

        <Card title="Photos">
          <PhotoPicker photos={photos} onChange={setPhotos} />
        </Card>

        <Card title="Choices for the customer">
          <p className="hint">Only if it comes in different sizes or colours. These cannot be changed after the product is added.</p>
          {choices.map((choice, index) => (
            <div key={choice.id} role="group" aria-label={`Choice ${index + 1}`} className="choice">
              <Field
                label="Choice"
                hint="Such as Size or Colour."
                maxLength={40}
                autoComplete="off"
                error={errors[`options.${index}.name`]}
                value={choice.name}
                onChange={(event) => editChoice(choice.id, { name: event.target.value })}
              />
              <Field
                label="Values"
                hint="Put a comma between them, such as 2.4, 2.6, 2.8."
                autoComplete="off"
                error={Object.entries(errors).find(([path]) => path.startsWith(`options.${index}.values`))?.[1]}
                value={choice.values}
                onChange={(event) => editChoice(choice.id, { values: event.target.value })}
              />
              <button type="button" onClick={() => setChoices(choices.filter(({ id }) => id !== choice.id))}>
                Remove<span className="visually-hidden"> choice {index + 1}</span>
              </button>
            </div>
          ))}
          {choices.length < maxOptions && (
            <button
              type="button"
              className="spaced"
              onClick={() => setChoices([...choices, { id: nextChoice.current++, name: '', values: '' }])}
            >
              {choices.length === 0 ? 'Add a choice' : 'Add another choice'}
            </button>
          )}
        </Card>

        <Card title={single ? 'Prices' : 'Prices for all combinations'}>
          <p className="hint">You can leave these empty now. Without a selling price, customers see “Price coming soon”.</p>
          <div className="grid">
            {amounts.map(([field, label, hint]) => (
              <Field key={field} label={label} unit="₹" hint={hint} inputMode="decimal" {...box(field)} />
            ))}
            <Field label="Weight" unit="grams" hint="With packing, for the courier." inputMode="numeric" {...box('weightGrams')} />
          </div>
        </Card>

        <Card title={single ? 'Stock' : 'Stock for each combination'}>
          <p className="hint">
            {single ? 'How many you have now.' : 'Used for every combination. You can give one its own count below.'} Every later change is
            made on the product’s page, with a reason.
          </p>
          <div className="grid">
            <Field label="Pieces in hand" hint="Leave empty for none." inputMode="numeric" {...box('onHand')} />
            <Field label="Keep for Amazon" hint="The website never sells these." inputMode="numeric" {...box('amazonBuffer')} />
            <Field label="Warn me at" hint="Shows “Low stock” at this count." inputMode="numeric" {...box('lowStockLevel')} />
            {single && (
              <Field
                label="SKU"
                hint="Your own code for this piece."
                maxLength={40}
                autoComplete="off"
                spellCheck={false}
                error={errors[`${single.key}.sku`]}
                value={single.sku}
                onChange={(event) => editRow(single.key, { sku: event.target.value })}
              />
            )}
          </div>
          <p className="stock-line" role="status">
            {canSell > 0 ? `The website can sell ${canSell} ${canSell === 1 ? 'piece' : 'pieces'}.` : 'Customers will see “Out of stock”.'}
            {low > 0 && (single ? ' You will see “Low stock”.' : ` ${low} of ${left.length} combinations will show “Low stock”.`)}
          </p>
        </Card>

        {!single && (
          <Card title="What you sell">
            {tooMany ? (
              <p className="problem">
                These choices make {size} combinations. Use at most {maxVariants}.
              </p>
            ) : all.length === 0 ? (
              <p className="hint">Enter values for each choice above, and the combinations appear here.</p>
            ) : (
              <>
                <p className="hint">Untick a combination you do not make. Leave a price or count empty to use the one above.</p>
                <ul className="combinations">
                  {all.map(({ key, values, row, sku }) => {
                    const name = values.join(', ');
                    return (
                      <li key={key} role="group" aria-label={name}>
                        <label className="check">
                          <input type="checkbox" checked={!row.skip} onChange={(event) => editRow(key, { skip: !event.target.checked })} />
                          {name}
                        </label>
                        {!row.skip && (
                          <>
                            <Field label="SKU" maxLength={40} autoComplete="off" spellCheck={false} error={errors[`${key}.sku`]} value={sku} onChange={(event) => editRow(key, { sku: event.target.value })} />
                            <Field label="Selling price" unit="₹" inputMode="decimal" placeholder={shared.pricePaise} error={errors[`${key}.price`]} value={row.price ?? ''} onChange={(event) => editRow(key, { price: event.target.value })} />
                            <Field label="Pieces in hand" inputMode="numeric" placeholder={shared.onHand || '0'} error={errors[`${key}.stock`]} value={row.stock ?? ''} onChange={(event) => editRow(key, { stock: event.target.value })} />
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>
        )}

        </div>

        <aside className="summary card" aria-label="Summary">
          {cover ? <img src={cover.preview} alt="" /> : <span className="no-photo">No photo yet</span>}
          <div>
            <h2>{details.name.trim() || 'New product'}</h2>
            <p className="hint">
              {[
                categories.find(({ id }) => id === details.categoryId)?.name,
                priced.length > 1 ? `from ${formatPaise(priced[0]!)}` : priced.length === 1 && formatPaise(priced[0]!),
                `${pieces} in stock`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <div>
            <p className="field-label">Needed to sell it</p>
            <ul className="checks">
              {checks.map(([name, done]) => (
                <li key={name} className={done ? 'is-done' : undefined}>
                  <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
                    <path d={done ? 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M8 12.5l2.7 2.7L16 9.8' : 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0'} />
                  </svg>
                  {name}
                  <span className="visually-hidden">{done ? ': done' : ': missing'}</span>
                </li>
              ))}
            </ul>
            <p className="hint">Only the name and category are needed to save a draft.</p>
          </div>
          <NoticeLine notice={busy ? { kind: 'done', text: busy } : notice} />
          <button type="submit" className="primary">
            {busy ? 'Saving…' : 'Add product'}
          </button>
        </aside>
      </fieldset>
    </form>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
