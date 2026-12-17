import { createApiClient } from '@trendly/api-client';
import { brand, logoFiles } from '@trendly/brand';
import logoUrl from '@trendly/brand/assets/logo-horizontal.png';
import { formatPaise, type Product } from '@trendly/shared';
import { useEffect, useState } from 'react';

const api = createApiClient({ baseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:4000/v1' });

type State =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'ready'; products: Product[] };

// Read-only for now: editing arrives together with staff login.
export function App() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let current = true;
    api
      .listProducts({ pageSize: 60 })
      .then(({ items }) => current && setState({ kind: 'ready', products: items }))
      .catch(() => current && setState({ kind: 'failed' }));
    return () => {
      current = false;
    };
  }, []);

  return (
    <>
      <header>
        {brand.logo.useImage ? (
          <img
            src={logoUrl}
            alt={brand.logo.alt}
            height={28}
            width={Math.round((28 * logoFiles.horizontal.width) / logoFiles.horizontal.height)}
          />
        ) : (
          brand.name
        )}{' '}
        admin
      </header>
      <main>
        <h1>Products</h1>
        {state.kind === 'loading' && <p>Loading products…</p>}
        {state.kind === 'failed' && (
          <p role="alert">Products could not be loaded. Check that the API is running, then reload.</p>
        )}
        {state.kind === 'ready' && state.products.length === 0 && <p>No products yet.</p>}
        {state.kind === 'ready' && state.products.length > 0 && (
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Finish</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                {state.products.map((product) => (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.category.name}</td>
                    <td>{product.finish.replace('_', ' ').toLowerCase()}</td>
                    <td>{product.pricePaise === null ? 'Not set' : formatPaise(product.pricePaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
