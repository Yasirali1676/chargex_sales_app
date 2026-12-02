/**
 * UploadedFileOpenField — file picker + Open in the same row.
 * Images open in the shared lightbox; PDFs open in a new tab.
 */

import React, { useId, useState } from 'react';
import Icon from './Icon';

function is_pdf_url(url) {
  return /\.pdf(\?|$)/i.test(String(url || ''));
}

function short_label(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const path = new URL(raw).pathname;
    const name = path.split('/').filter(Boolean).pop() || raw;
    return name.length > 42 ? `${name.slice(0, 40)}…` : name;
  } catch {
    return raw.length > 42 ? `${raw.slice(0, 40)}…` : raw;
  }
}

export default function UploadedFileOpenField({
  value = '',
  onChange,
  accept = 'image/*,application/pdf',
  disabled = false,
  chooseLabel = 'Choose file',
  replaceLabel = 'Replace file',
  openLabel = 'Open',
  error,
  inputId,
}) {
  const auto_id = useId();
  const field_id = inputId || auto_id;
  const [viewer_url, setViewerUrl] = useState(null);
  const url = String(value || '').trim();
  const has_file = Boolean(url);
  const is_pdf = has_file && is_pdf_url(url);

  function handle_open() {
    if (!url) return;
    if (is_pdf) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    setViewerUrl(url);
  }

  return (
    <div className="space-y-1.5">
      <input
        id={field_id}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={disabled}
        onChange={onChange}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-secondary text-xs min-h-[36px] px-3"
          disabled={disabled}
          onClick={() => document.getElementById(field_id)?.click()}
        >
          {has_file ? replaceLabel : chooseLabel}
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 btn-secondary text-xs min-h-[36px] px-3 disabled:opacity-40 disabled:cursor-not-allowed"
          disabled={!has_file || disabled}
          onClick={handle_open}
          title={has_file ? (is_pdf ? 'Open PDF' : 'Open image') : 'Upload a file first'}
        >
          <Icon name="eye" className="w-3.5 h-3.5" />
          {openLabel}
        </button>
        {has_file ? (
          <span className="text-[11px] text-emerald-300 truncate max-w-[14rem]" title={url}>
            {short_label(url)}
          </span>
        ) : (
          <span className="text-[11px] text-slate-500">No file chosen</span>
        )}
      </div>
      {error ? <p className="text-xs text-rose-300">{error}</p> : null}

      {viewer_url ? (
        <div
          className="shop-picture-viewer"
          role="dialog"
          aria-modal="true"
          aria-label="Uploaded file preview"
          onClick={() => setViewerUrl(null)}
        >
          <button
            type="button"
            className="shop-picture-viewer__close"
            aria-label="Close preview"
            onClick={() => setViewerUrl(null)}
          >
            <Icon name="x" className="w-4 h-4" />
          </button>
          <img
            src={viewer_url}
            alt="Uploaded file preview"
            className="shop-picture-viewer__img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </div>
  );
}
