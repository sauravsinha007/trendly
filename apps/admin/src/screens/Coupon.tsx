import { couponInputSchema, describeDiscount, parseRupees, rupeesText, todayInIndia, type Coupon, type CouponKind } from '@trendly/shared';
import { useCallback, useState, type SyntheticEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api';
import { useStaff } from '../session';
import { Field, firstErrors, Loaded, messageOf, NoticeLine, useLoad, whole, type Errors, type Notice } from '../ui';
import { CouponStatusBadge } from './Coupons';

const back = (
  <p>
    <Link to="/coupons">Back to coupons</Link>
  </p>
);

export function NewCouponScreen() {
  return (
    <>
      {back}
      <h1>New coupon</h1>
      <CouponForm />
    </>
  );
}

export function CouponScreen() {
  const { id = '' } = useParams();
  const load = useCallback(() => api.getCoupon(id), [id]);
  const { state, reload } = useLoad(load);
  return (
    <>
      {back}
      <Loaded state={state} reload={reload}>
        {(coupon) => (
          <>
            <div className="page-top">
              <h1>{coupon.code}</h1>
              <CouponStatusBadge status={coupon.status} />
            </div>
            <p className="hint">{describeDiscount(coupon)}</p>
            <CouponForm key={coupon.id} coupon={coupon} />
          </>
        )}
      </Loaded>
    </>
  );
}

const amountFields = ['amountOffPaise', 'maxDiscountPaise', 'minOrderPaise'] as const;
const numberFields = ['percentOff', 'maxUses', 'maxUsesPerCustomer'] as const;

/** Creates a coupon, or changes the one given. */
function CouponForm({ coupon }: { coupon?: Coupon }) {
  const mayEdit = useStaff().can('edit', 'marketing');
  const navigate = useNavigate();
  const [kind, setKind] = useState<CouponKind>(coupon?.kind ?? 'PERCENT');
  const [active, setActive] = useState(coupon?.active ?? true);
  const [text, setText] = useState(() => ({
    code: coupon?.code ?? '',
    percentOff: coupon?.percentOff?.toString() ?? '',
    amountOffPaise: rupeesText(coupon?.amountOffPaise ?? null),
    maxDiscountPaise: rupeesText(coupon?.maxDiscountPaise ?? null),
    minOrderPaise: rupeesText(coupon?.minOrderPaise || null),
    startsOn: coupon?.startsOn ?? todayInIndia(),
    endsOn: coupon?.endsOn ?? '',
    maxUses: coupon?.maxUses?.toString() ?? '',
    maxUsesPerCustomer: coupon ? (coupon.maxUsesPerCustomer?.toString() ?? '') : '1',
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  /** What every text box shares. */
  const box = (field: keyof typeof text) => ({
    value: text[field],
    error: errors[field],
    onChange: (event: { target: { value: string } }) => setText({ ...text, [field]: event.target.value }),
  });

  async function save(event: SyntheticEvent) {
    event.preventDefault();
    const wrong: Errors = {};
    const typed: Record<string, number | null> = {};
    // A box that is not shown for this kind of discount counts as empty.
    const unused: string[] = kind === 'PERCENT' ? ['amountOffPaise'] : ['percentOff', 'maxDiscountPaise'];
    for (const field of amountFields) {
      const value = unused.includes(field) ? null : parseRupees(text[field]);
      if (value === undefined) wrong[field] = 'Enter an amount, such as 499 or 499.50';
      typed[field] = value ?? null;
    }
    for (const field of numberFields) {
      const empty = unused.includes(field) || text[field].trim() === '';
      const value = empty ? null : whole(text[field]);
      if (Number.isNaN(value)) wrong[field] = 'Enter a whole number';
      typed[field] = Number.isNaN(value) ? null : value;
    }
    const parsed = couponInputSchema.safeParse({
      ...typed,
      minOrderPaise: typed.minOrderPaise ?? 0,
      code: text.code,
      kind,
      startsOn: text.startsOn,
      endsOn: text.endsOn || null,
      active,
    });
    const problems = { ...(parsed.success ? {} : firstErrors(parsed.error.issues)), ...wrong };
    setErrors(problems);
    if (!parsed.success || Object.keys(problems).length > 0) {
      return setNotice({ kind: 'problem', text: 'Not saved. Check the marked boxes.' });
    }
    setBusy(true);
    setNotice(null);
    try {
      const saved = coupon ? await api.updateCoupon(coupon.id, parsed.data) : await api.createCoupon(parsed.data);
      await navigate('/coupons', { state: { saved: `${saved.code} is saved.` } });
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="card">
      <fieldset disabled={!mayEdit || busy} className="first">
        <legend>Discount</legend>
        <div className="filters">
          {([['PERCENT', 'Percentage'], ['FIXED', 'Fixed amount']] as const).map(([value, name]) => (
            <label key={value} className="check">
              <input type="radio" name="kind" checked={kind === value} onChange={() => setKind(value)} />
              {name}
            </label>
          ))}
        </div>
        <div className="grid">
          <Field label="Code" hint="What customers type, such as DIWALI10." maxLength={20} autoCapitalize="characters" autoComplete="off" spellCheck={false} {...box('code')} />
          {kind === 'PERCENT' ? (
            <>
              <Field label="Percentage off" unit="%" inputMode="numeric" hint="1 to 90." {...box('percentOff')} />
              <Field label="Most it can take off" unit="₹" inputMode="decimal" hint="Leave empty for no limit." {...box('maxDiscountPaise')} />
            </>
          ) : (
            <Field label="Amount off" unit="₹" inputMode="decimal" {...box('amountOffPaise')} />
          )}
          <Field
            label="Smallest order"
            unit="₹"
            inputMode="decimal"
            hint={kind === 'PERCENT' ? 'Leave empty for any order.' : 'Must be more than the amount off.'}
            {...box('minOrderPaise')}
          />
        </div>
      </fieldset>
      <fieldset disabled={!mayEdit || busy}>
        <legend>Dates and limits</legend>
        <div className="grid">
          <Field label="First day" type="date" {...box('startsOn')} />
          <Field label="Last day" type="date" min={text.startsOn} hint="Works until midnight. Leave empty for no end." {...box('endsOn')} />
          <Field label="Uses in total" inputMode="numeric" hint="Leave empty for no limit." {...box('maxUses')} />
          <Field label="Uses per customer" inputMode="numeric" hint="Leave empty for no limit." {...box('maxUsesPerCustomer')} />
        </div>
        <label className="check">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
          Switched on
        </label>
        {mayEdit && (
          <button type="submit" className="primary">
            {coupon ? 'Save coupon' : 'Create coupon'}
          </button>
        )}
      </fieldset>
      <NoticeLine notice={notice} />
    </form>
  );
}
