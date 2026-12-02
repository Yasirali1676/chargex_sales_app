/**
 * ShopPictureUploader — one Choose-image control, up to 5 shop photos.
 *
 * Users can pick multiple files at once or add them one by one. Each file is
 * stored via Elephant (`uploadDocumentFile`) and written into shop_picture_N.
 */

import React, { useEffect, useRef, useState } from 'react';
import { uploadDocumentFile } from '../../models/uploadModel';
import { FormField } from './forms';
import Icon from './Icon';

const DEFAULT_MAX = 5;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT_IMAGES = 'image/jpeg,image/png,image/webp,image/gif';
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function validateShopImage(file, maxBytes) {
  if (!file) return 'Choose an image file.';
  if (file.type && !ALLOWED_TYPES.has(file.type)) {
    return 'Use a JPEG, PNG, WebP, or GIF image.';
  }
  if (!file.type && !/\.(jpe?g|png|webp|gif)$/i.test(file.name || '')) {
    return 'Use a JPEG, PNG, WebP, or GIF image.';
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return `Each image must be ${mb} MB or smaller.`;
  }
  return null;
}

function getUploadErrorMessage(err) {
  return err?.response?.data?.ERROR_DESCRIPTION
    || err?.response?.data?.message
    || err?.message
    || 'Image upload failed.';
}

