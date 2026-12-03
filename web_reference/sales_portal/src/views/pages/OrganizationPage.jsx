/**
 * OrganizationPage — Tenant Organization Settings
 *
 * Allows the authenticated admin to view and update their tenant's
 * organization record (sp_organization).  The org record is auto-created
 * on the first OneID login and can be enriched here.
 *
 * Multi-tenancy: all data in the platform is scoped by org_id.
 * PRD §5.16 — Multi-Tenant Architecture.
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '../../lib/apiClient';
import {
  FormInput,
  FormSelect,
  FormField,
  FormError,
} from '../components/forms';
import { usePermissions } from '../../hooks/usePermissions';

const fetchOrg    = ()          => apiClient.get('/admin/sp/organization/me').then(r => r.data.DB_DATA.organization);
const updateOrg   = (data)      => apiClient.put('/admin/sp/organization/me', data).then(r => r.data);

const STATUS_COLORS = {
    ACTIVE:    'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800/40',
    SUSPENDED: 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800/40',
    ARCHIVED:  'bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800/40',
};
const TOGGLE_YES_CHIP = 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-green-900/30 dark:text-green-400 dark:border-transparent';
const TOGGLE_NO_CHIP = 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-700 dark:text-slate-400 dark:border-transparent';
const SUMMARY_CARD_CLASS = 'rounded-lg px-3 py-2 bg-surface-750 border border-surface-700/60';

const ORG_TYPE_LABELS = {
    MANUFACTURER: 'Manufacturer',
    DISTRIBUTOR:  'Distributor',
    RETAILER:     'Retailer',
    INTERNAL:     'Internal',
};

const STATUS_LABELS = {
    ACTIVE:    'Active',
    SUSPENDED: 'Suspended',
    ARCHIVED:  'Archived',
};

const ORG_TYPE_OPTIONS = [
    { value: 'MANUFACTURER', label: 'Manufacturer' },
    { value: 'DISTRIBUTOR',  label: 'Distributor' },
    { value: 'RETAILER',     label: 'Retailer' },
    { value: 'INTERNAL',     label: 'Internal' },
];

const TECHNICAL_FIELDS = [
    { label: 'OneID Org ID',           key: 'org_id' },
    { label: 'Org Code',               key: 'org_code' },
    { label: 'OneID Org ID (stored)',  key: 'oneid_org_id' },
    { label: 'OneID Billing ID',       key: 'oneid_billing_id' },
    { label: 'FactoryPulse Tenant ID', key: 'fp_tenant_id' },
    { label: 'MongoDB Document ID',    key: '_id' },
];

const FIELD_GROUPS = [
    {
        title: 'Organization Profile',
        fields: [
            { key: 'org_name',   label: 'Organization Name',       type: 'text' },
            { key: 'legal_name', label: 'Legal / Registered Name', type: 'text' },
            { key: 'org_type',   label: 'Organization Type',       type: 'select', options: ORG_TYPE_OPTIONS },
        ],
    },
    {
        title: 'Contact Information',
        fields: [
            { key: 'primary_email', label: 'Primary Email', type: 'email' },
            { key: 'primary_phone', label: 'Primary Phone', type: 'text' },
            { key: 'website',       label: 'Website',       type: 'text' },
        ],
    },
    {
        title: 'Address',
        fields: [
            { key: 'address_line1', label: 'Address Line 1', type: 'text' },
            { key: 'address_line2', label: 'Address Line 2', type: 'text' },
            { key: 'city',          label: 'City',           type: 'text' },
            { key: 'province',      label: 'Province',       type: 'text' },
            { key: 'country',       label: 'Country',        type: 'text' },
            { key: 'postal_code',   label: 'Postal Code',    type: 'text' },
        ],
    },
    {
        title: 'Tax & Compliance',
        fields: [
            { key: 'ntn_number',   label: 'NTN Number',  type: 'text' },
            { key: 'strn_number',  label: 'STRN Number', type: 'text' },
            { key: 'is_gst_filer', label: 'GST Filer',   type: 'toggle' },
        ],
    },
    {
        title: 'Regional Settings',
        fields: [
            { key: 'timezone', label: 'Timezone', type: 'text' },
            { key: 'currency', label: 'Currency', type: 'text' },
        ],
    },
    {
        title: 'Branding',
        fields: [
            { key: 'logo_url',    label: 'Logo URL',          type: 'text' },
            { key: 'favicon_url', label: 'Favicon URL',       type: 'text' },
            { key: 'brand_color', label: 'Brand Color (hex)', type: 'color' },
        ],
    },
    {
        title: 'Platform Settings',
        fields: [
            { key: 'default_credit_limit_pkr', label: 'Default Credit Limit (PKR)', type: 'number' },
            { key: 'require_kyc_for_orders',   label: 'Require KYC Before Orders',  type: 'toggle' },
        ],
    },
];

function formatOrgType(value) {
    if (!value) return '—';
    return ORG_TYPE_LABELS[value] || value;
}

function formatStatus(value) {
    if (!value) return 'Active';
    return STATUS_LABELS[value] || value;
}

function formatDisplayValue(field, raw_value) {
    if (raw_value == null || raw_value === '') return '—';
    if (field.key === 'org_type') return formatOrgType(raw_value);
    return String(raw_value);
}

function InfoRow({ label, value }) {
    return (
        <div className="settings-dl-row">
            <span className="settings-dl-label">{label}</span>
            <span className="settings-dl-value font-mono">{String(value ?? '—')}</span>
        </div>
    );
}

function TechnicalDetailsSection({ org }) {
    const [expanded, setExpanded] = useState(false);

    return (
        <div className="bg-surface-800 border border-slate-700/50 rounded-2xl overflow-hidden">
            <button
                type="button"
                onClick={() => setExpanded(prev => !prev)}
                className="w-full settings-section-head settings-section-head--button flex items-center justify-between gap-3 text-left transition-colors"
                aria-expanded={expanded}
            >
                <div>
                    <h2 className="text-sm font-semibold text-content">Advanced / Technical Details</h2>
                    <p className="text-slate-500 text-xs mt-0.5">
                        Internal identifiers for troubleshooting and integrations
                    </p>
                </div>
                <span className={`text-slate-400 text-sm transition-transform ${expanded ? 'rotate-180' : ''}`}>
                    ▾
                </span>
            </button>
            {expanded && (
                <div className="p-5 space-y-0">
                    {TECHNICAL_FIELDS.map(({ label, key }) => (
                        <InfoRow key={key} label={label} value={org?.[key]} />
                    ))}
                </div>
            )}
        </div>
    );
}

export default function OrganizationPage() {
    const { can_write } = usePermissions();
    const canWriteOrg = can_write('ORGANIZATION');
    const query_client = useQueryClient();
    const [editing, setEditing]   = useState(false);
    const [form_data, setFormData] = useState({});
    const [saved_msg, setSavedMsg] = useState('');

    const { data: org, isLoading, isError } = useQuery({
        queryKey: ['organization_me'],
        queryFn:  fetchOrg,
        onSuccess: (data) => {
            if (!editing) setFormData(data || {});
        },
    });

    const mutation = useMutation({
        mutationFn: updateOrg,
        onSuccess: () => {
            query_client.invalidateQueries(['organization_me']);
            setEditing(false);
            setSavedMsg('Organization settings saved.');
            setTimeout(() => setSavedMsg(''), 3000);
        },
    });

    const handleEdit = () => {
        setFormData({ ...(org || {}) });
        setEditing(true);
    };

    const handleCancel = () => {
        setFormData({ ...(org || {}) });
        setEditing(false);
    };

    const handleSave = () => {
        mutation.mutate(form_data);
    };

    const handleChange = (key, value) => {
        setFormData(prev => ({ ...prev, [key]: value }));
    };

    if (isLoading) return (
        <div className="settings-page flex items-center justify-center min-h-[16rem]">
            <div className="animate-spin w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full" />
        </div>
    );

    if (isError) return (
        <div className="settings-page text-center py-12">
            <p className="text-red-400 text-sm">Failed to load organization settings.</p>
        </div>
    );

    const summaryItems = [
        { label: 'Organization Type', value: formatOrgType(org?.org_type) },
        { label: 'Currency',          value: org?.currency },
        { label: 'Timezone',          value: org?.timezone },
        { label: 'First Login',       value: org?.first_login_at ? new Date(org.first_login_at).toLocaleDateString() : '—' },
        { label: 'Last Login',        value: org?.last_login_at  ? new Date(org.last_login_at).toLocaleDateString()  : '—' },
        { label: 'Total Logins',      value: org?.total_login_count ?? 0 },
        { label: 'Provisioned By',    value: org?.provisioned_by_name || '—' },
    ];

    return (
        <div className="settings-page">

            {/* Header */}
            <div className="settings-page-header">
                <div className="min-w-0">
                    <h2 className="settings-page-title">Organization Settings</h2>
                    <p className="settings-page-desc">
                        Manage your organization profile, contact details, and platform preferences.
                    </p>
                </div>
                <div className="settings-actions-row">
                    {saved_msg && (
                        <span className="text-green-400 text-sm text-center sm:text-right animate-fade-in">{saved_msg}</span>
                    )}
                    {editing ? (
                        <>
                            <button onClick={handleCancel} className="settings-btn-secondary">
                                Cancel
                            </button>
                            <button onClick={handleSave} disabled={mutation.isLoading}
                                className="settings-btn-primary disabled:opacity-50">
                                {mutation.isLoading ? 'Saving…' : 'Save Changes'}
                            </button>
                        </>
                    ) : (
                        canWriteOrg && (
                        <button onClick={handleEdit} className="settings-btn-primary">
                            Edit Settings
                        </button>
                        )
                    )}
                </div>
            </div>

            {/* Organization overview card */}
            <div className="bg-surface-800 border border-slate-700/50 rounded-2xl p-4 sm:p-5 space-y-1">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center text-white font-bold text-lg flex-shrink-0 shadow-lg"
                             style={{ backgroundColor: org?.brand_color || '#6366f1' }}>
                            {(org?.org_name || 'O').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                            <p className="text-white font-semibold truncate">{org?.org_name || 'Your Organization'}</p>
                            <p className="text-slate-400 text-xs truncate">{org?.legal_name || '—'}</p>
                        </div>
                    </div>
                    <div className="sm:ml-auto self-start">
                        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${STATUS_COLORS[org?.status] || STATUS_COLORS.ACTIVE}`}>
                            {formatStatus(org?.status)}
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    {summaryItems.map(item => (
                        <div key={item.label}
                             className={SUMMARY_CARD_CLASS}>
                            <p className="text-content-subtle text-xs">{item.label}</p>
                            <p className="text-content text-sm font-medium truncate">{String(item.value ?? '—')}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Editable field groups */}
            {FIELD_GROUPS.map(group => (
                <div key={group.title}
                     className="bg-surface-800 border border-slate-700/50 rounded-2xl overflow-hidden">
                    <div className="settings-section-head">
                        <h2 className="text-sm font-semibold text-content">{group.title}</h2>
                    </div>
                    <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                        {group.fields.map(field => {
                            const raw_value = editing ? form_data[field.key] : org?.[field.key];

                            if (field.type === 'toggle') {
                                return (
                                    <div key={field.key} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                        <label className="text-sm text-slate-300">{field.label}</label>
                                        {editing ? (
                                            <button
                                                type="button"
                                                onClick={() => handleChange(field.key, !form_data[field.key])}
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                                                    form_data[field.key] ? 'bg-brand-600' : 'bg-slate-600'
                                                }`}
                                            >
                                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                                    form_data[field.key] ? 'translate-x-6' : 'translate-x-1'
                                                }`} />
                                            </button>
                                        ) : (
                                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                                                raw_value ? TOGGLE_YES_CHIP : TOGGLE_NO_CHIP
                                            }`}>
                                                {raw_value ? 'Yes' : 'No'}
                                            </span>
                                        )}
                                    </div>
                                );
                            }

                            if (field.type === 'select') {
                                return (
                                    <div key={field.key}>
                                        {editing ? (
                                            <FormSelect
                                                label={field.label}
                                                value={form_data[field.key] || ''}
                                                onChange={e => handleChange(field.key, e.target.value)}
                                            >
                                                {field.options.map(opt => (
                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                ))}
                                            </FormSelect>
                                        ) : (
                                            <>
                                                <label className="form-label">{field.label}</label>
                                                <p className="text-sm text-slate-200 mt-1">{formatDisplayValue(field, raw_value)}</p>
                                            </>
                                        )}
                                    </div>
                                );
                            }

                            if (field.type === 'color') {
                                return (
                                    <div key={field.key}>
                                        {editing ? (
                                            <FormField label={field.label}>
                                                <div className="flex items-center gap-3">
                                                    <input
                                                        type="color"
                                                        value={form_data[field.key] || '#6366f1'}
                                                        onChange={e => handleChange(field.key, e.target.value)}
                                                        className="w-10 h-10 rounded-lg cursor-pointer border border-slate-600 bg-transparent"
                                                    />
                                                    <FormInput
                                                        value={form_data[field.key] || ''}
                                                        onChange={e => handleChange(field.key, e.target.value)}
                                                    />
                                                </div>
                                            </FormField>
                                        ) : (
                                            <>
                                                <label className="form-label">{field.label}</label>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <div className="w-5 h-5 rounded border border-slate-600"
                                                         style={{ backgroundColor: raw_value || '#6366f1' }} />
                                                    <span className="text-sm text-slate-200 font-mono">{raw_value || '—'}</span>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                );
                            }

                            return (
                                <div key={field.key}>
                                    {editing && !field.readonly ? (
                                        <FormInput
                                            label={field.label}
                                            type={field.type}
                                            value={form_data[field.key] ?? ''}
                                            onChange={e => handleChange(
                                                field.key,
                                                field.type === 'number' ? Number(e.target.value) : e.target.value,
                                            )}
                                        />
                                    ) : (
                                        <>
                                            <label className="form-label">{field.label}</label>
                                            <p className="text-sm text-slate-200 break-all mt-1">{formatDisplayValue(field, raw_value)}</p>
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}

            <TechnicalDetailsSection org={org} />

            {mutation.isError && (
                <FormError message={mutation.error?.response?.data?.ERROR_DESCRIPTION || 'Failed to save. Please try again.'} />
            )}
        </div>
    );
}
