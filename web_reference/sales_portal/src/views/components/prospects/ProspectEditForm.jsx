import React, { useEffect, useState } from 'react';
import Modal from '../Modal';
import DarkSelect from '../DarkSelect';
import {
  FormField,
  FormInput,
  FormTextarea,
  FormDatePicker,
  FormActions,
} from '../forms';
import { PROSPECT_TYPE_OPTIONS } from './ProspectFilters';

const REQUIRED_FIELDS = ['prospect_type', 'business_name'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function trim_or_empty(value) {
  return String(value ?? '').trim();
}

/** Convert API ISO/date to FormDatePicker value (yyyy-MM-dd, local). */
export function toDatetimeLocalValue(value) {
  if (!value) return '';
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  } catch {
    return '';
  }
}

export function detailToProspectEditForm(detail) {
  return {
    prospect_type: String(detail?.prospect_type || 'RETAILER').toUpperCase(),
    business_name: String(detail?.business_name || ''),
    contact_person: String(detail?.contact_person || ''),
    phone: String(detail?.phone || ''),
    email: String(detail?.email || ''),
    city: String(detail?.city || ''),
    area: String(detail?.area || ''),
    address: String(detail?.address || ''),
    notes: String(detail?.notes || ''),
    next_follow_up_at: toDatetimeLocalValue(detail?.next_follow_up_at),
  };
}

