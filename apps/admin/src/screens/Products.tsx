import { formatPaise, type AdminProduct, type AdminVariant, type StockState } from '@trendly/shared';
import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { api, photoUrl } from '../api';
import { useStaff } from '../session';
import { Loaded, NoticeLine, useLoad, type Notice } from '../ui';
import { DeleteProduct } from './DeleteProduct';
import { statusNames } from './ProductForm';

export const stockNames: Record<StockState, string> = { in: 'In stock', low: 'Low stock', out: 'Out of stock' };

type Filter = 'all' | 'out' | 'low' | 'no-price';
const filters: Record<Filter, { name: string; keep: (variant: AdminVariant) => boolean }> = {
  all: { name: 'All items', keep: () => true },
  out: { name: 'Out of stock', keep: (variant) => variant.stockState === 'out' },
  low: { name: 'Low stock', keep: (variant) => variant.stockState === 'low' },
  'no-price': { name: 'No selling price', keep: (variant) => variant.pricePaise === null },
};

export const money = (paise: number | null) => (paise === null ? <span className="empty">Not set</span> : formatPaise(paise));

export function ProductsScreen() {
  const { state, reload, setData } = useLoad(api.listProducts);
  // Set by the product's page after deleting it.
  const [notice, setNotice] = useState((useLocation().state as { notice?: Notice } | null)?.notice ?? null);
  const mayEdit = useStaff().can('edit', 'catalogue');
  return (
    <>
      <div className="page-top">
        <h1>Products</h1>
        {mayEdit && (
          <Link to="/products/new" className="button">
            Add product
          </Link>
        )}
      </div>
      <NoticeLine notice={notice} />
      <Loaded state={state} reload={reload}>
        {(products) => (
          <ProductTable
            products={products}
            onDelete={
              mayEdit
                ? ({ id, name }) => {
                    setData(products.filter((product) => product.id !== id));
                    setNotice({ kind: 'done', text: `${name} is deleted.` });
                  }
                : undefined
            }
          />
        )}
      </Loaded>
    </>
  );
}

function ProductTable({
  products,
  onDelete,
}: {
  products: AdminProduct[];
  /** Missing for people who may only look. */
  onDelete?: (product: AdminProduct) => void;
}) {
  // Kept in the address, so going back from a product returns to the same list.
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const asked = params.get('show') ?? '';
  const filter: Filter = Object.hasOwn(filters, asked) ? (asked as Filter) : 'all';
  const setParam = (name: 'search' | 'show' | 'category', value: string) =>
    setParams(
      (old) => {
        if (value) old.set(name, value);
        else old.delete(name);
        return old;
      },
      { replace: true },
    );

  // One row for each thing that is sold, because each has its own prices and stock.
  const all = products.flatMap((product) =>
    product.variants.filter((variant) => !variant.hidden).map((variant) => ({ product, variant })),
  );
  const categories = [...new Map(products.map((product) => [product.categoryId, product.category]))].sort(([, a], [, b]) =>
    a.localeCompare(b),
  );
  // An address kept from before a category lost its last product shows everything.
  const category = categories.find(([id]) => id === params.get('category'));
  const inCategory = (id: string) => all.filter(({ product }) => product.categoryId === id);
  // The totals count only the chosen category.
  const rows = category ? inCategory(category[0]) : all;
  const words = search.trim().toLowerCase();
  const shown = rows.filter(
    ({ product, variant }) =>
      filters[filter].keep(variant) && `${product.name} ${variant.label} ${variant.sku}`.toLowerCase().includes(words),
  );

  return (
    <>
      <div role="group" aria-label="Show" className="totals">
        {(Object.keys(filters) as Filter[]).map((key) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setParam('show', key === 'all' ? '' : key)}>
            <strong>{rows.filter(({ variant }) => filters[key].keep(variant)).length}</strong> {filters[key].name}
          </button>
        ))}
      </div>
      <div className="tools">
        <input
          type="search"
          aria-label="Search by name or SKU"
          placeholder="Search by name or SKU"
          value={search}
          onChange={(event) => setParam('search', event.target.value)}
        />
        <select aria-label="Category" value={category?.[0] ?? ''} onChange={(event) => setParam('category', event.target.value)}>
          <option value="">All categories ({all.length})</option>
          {categories.map(([id, name]) => (
            <option key={id} value={id}>
              {name} ({inCategory(id).length})
            </option>
          ))}
        </select>
        <p role="status" className="hint">
          Showing {shown.length} of {all.length}
        </p>
      </div>
      {shown.length === 0 ? (
        <div className="card">
          <p>No products match{words && ` “${search.trim()}”`}{category && ` in ${category[1]}`}.</p>
          <button type="button" onClick={() => setParams({}, { replace: true })}>
            Show all items
          </button>
        </div>
      ) : (
        <div className="table product-table" tabIndex={0} role="region" aria-label="Product list">
          {/* The roles keep this a table for screen readers when CSS shows rows as cards on phones. */}
          <table role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Product</th>
                <th role="columnheader" scope="col">Stock</th>
                <th role="columnheader" scope="col" className="number">Selling price</th>
                <th role="columnheader" scope="col" className="number">MRP</th>
                <th role="columnheader" scope="col" className="number">Wholesale</th>
                <th role="columnheader" scope="col" className="number">Amazon</th>
                <th role="columnheader" scope="col" className="number">Flipkart</th>
                <th role="columnheader" scope="col" className="number">Delivery</th>
                <th role="columnheader" scope="col" className="number">Weight</th>
                {onDelete && (
                  <th role="columnheader" scope="col" className="action">
                    <span className="visually-hidden">Delete</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {shown.map(({ product, variant }) => (
                <tr role="row" key={variant.id}>
                  <th role="rowheader" scope="row">
                    <div className="product">
                      {product.imageUrl ? (
                        <img src={photoUrl(product.imageUrl)} alt="" width={48} height={48} loading="lazy" />
                      ) : (
                        <span className="no-photo" />
                      )}
                      <div>
                        <Link to={`/products/${product.id}`}>{product.name}</Link>
                        <div className="hint">
                          {[variant.label, variant.sku, product.status !== 'ACTIVE' && statusNames[product.status]]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                    </div>
                  </th>
                  <td role="cell" className="wide">
                    <StockBadge variant={variant} />
                  </td>
                  <td role="cell" data-label="Selling price" className="number">{money(variant.pricePaise)}</td>
                  <td role="cell" data-label="MRP" className="number">{money(variant.mrpPaise)}</td>
                  <td role="cell" data-label="Wholesale" className="number">{money(variant.wholesalePricePaise)}</td>
                  <td role="cell" data-label="Amazon" className="number">{money(variant.amazonPricePaise)}</td>
                  <td role="cell" data-label="Flipkart" className="number">{money(variant.flipkartPricePaise)}</td>
                  <td role="cell" data-label="Delivery" className="number">{money(variant.deliveryChargePaise)}</td>
                  <td role="cell" data-label="Weight" className="number">
                    {variant.weightGrams === null ? <span className="empty">Not set</span> : `${variant.weightGrams} g`}
                  </td>
                  {onDelete && (
                    <td role="cell" className="wide action">
                      {/* Once for each product, on its first row: it deletes every size and colour. */}
                      {variant === product.variants.find(({ hidden }) => !hidden) && (
                        <DeleteProduct product={product} label="Delete" onDeleted={onDelete} />
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function StockBadge({ variant }: { variant: AdminVariant }) {
  return (
    <span className={`badge ${variant.stockState}`}>
      {stockNames[variant.stockState]}
      {variant.stockState !== 'out' && ` (${variant.sellable})`}
    </span>
  );
}