export default function ShopPictureUploader({
  max = DEFAULT_MAX,
  maxBytes = DEFAULT_MAX_BYTES,
  values = {},
  required = false,
  optional = false,
  disabled = false,
  error,
  onChange,
  onBusyChange,
  label = 'Shop / Office Pictures',
  helperText,
}) {
  const slotCount = Math.max(1, Number(max) || DEFAULT_MAX);
  const inputRef = useRef(null);
  const previewUrlsRef = useRef({});
  const reservedRef = useRef(new Set());
  const [previews, setPreviews] = useState({});
  const [slotState, setSlotState] = useState({});
  const [listError, setListError] = useState(null);
  const [viewerUrl, setViewerUrl] = useState(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      onBusyChange?.(false);
    };
  }, [onBusyChange]);

  useEffect(() => () => {
    Object.values(previewUrlsRef.current).forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
  }, []);

  useEffect(() => {
    const busy = Object.values(slotState).some((s) => s?.uploading);
    onBusyChange?.(busy);
  }, [slotState, onBusyChange]);

  useEffect(() => {
    if (!viewerUrl) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') setViewerUrl(null);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [viewerUrl]);

  function setSlot(index, patch) {
    setSlotState((prev) => ({
      ...prev,
      [index]: { ...(prev[index] || {}), ...patch },
    }));
  }

  function isSlotOccupied(index) {
    if (reservedRef.current.has(index)) return true;
    if (String(values[index] || '').trim()) return true;
    if (slotState[index]?.uploading) return true;
    if (previews[index]) return true;
    return false;
  }

  function listFreeIndexes() {
    const free = [];
    for (let i = 1; i <= slotCount; i += 1) {
      if (!isSlotOccupied(i)) free.push(i);
    }
    return free;
  }

  function occupiedCount() {
    let count = 0;
    for (let i = 1; i <= slotCount; i += 1) {
      if (isSlotOccupied(i)) count += 1;
    }
    return count;
  }

  function rememberPreview(index, file) {
    const previous = previewUrlsRef.current[index];
    if (previous) URL.revokeObjectURL(previous);
    const nextUrl = URL.createObjectURL(file);
    previewUrlsRef.current[index] = nextUrl;
    setPreviews((prev) => ({ ...prev, [index]: nextUrl }));
  }

  function clearPreview(index) {
    const previous = previewUrlsRef.current[index];
    if (previous) URL.revokeObjectURL(previous);
    delete previewUrlsRef.current[index];
    setPreviews((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
  }

  async function uploadToSlot(index, file) {
    try {
      const result = await uploadDocumentFile(file);
      const fileUrl = result?.file_url;
      if (!fileUrl) {
        if (mountedRef.current) {
          setSlot(index, { uploading: false, error: 'Upload succeeded but no file URL was returned.' });
        }
        return;
      }
      onChange?.(index, fileUrl);
      if (mountedRef.current) {
        setSlot(index, { uploading: false, error: null, name: file.name, size: file.size });
      }
    } catch (err) {
      if (mountedRef.current) {
        setSlot(index, { uploading: false, error: getUploadErrorMessage(err) });
      }
    }
  }

  async function handleFilesSelected(pickedFiles) {
    const files = Array.isArray(pickedFiles)
      ? pickedFiles
      : Array.from(pickedFiles || []);
    if (inputRef.current) inputRef.current.value = '';
    if (disabled) return;
    if (files.length === 0) return;

    const free = listFreeIndexes();
    if (free.length === 0) {
      setListError(`Maximum of ${slotCount} pictures already selected.`);
      return;
    }

    const accepted = [];
    const invalidMessages = [];
    for (const file of files) {
      if (accepted.length >= free.length) break;
      const invalid = validateShopImage(file, maxBytes);
      if (invalid) {
        invalidMessages.push(`${file.name}: ${invalid}`);
        continue;
      }
      accepted.push(file);
    }

    const notices = [];
    if (files.length > free.length) {
      notices.push(`Only ${free.length} more picture${free.length === 1 ? '' : 's'} can be added (max ${slotCount}).`);
    }
    if (invalidMessages.length > 0) {
      notices.push(invalidMessages[0]);
      if (invalidMessages.length > 1) {
        notices.push(`${invalidMessages.length - 1} more file${invalidMessages.length === 2 ? '' : 's'} skipped.`);
      }
    }
    setListError(notices.length ? notices.join(' ') : null);

    if (accepted.length === 0) return;

    accepted.forEach((file, i) => {
      const index = free[i];
      reservedRef.current.add(index);
      rememberPreview(index, file);
      setSlot(index, { uploading: true, error: null, name: file.name, size: file.size });
    });
    await Promise.all(accepted.map((file, i) => uploadToSlot(free[i], file)));
  }

  function handleRemove(index) {
    if (disabled) return;
    const preview = previews[index];
    const url = String(values[index] || '').trim();
    if (viewerUrl && (viewerUrl === preview || viewerUrl === url)) {
      setViewerUrl(null);
    }
    reservedRef.current.delete(index);
    clearPreview(index);
    setSlot(index, { uploading: false, error: null, name: '', size: 0 });
    onChange?.(index, '');
    setListError(null);
  }

  function handleView(index) {
    const url = previews[index] || String(values[index] || '').trim();
    if (!url) return;
    setViewerUrl(url);
  }

  function handleChoose() {
    if (disabled || occupiedCount() >= slotCount) return;
    if (Object.values(slotState).some((s) => s?.uploading) && listFreeIndexes().length === 0) return;
    inputRef.current?.click();
  }

  const filled = occupiedCount();
  const atMax = filled >= slotCount;
  const selectedIndexes = [];
  for (let i = 1; i <= slotCount; i += 1) {
    if (isSlotOccupied(i)) selectedIndexes.push(i);
  }

  return (
    <div className="shop-picture-uploader space-y-3">
      <FormField
        label={label}
        required={required}
        optional={optional && !required}
        helperText={
          helperText
          || `${required ? 'At least one photo required. ' : ''}JPEG, PNG, WebP, or GIF, max ${Math.round(maxBytes / (1024 * 1024))} MB each. You can add up to ${slotCount} images (all at once or one by one).`
        }
        error={error}
        className="sm:col-span-2"
      >
        <div className="space-y-3">
          <input
            ref={inputRef}
            id="shop_picture_files"
            type="file"
            accept={ACCEPT_IMAGES}
            multiple
            className="sr-only"
            disabled={disabled || atMax}
            onChange={(e) => {
              const picked = Array.from(e.target.files || []);
              handleFilesSelected(picked);
            }}
          />
          <div className="shop-picture-uploader__toolbar">
            <button
              type="button"
              className="btn-secondary text-sm min-h-[40px] px-4"
              onClick={handleChoose}
              disabled={disabled || atMax}
            >
              {atMax ? 'Maximum reached' : (filled > 0 ? 'Choose more images' : 'Choose image')}
            </button>
            <p className="shop-picture-uploader__count">
              {filled} of {slotCount} selected
              {atMax ? ' — maximum reached' : ''}
            </p>
          </div>
          {listError && (
            <p className="shop-picture-slot__error" role="alert">{listError}</p>
          )}
          {selectedIndexes.length > 0 && (
            <div className="shop-picture-uploader__list">
              {selectedIndexes.map((n) => {
                const url = String(values[n] || '').trim();
                const state = slotState[n] || {};
                const preview = previews[n];
                const displayUrl = preview || url;
                const uploading = Boolean(state.uploading);
                const slotError = state.error;

                return (
                  <div
                    key={n}
                    className={`shop-picture-slot${slotError ? ' shop-picture-slot--error' : ' shop-picture-slot--filled'}`}
                  >
                    <div className="shop-picture-slot__preview">
                      {displayUrl ? (
                        <img
                          src={displayUrl}
                          alt={state.name ? `Shop picture: ${state.name}` : `Shop picture ${n}`}
                          className="shop-picture-slot__img"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <span className="shop-picture-slot__placeholder">Photo</span>
                      )}
                      {uploading && (
                        <span className="shop-picture-slot__overlay">Uploading…</span>
                      )}
                      {!uploading && displayUrl && (
                        <>
                          <button
                            type="button"
                            className="shop-picture-slot__remove"
                            aria-label={`Remove shop picture ${n}`}
                            title="Remove"
                            onClick={() => handleRemove(n)}
                            disabled={disabled}
                          >
                            <Icon name="x" className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="shop-picture-slot__view"
                            aria-label={`View shop picture ${n}`}
                            title="View"
                            onClick={() => handleView(n)}
                          >
                            <Icon name="eye" className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                    <div className="shop-picture-slot__meta">
                      <p className="shop-picture-slot__name" title={state.name || (url ? 'Uploaded' : '')}>
                        {uploading
                          ? 'Uploading…'
                          : (state.name
                            ? `${state.name}${state.size ? ` (${formatFileSize(state.size)})` : ''}`
                            : (url ? 'Uploaded' : 'Selected'))}
                      </p>
                      {!uploading && displayUrl ? (
                        <button
                          type="button"
                          className="text-sky-400 hover:text-sky-300 text-xs font-semibold underline underline-offset-2"
                          onClick={() => handleView(n)}
                        >
                          Open
                        </button>
                      ) : null}
                      {slotError && (
                        <p className="shop-picture-slot__error" role="alert">{slotError}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </FormField>

      {viewerUrl && (
        <div
          className="shop-picture-viewer"
          role="dialog"
          aria-modal="true"
          aria-label="Shop picture preview"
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
            src={viewerUrl}
            alt="Shop picture preview"
            className="shop-picture-viewer__img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
