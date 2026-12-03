/**
 * Compatibility redirect: Settings → Register Partner URLs
 * → Partners → Onboard (preserves ?type=).
 * SettingsLayout / Settings UI files are intentionally unchanged.
 */

import React from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

const DEFAULT_PARTNER_TYPE = 'RETAILER';
const VALID_TYPES = new Set(['RETAILER', 'END_USER', 'CORPORATE', 'INSTALLER']);

export default function SettingsRegisterCustomerRedirect() {
  const [searchParams] = useSearchParams();
  const raw = String(searchParams.get('type') || searchParams.get('customer_type') || '')
    .trim()
    .toUpperCase();
  const type = VALID_TYPES.has(raw) ? raw : DEFAULT_PARTNER_TYPE;
  return <Navigate to={`/partners/onboard?type=${encodeURIComponent(type)}`} replace />;
}
