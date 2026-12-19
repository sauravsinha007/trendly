import { brand } from '@trendly/brand';
import { describeDiscount, formatPaise, type Coupon, type CouponStatus } from '@trendly/shared';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { api } from '../api';
import { useStaff } from '../session';
import { Loaded, messageOf, NoticeLine, useLoad, type Notice } from '../ui';

export const couponStatusNames: Record<CouponStatus, string> = { live: 'Live', scheduled: 'Starts later', ended: 'Ended', off: 'Switched off' };

const dayFormat = new Intl.DateTimeFormat(brand.locale.language, { dateStyle: 'medium', timeZone: 'UTC' });
const day = (date: string) => dayFormat.format(new Date(date));

const limits = ({ maxUses, maxUsesPerCustomer }: Coupon) =>
  [maxUses !== null && `${maxUses.toLocaleString(brand.locale.language)} in total`, maxUsesPerCustomer !== null && `${maxUsesPerCustomer} per customer`]
    .filter(Boolean)
    .join(', ') || 'No limit';

export function CouponStatusBadge({ status }: { status: CouponStatus }) {
  return <span className={`badge ${status}`}>{couponStatusNames[status]}</span>;
}

/** Discount codes (A12). */
export function CouponsScreen() {
  const { state, reload, setData } = useLoad(api.listCoupons);
  const mayEdit = useStaff().can('edit', 'marketing');
  // Set by the form after saving.
  const saved = (useLocation().state as { saved?: string } | null)?.saved;
  const [notice, setNotice] = useState<Notice | null>(saved ? { kind: 'done', text: saved } : null);
  const [busy, setBusy] = useState(false);

  async function toggle(coupons: Coupon[], { id, status: _, ...coupon }: Coupon) {
    setBusy(true);
    setNotice(null);
    try {
      const after = await api.updateCoupon(id, { ...coupon, active: !coupon.active });
      setData(coupons.map((item) => (item.id === id ? after : item)));
      setNotice({ kind: 'done', text: `${after.code} is switched ${after.active ? 'on' : 'off'}.` });
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-top">
        <h1>Coupons</h1>
        {mayEdit && (
          <Link to="/coupons/new" className="button">
            New coupon
          </Link>
        )}
      </div>
      <p className="hint">Customers cannot use coupons yet, because checkout is not built.</p>
      <NoticeLine notice={notice} />
      <Loaded state={state} reload={reload}>
        {(coupons) =>
          coupons.length === 0 ? (
            <div className="card">
              <h2>No coupons yet</h2>
              <p>A coupon is a code that takes a percentage or a fixed amount off an order.</p>
            </div>
          ) : (
            <div className="table product-table" tabIndex={0} role="region" aria-label="Coupon list">
              {/* The roles keep this a table for screen readers when CSS shows rows as cards on phones. */}
              <table role="table">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">Code</th>
                    <th role="columnheader" scope="col">Status</th>
                    <th role="columnheader" scope="col">Smallest order</th>
                    <th role="columnheader" scope="col">Dates</th>
                    <th role="columnheader" scope="col">Uses allowed</th>
                    {mayEdit && <th role="columnheader" scope="col">Change</th>}
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {coupons.map((coupon) => (
                    <tr role="row" key={coupon.id}>
                      <th role="rowheader" scope="row">
                        <Link to={`/coupons/${coupon.id}`}>{coupon.code}</Link>
                        <div className="hint">{describeDiscount(coupon)}</div>
                      </th>
                      <td role="cell" className="wide">
                        <CouponStatusBadge status={coupon.status} />
                      </td>
                      <td role="cell" data-label="Smallest order">{coupon.minOrderPaise ? formatPaise(coupon.minOrderPaise) : 'Any'}</td>
                      <td role="cell" data-label="Dates">
                        {coupon.endsOn ? `${day(coupon.startsOn)} to ${day(coupon.endsOn)}` : `From ${day(coupon.startsOn)}`}
                      </td>
                      <td role="cell" data-label="Uses allowed">{limits(coupon)}</td>
                      {mayEdit && (
                        <td role="cell" className="wide">
                          <button type="button" aria-disabled={busy} onClick={() => !busy && toggle(coupons, coupon)}>
                            {coupon.active ? 'Switch off' : 'Switch on'}
                            <span className="visually-hidden"> {coupon.code}</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </Loaded>
    </>
  );
}
