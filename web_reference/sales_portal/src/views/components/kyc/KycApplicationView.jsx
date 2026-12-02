/**
 * Read-only KYC application dossier — sectioned summary for table View.
 * Edit / upload / transition stay on the editable application modal.
 */

import React, { useMemo, useState } from 'react';
import Icon from '../Icon';
import { isKycFieldVisible } from '../../../lib/kycAnswerValidation';
import { KYC_DOCUMENT_TYPES } from './kycDocumentConfig';

/** Fallback map; Settings catalog labels preferred when callers pass documentTypeLabels. */
const DOC_TYPE_LABEL = Object.fromEntries(
  KYC_DOCUMENT_TYPES.map((row) => [row.value, row.label]),
);

function formatStateLabel(state) {
  if (!state) return '—';
  return String(state).replace(/_/g, ' ');
}

function formatFieldValue(field, raw) {
  if (raw == null || raw === '') return null;
  if (Array.isArray(raw)) {
    const joined = raw.map(String).filter(Boolean).join(', ');
    return joined || null;
  }
  if (typeof raw === 'boolean') return raw ? 'Yes' : 'No';
  if (field?.field_type === 'checkbox' && (raw === true || raw === 'true')) return 'Yes';
  const text = String(raw).trim();
  return text || null;
}

function isImageAsset(doc) {
  const name = String(doc?.file_name || doc?.file_url || '').toLowerCase();
  return /\.(jpe?g|png|gif|webp|bmp)(\?|$)/i.test(name)
    || String(doc?.mime_type || '').startsWith('image/');
}

function isPdfAsset(doc) {
  const name = String(doc?.file_name || doc?.file_url || '').toLowerCase();
  return /\.pdf(\?|$)/i.test(name)
    || String(doc?.mime_type || '').includes('pdf');
}

function documentTypeLabel(type) {
  if (!type) return 'Document';
  return DOC_TYPE_LABEL[type] || String(type).replace(/_/g, ' ');
}

const SECTION_INFO_TOOLTIP_CLASS = [
  'absolute left-0 top-full z-30 mt-1.5 w-[min(100vw-3rem,18rem)]',
  'rounded-xl border border-surface-600/50 bg-surface-900 px-3 py-2.5 shadow-xl',
  'opacity-0 invisible translate-y-1 pointer-events-none',
  'transition-all duration-150',
  'group-hover:opacity-100 group-hover:visible group-hover:translate-y-0',
  'group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0',
].join(' ');

function SectionInfoHint({ label, text }) {
  if (!text) return null;
  return (
    <div className="relative group shrink-0">
      <button
        type="button"
        className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-slate-600/50 bg-surface-900/70 text-slate-400 hover:text-sky-300 hover:border-sky-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 transition-colors"
        aria-label={label || 'Section help'}
      >
        <Icon name="info" className="w-3 h-3" />
      </button>
      <div role="tooltip" className={SECTION_INFO_TOOLTIP_CLASS}>
        <p className="text-slate-300 text-xs leading-relaxed normal-case">{text}</p>
      </div>
    </div>
  );
}

function DetailRow({ label, value, preserveCase = false }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-slate-500 tracking-wide capitalize">{label}</p>
      <p className={`text-sm text-white mt-0.5 break-words ${preserveCase ? 'normal-case' : 'capitalize'}`}>
        {value || '—'}
      </p>
    </div>
  );
}

