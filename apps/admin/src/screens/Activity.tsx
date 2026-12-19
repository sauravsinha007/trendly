import { brand } from '@trendly/brand';
import { useCallback, useState } from 'react';
import { api } from '../api';
import { Loaded, useLoad } from '../ui';

const pageSize = 50;
const when = new Intl.DateTimeFormat(brand.locale.language, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

/** Who changed what, and when, newest first (A17). */
export function ActivityScreen() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => api.listActivity({ page, pageSize }), [page]);
  const { state, reload } = useLoad(load);
  return (
    <>
      <h1>Activity</h1>
      <Loaded state={state} reload={reload}>
        {({ items, total }) =>
          total === 0 ? (
            <p>Nothing has been changed yet.</p>
          ) : (
            <>
              <ul className="log">
                {items.map((item) => (
                  <li key={item.id}>
                    <p>{item.summary}</p>
                    <p className="hint">
                      {item.by ?? 'Command line'}, <time dateTime={item.at}>{when.format(new Date(item.at))}</time>
                    </p>
                  </li>
                ))}
              </ul>
              {total > pageSize && (
                <nav aria-label="Pages" className="pages">
                  <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>
                    Newer
                  </button>
                  <span>
                    Page {page} of {Math.ceil(total / pageSize)}
                  </span>
                  <button type="button" disabled={page * pageSize >= total} onClick={() => setPage(page + 1)}>
                    Older
                  </button>
                </nav>
              )}
            </>
          )
        }
      </Loaded>
    </>
  );
}