/** Client checks aligned with backend update_schema limits. */
export function validateProspectEditForm(form) {
  const errors = {};
  const prospect_type = trim_or_empty(form.prospect_type).toUpperCase();
  const business_name = trim_or_empty(form.business_name);
  const phone = trim_or_empty(form.phone);
  const email = trim_or_empty(form.email);
  const contact_person = trim_or_empty(form.contact_person);
  const city = trim_or_empty(form.city);
  const area = trim_or_empty(form.area);
  const address = trim_or_empty(form.address);
  const notes = trim_or_empty(form.notes);

  if (!PROSPECT_TYPE_OPTIONS.some((o) => o.value === prospect_type)) {
    errors.prospect_type = 'Select a lead type.';
  }
  if (!business_name) {
    errors.business_name = 'Business name is required.';
  } else if (business_name.length > 200) {
    errors.business_name = 'Business name must be at most 200 characters.';
  }
  if (phone && phone.length > 30) {
    errors.phone = 'Phone must be at most 30 characters.';
  }
  if (email && !EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (contact_person.length > 200) {
    errors.contact_person = 'Contact person must be at most 200 characters.';
  }
  if (city.length > 100) {
    errors.city = 'City must be at most 100 characters.';
  }
  if (area.length > 100) {
    errors.area = 'Area must be at most 100 characters.';
  }
  if (address.length > 500) {
    errors.address = 'Address must be at most 500 characters.';
  }
  if (notes.length > 5000) {
    errors.notes = 'Notes must be at most 5000 characters.';
  }
  if (form.next_follow_up_at) {
    const d = new Date(form.next_follow_up_at);
    if (Number.isNaN(d.getTime())) {
      errors.next_follow_up_at = 'Enter a valid follow-up date.';
    }
  }
  return errors;
}

/**
 * PUT payload — editable fields only.
 * Empty optionals become null so cleared values persist (backend convert).
 * Never includes org_id, ownership, status, history, or is_active.
 */
export function buildProspectUpdatePayload(form) {
  const payload = {
    prospect_type: trim_or_empty(form.prospect_type).toUpperCase(),
    business_name: trim_or_empty(form.business_name),
    phone: trim_or_empty(form.phone) || null,
    contact_person: trim_or_empty(form.contact_person) || null,
    email: trim_or_empty(form.email) || null,
    city: trim_or_empty(form.city) || null,
    area: trim_or_empty(form.area) || null,
    address: trim_or_empty(form.address) || null,
    notes: trim_or_empty(form.notes) || null,
    next_follow_up_at: null,
  };

  if (form.next_follow_up_at) {
    const d = new Date(form.next_follow_up_at);
    if (!Number.isNaN(d.getTime())) {
      payload.next_follow_up_at = d.toISOString();
    }
  }

  return payload;
}

function api_error_message(err) {
  return err?.response?.data?.ERROR_DESCRIPTION
    || err?.message
    || 'Failed to update lead.';
}

/**
 * Edit Lead modal — prefilled from detail; separate from create form.
 */
export default function ProspectEditForm({
  detail,
  onClose,
  onSubmit,
  onToast,
  isSubmitting = false,
}) {
  const [form, setForm] = useState(() => detailToProspectEditForm(detail));
  const [field_errors, setFieldErrors] = useState({});

  useEffect(() => {
    setForm(detailToProspectEditForm(detail));
    setFieldErrors({});
  }, [detail?._id, detail?.updated_at]);

  function set_field(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (field_errors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function notify_error(message, title = 'Check required fields') {
    onToast?.({
      title,
      message,
      variant: 'error',
    });
  }

  async function handle_submit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const errors = validateProspectEditForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      notify_error(Object.values(errors)[0]);
      return;
    }

    setFieldErrors({});

    const payload = buildProspectUpdatePayload(form);
    try {
      await onSubmit(payload);
    } catch (err) {
      notify_error(api_error_message(err), 'Could not update lead');
    }
  }

  function handle_cancel() {
    if (isSubmitting) return;
    onClose?.();
  }

  return (
    <Modal title="Edit Lead" onClose={handle_cancel} size="2xl" stacked>
      <form onSubmit={handle_submit} className="space-y-5" noValidate>
        <p className="text-sm text-content-subtle -mt-1">
          Update lead profile details. Required fields are marked with an asterisk.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label="Lead Type"
            htmlFor="edit_lead_type"
            required
            error={field_errors.prospect_type}
          >
            <DarkSelect
              inputId="edit_lead_type"
              name="prospect_type"
              value={form.prospect_type}
              onChange={(e) => set_field('prospect_type', e.target.value)}
              options={PROSPECT_TYPE_OPTIONS}
              placeholder="Select lead type"
              isSearchable={false}
              isClearable={false}
              hasError={Boolean(field_errors.prospect_type)}
            />
          </FormField>

          <FormInput
            label="Business Name"
            required
            maxLength={200}
            placeholder="e.g. Acme Trading Co."
            value={form.business_name}
            error={field_errors.business_name}
            onChange={(e) => set_field('business_name', e.target.value)}
          />

          <FormInput
            label="Contact Person"
            maxLength={200}
            placeholder="e.g. Full name"
            value={form.contact_person}
            error={field_errors.contact_person}
            onChange={(e) => set_field('contact_person', e.target.value)}
          />

          <FormInput
            label="Phone"
            maxLength={30}
            placeholder="e.g. 03182754171"
            value={form.phone}
            error={field_errors.phone}
            onChange={(e) => set_field('phone', e.target.value)}
          />

          <FormInput
            label="Email"
            type="email"
            maxLength={254}
            placeholder="name@company.com"
            value={form.email}
            error={field_errors.email}
            onChange={(e) => set_field('email', e.target.value)}
          />

          <FormDatePicker
            label="Next Follow-up"
            value={form.next_follow_up_at}
            error={field_errors.next_follow_up_at}
            onChange={(e) => set_field('next_follow_up_at', e.target.value)}
            placeholder="dd/mm/yyyy"
            clearable
          />

          <FormInput
            label="City"
            maxLength={100}
            placeholder="e.g. Islamabad"
            value={form.city}
            error={field_errors.city}
            onChange={(e) => set_field('city', e.target.value)}
          />

          <FormInput
            label="Area"
            maxLength={100}
            placeholder="e.g. F-7"
            value={form.area}
            error={field_errors.area}
            onChange={(e) => set_field('area', e.target.value)}
          />

          <FormInput
            className="sm:col-span-2"
            label="Address"
            maxLength={500}
            placeholder="Street address"
            value={form.address}
            error={field_errors.address}
            onChange={(e) => set_field('address', e.target.value)}
          />
        </div>

        <FormTextarea
          label="Notes"
          rows={3}
          maxLength={5000}
          placeholder="Optional notes about this lead"
          value={form.notes}
          error={field_errors.notes}
          onChange={(e) => set_field('notes', e.target.value)}
        />

        <FormActions
          onCancel={handle_cancel}
          submitLabel="Save Changes"
          submittingLabel="Saving"
          isSubmitting={isSubmitting}
          values={form}
          requiredFields={REQUIRED_FIELDS}
        />
      </form>
    </Modal>
  );
}
