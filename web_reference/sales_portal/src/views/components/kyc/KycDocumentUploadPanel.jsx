import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { KYC_DOCUMENT_TYPES, KYC_DOCUMENT_GUIDE, KYC_UPLOAD_ACCEPT } from './kycDocumentConfig';
import { fetchKycDocumentTypes } from '../../../models/kycModel';
import Icon from '../Icon';
import { FormField, FormSelect, FormError } from '../forms';

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function PanelInfoHint({ label, text }) {
  if (!text) return null;
  return (
    <div className="relative group shrink-0">
      <button
        type="button"
        className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-slate-600/50 bg-surface-900/70 text-slate-400 hover:text-sky-300 hover:border-sky-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 transition-colors"
        aria-label={label}
      >
        <Icon name="info" className="w-3 h-3" />
      </button>
      <div
        role="tooltip"
        className={[
          'absolute left-0 top-full z-30 mt-1.5 w-[min(100vw-3rem,18rem)]',
          'rounded-xl border border-surface-600/50 bg-surface-900 px-3 py-2.5 shadow-xl',
          'opacity-0 invisible translate-y-1 pointer-events-none',
          'transition-all duration-150',
          'group-hover:opacity-100 group-hover:visible group-hover:translate-y-0',
          'group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0',
        ].join(' ')}
      >
        <p className="text-slate-300 text-xs leading-relaxed normal-case">{text}</p>
      </div>
    </div>
  );
}

/**
 * Sales-rep KYC document upload — Elephant Storage via multipart API.
 *
 * Document types come from Settings → KYC Document Types (active only).
 */
export default function KycDocumentUploadPanel({
  partnerName,
  partnerType,
  documentType,
  onDocumentTypeChange,
  onUpload,
  isUploading,
  uploadError,
  /** When true, skip the inner "Supporting Documents" heading (parent step already shows it). */
  hideSectionTitle = false,
}) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);

  const { data: catalogTypes = [], isLoading: typesLoading } = useQuery({
    queryKey: ['kyc-document-types-active'],
    queryFn: () => fetchKycDocumentTypes({ active_only: true }),
    staleTime: 60_000,
  });

  const typeOptions = useMemo(() => (
    catalogTypes.length > 0
      ? catalogTypes.map((row) => ({
        value: row.key,
        label: row.label,
        summary: row.summary,
        accept: row.accept,
      }))
      : KYC_DOCUMENT_TYPES
  ), [catalogTypes]);

  const firstTypeValue = typeOptions[0]?.value;
  useEffect(() => {
    if (!firstTypeValue) return;
    const stillValid = typeOptions.some((row) => row.value === documentType);
    if (!stillValid && onDocumentTypeChange) {
      onDocumentTypeChange(firstTypeValue);
    }
  }, [firstTypeValue, typeOptions, documentType, onDocumentTypeChange]);

  const selectedMeta = typeOptions.find((row) => row.value === documentType);
  const staticGuide = KYC_DOCUMENT_GUIDE[documentType] || KYC_DOCUMENT_GUIDE.OTHER;
  const guide = {
    title: selectedMeta?.label || staticGuide.title,
    summary: selectedMeta?.summary || staticGuide.summary,
    tips: staticGuide.tips || [],
    accept: selectedMeta?.accept || staticGuide.accept || KYC_UPLOAD_ACCEPT,
  };

  const uploadBehalfHint = [
    `You are attaching KYC documents for ${partnerName}${partnerType ? ` (${String(partnerType).toLowerCase()})` : ''}.`,
    'Files are stored securely in Elephant Storage and linked to this KYC application.',
    'Accepted: JPEG, PNG, PDF, Word — max 25 MB per file. Uploading the same type again replaces the previous file.',
    'At least one supporting document is required before you can submit KYC.',
  ].join(' ');

  const guideHint = [guide.summary, ...(guide.tips || [])].filter(Boolean).join(' ');
  const canAttach = Boolean(selectedFile && documentType && !isUploading);

  function handleFileChange(e) {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
  }

  function handleAttach() {
    if (!canAttach) return;
    onUpload({ document_type: documentType, file: selectedFile });
  }

  return (
    <div className={`${hideSectionTitle ? '' : 'border-t border-slate-700/30 pt-4 '}space-y-3`}>
      {!hideSectionTitle && (
        <div className="flex items-center gap-2">
          <p className="text-xs font-medium form-label !mb-0 min-w-0 normal-case" style={{ textTransform: 'none' }}>
            Supporting Documents
          </p>
          <PanelInfoHint label="Document upload help" text={uploadBehalfHint} />
        </div>
      )}
      {hideSectionTitle && (
        <div className="flex items-center gap-2 -mt-1">
          <PanelInfoHint label="Document upload help" text={uploadBehalfHint} />
          <p className="text-[11px] text-slate-500 normal-case">
            Choose a document type, then upload the matching file. At least one document is required.
          </p>
        </div>
      )}

      <div className="space-y-3">
        <FormSelect
          label="Document Type"
          required
          value={documentType}
          disabled={typesLoading || typeOptions.length === 0}
          onChange={(e) => {
            onDocumentTypeChange(e.target.value);
            setSelectedFile(null);
            if (inputRef.current) inputRef.current.value = '';
          }}
        >
          {typeOptions.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </FormSelect>

        <div className="flex items-center gap-2">
          <p className="form-label !mb-0 min-w-0">{guide.title}</p>
          <PanelInfoHint label={`${guide.title} help`} text={guideHint} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end gap-3">
          <FormField label="Select File" required>
            <input
              ref={inputRef}
              type="file"
              accept={guide.accept || KYC_UPLOAD_ACCEPT}
              onChange={handleFileChange}
              className="block w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-brand-600 file:text-white file:text-xs file:font-medium hover:file:bg-brand-500"
            />
            {selectedFile && (
              <p className="form-helper mt-1.5">
                Selected: <span className="text-slate-300">{selectedFile.name}</span> ({formatFileSize(selectedFile.size)})
              </p>
            )}
          </FormField>
          <button
            type="button"
            className="btn-secondary min-h-[36px] px-4 py-1.5 text-sm rounded-lg w-full sm:w-auto"
            onClick={handleAttach}
            disabled={!canAttach}
          >
            {isUploading ? 'Uploading…' : 'Attach Document'}
          </button>
        </div>

        <FormError message={uploadError} />
      </div>
    </div>
  );
}