function ViewSection({ title, hint, children }) {
  return (
    <section className="rounded-xl border border-slate-600/40 bg-surface-800/70 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-600/40 flex items-center gap-2">
        <h3 className="text-sm font-semibold text-white min-w-0 capitalize">{title}</h3>
        <SectionInfoHint label={`${title || 'Section'} help`} text={hint} />
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export default function KycApplicationView({
  detail,
  form,
  formValues = {},
  StateBadge,
}) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewTitle, setPreviewTitle] = useState('');

  const steps = useMemo(() => {
    if (form?.steps?.length) {
      return [...form.steps].sort((a, b) => a.sort_order - b.sort_order);
    }
    return [{ step_key: 'default', title: 'Application Details', sort_order: 0 }];
  }, [form]);

  const fieldsByStep = useMemo(() => {
    const fields = form?.fields || [];
    const grouped = {};
    for (const step of steps) grouped[step.sort_order] = [];
    for (const field of [...fields].sort((a, b) => a.sort_order - b.sort_order)) {
      if (!isKycFieldVisible(field, formValues)) continue;
      const idx = field.step_index ?? 0;
      if (!grouped[idx]) grouped[idx] = [];
      grouped[idx].push(field);
    }
    return grouped;
  }, [form, formValues, steps]);

  const fallbackPairs = useMemo(() => {
    const pairs = [];
    const keys = [
      ['business_name', 'Business Name'],
      ['cnic_number', 'CNIC Number'],
      ['ntn_number', 'NTN Number'],
      ['fbr_strn', 'FBR / STRN'],
      ['city', 'City'],
      ['territory', 'Territory'],
      ['bank_name', 'Bank Name'],
      ['bank_account', 'Bank Account'],
      ['iban', 'IBAN'],
    ];
    for (const [key, label] of keys) {
      const value = formValues?.[key] ?? detail?.[key];
      if (value != null && String(value).trim() !== '') {
        pairs.push({ key, label, value: String(value) });
      }
    }
    return pairs;
  }, [detail, formValues]);

  const documents = Array.isArray(detail?.documents) ? detail.documents : [];
  const hasFormSections = (form?.fields || []).length > 0;

  function openPreview(doc) {
    if (!doc?.file_url) return;
    if (isImageAsset(doc)) {
      setPreviewTitle(documentTypeLabel(doc.document_type));
      setPreviewUrl(doc.file_url);
      return;
    }
    window.open(doc.file_url, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="space-y-4">
      <ViewSection title="Partner Summary">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DetailRow
            label="Partner"
            value={detail?.partner_name || detail?.company_name}
          />
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-500 tracking-wide capitalize">KYC Status</p>
            <div className="mt-1">
              {StateBadge ? (
                <StateBadge state={detail?.state} />
              ) : (
                <span className="text-sm text-white capitalize">{formatStateLabel(detail?.state)}</span>
              )}
            </div>
          </div>
          <DetailRow label="Partner Type" value={detail?.partner_type} />
          <DetailRow
            label="Email"
            value={detail?.partner_email || detail?.email}
            preserveCase
          />
          <DetailRow
            label="Updated"
            value={detail?.updated_at ? new Date(detail.updated_at).toLocaleString() : null}
            preserveCase
          />
          <DetailRow
            label="Created"
            value={detail?.created_at ? new Date(detail.created_at).toLocaleString() : null}
            preserveCase
          />
          {(detail?.decision_notes || detail?.rejection_reason || detail?.assessment_notes) ? (
            <div className="sm:col-span-2 min-w-0">
              <p className="text-[11px] font-medium text-slate-500 tracking-wide capitalize">
                {String(detail?.state || '').toUpperCase() === 'REJECTED'
                  ? 'Rejection Notes'
                  : 'Decision Notes'}
              </p>
              <p className="text-sm text-white mt-0.5 break-words normal-case">
                {detail.decision_notes || detail.rejection_reason || detail.assessment_notes}
              </p>
            </div>
          ) : null}
          <div className="sm:col-span-2 min-w-0">
            <p className="text-[11px] font-medium text-slate-500 tracking-wide capitalize">Document Upload Progress</p>
            {(() => {
              const progress = Math.max(0, Math.min(100, Number(detail?.documents_progress_pct) || 0));
              const uploaded = Number(detail?.documents_uploaded_required) || 0;
              const required = Number(detail?.documents_required) || 4;
              return (
                <div className="mt-1.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="text-white font-medium font-mono">{progress}%</span>
                    <span className="normal-case">{uploaded} of {required} required documents</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700/60">
                    <div
                      className={`h-full rounded-full ${progress >= 100 ? 'bg-emerald-500' : progress > 0 ? 'bg-sky-500' : 'bg-slate-600'}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </ViewSection>

      {hasFormSections ? (
        steps.map((step) => {
          const fields = fieldsByStep[step.sort_order] || [];
          const rows = fields
            .map((field) => ({
              key: field.field_key,
              label: String(field.label || field.field_key || '').replace(/\s*\*+\s*$/g, ''),
              value: formatFieldValue(field, formValues?.[field.field_key]),
            }))
            .filter((row) => row.value != null);

          return (
            <ViewSection
              key={step.step_key || step.sort_order}
              title={step.title || 'Details'}
              hint={step.subtitle || null}
            >
              {rows.length === 0 ? (
                <p className="text-slate-500 text-xs capitalize">No answers recorded in this section.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {rows.map((row) => (
                    <DetailRow
                      key={row.key}
                      label={row.label}
                      value={row.value}
                      preserveCase={/email|iban|url|http/i.test(row.key)}
                    />
                  ))}
                </div>
              )}
            </ViewSection>
          );
        })
      ) : (
        <ViewSection title="Application Details">
          {fallbackPairs.length === 0 ? (
            <p className="text-slate-500 text-xs capitalize">No profile fields recorded yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {fallbackPairs.map((row) => (
                <DetailRow
                  key={row.key}
                  label={row.label}
                  value={row.value}
                  preserveCase={/email|iban/i.test(row.key)}
                />
              ))}
            </div>
          )}
        </ViewSection>
      )}

      <ViewSection
        title="Documents"
        hint={documents.length === 0
          ? 'Upload required KYC documents'
          : `${documents.length} document${documents.length === 1 ? '' : 's'} attached. Open images to preview or download files.`}
      >
        {documents.length === 0 ? (
          <p className="text-slate-500 text-xs capitalize">No documents attached yet.</p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {documents.map((doc, idx) => {
              const url = doc.file_url;
              const image = isImageAsset(doc);
              const pdf = isPdfAsset(doc);
              return (
                <li
                  key={`${doc.document_type}-${doc.elephant_record_id || doc.file_url || idx}`}
                  className="rounded-xl border border-slate-600/40 bg-surface-900/50 overflow-hidden flex flex-col"
                >
                  <div className="relative h-28 bg-surface-900 flex items-center justify-center overflow-hidden">
                    {image && url ? (
                      <button
                        type="button"
                        className="absolute inset-0 group"
                        onClick={() => openPreview(doc)}
                        aria-label={`Preview ${documentTypeLabel(doc.document_type)}`}
                      >
                        <img
                          src={url}
                          alt={documentTypeLabel(doc.document_type)}
                          className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                          <Icon name="eye" className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </span>
                      </button>
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-slate-500">
                        <Icon name="fileText" className="w-7 h-7" />
                        <span className="text-[10px] uppercase tracking-wide">{pdf ? 'PDF' : 'File'}</span>
                      </div>
                    )}
                  </div>
                  <div className="p-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate capitalize">
                        {documentTypeLabel(doc.document_type)}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate normal-case mt-0.5">
                        {doc.file_name || 'Attached file'}
                      </p>
                    </div>
                    {url && (
                      <div className="flex items-center gap-1 shrink-0">
                        {image && (
                          <button
                            type="button"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-600/50 text-slate-300 hover:text-sky-300 hover:border-sky-500/40 transition-colors"
                            title="Preview"
                            aria-label="Preview document"
                            onClick={() => openPreview(doc)}
                          >
                            <Icon name="eye" className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-slate-600/50 text-slate-300 hover:text-brand-300 hover:border-brand-500/40 transition-colors"
                          title="Open"
                          aria-label="Open document"
                        >
                          <Icon name="download" className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </ViewSection>

      {previewUrl && (
        <div
          className="shop-picture-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={previewTitle || 'Document preview'}
          onClick={() => setPreviewUrl(null)}
        >
          <button
            type="button"
            className="shop-picture-viewer__close"
            aria-label="Close preview"
            onClick={() => setPreviewUrl(null)}
          >
            <Icon name="x" className="w-4 h-4" />
          </button>
          <img
            src={previewUrl}
            alt={previewTitle || 'Document preview'}
            className="shop-picture-viewer__img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
