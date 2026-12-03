/**
 * Custom react-select Option / SingleValue for partner pickers —
 * name + contact on the left, colored partner-type badge on the right.
 */

import React from 'react';
import { components } from 'react-select';
import { partner_type_badge_class, partner_type_label } from '../../lib/entitySearchOptions';

function PartnerTypeBadge({ partner_type }) {
  const type = String(partner_type || 'RETAILER').toUpperCase();
  return (
    <span
      className={`inline-flex shrink-0 items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${partner_type_badge_class(type)}`}
    >
      {partner_type_label(type)}
    </span>
  );
}

function partner_rows(data) {
  const meta = data?.meta || {};
  const name = meta.display_name || meta.company_name || meta.full_name || data?.label || 'Unnamed';
  const contact = meta.contact || meta.email || meta.phone || '';
  const partner_type = meta.partner_type || meta.customer_type || 'RETAILER';
  return { name, contact, partner_type };
}

export function PartnerSelectOption(props) {
  const { name, contact, partner_type } = partner_rows(props.data);
  return (
    <components.Option {...props}>
      <div className="flex items-center justify-between gap-3 w-full min-w-0 py-0.5">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-white truncate">{name}</div>
          {contact ? (
            <div className="text-[11px] text-slate-400 truncate mt-0.5">{contact}</div>
          ) : null}
        </div>
        <PartnerTypeBadge partner_type={partner_type} />
      </div>
    </components.Option>
  );
}

export function PartnerSelectSingleValue(props) {
  const { name, contact, partner_type } = partner_rows(props.data);
  return (
    <components.SingleValue {...props}>
      <div className="flex items-center gap-2 min-w-0 max-w-full">
        <span className="truncate text-sm font-medium text-white">
          {name}
          {contact ? <span className="text-slate-400 font-normal"> — {contact}</span> : null}
        </span>
        <PartnerTypeBadge partner_type={partner_type} />
      </div>
    </components.SingleValue>
  );
}
