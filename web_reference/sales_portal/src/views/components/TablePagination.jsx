import React from 'react';
import Icon from './Icon';

const DEFAULT_PAGE_SIZE = 20;

const PAGE_BTN_BASE =
  'inline-flex items-center justify-center box-border h-4 min-h-4 max-h-4 min-w-4 px-1.5 py-0 text-[10px] leading-none rounded-sm transition-all duration-150';
const PAGE_BTN_ACTIVE =
  `${PAGE_BTN_BASE} bg-brand-600/30 text-brand-500 dark:text-brand-400 border border-brand-600/40 font-semibold`;
const PAGE_BTN_IDLE =
  `${PAGE_BTN_BASE} text-content-muted hover:text-content hover:bg-brand-500/10 border border-transparent`;
const NAV_BTN_CLASS =
  'inline-flex items-center justify-center h-6 w-6 rounded-md text-content-muted hover:text-content hover:bg-brand-500/10 disabled:opacity-30 disabled:hover:bg-transparent';

export default function TablePagination({
  page = 1,
  total_pages = 1,
  total_count = 0,
  page_size: _page_size = DEFAULT_PAGE_SIZE,
  on_page_change,
  is_fetching,
}) {
  const safe_page = Math.max(1, Number(page) || 1);
  const safe_total_count = Math.max(0, Number(total_count) || 0);
  const safe_total_pages = Math.max(1, Number(total_pages) || 1);

  const pages = [];
  const delta = 2;
  for (let i = Math.max(1, safe_page - delta); i <= Math.min(safe_total_pages, safe_page + delta); i++) {
    pages.push(i);
  }

  if (!safe_total_count) return null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-2 border-t border-default bg-surface-750/50">
      <p className="text-[11px] text-content-subtle">
        {is_fetching ? (
          <span className="inline-block w-20 h-3 skeleton rounded" />
        ) : (
          <>
            Page{' '}
            <span className="text-content font-medium">{safe_page}</span>
            {' '}of{' '}
            <span className="text-content font-medium">{safe_total_pages}</span>
            <span className="text-content-subtle">
              {' '}· {safe_total_count} {safe_total_count === 1 ? 'record' : 'records'}
            </span>
          </>
        )}
      </p>
      <div className="flex items-center gap-0.5 flex-wrap">
        <button
          type="button"
          aria-label="Previous page"
          onClick={() => on_page_change(safe_page - 1)}
          disabled={safe_page <= 1}
          className={NAV_BTN_CLASS}
        >
          <Icon name="chevronLeft" className="w-3.5 h-3.5" />
        </button>
        {pages[0] > 1 && (
          <>
            <button type="button" onClick={() => on_page_change(1)} className={PAGE_BTN_IDLE}>1</button>
            {pages[0] > 2 && <span className="text-content-subtle text-[11px] px-0.5">…</span>}
          </>
        )}
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => on_page_change(p)}
            className={p === safe_page ? PAGE_BTN_ACTIVE : PAGE_BTN_IDLE}
          >
            {p}
          </button>
        ))}
        {pages[pages.length - 1] < safe_total_pages && (
          <>
            {pages[pages.length - 1] < safe_total_pages - 1 && (
              <span className="text-content-subtle text-[11px] px-0.5">…</span>
            )}
            <button
              type="button"
              onClick={() => on_page_change(safe_total_pages)}
              className={PAGE_BTN_IDLE}
            >
              {safe_total_pages}
            </button>
          </>
        )}
        <button
          type="button"
          aria-label="Next page"
          onClick={() => on_page_change(safe_page + 1)}
          disabled={safe_page >= safe_total_pages}
          className={NAV_BTN_CLASS}
        >
          <Icon name="chevronRight" className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
