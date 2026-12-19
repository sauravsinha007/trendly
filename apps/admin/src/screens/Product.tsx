import {
  parseRupees,
  rupeesText,
  stockReasonNames,
  stockUpdateSchema,
  variantPricingSchema,
  type AdminVariant,
  type StockReason,
  type VariantPricing,
} from '@trendly/shared';
import { useCallback, useId, useState, type SyntheticEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { api, photoUrl } from '../api';
import { useStaff } from '../session';
import { Field, firstErrors, Loaded, messageOf, NoticeLine, useLoad, whole, type Errors, type Notice } from '../ui';
import { DeleteProduct } from './DeleteProduct';
import { Photos } from './Photos';
import { amounts, DetailsForm, statusNames } from './ProductForm';
import { StockBadge } from './Products';

/** One product: details, photos, and the prices, weight and stock of each thing that is sold (A3, A4, A6). */
export function ProductScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const mayEdit = useStaff().can('edit', 'catalogue');
  const load = useCallback(() => api.getProduct(id), [id]);
  const { state, reload, setData } = useLoad(load);
  // Set by the Add product page.
  const added = (useLocation().state as { notice?: Notice } | null)?.notice;
  return (
    <>
      <p>
        <Link to="/products">Back to products</Link>
      </p>
      <Loaded state={state} reload={reload}>
        {(product) => (
          <>
            <div className="product title">
              {product.imageUrl && <img src={photoUrl(product.imageUrl)} alt="" width={72} height={72} />}
              <div>
                <h1>{product.name}</h1>
                <p className="hint">
                  {product.category} · {statusNames[product.status]}
                </p>
              </div>
            </div>
            {added && <NoticeLine notice={added} />}
            <DetailsForm key={`${product.id} details`} product={product} onSaved={setData} />
            <Photos key={product.id} product={product} onSaved={setData} />
            {product.variants.map((variant) => (
              <VariantCard
                key={variant.id}
                variant={variant}
                onSaved={(saved) =>
                  setData({ ...product, variants: product.variants.map((v) => (v.id === saved.id ? saved : v)) })
                }
                onReload={reload}
              />
            ))}
            {mayEdit && (
              <section className="card" aria-labelledby="delete-title">
                <h2 id="delete-title">Delete this product</h2>
                <p>Removes it and its photos for good. To only take it off the website, set its status to Archived.</p>
                <DeleteProduct
                  product={product}
                  label="Delete product"
                  onDeleted={({ name }) =>
                    void navigate('/products', { replace: true, state: { notice: { kind: 'done', text: `${name} is deleted.` } } })
                  }
                />
              </section>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}

interface FormProps {
  variant: AdminVariant;
  onSaved: (variant: AdminVariant) => void;
}

function VariantCard({ variant, onSaved, onReload }: FormProps & { onReload: () => void }) {
  return (
    <section className="card" aria-label={variant.label || 'Prices and stock'}>
      <div className="card-top">
        <h2>{variant.label || 'Prices and stock'}</h2>
        <span className="hint">{variant.sku}</span>
        <StockBadge variant={variant} />
      </div>
      <PricingForm variant={variant} onSaved={onSaved} />
      <StockForm variant={variant} onSaved={onSaved} onReload={onReload} />
    </section>
  );
}

function PricingForm({ variant, onSaved }: FormProps) {
  const mayEdit = useStaff().can('edit', 'catalogue');
  const [text, setText] = useState<Record<keyof VariantPricing, string>>(() => ({
    pricePaise: rupeesText(variant.pricePaise),
    mrpPaise: rupeesText(variant.mrpPaise),
    wholesalePricePaise: rupeesText(variant.wholesalePricePaise),
    amazonPricePaise: rupeesText(variant.amazonPricePaise),
    flipkartPricePaise: rupeesText(variant.flipkartPricePaise),
    deliveryChargePaise: rupeesText(variant.deliveryChargePaise),
    weightGrams: variant.weightGrams?.toString() ?? '',
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: SyntheticEvent) {
    event.preventDefault();
    const typed: Record<string, number | null> = {};
    const wrong: Errors = {};
    for (const [field] of amounts) {
      const value = parseRupees(text[field]);
      if (value === undefined) wrong[field] = 'Enter an amount, such as 499 or 499.50';
      // Null stands in for a wrong entry, so the other boxes are still checked.
      typed[field] = value ?? null;
    }
    const weight = text.weightGrams.trim() === '' ? null : Number(text.weightGrams);
    if (Number.isNaN(weight)) wrong.weightGrams = 'Enter the weight in grams, such as 35';
    typed.weightGrams = Number.isNaN(weight) ? null : weight;

    const parsed = variantPricingSchema.safeParse(typed);
    const problems = { ...(parsed.success ? {} : firstErrors(parsed.error.issues)), ...wrong };
    setErrors(problems);
    if (!parsed.success || Object.keys(problems).length > 0) {
      return setNotice({ kind: 'problem', text: 'Not saved. Check the marked boxes.' });
    }
    setBusy(true);
    setNotice(null);
    try {
      onSaved(await api.setPricing(variant.id, parsed.data));
      setNotice({ kind: 'done', text: 'Prices saved.' });
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate>
      <fieldset disabled={!mayEdit || busy}>
        <legend>Prices and weight</legend>
        <div className="grid">
          {amounts.map(([field, label, hint]) => (
            <Field
              key={field}
              label={label}
              unit="₹"
              hint={hint}
              error={errors[field]}
              inputMode="decimal"
              value={text[field]}
              onChange={(event) => setText({ ...text, [field]: event.target.value })}
            />
          ))}
          <Field
            label="Weight"
            unit="grams"
            hint="With packing, for the courier."
            error={errors.weightGrams}
            inputMode="numeric"
            value={text.weightGrams}
            onChange={(event) => setText({ ...text, weightGrams: event.target.value })}
          />
        </div>
        {mayEdit && (
          <button type="submit" className="primary">
            Save prices
          </button>
        )}
      </fieldset>
      <NoticeLine notice={notice} />
    </form>
  );
}

function StockForm({ variant, onSaved, onReload }: FormProps & { onReload: () => void }) {
  const mayEdit = useStaff().can('edit', 'catalogue');
  const reasonId = useId();
  const [onHand, setOnHand] = useState(String(variant.onHand));
  // When the saved count changes, after a save or a reload, the box must not keep an old number.
  const [shownCount, setShownCount] = useState(variant.onHand);
  if (shownCount !== variant.onHand) {
    setShownCount(variant.onHand);
    setOnHand(String(variant.onHand));
  }
  const [amazonBuffer, setAmazonBuffer] = useState(String(variant.amazonBuffer));
  const [lowStockLevel, setLowStockLevel] = useState(String(variant.lowStockLevel));
  const [reason, setReason] = useState<StockReason>('NEW_STOCK');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    const parsed = stockUpdateSchema.safeParse({
      onHand: whole(onHand),
      expectedOnHand: variant.onHand,
      amazonBuffer: whole(amazonBuffer),
      lowStockLevel: whole(lowStockLevel),
      reason,
      note: note.trim() || null,
    });
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(Object.keys(firstErrors(parsed.error.issues)).map((key) => [key, 'Enter a whole number, 0 or more'])),
      );
      return;
    }
    setErrors({});
    setBusy(true);
    setNotice(null);
    try {
      onSaved(await api.setStock(variant.id, parsed.data));
      setNote('');
      setNotice({ kind: 'done', text: 'Stock saved.' });
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <fieldset disabled={!mayEdit || busy}>
        <legend>Stock</legend>
        <p className="hint">
          The store can sell {variant.sellable}: {variant.onHand} in hand, minus {variant.held} in checkout and{' '}
          {variant.amazonBuffer} kept for Amazon. At 0 customers see “Out of stock”.
        </p>
        <div className="grid">
          <Field label="Pieces in hand" inputMode="numeric" error={errors.onHand} value={onHand} onChange={(e) => setOnHand(e.target.value)} />
          <Field label="Keep for Amazon" inputMode="numeric" error={errors.amazonBuffer} value={amazonBuffer} onChange={(e) => setAmazonBuffer(e.target.value)} />
          <Field label="Warn me at" hint="Shows “Low stock” at this count." inputMode="numeric" error={errors.lowStockLevel} value={lowStockLevel} onChange={(e) => setLowStockLevel(e.target.value)} />
          <div className="field">
            <label htmlFor={reasonId}>Reason</label>
            <select id={reasonId} value={reason} onChange={(event) => setReason(event.target.value as StockReason)}>
              {Object.entries(stockReasonNames).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <Field label="Note (optional)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {mayEdit && (
          <button type="submit" className="primary">
            Save stock
          </button>
        )}
      </fieldset>
      <NoticeLine notice={notice} />
      {notice?.kind === 'problem' && (
        <button
          type="button"
          onClick={() => {
            setNotice(null);
            onReload();
          }}
        >
          Reload
        </button>
      )}
    </form>
  );
}
