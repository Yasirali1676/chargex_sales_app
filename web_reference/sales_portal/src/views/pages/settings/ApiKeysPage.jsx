/**
 * ApiKeysPage — S2S API key management (Settings).
 *
 * Keys are scoped to the authenticated admin's org_id. External systems
 * (FactoryPulse, ThingsBoard, Finance Portal) use X-API-Key on /api/s2s/*
 * endpoints; data is tagged with the key's org_id automatically.
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchApiKeys,
  createApiKey,
  revokeApiKey,
  deleteApiKey,
} from '../../../models/apiKeyModel';
import { decodeJwtPayload, getSessionToken } from '../../../lib/apiClient';
import {
  FormInput,
  FormError,
  FormActions,
  FormSection,
} from '../../components/forms';
import { usePermissions } from '../../../hooks/usePermissions';

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

const CHIP_BASE = 'inline-flex px-2 py-0.5 rounded-md text-xs font-medium border';
const CHIP_EXPIRED = `${CHIP_BASE} bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800/40`;
const CHIP_REVOKED = `${CHIP_BASE} bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700/50 dark:text-slate-400 dark:border-slate-600/40`;
const CHIP_ACTIVE = `${CHIP_BASE} bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800/40`;

function StatusBadge({ is_active, expires_at }) {
  const expired = expires_at && new Date(expires_at) < new Date();
  if (expired) {
    return (
      <span className={CHIP_EXPIRED}>
        Expired
      </span>
    );
  }
  if (!is_active) {
    return (
      <span className={CHIP_REVOKED}>
        Revoked
      </span>
    );
  }
  return (
    <span className={CHIP_ACTIVE}>
      Active
    </span>
  );
}

function RawKeyModal({ rawKey, keyName, onClose }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-surface-700/60 bg-surface-850 shadow-2xl p-6">
        <h3 className="text-lg font-semibold text-white">API key created</h3>
        <p className="text-slate-400 text-sm mt-2">
          Copy <span className="text-slate-200">{keyName}</span> now. The full key is shown
          only once and cannot be recovered.
        </p>
        <div className="mt-4 p-3 rounded-xl bg-surface-900 border border-surface-700/50">
          <code className="text-xs text-brand-300 break-all select-all">{rawKey}</code>
        </div>
        <p className="text-slate-500 text-xs mt-3">
          Send as header: <code className="text-slate-300">X-API-Key: &lt;key&gt;</code>
        </p>
        <div className="flex flex-col-reverse sm:flex-row gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="settings-btn-secondary sm:flex-none"
          >
            Done
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="settings-btn-primary flex-1 sm:flex-none"
          >
            {copied ? 'Copied' : 'Copy key'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ApiKeysPage() {
  const queryClient = useQueryClient();
  const { can_write } = usePermissions();
  const canWriteKeys = can_write('API_KEYS');
  const token = getSessionToken();
  const jwt = token ? decodeJwtPayload(token) : null;
  const org_id = jwt?.org_id ?? null;

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', expires_at: '' });
  const [rawKeyModal, setRawKeyModal] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const { data: keys = [], isLoading, isError } = useQuery({
    queryKey: ['api-keys'],
    queryFn: fetchApiKeys,
  });

  const createMut = useMutation({
    mutationFn: createApiKey,
    onSuccess: (data) => {
      queryClient.invalidateQueries(['api-keys']);
      setShowForm(false);
      setForm({ name: '', description: '', expires_at: '' });
      setRawKeyModal({ rawKey: data.raw_key, keyName: data.name });
      setMessage(null);
      setError(null);
    },
    onError: (err) => {
      setError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to create API key.');
    },
  });

  const revokeMut = useMutation({
    mutationFn: revokeApiKey,
    onSuccess: () => {
      queryClient.invalidateQueries(['api-keys']);
      setMessage('API key revoked.');
      setTimeout(() => setMessage(null), 3000);
    },
    onError: (err) => {
      setError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to revoke API key.');
    },
  });

  const deleteMut = useMutation({
    mutationFn: deleteApiKey,
    onSuccess: () => {
      queryClient.invalidateQueries(['api-keys']);
      setMessage('API key deleted.');
      setTimeout(() => setMessage(null), 3000);
    },
    onError: (err) => {
      setError(err.response?.data?.ERROR_DESCRIPTION || 'Failed to delete API key.');
    },
  });

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Key name is required.');
      return;
    }
    createMut.mutate({
      name: form.name.trim(),
      description: form.description.trim() || null,
      expires_at: form.expires_at || null,
    });
  };

  return (
    <div className="settings-page">
      {rawKeyModal && (
        <RawKeyModal
          rawKey={rawKeyModal.rawKey}
          keyName={rawKeyModal.keyName}
          onClose={() => setRawKeyModal(null)}
        />
      )}

      <div className="settings-page-header mb-0">
        <div className="min-w-0">
          <h2 className="settings-page-title">API Keys</h2>
          <p className="settings-page-desc">
            Generate org-scoped keys for server-to-server calls. FactoryPulse, ThingsBoard, and
            Finance Portal authenticate with <code className="text-slate-300">X-API-Key</code>;
            all activity is scoped to your organization.
          </p>
        </div>
        {canWriteKeys && (
        <button
          type="button"
          onClick={() => { setShowForm(v => !v); setError(null); }}
          className="settings-btn-primary"
        >
          {showForm ? 'Cancel' : '+ New API Key'}
        </button>
        )}
      </div>

      {message && (
        <div className="alert-success mb-4">
          {message}
        </div>
      )}
      <FormError message={error} className="mb-4" />

      {canWriteKeys && showForm && (
        <FormSection className="mb-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <FormInput
              label="Name"
              required
              type="text"
              value={form.name}
              onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Finance Portal Partial Payments"
            />
            <FormInput
              label="Description"
              optional
              type="text"
              value={form.description}
              onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Optional — what system uses this key"
            />
            <FormInput
              label="Expires at"
              optional
              type="datetime-local"
              value={form.expires_at}
              onChange={(e) => setForm(f => ({ ...f, expires_at: e.target.value }))}
              inputClassName="max-w-xs"
              helperText="Leave empty for no expiry."
            />
            <FormActions
              submitLabel="Generate key"
              submittingLabel="Generating"
              isSubmitting={createMut.isPending}
              values={form}
              requiredFields={['name']}
            />
          </form>
        </FormSection>
      )}

      <div className="settings-panel">
        <div className="settings-panel-head">
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-slate-200">S2S endpoints</h3>
            <p className="text-slate-500 text-xs mt-1 font-mono break-all">
              POST /api/s2s/fp/batch · POST /api/s2s/tb/event · POST /api/s2s/finance/invoice-payments
            </p>
          </div>
        </div>

        {isLoading && (
          <p className="px-5 py-8 text-slate-400 text-sm text-center">Loading API keys…</p>
        )}
        {isError && (
          <p className="px-5 py-8 text-red-400 text-sm text-center">
            Could not load API keys. Check your permissions (SP_API_KEYS_VIEW).
          </p>
        )}
        {!isLoading && !isError && keys.length === 0 && (
          <p className="px-5 py-8 text-slate-400 text-sm text-center">
            No API keys yet. Create one to connect FactoryPulse or ThingsBoard.
          </p>
        )}
        {!isLoading && !isError && keys.length > 0 && (
          <>
            <div className="settings-mobile-list">
              {keys.map((key) => (
                <div key={key._id} className="settings-mobile-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-slate-200 font-medium">{key.name}</div>
                      {key.description && (
                        <div className="text-slate-500 text-xs mt-0.5">{key.description}</div>
                      )}
                    </div>
                    <StatusBadge is_active={key.is_active} expires_at={key.expires_at} />
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                    <div>
                      <span className="text-slate-500">Prefix</span>
                      <p className="text-slate-400 font-mono mt-0.5">{key.key_prefix}…</p>
                    </div>
                    <div>
                      <span className="text-slate-500">Last used</span>
                      <p className="text-slate-400 mt-0.5">{formatDate(key.last_used_at)}</p>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-500">Created</span>
                      <p className="text-slate-400 mt-0.5">{formatDate(key.created_at)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {canWriteKeys && key.is_active && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Revoke "${key.name}"? S2S calls will fail immediately.`)) {
                            revokeMut.mutate(key._id);
                          }
                        }}
                        disabled={revokeMut.isPending}
                        className="text-amber-400 hover:text-amber-300 text-xs font-medium"
                      >
                        Revoke
                      </button>
                    )}
                    {canWriteKeys && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Permanently delete "${key.name}"? This cannot be undone.`)) {
                          deleteMut.mutate(key._id);
                        }
                      }}
                      disabled={deleteMut.isPending}
                      className="text-red-400 hover:text-red-300 text-xs font-medium"
                    >
                      Delete
                    </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="settings-table-wrap">
              <table className="w-full text-sm min-w-[720px]">
                <thead>
                  <tr className="text-left text-slate-500 text-xs border-b border-surface-700/40">
                    <th className="px-5 py-3 font-medium">Name</th>
                    <th className="px-5 py-3 font-medium">Prefix</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium">Last used</th>
                    <th className="px-5 py-3 font-medium">Created</th>
                    <th className="px-5 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {keys.map((key) => (
                    <tr key={key._id} className="border-b border-surface-700/30 last:border-0 hover:bg-surface-800/30">
                      <td className="px-5 py-3.5">
                        <div className="text-slate-200 font-medium">{key.name}</div>
                        {key.description && (
                          <div className="text-slate-500 text-xs mt-0.5">{key.description}</div>
                        )}
                        {key.created_by && (
                          <div className="text-slate-600 text-xs mt-0.5">by {key.created_by}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-slate-400 text-xs">
                        {key.key_prefix}…
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge is_active={key.is_active} expires_at={key.expires_at} />
                      </td>
                      <td className="px-5 py-3.5 text-slate-400 text-xs whitespace-nowrap">
                        {formatDate(key.last_used_at)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-400 text-xs whitespace-nowrap">
                        {formatDate(key.created_at)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {canWriteKeys && key.is_active && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Revoke "${key.name}"? S2S calls will fail immediately.`)) {
                                revokeMut.mutate(key._id);
                              }
                            }}
                            disabled={revokeMut.isPending}
                            className="text-amber-400 hover:text-amber-300 text-xs font-medium mr-3"
                          >
                            Revoke
                          </button>
                        )}
                        {canWriteKeys && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Permanently delete "${key.name}"? This cannot be undone.`)) {
                              deleteMut.mutate(key._id);
                            }
                          }}
                          disabled={deleteMut.isPending}
                          className="text-red-400 hover:text-red-300 text-xs font-medium"
                        >
                          Delete
                        </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
