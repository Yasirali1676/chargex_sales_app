/**
 * RetailerOneIdRegistrationForm — Partner registration wizard.
 *
 * Used by Partners → Onboard (and legacy Settings register route via redirect).
 * Partner type–driven wizard (I Retailer / Distributor / End User / Corporate / Installer):
 * Step 0 Lookup (OneID gate) → type-specific steps.
 * Retailer: OneID → Business → Shops → Credit → KYC.
 * Distributor: OneID → Business → Coverage Areas → Warehouses → KYC.
 * Corporate: OneID → Business → Offices → KYC.
 * Installer: OneID → CNIC Identity → Location (no KYC at registration).
 *
 * Optional props:
 * - partnerType: pre-selected type (tabs own URL; type is not stripped)
 * - hideTypePicker: skip step-0 cards and "Change type"
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from './Icon';
import SuccessToast from './SuccessToast';
import RegistrationPhoneVerifyModal from './RegistrationPhoneVerifyModal';
import { usePermissions } from '../../hooks/usePermissions';
import {
  fetchRegisterOneIdSchema,
  fetchCustomerRegistrationTypes,
  registerPartnerViaOneId,
  lookupPartnerBeforeRegister,
  addRetailerShop,
} from '../../models/retailerModel';
import {
  fetchCountries,
  fetchCities,
  resolveProvinceOptions,
  filterCitiesByProvinceOption,
} from '../../models/geoModel';
import { uploadDocumentFile } from '../../models/uploadModel';
import {
  buildIsoCountryOptions,
  countryLabelToName,
  filterCountryOption,
  formatGrantRoleLabel,
  mapApiCountriesToOptions,
} from '../../lib/isoCountryOptions';
import { generateRegistrationPassword } from '../../lib/generateRegistrationPassword';
import { getMapViewForPlace, geocodePlace } from '../../lib/pakistanCitiesByProvince';
import {
  areRequiredFieldsFilled,
  validateEmail,
  validateIsoDob,
  validatePhone,
  validateRequired,
} from '../../lib/formValidation';
import {
  clearRegistrationDraft,
  getRegistrationWizardSteps,
  readRegistrationDraft,
  writeRegistrationDraft,
} from '../../lib/retailerRegistrationDraft';
import {
  validateRetailerPersonWithZod,
  validateRetailerBusinessWithZod,
  validateRetailerShopWithZod,
  validateRetailerCreditWithZod,
  validateCorporateBusinessWithZod,
  validateCorporateOfficeWithZod,
} from '../../lib/retailerRegistrationZod';
import {
  createEmptyWarehouseDraft,
  buildWarehousesPayload,
  createEmptyCoverageDraft,
  buildCoverageAreasPayload,
  DISTRIBUTOR_ONBOARD_WAREHOUSES_MAX,
} from '../../lib/distributorRegistration';
import {
  validateDistributorBusinessWithZod,
  validateDistributorWarehouseWithZod,
  validateDistributorCoverageWithZod,
} from '../../lib/distributorRegistrationZod';
import {
  DistributorBusinessProfileStep,
  DistributorCoverageAreasStep,
  DistributorWarehousesStep,
} from './DistributorOnboardingSections';
import {
  LOOKUP_AUTO_ADVANCE_MS,
  SAME_TYPE_CONFLICT_MESSAGE,
  classifyLookupOutcome,
  pickLookupAutofillMatch,
  existingPartnerDirectoryHref,
  partnerTypeDisplayLabel,
  isLocalOnlyPartnerType,
  lookupToastForScenario,
} from '../../lib/partnerLookupScenarios';
import DarkSelect from './DarkSelect';
import LocationPinMap from './LocationPinMap';
import ShopPictureUploader from './ShopPictureUploader';
import UploadedFileOpenField from './UploadedFileOpenField';
import {
  FormField,
  FormInput,
  FormActions,
  FormSection,
  FormHintsProvider,
  DatePicker,
} from './forms';
import { joinClasses } from './forms/formUtils';
import { toPaymentTermsSelectOptions } from '../../lib/paymentTermsOptions';

/** Earliest / latest DOB for OneID registration calendar. */
const DOB_MIN_ISO = '1920-01-01';
function dobMaxIso() {
  return new Date().toISOString().slice(0, 10);
}

const CNIC_DIGIT_LENGTH = 13;
const CNIC_SCAN_MAX_MB = 25;
const CNIC_SCAN_MAX_BYTES = CNIC_SCAN_MAX_MB * 1024 * 1024;
const CNIC_SCAN_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,application/pdf';
const CNIC_SCAN_ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);
const CNIC_SCAN_FORMAT_HINT = `JPEG, PNG, WebP, GIF, or PDF · max ${CNIC_SCAN_MAX_MB} MB`;
const CNIC_SCAN_SIDES = [
  { key: 'front', field: 'cnic_scan_front', label: 'CNIC Front' },
  { key: 'back', field: 'cnic_scan_back', label: 'CNIC Back' },
];

const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];
const ALLOWED_GENDERS = new Set(GENDER_OPTIONS.map((o) => o.value));

const TAX_REG_NOT_REGISTERED = 'NOT_REGISTERED';
const TAX_REG_NTN = 'NTN';
const TAX_REG_FTN = 'FTN';

const TAX_REGISTRATION_OPTIONS = [
  { value: TAX_REG_NTN, label: 'NTN – National Tax Number' },
  { value: TAX_REG_FTN, label: 'FTN – Free Tax Number' },
  { value: TAX_REG_NOT_REGISTERED, label: 'Not Registered' },
];

const GRANT_ROLE_META = {
  RETAILER: {
    label: 'I Retailer',
    description: 'Individual retailer account for retail businesses that order from your tenant catalog.',
    permissions: [
      'Place purchase orders and track fulfillment status',
      'View approved products, pricing, and inventory availability',
      'Optional KYC documentation under Partners (not required at registration)',
      'Sign in to Partner Portal after completing password activation',
    ],
  },
  DISTRIBUTOR: {
    label: 'Distributor',
    description: 'Channel distributor account for wholesale distribution into your tenant network.',
    permissions: [
      'Place purchase orders and track fulfillment status',
      'View approved products, pricing, and inventory availability',
      'Optional KYC documentation under Partners (not required at registration)',
      'Sign in to Partner Portal after completing password activation',
    ],
  },
  CORPORATE: {
    label: 'Corporate',
    description: 'Company account for internal/business procurement (not resale) — OneID, business profile, and one or more offices.',
    permissions: [
      'Place purchase orders and track fulfillment status',
      'View approved products, pricing, and inventory availability',
      'Register multiple office / site locations during onboarding',
      'Optional KYC documentation under Partners (not required at registration)',
      'Sign in to Partner Portal after completing password activation',
      'Future: multi-user / PO-based ordering',
    ],
  },
  INSTALLER: {
    label: 'Installer',
    description: 'Field installer — OneID, CNIC identity, then work location.',
    permissions: [
      'OneID account (same Partner Portal app as Retailer / Corporate)',
      'CNIC number required; optional front/back scans on the identity step',
      'City and address required on the location step',
      'Sign in to Partner Portal after completing password activation',
      'KYC is not started at registration',
    ],
  },
};

const FALLBACK_CUSTOMER_TYPES = [
  {
    key: 'RETAILER',
    label: 'I Retailer',
    description: 'Individual retailer that resells products from your catalog through a physical or online shop.',
    oneid_account: true,
    grant_role: 'RETAILER',
    size_classification: true,
    business_categories: true,
    step1_fields: {
      email: 'O', phone: 'R', ntn_number: 'R', gst_number: 'O', ftn_number: 'O', company_name: 'R',
      cnic_number: 'H', cnic_picture_url: 'H',
    },
    step2_fields: {
      country: 'R', province: 'R', city: 'R', address: 'R', location_pin: 'R', shop_pictures: 'O',
    },
  },
  {
    key: 'DISTRIBUTOR',
    label: 'Distributor',
    description: 'Channel distributor for wholesale distribution into your tenant network.',
    oneid_account: true,
    grant_role: 'DISTRIBUTOR',
    size_classification: false,
    business_categories: false,
    step1_fields: {
      email: 'O', phone: 'R', ntn_number: 'R', gst_number: 'O', ftn_number: 'O', company_name: 'R',
      cnic_number: 'H', cnic_picture_url: 'H',
    },
    step2_fields: {
      country: 'R', province: 'R', city: 'R', address: 'R', location_pin: 'R', shop_pictures: 'O',
    },
  },
  {
    key: 'END_USER',
    label: 'End User / Walk-in Customer',
    description: 'Individual or one-off buyer with no resale business — walk-in or direct-sale customer.',
    oneid_account: false,
    grant_role: null,
    size_classification: false,
    business_categories: false,
    step1_fields: {
      email: 'O', phone: 'R', ntn_number: 'O', gst_number: 'H', ftn_number: 'H', company_name: 'O',
      cnic_number: 'H', cnic_picture_url: 'H',
    },
    step2_fields: {
      country: 'O', province: 'O', city: 'O', address: 'O', location_pin: 'O', shop_pictures: 'H',
    },
  },
  {
    key: 'CORPORATE',
    label: 'Corporate',
    description: 'Registered company procuring for internal/business use, not resale.',
    oneid_account: true,
    grant_role: 'RETAILER',
    size_classification: false,
    business_categories: false,
    step1_fields: {
      email: 'O', phone: 'R', ntn_number: 'R', gst_number: 'O', ftn_number: 'O', company_name: 'R',
      cnic_number: 'H', cnic_picture_url: 'H',
    },
    step2_fields: {
      country: 'R', province: 'R', city: 'R', address: 'R', location_pin: 'R', shop_pictures: 'O',
    },
  },
  {
    key: 'INSTALLER',
    label: 'Installer',
    description: 'Field installer who installs products for end customers — OneID + CNIC identity.',
    oneid_account: true,
    grant_role: 'INSTALLER',
    size_classification: false,
    business_categories: false,
    otp_required: false,
    step1_fields: {
      email: 'O',
      phone: 'R',
      ntn_number: 'H',
      gst_number: 'H',
      ftn_number: 'H',
      company_name: 'H',
      cnic_number: 'R',
      cnic_picture_url: 'O',
      cnic_scan_urls: 'O',
    },
    step2_fields: {
      country: 'O',
      province: 'O',
      city: 'R',
      address: 'R',
      location_pin: 'H',
      shop_pictures: 'H',
    },
  },
];

const FALLBACK_BUSINESS_CATEGORIES = [
  { key: 'ELECTRONICS_RETAILER', label: 'Electronics Retailer' },
  { key: 'ELECTRICAL_EQUIPMENT_RETAILER', label: 'Electrical Equipment & Components Retailer' },
  { key: 'HOME_APPLIANCES_RETAILER', label: 'Home Appliances Retailer' },
  { key: 'AUTOMOTIVE_AUTO_PARTS_RETAILER', label: 'Automotive & Auto Parts Retailer' },
  { key: 'GLASS_MIRROR_ALUMINUM_RETAILER', label: 'Glass, Mirror & Aluminum Products Retailer' },
  { key: 'FURNITURE_INTERIOR_RETAILER', label: 'Furniture & Interior Retailer' },
  { key: 'INDUSTRIAL_EQUIPMENT_HARDWARE_RETAILER', label: 'Industrial Equipment & Hardware Retailer' },
  { key: 'OTHER_CUSTOM', label: 'Other / Custom', allows_custom_label: true },
];

const FALLBACK_SIZE_CLASSIFICATION = {
  parameters: [
    { key: 'employees', label: 'Number of Employees', bands: [[1, 5, 1], [6, 20, 2], [21, Infinity, 3]] },
    { key: 'shop_size_sqft', label: 'Shop Size (sq ft)', bands: [[0, 499, 1], [500, 2000, 2], [2001, Infinity, 3]] },
    { key: 'branches', label: 'Number of Branches', bands: [[1, 1, 1], [2, 5, 2], [6, Infinity, 3]] },
    { key: 'monthly_revenue_pkr', label: 'Monthly Revenue (PKR)', bands: [[0, 499999, 1], [500000, 2000000, 2], [2000001, Infinity, 3]] },
    { key: 'monthly_purchase_volume_pkr', label: 'Monthly Purchase Volume (PKR)', bands: [[0, 299999, 1], [300000, 1500000, 2], [1500001, Infinity, 3]] },
    { key: 'inventory_value_pkr', label: 'Inventory Value (PKR)', bands: [[0, 999999, 1], [1000000, 5000000, 2], [5000001, Infinity, 3]] },
  ],
  score_bands: { SMALL: [6, 9], MEDIUM: [10, 14], LARGE: [15, 18] },
};

const SHOP_PICTURE_MAX = 5;

const FALLBACK_SCHEMA = {
  grant_role: 'RETAILER',
  dob_format: 'YYYY-MM-DD',
  password_min_length: 6,
  fullname_min_length: 3,
  fullname_max_length: 49,
  default_country_code: 'PK',
  account_creation_model: 'ONEID_CREDENTIALS_EMAIL',
  temp_password_hint:
    'A secure password is generated automatically and included in the OneID welcome email sent to the customer.',
  registration_note:
    'No manual password is required for Retailer/Corporate/Installer. When you register, OneID creates the account and emails login credentials. End User records are local only — no portal credentials are emailed.',
  post_registration_note:
    'Registration complete. Where OneID applies, credentials have been emailed to the customer.',
  password_auto_generated: true,
  auto_temp_password_length: 8,
};

const EMPTY_FORM = {
  fullname: '',
  email: '',
  phone: '',
  country_code: 'PK',
  dob: '',
  gender: '',
  company_name: '',
  shop_name: '',
  poc_fullname: '',
  poc_designation: '',
  poc_email: '',
  poc_phone: '',
  additional_pocs: [],
  city: '',
  province: '',
  address: '',
  country: '',
  ntn_number: '',
  gst_number: '',
  ftn_number: '',
  cnic_number: '',
  cnic_picture_url: '',
  cnic_scan_front: '',
  cnic_scan_back: '',
  retailer_type: '',
  lat: '',
  lng: '',
  shop_picture_1: '',
  shop_picture_2: '',
  shop_picture_3: '',
  shop_picture_4: '',
  shop_picture_5: '',
  employees: '',
  shop_size_sqft: '',
  branches: '',
  monthly_revenue_pkr: '',
  monthly_purchase_pkr: '',
  inventory_value_pkr: '',
  custom_category_label: '',
  business_type: '',
  retailer_scale: '',
  year_established: '',
  business_whatsapp: '',
  business_license_url: '',
  area: '',
  shop_format: '',
  shop_front_url: '',
  company_banner_present: false,
  company_banner_proof_url: '',
  wants_company_banner: false,
  wants_banner_image_url: '',
  credit_limit_pkr: '',
  payment_terms: '',
  bank_name: '',
  account_title: '',
  iban: '',
  wallet_provider: '',
  wallet_number: '',
  credit_proof_1: '',
  credit_proof_2: '',
  contractual_terms_approved: false,
  contractual_terms_notes: '',
  // Distributor-specific
  years_in_distribution: '',
  business_province: '',
  business_city: '',
  warehouse_name: '',
  storage_capacity: '',
  storage_capacity_unit: 'BATTERY_UNITS',
  staff_count: '',
  delivery_fleet: 'OWNS_VEHICLES',
  fleet_size: '',
  warehouse_photo: '',
};

/** Retailer-only local business contacts (no OneID). Max matches backend Joi. */
const SECONDARY_CONTACTS_MAX = 4;
const EMPTY_SECONDARY_CONTACT = Object.freeze({
  fullname: '',
  designation: '',
  email: '',
  phone: '',
});

/** Extra POCs per shop beyond the primary Shop POC (not OneID). */
const SHOP_ADDITIONAL_POCS_MAX = 3;
const EMPTY_SHOP_POC = Object.freeze({
  fullname: '',
  designation: '',
  email: '',
  phone: '',
});

/** Retailer multi-shop — onboarding cap 3; Add-shop later allows more. */
const RETAILER_ONBOARD_SHOPS_MAX = 3;
const RETAILER_SHOPS_MAX = 20;

function cloneShopPocs(list) {
  if (!Array.isArray(list) || list.length === 0) return [];
  return list.slice(0, SHOP_ADDITIONAL_POCS_MAX).map((contact) => ({
    fullname: contact?.fullname || '',
    designation: contact?.designation || '',
    email: contact?.email || '',
    phone: contact?.phone || '',
  }));
}

function shopAdditionalPocFieldKey(index, field) {
  return `additional_pocs.${index}.${field}`;
}

function buildShopAdditionalPocsPayload(contacts) {
  if (!Array.isArray(contacts) || contacts.length === 0) return [];
  return contacts
    .slice(0, SHOP_ADDITIONAL_POCS_MAX)
    .map((contact) => ({
      fullname: String(contact?.fullname || '').trim(),
      designation: String(contact?.designation || '').trim() || undefined,
      email: String(contact?.email || '').trim().toLowerCase() || undefined,
      phone: String(contact?.phone || '').trim() || undefined,
    }))
    .filter((contact) => contact.fullname);
}

const FALLBACK_BUSINESS_TYPES = [
  { key: 'SOLE_PROPRIETOR', label: 'Sole proprietor' },
  { key: 'PARTNERSHIP', label: 'Partnership' },
  { key: 'PRIVATE_LIMITED', label: 'Private limited' },
  { key: 'OTHER', label: 'Other' },
];
const FALLBACK_RETAILER_SCALES = [
  { key: 'SINGLE_SHOP', label: 'Single shop' },
  { key: 'MULTI_SHOP_CHAIN', label: 'Multi-shop chain' },
  { key: 'ENTERPRISE', label: 'Enterprise' },
];
const FALLBACK_PRODUCT_CATEGORIES = [
  { key: 'BATTERIES', label: 'Batteries' },
  { key: 'INVERTERS', label: 'Inverters' },
  { key: 'SOLAR_PANELS', label: 'Solar panels' },
  { key: 'ACCESSORIES', label: 'Accessories' },
];
const FALLBACK_PAYMENT_TERMS = [
  { key: 'ADVANCE', label: 'Pay up front — before or on delivery' },
  { key: 'NET_7', label: 'Pay within 7 days of invoice' },
  { key: 'NET_15', label: 'Pay within 15 days of invoice' },
  { key: 'NET_30', label: 'Pay within 30 days of invoice' },
  { key: 'NET_60', label: 'Pay within 2 months of invoice' },
  { key: 'NET_90', label: 'Pay within 3 months of invoice' },
  { key: 'NET_120', label: 'Pay within 4 months of invoice' },
  { key: 'NET_150', label: 'Pay within 5 months of invoice' },
  { key: 'NET_180', label: 'Pay within 6 months of invoice' },
  { key: 'CONSIGNMENT', label: 'Pay as sold — consignment stock' },
];
const FALLBACK_SHOP_FORMATS = [
  { key: 'SMALL_COUNTER', label: 'Small counter' },
  { key: 'STANDARD', label: 'Standard' },
  { key: 'LARGE_SHOWROOM', label: 'Large showroom' },
];
const FALLBACK_WALLET_PROVIDERS = [
  { key: 'JAZZCASH', label: 'JazzCash' },
  { key: 'EASYPAISA', label: 'EasyPaisa' },
  { key: 'OTHER', label: 'Other' },
];

function createEmptyShopDraft(seed = {}) {
  return {
    client_key: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    shop_name: seed.shop_name || '',
    country_code: seed.country_code || 'PK',
    country: seed.country || '',
    province: seed.province || '',
    city: seed.city || '',
    area: seed.area || '',
    address: seed.address || '',
    shop_format: seed.shop_format || '',
    shop_size_sqft: seed.shop_size_sqft === 0 || seed.shop_size_sqft
      ? String(seed.shop_size_sqft)
      : '',
    shop_front_url: seed.shop_front_url || '',
    lat: seed.lat || '',
    lng: seed.lng || '',
    shop_picture_1: seed.shop_picture_1 || '',
    shop_picture_2: seed.shop_picture_2 || '',
    shop_picture_3: seed.shop_picture_3 || '',
    shop_picture_4: seed.shop_picture_4 || '',
    shop_picture_5: seed.shop_picture_5 || '',
    company_banner_present: seed.company_banner_present === true,
    company_banner_proof_url: seed.company_banner_present === true
      ? (seed.company_banner_proof_url || '')
      : '',
    wants_company_banner: seed.company_banner_present === true
      ? false
      : seed.wants_company_banner === true,
    wants_banner_image_url: '',
    poc_fullname: seed.poc_fullname || '',
    poc_designation: seed.poc_designation || '',
    poc_email: seed.poc_email || '',
    poc_phone: seed.poc_phone || '',
    additional_pocs: cloneShopPocs(seed.additional_pocs),
  };
}

function formSliceToShopDraft(form, prev = {}) {
  return {
    client_key: prev.client_key || createEmptyShopDraft().client_key,
    shop_name: String(form.shop_name || form.company_name || '').trim(),
    country_code: form.country_code || 'PK',
    country: form.country || '',
    province: form.province || '',
    city: form.city || '',
    area: form.area || '',
    address: form.address || '',
    shop_format: form.shop_format || '',
    shop_size_sqft: form.shop_size_sqft === 0 || form.shop_size_sqft
      ? String(form.shop_size_sqft)
      : '',
    shop_front_url: form.shop_front_url || form.shop_picture_1 || '',
    lat: form.lat || '',
    lng: form.lng || '',
    shop_picture_1: form.shop_picture_1 || '',
    shop_picture_2: form.shop_picture_2 || '',
    shop_picture_3: form.shop_picture_3 || '',
    shop_picture_4: form.shop_picture_4 || '',
    shop_picture_5: form.shop_picture_5 || '',
    company_banner_present: form.company_banner_present === true,
    company_banner_proof_url: form.company_banner_present === true
      ? (form.company_banner_proof_url || '')
      : '',
    wants_company_banner: form.company_banner_present === true
      ? false
      : form.wants_company_banner === true,
    wants_banner_image_url: '',
    poc_fullname: form.poc_fullname || '',
    poc_designation: form.poc_designation || '',
    poc_email: form.poc_email || '',
    poc_phone: form.poc_phone || '',
    additional_pocs: cloneShopPocs(form.additional_pocs),
  };
}

function applyShopDraftToForm(prevForm, shop) {
  if (!shop) return prevForm;
  return {
    ...prevForm,
    shop_name: shop.shop_name || '',
    country_code: shop.country_code || prevForm.country_code || 'PK',
    country: shop.country || '',
    province: shop.province || '',
    city: shop.city || '',
    address: shop.address || '',
    lat: shop.lat || '',
    lng: shop.lng || '',
    shop_picture_1: shop.shop_picture_1 || '',
    shop_picture_2: shop.shop_picture_2 || '',
    shop_picture_3: shop.shop_picture_3 || '',
    shop_picture_4: shop.shop_picture_4 || '',
    shop_picture_5: shop.shop_picture_5 || '',
    area: shop.area || '',
    shop_format: shop.shop_format || '',
    shop_size_sqft: shop.shop_size_sqft === 0 || shop.shop_size_sqft
      ? String(shop.shop_size_sqft)
      : '',
    shop_front_url: shop.shop_front_url || '',
    company_banner_present: shop.company_banner_present === true,
    company_banner_proof_url: shop.company_banner_present === true
      ? (shop.company_banner_proof_url || '')
      : '',
    wants_company_banner: shop.company_banner_present === true
      ? false
      : shop.wants_company_banner === true,
    wants_banner_image_url: '',
    poc_fullname: shop.poc_fullname || '',
    poc_designation: shop.poc_designation || '',
    poc_email: shop.poc_email || '',
    poc_phone: shop.poc_phone || '',
    additional_pocs: cloneShopPocs(shop.additional_pocs),
  };
}

function collectShopPicturesFromDraft(shop) {
  const urls = [];
  for (let i = 1; i <= 5; i += 1) {
    const val = String(shop[`shop_picture_${i}`] || '').trim();
    if (val) urls.push(val);
  }
  return urls;
}

function buildShopsPayload(shopDrafts) {
  return (shopDrafts || []).map((shop, index) => ({
    shop_name: String(shop.shop_name || '').trim(),
    country: String(shop.country || '').trim() || undefined,
    province: String(shop.province || '').trim() || undefined,
    region: String(shop.province || '').trim() || undefined,
    city: String(shop.city || '').trim(),
    area: String(shop.area || '').trim() || undefined,
    address: String(shop.address || '').trim(),
    shop_format: String(shop.shop_format || '').trim().toUpperCase() || undefined,
    shop_size_sqft: (() => {
      if (shop.shop_size_sqft === '' || shop.shop_size_sqft == null) return undefined;
      const n = Number(shop.shop_size_sqft);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    })(),
    shop_front_url: String(shop.shop_front_url || shop.shop_picture_1 || '').trim() || undefined,
    location_pin: {
      lat: Number(shop.lat),
      lng: Number(shop.lng),
    },
    shop_pictures: collectShopPicturesFromDraft(shop),
    company_banner_present: shop.company_banner_present === true,
    company_banner_proof_url: shop.company_banner_present === true
      ? (String(shop.company_banner_proof_url || '').trim() || undefined)
      : undefined,
    wants_company_banner: shop.company_banner_present === true
      ? false
      : shop.wants_company_banner === true,
    wants_banner_image_url: undefined,
    poc: {
      fullname: String(shop.poc_fullname || '').trim(),
      designation: String(shop.poc_designation || '').trim() || undefined,
      email: String(shop.poc_email || '').trim() || undefined,
      phone: String(shop.poc_phone || '').trim() || undefined,
    },
    additional_pocs: buildShopAdditionalPocsPayload(shop.additional_pocs),
    is_primary: index === 0,
  }));
}

function validateShopDraft(shop, { minPictures = 0, asOffice = false } = {}) {
  if (asOffice) return validateCorporateOfficeWithZod(shop, { minPictures });
  return validateRetailerShopWithZod(shop, { minPictures });
}

function secondaryContactFieldKey(index, field) {
  return `secondary_contacts.${index}.${field}`;
}

function buildSecondaryContactsPayload(contacts) {
  if (!Array.isArray(contacts) || contacts.length === 0) return [];
  return contacts
    .map((contact) => ({
      fullname: String(contact?.fullname || '').trim(),
      designation: String(contact?.designation || '').trim(),
      email: String(contact?.email || '').trim().toLowerCase(),
      phone: String(contact?.phone || '').trim(),
    }))
    .filter((contact) => contact.fullname);
}

function getSubmitErrorMessage(error) {
  return error?.response?.data?.ERROR_DESCRIPTION
    || error?.response?.data?.message
    || error?.message
    || 'Registration failed. Please try again.';
}

function fieldReq(typeConfig, step, field) {
  const map = step === 1 ? typeConfig?.step1_fields : typeConfig?.step2_fields;
  return map?.[field] || 'O';
}

function isRequired(req) {
  return req === 'R';
}

function isHidden(req) {
  return req === 'H';
}

function showsTaxRegistrationSection(typeConfig) {
  if (!typeConfig) return false;
  const ntnReq = fieldReq(typeConfig, 1, 'ntn_number');
  const ftnReq = fieldReq(typeConfig, 1, 'ftn_number');
  return !isHidden(ntnReq) || !isHidden(ftnReq);
}

function taxRegistrationOptionsForType(typeConfig) {
  if (!typeConfig) return TAX_REGISTRATION_OPTIONS;
  const ntnVisible = !isHidden(fieldReq(typeConfig, 1, 'ntn_number'));
  const ftnVisible = !isHidden(fieldReq(typeConfig, 1, 'ftn_number'));
  return TAX_REGISTRATION_OPTIONS.filter((opt) => {
    if (opt.value === TAX_REG_NTN) return ntnVisible;
    if (opt.value === TAX_REG_FTN) return ftnVisible;
    return true;
  });
}

function isUsesOneId(typeConfig) {
  if (!typeConfig) return false;
  // End User remains local-only; Installer uses OneID like Retailer / Corporate
  if (typeConfig.key === 'END_USER') return false;
  return typeConfig.oneid_account !== false;
}

/** Format CNIC digits as 12345-1234567-1 while typing. */
function normalizeCnicInput(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, CNIC_DIGIT_LENGTH);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

function formatCnicScanSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isCnicScanPdf(mime, name = '') {
  return mime === 'application/pdf' || /\.pdf$/i.test(name);
}

function validateCnicScanFile(file) {
  if (!file) return 'Choose a CNIC scan file.';
  const typeOk = file.type
    ? CNIC_SCAN_ALLOWED_TYPES.has(file.type)
    : /\.(jpe?g|png|webp|gif|pdf)$/i.test(file.name || '');
  if (!typeOk) {
    return `Unsupported file. Accepted: ${CNIC_SCAN_FORMAT_HINT}.`;
  }
  if (file.size > CNIC_SCAN_MAX_BYTES) {
    return `File must be ${CNIC_SCAN_MAX_MB} MB or smaller.`;
  }
  return null;
}

function validateCnicNumber(value, { required = true, label = 'CNIC number' } = {}) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return required ? `${label} is required.` : null;
  if (digits.length !== CNIC_DIGIT_LENGTH) {
    return `${label} must be 13 digits (format 12345-1234567-1).`;
  }
  return null;
}

/** Normalize E.164 (+92…) phones to local 03… display for PK forms. */
function normalizePhoneForForm(phone) {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length >= 12) return `0${digits.slice(2)}`;
  return raw;
}

function normalizeDobForForm(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // ISO datetime — calendar date in Asia/Karachi (matches OneID PK midnight storage)
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(parsed);
      } catch {
        /* fall through */
      }
    }
  }
  // Strip time if accidentally pasted "YYYY-MM-DD HH:mm:ss"
  const spaceDate = trimmed.match(/^(\d{4}-\d{2}-\d{2})\s/);
  if (spaceDate) return spaceDate[1];
  return trimmed;
}

/** Apply OneID / local lookup autofill payload onto the registration form. */
function applyLookupMatch(setForm, match) {
  if (!match) return;
  const fill = match.autofill || {};
  const phone = normalizePhoneForForm(fill.phone || match.phone || '');
  const pin = fill.location_pin || match.location_pin || {};
  const pinLat = pin.lat == null || pin.lat === ''
    ? null
    : (Number.isFinite(Number(pin.lat)) ? Number(pin.lat) : null);
  const pinLng = pin.lng == null || pin.lng === ''
    ? null
    : (Number.isFinite(Number(pin.lng)) ? Number(pin.lng) : null);
  const lookupGender = String(fill.gender || match.gender || '').trim().toLowerCase();
  // Do not fall back to previous form values — avoids mixing an old lookup into a new one.
  setForm((prev) => ({
    ...prev,
    fullname: fill.fullname || match.fullname || '',
    email: fill.email || match.email || '',
    phone: phone || '',
    country_code: fill.country_code || match.country_code || prev.country_code || 'PK',
    dob: normalizeDobForForm(fill.dob || match.dob) || '',
    gender: ALLOWED_GENDERS.has(lookupGender) ? lookupGender : '',
    company_name: fill.company_name || '',
    province: fill.province || '',
    city: fill.city || '',
    address: fill.address || '',
    country: fill.country || prev.country || '',
    ntn_number: fill.ntn_number || '',
    gst_number: fill.gst_number || '',
    ftn_number: fill.ftn_number || '',
    retailer_type: fill.retailer_type || prev.retailer_type || '',
    lat: pinLat != null ? String(pinLat) : '',
    lng: pinLng != null ? String(pinLng) : '',
  }));
}

function shouldLockLocation(match) {
  if (!match) return false;
  const fill = match.autofill || {};
  if (fill.location_locked || match.location_locked) return true;
  if (match.already_in_tenant && (fill.city || match.city)) return true;
  return false;
}

function scoreParam(value, bands) {
  const num = Number(value);
  if (!Number.isFinite(num) || !Array.isArray(bands)) return null;
  for (const band of bands) {
    const [min, max, pts] = band;
    const upper = max === null || max === undefined || max === Infinity ? Infinity : Number(max);
    if (num >= Number(min) && num <= upper) return pts;
  }
  return null;
}

function previewSizeClassification(inputs, sizeConfig) {
  const parameters = sizeConfig?.parameters || FALLBACK_SIZE_CLASSIFICATION.parameters;
  const scoreBands = sizeConfig?.score_bands || FALLBACK_SIZE_CLASSIFICATION.score_bands;
  let total = 0;
  let scored = 0;

  for (const param of parameters) {
    let raw = inputs[param.key];
    if (param.key === 'monthly_purchase_volume_pkr' && (raw === '' || raw == null)) {
      raw = inputs.monthly_purchase_pkr;
    }
    const pts = scoreParam(raw, param.bands);
    if (pts == null) continue;
    total += pts;
    scored += 1;
  }

  if (scored < parameters.length) {
    return { complete: false, total, scored, needed: parameters.length, label: null };
  }

  let label = 'MEDIUM';
  for (const [name, range] of Object.entries(scoreBands)) {
    if (total >= range[0] && total <= range[1]) {
      label = name;
      break;
    }
  }
  if (total < (scoreBands.SMALL?.[0] ?? 6)) label = 'SMALL';
  if (total > (scoreBands.LARGE?.[1] ?? 18)) label = 'LARGE';

  return { complete: true, total, scored, needed: parameters.length, label };
}

function resolveGrantRoleMeta(roleCode, customerTypeKey) {
  return GRANT_ROLE_META[customerTypeKey]
    || GRANT_ROLE_META[roleCode]
    || {
      label: formatGrantRoleLabel(roleCode),
      description: 'Fixed role assigned during OneID registration.',
      permissions: [],
    };
}

const SECTION_INFO_TOOLTIP_BASE = [
  'absolute top-full z-30 mt-2 w-[min(100vw-3rem,20rem)]',
  'rounded-xl border border-surface-600/50 bg-surface-900 px-3.5 py-3 shadow-xl',
  'opacity-0 invisible translate-y-1 pointer-events-none',
  'transition-all duration-150',
  'group-hover:opacity-100 group-hover:visible group-hover:translate-y-0',
  'group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0',
].join(' ');

/** Compact info icon + hover/focus tooltip beside section / type headers.
 *  align="start" opens the panel to the right (use near the left edge / sidenav).
 *  align="end" opens to the left (use on right-side title icons).
 */
function SectionInfoHint({ label, text, align = 'end' }) {
  if (!text) return null;

  const alignClass = align === 'start' ? 'left-0' : 'right-0';

  return (
    <div className="relative group shrink-0 self-center">
      <button
        type="button"
        className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-slate-600/50 bg-surface-900/70 text-slate-400 hover:text-sky-300 hover:border-sky-500/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 transition-colors"
        aria-label={label}
      >
        <Icon name="info" className="w-3.5 h-3.5" />
      </button>
      <div role="tooltip" className={`${SECTION_INFO_TOOLTIP_BASE} ${alignClass}`}>
        <p className="text-slate-300 text-xs leading-relaxed normal-case">{text}</p>
      </div>
    </div>
  );
}

/** Compact grant-role hint beside the Primary Person section title (hover / focus). */
function GrantRoleSectionHint({ roleCode, customerTypeKey }) {
  const meta = resolveGrantRoleMeta(roleCode, customerTypeKey);

  return (
    <div className="relative group shrink-0">
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-full border border-slate-600/50 bg-surface-900/70 pl-1.5 pr-2.5 py-1 text-slate-400 hover:text-slate-200 hover:border-slate-500/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 transition-colors"
        aria-label={`Grant role ${meta.label} (${roleCode}) — assigned, not editable`}
      >
        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-sky-500/15 text-sky-400">
          <Icon name="info" className="w-3 h-3" />
        </span>
        <span className="text-[10px] font-mono uppercase tracking-wide">{roleCode}</span>
      </button>
      <div role="tooltip" className={`${SECTION_INFO_TOOLTIP_BASE} right-0`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-white font-medium text-sm">{meta.label}</p>
            <p className="text-slate-500 text-xs font-mono mt-0.5">{roleCode}</p>
          </div>
          <span className="shrink-0 inline-flex items-center rounded-full border border-slate-600/50 bg-surface-800/80 px-2 py-0.5 text-[10px] uppercase tracking-wide text-slate-400">
            Assigned
          </span>
        </div>
        {meta.description && (
          <p className="text-slate-400 text-xs leading-relaxed mt-2">{meta.description}</p>
        )}
        {meta.permissions.length > 0 && (
          <ul className="text-slate-500 text-xs list-disc pl-4 space-y-0.5 mt-2">
            {meta.permissions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
        <p className="text-slate-600 text-[10px] mt-2 leading-relaxed">
          Fixed role for this registration flow — not editable. KYC is optional after registration.
        </p>
      </div>
    </div>
  );
}

function WizardProgress({ step, totalSteps = 3, stepLabels = [] }) {
  const steps = Math.max(1, Number(totalSteps) || 3);
  const labels = Array.isArray(stepLabels) && stepLabels.length > 0
    ? stepLabels.slice(0, steps)
    : Array.from({ length: steps }, (_, i) => `Step ${i + 1}`);
  const currentLabel = labels[Math.max(0, Math.min(steps, step) - 1)] || `Step ${step}`;
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-white truncate min-w-0">{currentLabel}</p>
        <div className="flex gap-1.5 shrink-0" aria-hidden="true">
          {Array.from({ length: steps }, (_, i) => i + 1).map((n) => (
            <span
              key={n}
              className={`h-1.5 w-8 rounded-full ${step >= n ? 'bg-brand-500' : 'bg-surface-600'}`}
            />
          ))}
        </div>
      </div>
      <ol className="flex flex-wrap gap-1.5" aria-label="Registration steps">
        {labels.map((label, index) => {
          const n = index + 1;
          const active = n === step;
          const done = n < step;
          return (
            <li
              key={`${n}-${label}`}
              className={`text-[10px] sm:text-[11px] px-2 py-1 rounded-md border leading-tight ${
                active
                  ? 'border-brand-500/50 bg-brand-500/15 text-brand-200'
                  : (done
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200/90'
                    : 'border-slate-600/40 bg-surface-900/40 text-slate-500')
              }`}
            >
              <span className="font-semibold tabular-nums">{n}.</span>{' '}{label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function defaultRetailerTypeForPartner(typeKey) {
  if (typeKey === 'END_USER') return 'DIRECT_CUSTOMER';
  if (typeKey === 'INSTALLER') return 'PROJECT';
  return '';
}

export default function RetailerOneIdRegistrationForm({
  onRegistered,
  partnerType: controlledPartnerType = null,
  hideTypePicker = false,
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can_read } = usePermissions();
  const canViewPartnerDirectory = can_read('PARTNERS');
  const controlledType = controlledPartnerType
    ? String(controlledPartnerType).trim().toUpperCase()
    : null;
  const isTypeControlled = Boolean(controlledType);

  const { data: typesData, isError: typesError } = useQuery({
    queryKey: ['register-oneid-customer-types'],
    queryFn: fetchCustomerRegistrationTypes,
    staleTime: 300000,
    retry: 1,
  });

  const customerTypes = useMemo(() => {
    const apiList = Array.isArray(typesData?.customer_types) ? typesData.customer_types : [];
    const byKey = Object.fromEntries(apiList.map((t) => [t.key, t]));
    // Always surface every fallback type (incl. INSTALLER) even if API is stale/unrestarted
    return FALLBACK_CUSTOMER_TYPES.map((fb) => {
      const fromApi = byKey[fb.key];
      if (!fromApi) return fb;
      // Installer: prefer API OneID flags; keep CNIC step fields from fallback if API omits them
      if (fb.key === 'INSTALLER') {
        return {
          ...fb,
          ...fromApi,
          key: 'INSTALLER',
          label: fromApi.label || fb.label,
          description: fromApi.description || fb.description,
          oneid_account: fromApi.oneid_account !== false,
          grant_role: fromApi.grant_role || fb.grant_role || 'INSTALLER',
          otp_required: false,
          size_classification: false,
          business_categories: false,
          step1_fields: {
            ...fb.step1_fields,
            ...(fromApi.step1_fields || {}),
            email: 'O',
            cnic_number: 'R',
          },
          step2_fields: {
            ...fb.step2_fields,
            ...(fromApi.step2_fields || {}),
          },
        };
      }
      return {
        ...fb,
        ...fromApi,
        key: fb.key,
        // UI-only label for individual retailer; API key stays RETAILER
        label: fb.key === 'RETAILER' ? 'I Retailer' : (fromApi.label || fb.label),
        step1_fields: {
          ...fb.step1_fields,
          ...(fromApi.step1_fields || {}),
          // Email optional for all types (override stale API payloads that still say R)
          email: 'O',
        },
        step2_fields: {
          ...fb.step2_fields,
          ...(fromApi.step2_fields || {}),
          // Max 5 photos, none compulsory (even if an older API payload still says R)
          ...(fb.key === 'RETAILER' ? { shop_pictures: 'O' } : {}),
        },
      };
    });
  }, [typesData, typesError]);

  const businessCategories = useMemo(() => {
    const list = typesData?.business_categories;
    if (Array.isArray(list) && list.length > 0) return list;
    return FALLBACK_BUSINESS_CATEGORIES;
  }, [typesData]);

  const businessTypeOptions = Array.isArray(typesData?.business_types) && typesData.business_types.length
    ? typesData.business_types
    : FALLBACK_BUSINESS_TYPES;
  const retailerScaleOptions = Array.isArray(typesData?.retailer_scales) && typesData.retailer_scales.length
    ? typesData.retailer_scales
    : FALLBACK_RETAILER_SCALES;
  const productCategoryOptions = Array.isArray(typesData?.product_categories) && typesData.product_categories.length
    ? typesData.product_categories
    : FALLBACK_PRODUCT_CATEGORIES;
  const paymentTermsOptions = toPaymentTermsSelectOptions(
    Array.isArray(typesData?.payment_terms) && typesData.payment_terms.length
      ? typesData.payment_terms
      : FALLBACK_PAYMENT_TERMS,
  );
  const shopFormatOptions = Array.isArray(typesData?.shop_formats) && typesData.shop_formats.length
    ? typesData.shop_formats
    : FALLBACK_SHOP_FORMATS;
  const walletProviderOptions = Array.isArray(typesData?.wallet_providers) && typesData.wallet_providers.length
    ? typesData.wallet_providers
    : FALLBACK_WALLET_PROVIDERS;
  const onboardShopsMax = Number(typesData?.retailer_onboard_shops_max) || RETAILER_ONBOARD_SHOPS_MAX;

  const sizeClassificationConfig = typesData?.size_classification || FALLBACK_SIZE_CLASSIFICATION;
  const shopPictureMax = typesData?.shop_picture_max || SHOP_PICTURE_MAX;
  const shopPictureMaxBytes = typesData?.shop_picture_max_bytes || (5 * 1024 * 1024);
  const shopPictureMinRetailer = typesData?.shop_picture_min_retailer ?? 0;

  const [selectedType, setSelectedType] = useState(controlledType || null);
  const [formInstanceKey, setFormInstanceKey] = useState(0);
  /** 0 = OneID lookup gate (form hidden); 1+ = registration steps. All five types start at lookup. */
  const [wizardStep, setWizardStep] = useState(0);
  const draftHydratedRef = useRef(false);
  const skipNextDraftPersistRef = useRef(false);
  const [lookupDone, setLookupDone] = useState(false);
  const [lookupAutoAdvancing, setLookupAutoAdvancing] = useState(false);
  const [locationLocked, setLocationLocked] = useState(false);
  const lookupAdvanceTimerRef = useRef(null);
  const lookupAdvanceTokenRef = useRef(0);
  const [categoryTags, setCategoryTags] = useState([]);
  /** Committed Other/Custom labels (multiple allowed). */
  const [customCategoryLabels, setCustomCategoryLabels] = useState([]);
  /** Draft text before clicking Add / pressing Enter. */
  const [customCategoryDraft, setCustomCategoryDraft] = useState('');
  const [productCategories, setProductCategories] = useState([]);
  // Retailer-only; starts empty — no placeholder cards until Add Contact
  const [secondaryContacts, setSecondaryContacts] = useState([]);
  const [retailerShops, setRetailerShops] = useState(() => [createEmptyShopDraft()]);
  const [activeShopIndex, setActiveShopIndex] = useState(0);
  const [distributorWarehouses, setDistributorWarehouses] = useState(() => [createEmptyWarehouseDraft()]);
  const [activeWarehouseIndex, setActiveWarehouseIndex] = useState(0);
  const [coverageAreas, setCoverageAreas] = useState(() => [createEmptyCoverageDraft()]);
  const onboardWarehousesMax = Number(typesData?.distributor_onboard_warehouses_max)
    || DISTRIBUTOR_ONBOARD_WAREHOUSES_MAX;
  const [addShopMode, setAddShopMode] = useState(false);
  const [addShopRetailerId, setAddShopRetailerId] = useState(null);
  const [addShopRetailerLabel, setAddShopRetailerLabel] = useState('');
  const [existingShopsCount, setExistingShopsCount] = useState(0);

  const [categorySoftWarning, setCategorySoftWarning] = useState(null);
  const [categorySkipConfirmed, setCategorySkipConfirmed] = useState(false);
  const [startKyc, setStartKyc] = useState(false);
  const [taxRegistrationType, setTaxRegistrationType] = useState(TAX_REG_NOT_REGISTERED);

  const typeConfig = useMemo(
    () => customerTypes.find((t) => t.key === selectedType) || null,
    [customerTypes, selectedType],
  );

  const usesOneId = isUsesOneId(typeConfig);
  const isRetailerAttachFlow = selectedType === 'RETAILER';
  const isDistributorAttachFlow = selectedType === 'DISTRIBUTOR';
  const isCorporateAttachFlow = selectedType === 'CORPORATE';
  const isInstaller = selectedType === 'INSTALLER';
  const isInstallerAttachFlow = isInstaller;
  const isMultiSiteAttachFlow = isRetailerAttachFlow || isDistributorAttachFlow || isCorporateAttachFlow;
  const isLocalOnlyLookup = isLocalOnlyPartnerType(selectedType);
  const wizardMeta = useMemo(
    () => getRegistrationWizardSteps({
      selectedType,
      isInstaller,
      addShopMode,
    }),
    [selectedType, isInstaller, addShopMode],
  );
  const wizardTotalSteps = wizardMeta.totalSteps;
  const wizardStepLabels = wizardMeta.labels;

  const { data: schemaData } = useQuery({
    queryKey: ['register-oneid-schema', selectedType || 'RETAILER'],
    queryFn: () => fetchRegisterOneIdSchema(
      selectedType === 'DISTRIBUTOR'
        ? 'DISTRIBUTOR'
        : (selectedType === 'CORPORATE'
          ? 'RETAILER'
          : (selectedType || 'RETAILER')),
    ),
    staleTime: 300000,
    // Never fetch OneID schema for End User (local-only)
    enabled: Boolean(selectedType) && usesOneId,
  });

  const schema = { ...FALLBACK_SCHEMA, ...(schemaData || {}) };

  const { data: apiCountries, isLoading: countriesLoading } = useQuery({
    queryKey: ['geo', 'countries'],
    queryFn: fetchCountries,
    staleTime: 86_400_000,
    retry: 1,
  });

  const countryOptions = useMemo(
    () => mapApiCountriesToOptions(apiCountries) || buildIsoCountryOptions(),
    [apiCountries],
  );

  const [form, setForm] = useState({
    ...EMPTY_FORM,
    country_code: schema.default_country_code || 'PK',
    retailer_type: defaultRetailerTypeForPartner(controlledType),
  });
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupError, setLookupError] = useState(null);
  const [lookupNotice, setLookupNotice] = useState(null);
  const [clientError, setClientError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [success, setSuccess] = useState(null);
  const [successToast, setSuccessToast] = useState(null);
  /** Pre-registration primary-mobile OTP — required when email is omitted. */
  const [phoneVerifyOpen, setPhoneVerifyOpen] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(null);
  const [cnicSlotState, setCnicSlotState] = useState({
    front: { pending: false, error: null, meta: null },
    back: { pending: false, error: null, meta: null },
  });
  const cnicUploadBusy = Boolean(cnicSlotState.front?.pending || cnicSlotState.back?.pending);
  const cnicPreviewUrlRef = useRef({ front: null, back: null });
  const [cnicViewerUrl, setCnicViewerUrl] = useState(null);
  const [shopUploadBusy, setShopUploadBusy] = useState(false);
  const [mapGeoPending, setMapGeoPending] = useState(false);
  const locationMapRef = useRef(null);
  const [placeFocus, setPlaceFocus] = useState(null);

  useEffect(() => () => {
    for (const side of Object.keys(cnicPreviewUrlRef.current || {})) {
      const url = cnicPreviewUrlRef.current[side];
      if (url) URL.revokeObjectURL(url);
    }
    cnicPreviewUrlRef.current = { front: null, back: null };
  }, []);

  const selectedGeoCountryId = useMemo(() => {
    if (!Array.isArray(apiCountries) || !form.country_code) return null;
    const code = String(form.country_code).trim().toUpperCase();
    const match = apiCountries.find((c) => {
      const iso = String(c.iso_code || '').trim().toUpperCase();
      if (iso && iso === code) return true;
      // Fallback when option value was country_id (iso missing)
      return String(c.country_id ?? '') === String(form.country_code);
    });
    return match?.country_id || null;
  }, [apiCountries, form.country_code]);

  // Province → city cascade from OneID cities (same for Retailer/Corporate/End User/Installer).
  const useOneIdProvinceCityCascade = Boolean(
    typeConfig
    && !isHidden(fieldReq(typeConfig, 2, 'province'))
    && !isHidden(fieldReq(typeConfig, 2, 'city')),
  );

  // v3 key busts stale city caches from before state-field / province fallback handling.
  const { data: apiCities, isLoading: citiesLoading, isError: citiesError, isFetching: citiesFetching } = useQuery({
    queryKey: ['geo', 'cities', 'v3', selectedGeoCountryId],
    queryFn: () => fetchCities(selectedGeoCountryId),
    enabled: Boolean(selectedGeoCountryId) && (isInstaller || useOneIdProvinceCityCascade),
    staleTime: 86_400_000,
    retry: 1,
  });

  // Keep Step 2 country display name in sync with Step 1 ISO selection (default PK, etc.).
  useEffect(() => {
    if (!form.country_code || locationLocked) return;
    const selected = countryOptions.find((opt) => opt.value === form.country_code);
    if (!selected) return;
    const displayName = countryLabelToName(selected.label);
    if (!displayName) return;
    setForm((f) => (f.country === displayName ? f : { ...f, country: displayName }));
  }, [form.country_code, countryOptions, locationLocked]);

  const cityOptions = useMemo(() => {
    if (!Array.isArray(apiCities) || apiCities.length === 0) return [];
    return apiCities.map((c) => ({
      value: c.city_name,
      label: c.city_name,
    }));
  }, [apiCities]);

  const oneIdProvinceOptions = useMemo(() => {
    if (!useOneIdProvinceCityCascade) return [];
    return resolveProvinceOptions(apiCities, form.country_code);
  }, [useOneIdProvinceCityCascade, apiCities, form.country_code]);

  const selectedProvinceOption = useMemo(() => {
    if (!useOneIdProvinceCityCascade || !form.province) return null;
    return oneIdProvinceOptions.find((opt) => opt.value === form.province) || null;
  }, [useOneIdProvinceCityCascade, oneIdProvinceOptions, form.province]);

  const oneIdProvinceCityOptions = useMemo(() => {
    if (!useOneIdProvinceCityCascade || !selectedProvinceOption) return [];
    const filtered = filterCitiesByProvinceOption(apiCities, selectedProvinceOption);
    const options = filtered.map((c) => ({
      value: c.city_name,
      label: c.city_name,
    }));
    const current = String(form.city || '').trim();
    if (current && !options.some((opt) => opt.value.toLowerCase() === current.toLowerCase())) {
      options.unshift({ value: current, label: current });
    }
    return options;
  }, [useOneIdProvinceCityCascade, apiCities, selectedProvinceOption, form.city]);

  const useCitySelect = isInstaller
    && Boolean(selectedGeoCountryId)
    && (citiesLoading || cityOptions.length > 0);

  useEffect(() => {
    if (isInstaller || locationLocked) return;
    if (!typeConfig || isHidden(fieldReq(typeConfig, 2, 'location_pin'))) return;
    if (!form.province && !form.city) return;

    const applyView = (view) => {
      if (!view) return;
      setPlaceFocus({ lat: view.lat, lng: view.lng, zoom: view.zoom });
      setForm((f) => {
        const nextLat = String(view.lat);
        const nextLng = String(view.lng);
        if (f.lat === nextLat && f.lng === nextLng) return f;
        return { ...f, lat: nextLat, lng: nextLng };
      });
      clearFieldError('location_pin');
      clearFieldError('lat');
      clearFieldError('lng');
    };

    applyView(getMapViewForPlace(form.province, form.city));

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const view = await geocodePlace(form.province, form.city, controller.signal);
      applyView(view);
    }, 280);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [form.province, form.city, isInstaller, locationLocked, typeConfig]);

  const sizePreview = useMemo(() => {
    if (selectedType !== 'RETAILER') return null;
    const drafts = (() => {
      const copy = retailerShops.length ? [...retailerShops] : [createEmptyShopDraft()];
      copy[activeShopIndex] = formSliceToShopDraft(form, copy[activeShopIndex] || createEmptyShopDraft());
      return copy;
    })();
    let shopSize = null;
    drafts.forEach((shop) => {
      const n = Number(shop.shop_size_sqft);
      if (!Number.isFinite(n) || n < 0) return;
      shopSize = shopSize == null ? n : Math.max(shopSize, n);
    });
    return previewSizeClassification({
      employees: form.employees,
      shop_size_sqft: shopSize == null ? '' : shopSize,
      branches: form.branches,
      monthly_revenue_pkr: form.monthly_revenue_pkr,
      monthly_purchase_pkr: form.monthly_purchase_pkr,
      monthly_purchase_volume_pkr: form.monthly_purchase_pkr,
      inventory_value_pkr: form.inventory_value_pkr,
    }, sizeClassificationConfig);
  }, [form, selectedType, sizeClassificationConfig, retailerShops, activeShopIndex]);

  const clearLookupAdvanceTimer = useCallback(() => {
    if (lookupAdvanceTimerRef.current != null) {
      window.clearTimeout(lookupAdvanceTimerRef.current);
      lookupAdvanceTimerRef.current = null;
    }
    setLookupAutoAdvancing(false);
  }, []);

  useEffect(() => () => {
    if (lookupAdvanceTimerRef.current != null) {
      window.clearTimeout(lookupAdvanceTimerRef.current);
      lookupAdvanceTimerRef.current = null;
    }
  }, []);

  const advanceFromLookup = useCallback((seedEmail, seedPhone) => {
    setClientError(null);
    setLookupAutoAdvancing(false);
    setForm((f) => ({
      ...f,
      email: String(f.email || '').trim() || String(seedEmail || '').trim().toLowerCase(),
      phone: String(f.phone || '').trim() || String(seedPhone || '').trim(),
    }));
    setWizardStep(1);
    setSubmitAttempted(false);
    setFieldErrors({});
  }, []);

  const scheduleAdvanceFromLookup = useCallback((seedEmail, seedPhone) => {
    clearLookupAdvanceTimer();
    const token = lookupAdvanceTokenRef.current + 1;
    lookupAdvanceTokenRef.current = token;
    setLookupAutoAdvancing(true);
    lookupAdvanceTimerRef.current = window.setTimeout(() => {
      lookupAdvanceTimerRef.current = null;
      if (lookupAdvanceTokenRef.current !== token) return;
      advanceFromLookup(seedEmail, seedPhone);
    }, LOOKUP_AUTO_ADVANCE_MS);
  }, [advanceFromLookup, clearLookupAdvanceTimer]);

  const showToast = useCallback(({ title, message, variant = 'success', durationMs } = {}) => {
    if (!message) return;
    setSuccessToast({
      title: title || (variant === 'error' ? 'Error' : 'Success'),
      message: String(message),
      variant,
      durationMs: durationMs || (variant === 'error' ? 5500 : 4500),
    });
  }, []);

  const showErrorToast = useCallback((message, title = 'Check required fields') => {
    if (!message) return;
    setClientError(null);
    showToast({ title, message, variant: 'error' });
  }, [showToast]);

  const lookupMut = useMutation({
    mutationFn: ({ email, phone, country_code, partner_type }) => lookupPartnerBeforeRegister({
      email,
      phone,
      country_code,
      partner_type: partner_type || selectedType || 'RETAILER',
    }),
    onSuccess: (data) => {
      clearLookupAdvanceTimer();
      setLookupResult(data);
      setLookupError(null);
      setLookupDone(true);
      setClientError(null);

      const localOnly = data?.lookup_mode === 'local_only'
        || isLocalOnlyPartnerType(data?.requested_partner_type || selectedType);
      const scenario = classifyLookupOutcome(data);
      const seedEmail = lookupEmail.trim().toLowerCase();
      const seedPhone = lookupPhone.trim();

      // Scenario D — same type already registered in this org: conflict screen, no advance.
      if (scenario === 'D') {
        setLookupNotice(null);
        setLocationLocked(false);
        setSuccessToast(null);
        return;
      }

      // Local-only: never OneID autofill. Scenario A keeps fields empty.
      // Scenario C may reuse other-type local org profile fields only.
      const fillMatch = (scenario === 'A' || (localOnly && scenario !== 'C'))
        ? null
        : pickLookupAutofillMatch(data);
      if (fillMatch) {
        applyLookupMatch(setForm, fillMatch);
        if (fillMatch.email) setLookupEmail(fillMatch.email);
        if (fillMatch.phone) setLookupPhone(normalizePhoneForForm(fillMatch.phone));
        setLocationLocked(shouldLockLocation(fillMatch));
      } else {
        setLocationLocked(false);
      }

      const toastMessage = lookupToastForScenario(scenario, { localOnly });

      setLookupNotice(null);
      showToast({
        title: localOnly ? 'Local Database Lookup' : 'OneID Lookup',
        message: toastMessage,
        durationMs: 4500,
      });
      scheduleAdvanceFromLookup(
        fillMatch?.email || seedEmail,
        normalizePhoneForForm(fillMatch?.phone) || seedPhone,
      );
    },
    onError: (err) => {
      clearLookupAdvanceTimer();
      setLookupDone(false);
      setLookupNotice(null);
      setLookupError(null);
      showErrorToast(getSubmitErrorMessage(err), 'Lookup failed');
    },
  });

  const addShopMut = useMutation({
    mutationFn: ({ retailerId, shop }) => addRetailerShop(retailerId, shop),
    onSuccess: (data) => {
      clearRegistrationDraft(selectedType);
      setSuccess({
        add_shop: true,
        retailer: data?.retailer,
        shop: data?.shop,
        shops_count: data?.shops_count,
      });
      showToast({
        title: 'Shop added',
        message: `Shop saved. This retailer now has ${data?.shops_count || 'another'} shop(s).`,
      });
    },
    onError: (err) => {
      showErrorToast(getSubmitErrorMessage(err), 'Could not add shop');
    },
  });

  function handleContinueAfterLookup() {
    if (lookupResult?.has_same_type_conflict === true) return;
    if (!lookupDone || lookupMut.isPending) return;
    clearLookupAdvanceTimer();
    advanceFromLookup(lookupEmail, lookupPhone);
  }

  function handleLookupSearch() {
    if (lookupMut.isPending || lookupAutoAdvancing) return;
    const email = lookupEmail.trim() || form.email.trim();
    const phone = lookupPhone.trim() || form.phone.trim();
    if (!email && !phone) {
      showErrorToast(
        isLocalOnlyLookup
          ? 'Enter an email or phone number to search the local partner database.'
          : 'Enter an email or phone number to search OneID.',
        'Lookup required',
      );
      setLookupNotice(null);
      setLookupDone(false);
      return;
    }
    // New search must not keep previous OneID / local autofill mixed in.
    clearWizardProgressForLookup({ keepLookupInputs: true, goToLookupStep: true });
    setLookupEmail(email);
    setLookupPhone(phone);
    lookupMut.mutate({
      email,
      phone,
      country_code: schema?.default_country_code || 'PK',
      partner_type: selectedType || 'RETAILER',
    });
  }

  function handleLookupKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleLookupSearch();
    }
  }

  const registerMut = useMutation({
    mutationFn: registerPartnerViaOneId,
    onSuccess: (data) => {
      setClientError(null);
      clearRegistrationDraft(selectedType);
      setSuccess(data);
      const typeKey = String(selectedType || data?.partner?.customer_type || data?.retailer?.customer_type || 'PARTNER').toUpperCase();
      const typeLabels = {
        RETAILER: 'I Retailer',
        DISTRIBUTOR: 'Distributor',
        CORPORATE: 'Corporate partner',
        END_USER: 'End user',
        INSTALLER: 'Installer',
      };
      const label = typeLabels[typeKey] || typeConfig?.label || 'Partner';
      const customer = data?.retailer || data?.partner || data?.customer || {};
      const activation = data?.activation || {};
      const registeredEmail = String(customer.email || form.email || '').trim().toLowerCase();
      const emailOmitted = customer.extra_fields?.email_omitted === true
        || activation.email_omitted === true
        || !String(form.email || '').trim()
        || registeredEmail.endsWith('@noreply.local');
      const credentialsSent = activation.credentials_email_sent === true;
      const toastMessage = emailOmitted
        ? 'Partner registered successfully. No email address was provided, so no welcome email was sent. The account was created using the provided phone number.'
        : credentialsSent
          ? 'Partner registered successfully. OneID has been requested to send the welcome email to the provided email address.'
          : `${label} was registered successfully.`;
      showToast({
        title: 'Registration successful',
        message: toastMessage,
      });
      // Bring the success panel into view (form can be long).
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      onRegistered?.(data);
    },
    onError: (error) => {
      const code = error?.response?.data?.ERROR_CODE;
      const desc = String(error?.response?.data?.ERROR_DESCRIPTION || '');
      if (code === 'VTAPP-PP-PR020' || /otp|verification token/i.test(desc)) {
        setWizardStep(1);
      }
      showErrorToast(getSubmitErrorMessage(error), 'Registration failed');
    },
  });

  const clearFieldError = (key) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const showFieldError = (name) => (
    (touched[name] || submitAttempted) ? fieldErrors[name] : undefined
  );

  const clearPhoneVerification = () => {
    setPhoneVerified(null);
    setPhoneVerifyOpen(false);
  };

  const onInput = (e) => {
    const { name, value } = e.target;
    setClientError(null);
    clearFieldError(name);
    if (name === 'phone' || name === 'email') {
      if (name === 'phone') clearPhoneVerification();
    }
    if (name === 'province' && !locationLocked) {
      clearFieldError('city');
      setForm((f) => ({
        ...f,
        province: value,
        city: '',
      }));
      return;
    }
    if (name === 'business_province') {
      clearFieldError('business_city');
      setForm((f) => ({
        ...f,
        business_province: value,
        business_city: '',
      }));
      return;
    }
    setForm((f) => ({ ...f, [name]: value }));
  };

  function handleLocationPinChange({ lat, lng }) {
    setClientError(null);
    clearFieldError('location_pin');
    clearFieldError('lat');
    clearFieldError('lng');
    setForm((f) => ({
      ...f,
      lat: lat == null ? '' : String(lat),
      lng: lng == null ? '' : String(lng),
    }));
  }

  function handleMapAddressResolved(address) {
    if (!address) return;
    clearFieldError('address');
    setForm((f) => ({ ...f, address }));
  }

  function handleShopPictureChange(index, fileUrl) {
    setClientError(null);
    clearFieldError('shop_pictures');
    setForm((f) => {
      const next = { ...f, [`shop_picture_${index}`]: fileUrl || '' };
      if (index === 1 && fileUrl) next.shop_front_url = fileUrl;
      return next;
    });
  }

  async function handleSimpleDocUpload(fieldName, e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setShopUploadBusy(true);
      const result = await uploadDocumentFile(file);
      const fileUrl = result?.file_url;
      if (!fileUrl) throw new Error('Upload succeeded but no file URL was returned.');
      clearFieldError(fieldName);
      setForm((f) => ({ ...f, [fieldName]: fileUrl }));
    } catch (err) {
      showErrorToast(err?.response?.data?.ERROR_DESCRIPTION || err?.message || 'Upload failed.', 'Upload failed');
    } finally {
      setShopUploadBusy(false);
    }
  }

  function toggleProductCategory(key) {
    setProductCategories((prev) => (
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    ));
  }

  const onCountryCodeChange = (e) => {
    const code = e.target.value;
    const selected = countryOptions.find((opt) => opt.value === code);
    setClientError(null);
    clearFieldError('country_code');
    clearPhoneVerification();
    if (!locationLocked) {
      clearFieldError('province');
      clearFieldError('city');
    }
    setForm((f) => ({
      ...f,
      country_code: code,
      country: selected ? countryLabelToName(selected.label) : f.country,
      ...(locationLocked ? {} : { province: '', city: '' }),
    }));
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    if (!name) return;
    setTouched((prev) => ({ ...prev, [name]: true }));
  };

  const handleSelectBlur = (name) => () => {
    setTouched((prev) => ({ ...prev, [name]: true }));
  };

  function formHasData() {
    const keys = Object.keys(EMPTY_FORM);
    return keys.some((key) => {
      if (key === 'country_code' || key === 'retailer_type') return false;
      return String(form[key] || '').trim() !== '';
    })
      || categoryTags.length > 0
      || customCategoryLabels.length > 0
      || secondaryContacts.length > 0
      || lookupEmail.trim()
      || lookupPhone.trim();
  }

  function defaultRetailerTypeFor(typeKey = selectedType) {
    if (typeKey === 'END_USER') return 'DIRECT_CUSTOMER';
    if (typeKey === 'INSTALLER') return 'PROJECT';
    return '';
  }

  /**
   * Forget wizard progress so a new lookup cannot mix with a previous OneID/local fill.
   * Keeps partner type. Optionally keeps the email/phone the user typed in the lookup inputs.
   */
  function clearWizardProgressForLookup({
    keepLookupInputs = false,
    goToLookupStep = true,
  } = {}) {
    clearLookupAdvanceTimer();
    lookupAdvanceTokenRef.current += 1;
    const keptEmail = keepLookupInputs ? String(lookupEmail || '').trim() : '';
    const keptPhone = keepLookupInputs ? String(lookupPhone || '').trim() : '';
    setFormInstanceKey((k) => k + 1);
    setForm({
      ...EMPTY_FORM,
      country_code: schema?.default_country_code || 'PK',
      retailer_type: defaultRetailerTypeFor(selectedType),
    });
    setLookupEmail(keptEmail);
    setLookupPhone(keptPhone);
    setLookupResult(null);
    setLookupError(null);
    setLookupNotice(null);
    setLookupDone(false);
    setLookupAutoAdvancing(false);
    setClientError(null);
    clearPhoneVerification();
    setFieldErrors({});
    setTouched({});
    setSubmitAttempted(false);
    setLocationLocked(false);
    setCategoryTags([]);
    setCustomCategoryLabels([]);
    setCustomCategoryDraft('');
    setProductCategories([]);
    setSecondaryContacts([]);
    setRetailerShops([createEmptyShopDraft()]);
    setActiveShopIndex(0);
    setDistributorWarehouses([createEmptyWarehouseDraft()]);
    setActiveWarehouseIndex(0);
    setCoverageAreas([createEmptyCoverageDraft()]);
    setAddShopMode(false);
    setAddShopRetailerId(null);
    setAddShopRetailerLabel('');
    setExistingShopsCount(0);
    setCategorySoftWarning(null);
    setCategorySkipConfirmed(false);
    setStartKyc(false);
    setTaxRegistrationType(TAX_REG_NOT_REGISTERED);
    if (goToLookupStep) setWizardStep(0);
    skipNextDraftPersistRef.current = true;
    clearRegistrationDraft(selectedType);
    for (const side of Object.keys(cnicPreviewUrlRef.current || {})) {
      const url = cnicPreviewUrlRef.current[side];
      if (url) URL.revokeObjectURL(url);
    }
    cnicPreviewUrlRef.current = { front: null, back: null };
    setCnicSlotState({
      front: { pending: false, error: null, meta: null },
      back: { pending: false, error: null, meta: null },
    });
    setCnicViewerUrl(null);
    setShopUploadBusy(false);
    setPlaceFocus(null);
  }

  function resetFormState() {
    clearLookupAdvanceTimer();
    lookupAdvanceTokenRef.current += 1;
    setFormInstanceKey((k) => k + 1);
    setForm({ ...EMPTY_FORM, country_code: 'PK', retailer_type: '' });
    setLookupEmail('');
    setLookupPhone('');
    setLookupResult(null);
    setLookupError(null);
    setLookupNotice(null);
    setLookupDone(false);
    setLookupAutoAdvancing(false);
    setSuccess(null);
    setSuccessToast(null);
    setClientError(null);
    clearPhoneVerification();
    setFieldErrors({});
    setTouched({});
    setSubmitAttempted(false);
    setLocationLocked(false);
    setCategoryTags([]);
    setCustomCategoryLabels([]);
    setCustomCategoryDraft('');
    setProductCategories([]);
    setSecondaryContacts([]);
    setRetailerShops([createEmptyShopDraft()]);
    setActiveShopIndex(0);
    setDistributorWarehouses([createEmptyWarehouseDraft()]);
    setActiveWarehouseIndex(0);
    setCoverageAreas([createEmptyCoverageDraft()]);
    setAddShopMode(false);
    setAddShopRetailerId(null);
    setAddShopRetailerLabel('');
    setExistingShopsCount(0);
    setCategorySoftWarning(null);
    setCategorySkipConfirmed(false);
    setStartKyc(false);
    setTaxRegistrationType(TAX_REG_NOT_REGISTERED);
    setWizardStep(0);
    draftHydratedRef.current = false;
    clearRegistrationDraft(selectedType);
    for (const side of Object.keys(cnicPreviewUrlRef.current || {})) {
      const url = cnicPreviewUrlRef.current[side];
      if (url) URL.revokeObjectURL(url);
    }
    cnicPreviewUrlRef.current = { front: null, back: null };
    setCnicSlotState({
      front: { pending: false, error: null, meta: null },
      back: { pending: false, error: null, meta: null },
    });
    setCnicViewerUrl(null);
    setShopUploadBusy(false);
    setPlaceFocus(null);
    registerMut.reset();
    lookupMut.reset();
    addShopMut.reset();
  }

  function handleTaxRegistrationTypeChange(nextType) {
    const next = String(nextType || TAX_REG_NOT_REGISTERED).toUpperCase();
    const allowed = new Set([TAX_REG_NTN, TAX_REG_FTN, TAX_REG_NOT_REGISTERED]);
    const safe = allowed.has(next) ? next : TAX_REG_NOT_REGISTERED;
    setTaxRegistrationType(safe);
    clearFieldError('tax_registration_type');
    clearFieldError('ntn_number');
    clearFieldError('ftn_number');
    // Never carry an NTN value into FTN (or vice versa) when switching
    setForm((f) => ({
      ...f,
      ntn_number: safe === TAX_REG_NTN ? f.ntn_number : '',
      ftn_number: safe === TAX_REG_FTN ? f.ftn_number : '',
    }));
  }

  function handleSelectType(typeKey) {
    if (selectedType === typeKey) return;
    if (selectedType && formHasData()) {
      const ok = window.confirm('Changing partner type will reset the form');
      if (!ok) return;
    }
    clearLookupAdvanceTimer();
    lookupAdvanceTokenRef.current += 1;
    setSelectedType(typeKey);
    setTaxRegistrationType(TAX_REG_NOT_REGISTERED);
    setFormInstanceKey((k) => k + 1);
    setForm({
      ...EMPTY_FORM,
      country_code: schema.default_country_code || 'PK',
      retailer_type: typeKey === 'END_USER'
        ? 'DIRECT_CUSTOMER'
        : typeKey === 'INSTALLER'
          ? 'PROJECT'
          : '',
    });
    setLookupEmail('');
    setLookupPhone('');
    setLookupResult(null);
    setLookupError(null);
    setLookupNotice(null);
    setSuccess(null);
    setSuccessToast(null);
    setClientError(null);
    clearPhoneVerification();
    setFieldErrors({});
    setTouched({});
    setSubmitAttempted(false);
    setLocationLocked(false);
    setCategoryTags([]);
    setCustomCategoryLabels([]);
    setCustomCategoryDraft('');
    setProductCategories([]);
    setSecondaryContacts([]);
    setRetailerShops([createEmptyShopDraft()]);
    setActiveShopIndex(0);
    setDistributorWarehouses([createEmptyWarehouseDraft()]);
    setActiveWarehouseIndex(0);
    setCoverageAreas([createEmptyCoverageDraft()]);
    setAddShopMode(false);
    setAddShopRetailerId(null);
    setAddShopRetailerLabel('');
    setExistingShopsCount(0);
    setCategorySoftWarning(null);
    setCategorySkipConfirmed(false);
    setStartKyc(false);
    setCnicSlotState({
      front: { pending: false, error: null, meta: null },
      back: { pending: false, error: null, meta: null },
    });
    setCnicViewerUrl(null);
    setShopUploadBusy(false);
    setPlaceFocus(null);
    setLookupDone(false);
    setLookupAutoAdvancing(false);
    setWizardStep(0);
    registerMut.reset();
    lookupMut.reset();
  }

  // Restore in-progress registration after refresh — only from step 2+ (after OneID).
  useEffect(() => {
    if (!selectedType) return;
    const draft = readRegistrationDraft(selectedType);
    draftHydratedRef.current = true;
    if (!draft) return;
    const draftStep = Number(draft.wizardStep);
    // Lookup / OneID-only drafts must not survive refresh or pollute a new lookup.
    if (!Number.isFinite(draftStep) || draftStep < 2) {
      clearRegistrationDraft(selectedType);
      return;
    }
    skipNextDraftPersistRef.current = true;
    if (draft.form && typeof draft.form === 'object') {
      setForm((prev) => ({ ...prev, ...draft.form }));
    }
    setWizardStep(draftStep);
    if (Array.isArray(draft.retailerShops) && draft.retailerShops.length > 0) {
      setRetailerShops(draft.retailerShops);
    }
    if (typeof draft.activeShopIndex === 'number') {
      setActiveShopIndex(draft.activeShopIndex);
    }
    if (Array.isArray(draft.distributorWarehouses) && draft.distributorWarehouses.length > 0) {
      setDistributorWarehouses(draft.distributorWarehouses);
    }
    if (typeof draft.activeWarehouseIndex === 'number') {
      setActiveWarehouseIndex(draft.activeWarehouseIndex);
    }
    if (Array.isArray(draft.coverageAreas) && draft.coverageAreas.length > 0) {
      setCoverageAreas(draft.coverageAreas);
    }
    if (Array.isArray(draft.secondaryContacts)) {
      setSecondaryContacts(draft.secondaryContacts);
    }
    if (Array.isArray(draft.categoryTags)) setCategoryTags(draft.categoryTags);
    if (Array.isArray(draft.productCategories)) setProductCategories(draft.productCategories);
    if (draft.taxRegistrationType) setTaxRegistrationType(draft.taxRegistrationType);
    if (typeof draft.lookupEmail === 'string') setLookupEmail(draft.lookupEmail);
    if (typeof draft.lookupPhone === 'string') setLookupPhone(draft.lookupPhone);
    if (draft.lookupResult) setLookupResult(draft.lookupResult);
    if (draft.lookupDone === true) setLookupDone(true);
    if (draft.locationLocked === true) setLocationLocked(true);
    if (draft.addShopMode === true) {
      setAddShopMode(true);
      if (draft.addShopRetailerId) setAddShopRetailerId(String(draft.addShopRetailerId));
      if (draft.addShopRetailerLabel) setAddShopRetailerLabel(String(draft.addShopRetailerLabel));
      if (draft.existingShopsCount != null) setExistingShopsCount(Number(draft.existingShopsCount) || 0);
    }
    if (Array.isArray(draft.customCategoryLabels) && draft.customCategoryLabels.length > 0) {
      const labels = draft.customCategoryLabels.map((s) => String(s || '').trim()).filter(Boolean);
      setCustomCategoryLabels(labels);
      setForm((prev) => ({ ...prev, custom_category_label: labels[0] || '' }));
    } else if (draft.customCategoryLabel != null && String(draft.customCategoryLabel).trim()) {
      const single = String(draft.customCategoryLabel).trim();
      setCustomCategoryLabels([single]);
      setForm((prev) => ({ ...prev, custom_category_label: single }));
    }
    if (draft.startKyc === true) setStartKyc(true);
  }, [selectedType]);

  // Persist draft only from step 2+ (after OneID) so refresh keeps business progress.
  useEffect(() => {
    if (!selectedType || !draftHydratedRef.current) return;
    if (skipNextDraftPersistRef.current) {
      skipNextDraftPersistRef.current = false;
      return;
    }
    if (success) return;
    if (wizardStep < 2) {
      clearRegistrationDraft(selectedType);
      return;
    }
    writeRegistrationDraft(selectedType, {
      wizardStep,
      form,
      lookupEmail,
      lookupPhone,
      lookupResult,
      lookupDone,
      locationLocked,
      retailerShops,
      activeShopIndex,
      distributorWarehouses,
      activeWarehouseIndex,
      coverageAreas,
      secondaryContacts,
      categoryTags,
      productCategories,
      taxRegistrationType,
      addShopMode,
      addShopRetailerId,
      addShopRetailerLabel,
      existingShopsCount,
      startKyc,
      customCategoryLabels,
      customCategoryLabel: customCategoryLabels[0] || form.custom_category_label || '',
    });
  }, [
    selectedType,
    wizardStep,
    form,
    lookupEmail,
    lookupPhone,
    lookupResult,
    lookupDone,
    locationLocked,
    retailerShops,
    activeShopIndex,
    distributorWarehouses,
    activeWarehouseIndex,
    coverageAreas,
    secondaryContacts,
    categoryTags,
    customCategoryLabels,
    productCategories,
    taxRegistrationType,
    addShopMode,
    addShopRetailerId,
    addShopRetailerLabel,
    existingShopsCount,
    startKyc,
    success,
  ]);

  // Controlled type from Partners → Onboard tabs (URL owned by parent; do not strip)
  useEffect(() => {
    if (!isTypeControlled || !controlledType) return;
    if (selectedType === controlledType) return;
    const valid = customerTypes.some((t) => t.key === controlledType);
    if (!valid && customerTypes.length > 0) return;
    setSelectedType(controlledType);
  }, [isTypeControlled, controlledType, selectedType, customerTypes]);

  // Legacy deep-link when form is used without controlled type (standalone)
  useEffect(() => {
    if (isTypeControlled) return;
    const raw = String(searchParams.get('type') || searchParams.get('customer_type') || '')
      .trim()
      .toUpperCase();
    if (!raw) return;
    const valid = customerTypes.some((t) => t.key === raw);
    if (!valid) return;
    if (selectedType === raw) return;
    handleSelectType(raw);
    // Remove type from URL after applying so "Change type" is not forced back
    const next = new URLSearchParams(searchParams);
    next.delete('type');
    next.delete('customer_type');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- apply once when type param is present
  }, [customerTypes, searchParams, isTypeControlled]);

  function buildStep1Errors() {
    const errors = {};
    if (!typeConfig) return errors;

    const minName = schema.fullname_min_length || 3;
    const maxName = schema.fullname_max_length || 49;

    const fullnameReq = validateRequired(form.fullname, 'Full name');
    if (fullnameReq) {
      errors.fullname = fullnameReq;
    } else {
      const len = form.fullname.trim().length;
      if (len < minName || len > maxName) {
        errors.fullname = `Full name must be between ${minName} and ${maxName} characters.`;
      }
    }

    // Phone required for all types; email optional (format-checked only when provided).
    const phoneErr = validatePhone(form.phone, 'Mobile number');
    if (phoneErr) errors.phone = phoneErr;
    if (String(form.email || '').trim()) {
      const emailErr = validateEmail(form.email, 'Email address');
      if (emailErr) errors.email = emailErr;
    }

    // Retailer / Distributor / Corporate: business / tax live on step 2 (after OneID person details).
    if (!isRetailerAttachFlow && !isDistributorAttachFlow && !isCorporateAttachFlow) {
      const profileFields = [
        ['gst_number', 'GST Number'],
        ['company_name', 'Company Name'],
      ];
      for (const [key, label] of profileFields) {
        const req = fieldReq(typeConfig, 1, key);
        if (isHidden(req)) continue;
        if (isRequired(req)) {
          const err = validateRequired(form[key], label);
          if (err) errors[key] = err;
        }
      }

      // Tax registration type drives NTN/FTN (config "R" for NTN is overridden by UI selection)
      if (showsTaxRegistrationSection(typeConfig)) {
        if (taxRegistrationType === TAX_REG_NTN) {
          const err = validateRequired(form.ntn_number, 'NTN Number');
          if (err) errors.ntn_number = err;
        } else if (taxRegistrationType === TAX_REG_FTN) {
          const err = validateRequired(form.ftn_number, 'FTN Number');
          if (err) errors.ftn_number = err;
        }
        // NOT_REGISTERED — do not require NTN/FTN
      } else {
        for (const [key, label] of [['ntn_number', 'NTN Number'], ['ftn_number', 'FTN Number']]) {
          const req = fieldReq(typeConfig, 1, key);
          if (isHidden(req)) continue;
          if (isRequired(req)) {
            const err = validateRequired(form[key], label);
            if (err) errors[key] = err;
          }
        }
      }

    }

    // Installer CNIC lives on its own wizard step (step 2).
    if (!isInstallerAttachFlow) {
      const cnicReq = fieldReq(typeConfig, 1, 'cnic_number');
      if (!isHidden(cnicReq)) {
        const cnicErr = validateCnicNumber(form.cnic_number, {
          required: isRequired(cnicReq),
          label: 'CNIC number',
        });
        if (cnicErr) errors.cnic_number = cnicErr;
      }

      const cnicPicReq = fieldReq(typeConfig, 1, 'cnic_picture_url');
      if (!isHidden(cnicPicReq) && isRequired(cnicPicReq)) {
        const scans = [form.cnic_scan_front, form.cnic_scan_back, form.cnic_picture_url]
          .map((u) => String(u || '').trim())
          .filter(Boolean);
        if (scans.length === 0) {
          errors.cnic_scan_front = 'Upload at least CNIC Front (Back is optional).';
        }
      }
    }

    if (usesOneId) {
      // Zod validates OneID person fields (fullname/email/phone/country/dob/gender).
      Object.assign(errors, validateRetailerPersonWithZod(form));
      // Channel Type (retailer_type) is optional — backend defaults to INDEPENDENT
    }

    // Secondary contacts validate with shop on step 2 for retailer attach flow.
    if (selectedType === 'RETAILER' && !isRetailerAttachFlow) {
      secondaryContacts.forEach((contact, index) => {
        const nameErr = validateRequired(contact?.fullname, 'Full name');
        if (nameErr) {
          errors[secondaryContactFieldKey(index, 'fullname')] = nameErr;
        }
        if (String(contact?.email || '').trim()) {
          const emailErr = validateEmail(contact.email, 'Email');
          if (emailErr) {
            errors[secondaryContactFieldKey(index, 'email')] = emailErr;
          }
        }
      });
    }

    return errors;
  }

  function buildStep2Errors() {
    const errors = {};
    if (!typeConfig) return errors;

    const skipFlatLocationForMultiSite = isMultiSiteAttachFlow;
    const locationFields = [
      ['country', 'Country (display name)'],
      ['province', 'Province'],
      ['city', 'City'],
      ['address', isInstaller ? 'Address' : 'Live Address'],
    ];

    for (const [key, label] of locationFields) {
      if (skipFlatLocationForMultiSite) continue;
      const reqVal = fieldReq(typeConfig, 2, key);
      if (isHidden(reqVal)) continue;
      if (isRequired(reqVal) && !locationLocked) {
        const err = validateRequired(form[key], label);
        if (err) errors[key] = err;
      }
    }

    // location_pin: required for Retailer/Corporate unless the existing profile is locked
    const pinReq = fieldReq(typeConfig, 2, 'location_pin');
    if (!skipFlatLocationForMultiSite && !isHidden(pinReq) && isRequired(pinReq) && !locationLocked) {
      const latRaw = String(form.lat ?? '').trim();
      const lngRaw = String(form.lng ?? '').trim();
      const lat = Number(latRaw);
      const lng = Number(lngRaw);
      if (!latRaw || !lngRaw || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        errors.location_pin = 'Drop a pin on the map or use current location.';
      } else if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        errors.location_pin = 'Enter a valid latitude (-90 to 90) and longitude (-180 to 180).';
      }
    }

    const shopPicReq = fieldReq(typeConfig, 2, 'shop_pictures');
    if (!skipFlatLocationForMultiSite && !isHidden(shopPicReq) && isRequired(shopPicReq)) {
      const pics = collectShopPictures();
      const minRequired = selectedType === 'RETAILER'
        ? Number(shopPictureMinRetailer) || 0
        : 1;
      if (minRequired > 0 && pics.length < minRequired) {
        errors.shop_pictures = minRequired === 1
          ? 'Upload at least 1 shop / office picture.'
          : `Upload at least ${minRequired} shop / office pictures.`;
      }
    }

    // Retailer multi-shop / Corporate multi-office: validate every site on this step.
    if (isRetailerAttachFlow || isCorporateAttachFlow) {
      const drafts = (() => {
        const copy = retailerShops.length ? [...retailerShops] : [createEmptyShopDraft()];
        copy[activeShopIndex] = formSliceToShopDraft(form, copy[activeShopIndex] || createEmptyShopDraft());
        return copy;
      })();
      const minPics = isCorporateAttachFlow ? 0 : (Number(shopPictureMinRetailer) || 0);
      const siteLabel = isCorporateAttachFlow ? 'Office' : 'Shop';
      drafts.forEach((shop, index) => {
        const shopErrors = validateShopDraft(shop, {
          minPictures: minPics,
          asOffice: isCorporateAttachFlow,
        });
        Object.entries(shopErrors).forEach(([key, message]) => {
          if (index === activeShopIndex) errors[key] = message;
          else if (!errors[`shop_${index}_${key}`]) {
            errors[`shop_${index}_${key}`] = `${siteLabel} ${index + 1}: ${message}`;
          }
        });
      });

      if (!addShopMode) {
        const profileFields = [
          ['gst_number', 'GST Number'],
          ['company_name', 'Company Name'],
        ];
        for (const [key, label] of profileFields) {
          const req = fieldReq(typeConfig, 1, key);
          if (isHidden(req)) continue;
          if (isRequired(req)) {
            const err = validateRequired(form[key], label);
            if (err) errors[key] = err;
          }
        }

        if (showsTaxRegistrationSection(typeConfig)) {
          if (taxRegistrationType === TAX_REG_NTN) {
            const err = validateRequired(form.ntn_number, 'NTN Number');
            if (err) errors.ntn_number = err;
          } else if (taxRegistrationType === TAX_REG_FTN) {
            const err = validateRequired(form.ftn_number, 'FTN Number');
            if (err) errors.ftn_number = err;
          }
        } else {
          for (const [key, label] of [['ntn_number', 'NTN Number'], ['ftn_number', 'FTN Number']]) {
            const req = fieldReq(typeConfig, 1, key);
            if (isHidden(req)) continue;
            if (isRequired(req)) {
              const err = validateRequired(form[key], label);
              if (err) errors[key] = err;
            }
          }
        }

        secondaryContacts.forEach((contact, index) => {
          const nameErr = validateRequired(contact?.fullname, 'Full name');
          if (nameErr) {
            errors[secondaryContactFieldKey(index, 'fullname')] = nameErr;
          }
          if (String(contact?.email || '').trim()) {
            const emailErr = validateEmail(contact.email, 'Email');
            if (emailErr) {
              errors[secondaryContactFieldKey(index, 'email')] = emailErr;
            }
          }
        });
      }
    }

    return errors;
  }

  const oneIdProfileLocked = Boolean(usesOneId && lookupResult?.has_oneid_account === true);
  const emailProvided = Boolean(String(form.email || '').trim());
  const phoneVerificationRequired = !emailProvided && !oneIdProfileLocked;
  const currentPhoneKey = `${String(form.phone || '').trim()}|${String(form.country_code || 'PK').trim().toUpperCase()}`;
  const isPhoneVerifiedForCurrent = Boolean(
    phoneVerified?.verification_token
    && phoneVerified.phone_key === currentPhoneKey
  );

  function showPhoneVerificationRequiredToast() {
    showErrorToast(
      'Phone verification is required when email is not provided. Verify the mobile number to continue.',
      'Phone verification required',
    );
  }

  function commitActiveShopFromForm(nextForm = form, index = activeShopIndex) {
    setRetailerShops((prev) => {
      const copy = prev.length ? [...prev] : [createEmptyShopDraft()];
      const safeIndex = Math.min(Math.max(index, 0), copy.length - 1);
      copy[safeIndex] = formSliceToShopDraft(nextForm, copy[safeIndex]);
      return copy;
    });
  }

  function selectRetailerShop(index) {
    if (!isRetailerAttachFlow && !isCorporateAttachFlow) return;
    if (index === activeShopIndex) return;
    setRetailerShops((prev) => {
      const committed = prev.length ? [...prev] : [createEmptyShopDraft()];
      const safeActive = Math.min(Math.max(activeShopIndex, 0), committed.length - 1);
      committed[safeActive] = formSliceToShopDraft(form, committed[safeActive]);
      const nextIndex = Math.min(Math.max(index, 0), committed.length - 1);
      const shop = committed[nextIndex];
      if (shop) setForm((f) => applyShopDraftToForm(f, shop));
      return committed;
    });
    setActiveShopIndex(index);
    setClientError(null);
    setSubmitAttempted(false);
    setFieldErrors({});
  }

  function addRetailerShopDraft() {
    if (!isRetailerAttachFlow && !isCorporateAttachFlow) return;
    if (addShopMode) return; // add-shop mode edits one new shop only
    commitActiveShopFromForm();
    setRetailerShops((prev) => {
      if (prev.length >= onboardShopsMax) return prev;
      const next = [...prev, createEmptyShopDraft({
        country_code: form.country_code || 'PK',
        country: form.country || '',
      })];
      const newIndex = next.length - 1;
      setActiveShopIndex(newIndex);
      setForm((f) => applyShopDraftToForm(f, next[newIndex]));
      return next;
    });
    setClientError(null);
  }

  function removeRetailerShopDraft(index) {
    if ((!isRetailerAttachFlow && !isCorporateAttachFlow) || addShopMode) return;
    setRetailerShops((prev) => {
      if (prev.length <= 1) return prev;
      const committed = [...prev];
      committed[activeShopIndex] = formSliceToShopDraft(form, committed[activeShopIndex]);
      const next = committed.filter((_, i) => i !== index);
      const nextActive = Math.min(activeShopIndex === index ? index : (activeShopIndex > index ? activeShopIndex - 1 : activeShopIndex), next.length - 1);
      setActiveShopIndex(nextActive);
      setForm((f) => applyShopDraftToForm(f, next[nextActive]));
      return next;
    });
  }

  function beginAddShopToExistingRetailer() {
    if (selectedType !== 'RETAILER') return;
    const partner = sameTypeConflictPartner;
    const retailerId = partner?.partner_id || partner?._id;
    if (!retailerId) {
      showErrorToast('Cannot add a shop — existing retailer id is missing.', 'Missing retailer');
      return;
    }
    clearLookupAdvanceTimer();
    lookupAdvanceTokenRef.current += 1;
    setLookupAutoAdvancing(false);
    setAddShopMode(true);
    setAddShopRetailerId(String(retailerId));
    setAddShopRetailerLabel(
      partner?.fullname || partner?.company_name || partner?.autofill?.fullname || 'Existing retailer',
    );
    setExistingShopsCount(Number(partner?.shops_count) || 1);
    setLocationLocked(false);
    const draft = createEmptyShopDraft({
      country_code: form.country_code || partner?.autofill?.country_code || 'PK',
      country: partner?.autofill?.country || form.country || '',
    });
    setRetailerShops([draft]);
    setActiveShopIndex(0);
    setForm((f) => applyShopDraftToForm({
      ...f,
      fullname: partner?.fullname || partner?.autofill?.fullname || f.fullname,
      email: partner?.email || partner?.autofill?.email || f.email,
      phone: partner?.phone || partner?.autofill?.phone || f.phone,
      company_name: partner?.company_name || partner?.autofill?.company_name || f.company_name,
    }, draft));
    setClientError(null);
    setSubmitAttempted(false);
    setFieldErrors({});
    setWizardStep(2);
  }

  function handleContinueStep1() {
    if (lookupResult?.has_same_type_conflict === true && !addShopMode) {
      showErrorToast(SAME_TYPE_CONFLICT_MESSAGE, 'Already registered');
      setWizardStep(0);
      return;
    }
    setClientError(null);
    setSubmitAttempted(true);
    if (cnicUploadBusy && !isInstallerAttachFlow) {
      showErrorToast('Wait for CNIC scans to finish uploading.', 'Upload in progress');
      return;
    }
    const nextErrors = buildStep1Errors();
    setFieldErrors(nextErrors);
    setTouched((prev) => {
      const next = {
        ...prev,
        fullname: true,
        email: true,
        phone: true,
        country_code: true,
        dob: true,
        gender: true,
        retailer_type: true,
      };
      if (!isInstallerAttachFlow) next.cnic_number = true;
      if (!isRetailerAttachFlow && !isDistributorAttachFlow && !isCorporateAttachFlow && !isInstallerAttachFlow && selectedType !== 'RETAILER') {
        next.ntn_number = true;
        next.gst_number = true;
        next.ftn_number = true;
        next.company_name = true;
      }
      return next;
    });
    const first = Object.values(nextErrors)[0];
    if (first) {
      showErrorToast(first);
      return;
    }
    if (phoneVerificationRequired && !isPhoneVerifiedForCurrent) {
      showPhoneVerificationRequiredToast();
      return;
    }
    setSubmitAttempted(false);
    setFieldErrors({});
    setWizardStep(2);
  }

  function buildInstallerCnicErrors() {
    const errors = {};
    if (!typeConfig) return errors;
    const cnicReq = fieldReq(typeConfig, 1, 'cnic_number');
    if (!isHidden(cnicReq)) {
      const cnicErr = validateCnicNumber(form.cnic_number, {
        required: isRequired(cnicReq),
        label: 'CNIC number',
      });
      if (cnicErr) errors.cnic_number = cnicErr;
    }
    const cnicPicReq = fieldReq(typeConfig, 1, 'cnic_picture_url');
    if (!isHidden(cnicPicReq) && isRequired(cnicPicReq)) {
      const scans = [form.cnic_scan_front, form.cnic_scan_back, form.cnic_picture_url]
        .map((u) => String(u || '').trim())
        .filter(Boolean);
      if (scans.length === 0) {
        errors.cnic_scan_front = 'Upload at least CNIC Front (Back is optional).';
      }
    }
    return errors;
  }

  function handleContinueInstallerCnic() {
    setClientError(null);
    setSubmitAttempted(true);
    if (cnicUploadBusy) {
      showErrorToast('Wait for CNIC scans to finish uploading.', 'Upload in progress');
      return;
    }
    const nextErrors = buildInstallerCnicErrors();
    setFieldErrors(nextErrors);
    setTouched((prev) => ({ ...prev, cnic_number: true, cnic_scan_front: true }));
    const first = Object.values(nextErrors)[0];
    if (first) {
      showErrorToast(first);
      return;
    }
    setSubmitAttempted(false);
    setFieldErrors({});
    setWizardStep(3);
  }

  function handleContinueBusiness() {
    setClientError(null);
    setCategorySoftWarning(null);
    setSubmitAttempted(true);
    const bizErrors = isCorporateAttachFlow
      ? validateCorporateBusinessWithZod(form, { taxRegistrationType })
      : validateRetailerBusinessWithZod(form, { taxRegistrationType });
    setFieldErrors(bizErrors);
    setTouched((prev) => ({
      ...prev,
      company_name: true,
      business_type: true,
      retailer_scale: true,
      tax_registration_type: true,
      ntn_number: true,
      ftn_number: true,
      year_established: true,
      business_whatsapp: true,
    }));
    if (Object.keys(bizErrors).length) {
      showErrorToast(Object.values(bizErrors)[0]);
      return;
    }
    if (selectedType === 'RETAILER' && categoryTags.length === 0 && !categorySkipConfirmed) {
      showToast({
        title: 'Business category',
        message: 'No business category selected — you can skip and add later. Click Continue again to proceed.',
        variant: 'error',
        durationMs: 6000,
      });
      setCategorySoftWarning('No business category selected — you can skip and add later. Click Continue again to proceed.');
      setCategorySkipConfirmed(true);
      return;
    }
    setSubmitAttempted(false);
    setFieldErrors({});
    setCategorySoftWarning(null);
    setWizardStep(3);
  }

  function handleContinueDistributorBusiness() {
    setClientError(null);
    setSubmitAttempted(true);
    const nextErrors = validateDistributorBusinessWithZod(form, { taxRegistrationType });
    setFieldErrors(nextErrors);
    setTouched((prev) => ({
      ...prev,
      company_name: true,
      business_type: true,
      tax_registration_type: true,
      ntn_number: true,
      ftn_number: true,
      credit_limit_pkr: true,
    }));
    if (Object.keys(nextErrors).length) {
      showErrorToast(Object.values(nextErrors)[0]);
      return;
    }
    setSubmitAttempted(false);
    setFieldErrors({});
    setCoverageAreas([
      createEmptyCoverageDraft({
        country_code: form.country_code || 'PK',
        country: form.country || '',
      }),
    ]);
    setWizardStep(3);
  }

  function handleContinueDistributorCoverage() {
    setClientError(null);
    setSubmitAttempted(true);
    const nextErrors = {};
    const areas = coverageAreas.length ? coverageAreas : [createEmptyCoverageDraft()];
    areas.forEach((area, index) => {
      Object.entries(validateDistributorCoverageWithZod(area)).forEach(([key, message]) => {
        nextErrors[`coverage_${index}_${key}`] = message;
      });
    });
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      showErrorToast(Object.values(nextErrors)[0]);
      return;
    }
    setSubmitAttempted(false);
    setFieldErrors({});
    // Seed first warehouse from first coverage city.
    const firstCoverage = areas[0] || {};
    const seeded = createEmptyWarehouseDraft({
      province: firstCoverage.province || '',
      city: firstCoverage.city || '',
      country_code: firstCoverage.country_code || form.country_code || 'PK',
      country: firstCoverage.country || form.country || '',
    });
    setDistributorWarehouses([seeded]);
    setActiveWarehouseIndex(0);
    setWizardStep(4);
  }

  function updateDistributorWarehouseDraft(index, patch) {
    if (!isDistributorAttachFlow) return;
    setDistributorWarehouses((prev) => {
      const copy = prev.length ? [...prev] : [createEmptyWarehouseDraft()];
      const safeIndex = Math.min(Math.max(index, 0), copy.length - 1);
      copy[safeIndex] = { ...copy[safeIndex], ...patch };
      return copy;
    });
  }

  function addDistributorWarehouseDraft() {
    if (!isDistributorAttachFlow) return;
    setDistributorWarehouses((prev) => {
      const committed = prev.length ? [...prev] : [createEmptyWarehouseDraft()];
      if (committed.length >= onboardWarehousesMax) return committed;
      const last = committed[committed.length - 1] || {};
      const firstCoverage = coverageAreas[0] || {};
      return [...committed, createEmptyWarehouseDraft({
        country_code: last.country_code || firstCoverage.country_code || form.country_code || 'PK',
        country: last.country || firstCoverage.country || form.country || '',
        province: last.province || firstCoverage.province || '',
        city: '',
      })];
    });
    setClientError(null);
    setSubmitAttempted(false);
    setFieldErrors({});
  }

  function removeDistributorWarehouseDraft(index) {
    if (!isDistributorAttachFlow) return;
    setDistributorWarehouses((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
    setClientError(null);
    setSubmitAttempted(false);
    setFieldErrors({});
  }

  function handleContinueDistributorWarehouses() {
    setClientError(null);
    setSubmitAttempted(true);
    if (shopUploadBusy) {
      showErrorToast('Wait for uploads to finish.', 'Upload in progress');
      return;
    }
    const drafts = distributorWarehouses.length
      ? distributorWarehouses
      : [createEmptyWarehouseDraft()];
    const nextErrors = {};
    drafts.forEach((wh, index) => {
      Object.entries(validateDistributorWarehouseWithZod(wh)).forEach(([key, message]) => {
        nextErrors[`warehouse_${index}_${key}`] = `Warehouse ${index + 1}: ${message}`;
      });
    });
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      showErrorToast(Object.values(nextErrors)[0]);
      return;
    }
    setDistributorWarehouses(drafts);
    setSubmitAttempted(false);
    setFieldErrors({});
    setWizardStep(5);
  }

  function handleContinueCredit() {
    setClientError(null);
    setSubmitAttempted(true);
    const creditErrors = validateRetailerCreditWithZod(form);
    setFieldErrors(creditErrors);
    if (Object.keys(creditErrors).length) {
      showErrorToast(Object.values(creditErrors)[0]);
      return;
    }
    setSubmitAttempted(false);
    setFieldErrors({});
    setWizardStep(5);
  }

  function addSecondaryContact() {
    if (selectedType !== 'RETAILER') return;
    setSecondaryContacts((prev) => {
      if (prev.length >= SECONDARY_CONTACTS_MAX) return prev;
      return [...prev, { ...EMPTY_SECONDARY_CONTACT }];
    });
  }

  function removeSecondaryContact(index) {
    setSecondaryContacts((prev) => prev.filter((_, i) => i !== index));
    setFieldErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('secondary_contacts.')) delete next[key];
      });
      return next;
    });
    setTouched((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('secondary_contacts.')) delete next[key];
      });
      return next;
    });
    setClientError(null);
  }

  function onSecondaryContactChange(index, field, value) {
    setClientError(null);
    clearFieldError(secondaryContactFieldKey(index, field));
    setSecondaryContacts((prev) => prev.map((contact, i) => (
      i === index ? { ...contact, [field]: value } : contact
    )));
  }

  function handleSecondaryContactBlur(index, field) {
    setTouched((prev) => ({ ...prev, [secondaryContactFieldKey(index, field)]: true }));
  }

  function addShopAdditionalPoc() {
    setForm((f) => {
      const current = Array.isArray(f.additional_pocs) ? f.additional_pocs : [];
      if (current.length >= SHOP_ADDITIONAL_POCS_MAX) return f;
      return { ...f, additional_pocs: [...current, { ...EMPTY_SHOP_POC }] };
    });
    setClientError(null);
  }

  function removeShopAdditionalPoc(index) {
    setForm((f) => ({
      ...f,
      additional_pocs: (Array.isArray(f.additional_pocs) ? f.additional_pocs : [])
        .filter((_, i) => i !== index),
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('additional_pocs.')) delete next[key];
      });
      return next;
    });
    setTouched((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith('additional_pocs.')) delete next[key];
      });
      return next;
    });
    setClientError(null);
  }

  function onShopAdditionalPocChange(index, field, value) {
    setClientError(null);
    clearFieldError(shopAdditionalPocFieldKey(index, field));
    setForm((f) => ({
      ...f,
      additional_pocs: (Array.isArray(f.additional_pocs) ? f.additional_pocs : []).map((contact, i) => (
        i === index ? { ...contact, [field]: value } : contact
      )),
    }));
  }

  function handleShopAdditionalPocBlur(index, field) {
    setTouched((prev) => ({ ...prev, [shopAdditionalPocFieldKey(index, field)]: true }));
  }

  function handleContinueStep2() {
    setClientError(null);
    setCategorySoftWarning(null);
    setSubmitAttempted(true);

    const nextErrors = buildStep2Errors();
    setFieldErrors(nextErrors);
    setTouched((prev) => {
      const next = {
        ...prev,
        country: true,
        province: true,
        city: true,
        address: true,
        lat: true,
        lng: true,
        location_pin: true,
        shop_pictures: true,
      };
      if (isRetailerAttachFlow) {
        next.ntn_number = true;
        next.gst_number = true;
        next.ftn_number = true;
        next.company_name = true;
        secondaryContacts.forEach((_, index) => {
          next[secondaryContactFieldKey(index, 'fullname')] = true;
          next[secondaryContactFieldKey(index, 'email')] = true;
        });
      }
      return next;
    });

    if (shopUploadBusy) {
      showErrorToast('Wait for shop pictures to finish uploading.', 'Upload in progress');
      return;
    }
    if (cnicUploadBusy) {
      showErrorToast('Wait for CNIC scans to finish uploading.', 'Upload in progress');
      return;
    }

    const first = Object.values(nextErrors)[0];
    if (first) {
      showErrorToast(first);
      return;
    }

    setSubmitAttempted(false);
    setFieldErrors({});

    if (addShopMode) {
      commitActiveShopFromForm();
      const draft = formSliceToShopDraft(form, retailerShops[activeShopIndex] || createEmptyShopDraft());
      const shopPayload = buildShopsPayload([draft])[0];
      addShopMut.mutate({ retailerId: addShopRetailerId, shop: shopPayload });
      return;
    }

    // End User / Installer: no KYC — register immediately.
    if (selectedType === 'INSTALLER' || selectedType === 'END_USER') {
      setStartKyc(false);
      submitRegistration({ createKyc: false });
      return;
    }

    // Retailer: shops → credit & terms (persist active shop draft first)
    if (selectedType === 'RETAILER') {
      commitActiveShopFromForm();
      setWizardStep(4);
      return;
    }

    // Corporate: offices → credit & terms
    if (selectedType === 'CORPORATE') {
      commitActiveShopFromForm();
      setWizardStep(4);
      return;
    }

    // Distributor warehouses are handled by handleContinueDistributorWarehouses
    if (selectedType === 'DISTRIBUTOR') {
      handleContinueDistributorWarehouses();
      return;
    }

    setWizardStep(3);
  }

  function collectShopPictures() {
    const urls = [];
    for (let i = 1; i <= shopPictureMax; i += 1) {
      const val = String(form[`shop_picture_${i}`] || '').trim();
      if (val) urls.push(val);
    }
    return urls.slice(0, shopPictureMax);
  }

  function submitRegistration({ createKyc } = {}) {
    setClientError(null);
    setCategorySoftWarning(null);
    setSubmitAttempted(true);

    if (shopUploadBusy) {
      showErrorToast('Wait for shop pictures to finish uploading.', 'Upload in progress');
      return;
    }
    if (cnicUploadBusy) {
      showErrorToast('Wait for CNIC scans to finish uploading.', 'Upload in progress');
      return;
    }

    if (lookupResult?.has_same_type_conflict === true) {
      showErrorToast(SAME_TYPE_CONFLICT_MESSAGE, 'Already registered');
      setWizardStep(0);
      return;
    }

    const step1Errors = buildStep1Errors();
    const step2Errors = buildStep2Errors();
    let distributorBizErrors = {};
    let distributorWhErrors = {};
    let distributorCoverageErrors = {};
    if (selectedType === 'DISTRIBUTOR') {
      distributorBizErrors = validateDistributorBusinessWithZod(form, { taxRegistrationType });
      (coverageAreas.length ? coverageAreas : [createEmptyCoverageDraft()]).forEach((area, index) => {
        Object.entries(validateDistributorCoverageWithZod(area)).forEach(([key, message]) => {
          distributorCoverageErrors[`coverage_${index}_${key}`] = message;
        });
      });
      const whDrafts = distributorWarehouses.length
        ? distributorWarehouses
        : [createEmptyWarehouseDraft()];
      whDrafts.forEach((wh, index) => {
        Object.entries(validateDistributorWarehouseWithZod(wh)).forEach(([key, message]) => {
          distributorWhErrors[`warehouse_${index}_${key}`] = `Warehouse ${index + 1}: ${message}`;
        });
      });
    }
    const nextFieldErrors = {
      ...step1Errors,
      ...step2Errors,
      ...distributorBizErrors,
      ...distributorCoverageErrors,
      ...distributorWhErrors,
    };
    setFieldErrors(nextFieldErrors);

    const firstFieldError = Object.values(nextFieldErrors)[0];
    if (firstFieldError) {
      showErrorToast(firstFieldError);
      if (Object.keys(step1Errors).length > 0) setWizardStep(1);
      else if (Object.keys(distributorBizErrors).length > 0) setWizardStep(2);
      else if (Object.keys(distributorCoverageErrors).length > 0) setWizardStep(3);
      else if (Object.keys(distributorWhErrors).length > 0) setWizardStep(4);
      else if (Object.keys(step2Errors).length > 0) setWizardStep(2);
      return;
    }

    if (phoneVerificationRequired && !isPhoneVerifiedForCurrent) {
      showPhoneVerificationRequiredToast();
      setWizardStep(1);
      return;
    }

    const isInstallerType = selectedType === 'INSTALLER';
    const isDistributorType = selectedType === 'DISTRIBUTOR';
    const isKycEligibleType = selectedType === 'RETAILER'
      || selectedType === 'CORPORATE'
      || selectedType === 'DISTRIBUTOR';
    const payload = {
      // DISTRIBUTOR uses legacy partner_type path (sp_distributor); others use customer_type on RETAILER commercial row
      partner_type: isDistributorType ? 'DISTRIBUTOR' : 'RETAILER',
      customer_type: isDistributorType ? undefined : selectedType,
      fullname: form.fullname.trim(),
      email: form.email.trim().toLowerCase() || undefined,
      phone: form.phone.trim() || undefined,
      company_name: isInstallerType ? undefined : (form.company_name.trim() || undefined),
      city: form.city.trim() || undefined,
      province: form.province.trim() || undefined,
      address: form.address.trim() || undefined,
      country: form.country.trim() || undefined,
      ntn_number: isInstallerType || taxRegistrationType !== TAX_REG_NTN
        ? undefined
        : (form.ntn_number.trim() || undefined),
      gst_number: isInstallerType ? undefined : (form.gst_number.trim() || undefined),
      ftn_number: isInstallerType || taxRegistrationType !== TAX_REG_FTN
        ? undefined
        : (form.ftn_number.trim() || undefined),
      create_kyc: isKycEligibleType ? Boolean(createKyc) : false,
      retailer_type: isInstallerType
        ? 'PROJECT'
        : (form.retailer_type
          || (selectedType === 'END_USER' ? 'DIRECT_CUSTOMER' : 'INDEPENDENT')),
      shop_pictures: isInstallerType ? [] : collectShopPictures(),
      category_tags: selectedType === 'RETAILER' ? categoryTags : undefined,
      custom_category_labels:
        selectedType === 'RETAILER' && categoryTags.includes('OTHER_CUSTOM') && customCategoryLabels.length > 0
          ? customCategoryLabels
          : undefined,
      custom_category_label:
        selectedType === 'RETAILER' && categoryTags.includes('OTHER_CUSTOM')
          ? (customCategoryLabels[0] || form.custom_category_label.trim() || undefined)
          : undefined,
      business_type: (selectedType === 'RETAILER' || isDistributorType)
        ? (form.business_type || undefined)
        : undefined,
      retailer_scale: selectedType === 'RETAILER' ? (form.retailer_scale || undefined) : undefined,
      year_established: (selectedType === 'RETAILER' || selectedType === 'CORPORATE')
        ? (form.year_established === '' || form.year_established == null
          ? undefined
          : Number(form.year_established))
        : undefined,
      years_in_distribution: isDistributorType
        ? (String(form.years_in_distribution || '').trim() || undefined)
        : undefined,
      business_whatsapp: (selectedType === 'RETAILER' || selectedType === 'CORPORATE')
        ? (String(form.business_whatsapp || '').trim() || undefined)
        : undefined,
      product_categories: selectedType === 'RETAILER' ? productCategories : undefined,
      business_license_url: selectedType === 'RETAILER'
        ? (String(form.business_license_url || '').trim() || undefined)
        : undefined,
      credit_limit_pkr: (selectedType === 'RETAILER' || selectedType === 'CORPORATE' || isDistributorType)
        ? (form.credit_limit_pkr === '' ? 0 : Number(form.credit_limit_pkr))
        : undefined,
      payment_terms: (selectedType === 'RETAILER' || selectedType === 'CORPORATE' || isDistributorType)
        ? (form.payment_terms || undefined)
        : undefined,
      bank_name: selectedType === 'RETAILER' ? (String(form.bank_name || '').trim() || undefined) : undefined,
      account_title: selectedType === 'RETAILER' ? (String(form.account_title || '').trim() || undefined) : undefined,
      iban: selectedType === 'RETAILER' ? (String(form.iban || '').trim() || undefined) : undefined,
      wallet_provider: selectedType === 'RETAILER' ? (form.wallet_provider || undefined) : undefined,
      wallet_number: selectedType === 'RETAILER' ? (String(form.wallet_number || '').trim() || undefined) : undefined,
      credit_proof_urls: selectedType === 'RETAILER'
        ? [form.credit_proof_1, form.credit_proof_2].map((u) => String(u || '').trim()).filter(Boolean)
        : undefined,
      // Contractual terms are managed on the partner profile after registration.
      contractual_terms_approved: undefined,
      contractual_terms_notes: undefined,
    };

    if (isInstallerType) {
      const cnicDigits = String(form.cnic_number || '').replace(/\D/g, '');
      if (cnicDigits.length === CNIC_DIGIT_LENGTH) {
        payload.cnic_number = normalizeCnicInput(form.cnic_number);
      }
      const scanUrls = [form.cnic_scan_front, form.cnic_scan_back]
        .map((u) => String(u || '').trim())
        .filter(Boolean);
      if (scanUrls.length > 0) {
        payload.cnic_scan_urls = scanUrls;
        payload.cnic_picture_url = scanUrls[0];
      }
      payload.country_code = form.country_code || 'PK';
      if (!String(form.email || '').trim()) {
        delete payload.email;
      }
    }

    const lat = form.lat === '' ? null : Number(form.lat);
    const lng = form.lng === '' ? null : Number(form.lng);
    // Backend Joi requires both lat and lng when location_pin is present
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      payload.location_pin = { lat, lng };
    }

    if (usesOneId) {
      payload.country_code = form.country_code;
      payload.dob = form.dob;
      payload.gender = form.gender;
      payload.password = generateRegistrationPassword();
    }

    // END_USER skips OneID but local create still needs country_code for phone normalization
    if (selectedType === 'END_USER') {
      payload.country_code = form.country_code || 'PK';
    }

    if (selectedType === 'RETAILER' || selectedType === 'CORPORATE') {
      if (selectedType === 'RETAILER') {
        // Local contacts only — never creates OneID users
        payload.secondary_contacts = buildSecondaryContactsPayload(secondaryContacts);
      }
      const drafts = (() => {
        const copy = retailerShops.length ? [...retailerShops] : [createEmptyShopDraft()];
        copy[activeShopIndex] = formSliceToShopDraft(form, copy[activeShopIndex] || createEmptyShopDraft());
        return copy;
      })();
      payload.shops = buildShopsPayload(drafts);
      if (selectedType === 'RETAILER') {
        let derivedShopSize;
        payload.shops.forEach((shop) => {
          const n = Number(shop.shop_size_sqft);
          if (!Number.isFinite(n) || n < 0) return;
          derivedShopSize = derivedShopSize == null ? n : Math.max(derivedShopSize, n);
        });
        payload.classification_inputs = {
          employees: form.employees === '' ? undefined : Number(form.employees),
          shop_size_sqft: derivedShopSize,
          branches: form.branches === '' ? undefined : Number(form.branches),
          monthly_revenue_pkr: form.monthly_revenue_pkr === '' ? undefined : Number(form.monthly_revenue_pkr),
          monthly_purchase_pkr: form.monthly_purchase_pkr === '' ? undefined : Number(form.monthly_purchase_pkr),
          inventory_value_pkr: form.inventory_value_pkr === '' ? undefined : Number(form.inventory_value_pkr),
        };
      }
      const primary = payload.shops[0];
      if (primary) {
        payload.company_name = form.company_name.trim() || primary.shop_name;
        payload.city = primary.city;
        payload.province = primary.province || primary.region;
        payload.address = primary.address;
        payload.country = primary.country || form.country;
        payload.location_pin = primary.location_pin;
        payload.shop_pictures = primary.shop_pictures;
      }
    }

    if (isDistributorType) {
      payload.ntn_number = taxRegistrationType === TAX_REG_NTN
        ? (String(form.ntn_number || '').trim() || undefined)
        : undefined;
      payload.ftn_number = taxRegistrationType === TAX_REG_FTN
        ? (String(form.ftn_number || '').trim() || undefined)
        : undefined;
      payload.coverage_areas = buildCoverageAreasPayload(coverageAreas);
      const primaryCoverage = payload.coverage_areas?.[0];
      if (primaryCoverage) {
        payload.city = primaryCoverage.city || undefined;
        payload.province = primaryCoverage.province || undefined;
        payload.country = primaryCoverage.country || form.country || undefined;
      }
      const whDrafts = distributorWarehouses.length
        ? distributorWarehouses
        : [createEmptyWarehouseDraft()];
      payload.warehouses = buildWarehousesPayload(whDrafts);
      const primaryWh = payload.warehouses[0];
      if (primaryWh) {
        payload.address = primaryWh.address;
        payload.country = primaryWh.country || form.country;
        payload.location_pin = primaryWh.location_pin;
        if (primaryWh.warehouse_photo) {
          payload.shop_pictures = [primaryWh.warehouse_photo];
        }
      }
    }

    if (isPhoneVerifiedForCurrent && phoneVerified?.verification_token) {
      payload.phone_otp_verification_token = phoneVerified.verification_token;
      if (!payload.country_code) {
        payload.country_code = form.country_code || 'PK';
      }
    }

    registerMut.mutate(payload);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (selectedType === 'INSTALLER') {
      if (wizardStep === 3) {
        submitRegistration({ createKyc: false });
      }
      return;
    }
    const kycStep = selectedType === 'RETAILER'
      || selectedType === 'DISTRIBUTOR'
      || selectedType === 'CORPORATE'
      ? 5
      : 3;
    if (wizardStep !== kycStep) return;
    submitRegistration({ createKyc: Boolean(startKyc) });
  }

  function clearCnicScanSide(sideKey) {
    const prevUrl = cnicPreviewUrlRef.current?.[sideKey];
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    cnicPreviewUrlRef.current = {
      ...(cnicPreviewUrlRef.current || {}),
      [sideKey]: null,
    };
    setCnicSlotState((prev) => ({
      ...prev,
      [sideKey]: { pending: false, error: null, meta: null },
    }));
  }

  function handleRemoveCnicScan(sideKey, fieldName) {
    clearCnicScanSide(sideKey);
    clearFieldError(fieldName);
    setForm((f) => {
      const next = { ...f, [fieldName]: '' };
      next.cnic_picture_url = String(next.cnic_scan_front || next.cnic_scan_back || '').trim();
      return next;
    });
  }

  async function handleCnicScanFile(sideKey, fieldName, e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateCnicScanFile(file);
    if (validationError) {
      setCnicSlotState((prev) => ({
        ...prev,
        [sideKey]: { ...(prev[sideKey] || {}), pending: false, error: validationError },
      }));
      e.target.value = '';
      return;
    }

    setCnicSlotState((prev) => ({
      ...prev,
      [sideKey]: { pending: true, error: null, meta: prev[sideKey]?.meta || null },
    }));

    const isPdf = isCnicScanPdf(file.type, file.name);
    const prevPreview = cnicPreviewUrlRef.current?.[sideKey];
    if (prevPreview) URL.revokeObjectURL(prevPreview);
    const localPreview = isPdf ? null : URL.createObjectURL(file);
    cnicPreviewUrlRef.current = {
      ...(cnicPreviewUrlRef.current || {}),
      [sideKey]: localPreview,
    };
    setCnicSlotState((prev) => ({
      ...prev,
      [sideKey]: {
        pending: true,
        error: null,
        meta: {
          name: file.name,
          size: file.size,
          mime: file.type,
          isPdf,
          previewUrl: localPreview,
        },
      },
    }));

    try {
      // Elephant S2S store via backend multipart — avoids Cloudflare R2 CORS
      const result = await uploadDocumentFile(file);
      const fileUrl = result?.file_url;
      if (!fileUrl) {
        clearCnicScanSide(sideKey);
        setCnicSlotState((prev) => ({
          ...prev,
          [sideKey]: { pending: false, error: 'Upload succeeded but no file URL was returned.', meta: null },
        }));
        return;
      }
      setClientError(null);
      clearFieldError(fieldName);
      setForm((f) => {
        const next = { ...f, [fieldName]: fileUrl };
        next.cnic_picture_url = String(next.cnic_scan_front || next.cnic_scan_back || fileUrl).trim();
        return next;
      });
      setCnicSlotState((prev) => ({
        ...prev,
        [sideKey]: {
          pending: false,
          error: null,
          meta: {
            name: file.name,
            size: file.size,
            mime: file.type,
            isPdf,
            remoteUrl: fileUrl,
            previewUrl: isPdf ? fileUrl : (localPreview || fileUrl),
          },
        },
      }));
    } catch (err) {
      clearCnicScanSide(sideKey);
      setCnicSlotState((prev) => ({
        ...prev,
        [sideKey]: {
          pending: false,
          meta: null,
          error: err?.response?.data?.ERROR_DESCRIPTION
            || err?.response?.data?.message
            || err?.message
            || `${sideKey === 'front' ? 'CNIC Front' : 'CNIC Back'} upload failed.`,
        },
      }));
    } finally {
      e.target.value = '';
    }
  }

  const hasSameTypeConflict = lookupResult?.has_same_type_conflict === true;
  const blockRegister = hasSameTypeConflict && !addShopMode;
  const sameTypeConflictPartner = lookupResult?.existing_same_type_partner
    || (lookupResult?.same_type_matches || [])[0]
    || null;
  const sameTypeConflictOneIdPerson = (lookupResult?.oneid_matches || [])[0] || null;
  const sameTypeConflictViewHref = existingPartnerDirectoryHref(sameTypeConflictPartner);
  const grantRoleCode = typeConfig?.grant_role || schema.grant_role || 'RETAILER';

  // Same-type conflict must never continue into a new Business Profile / registration wizard.
  useEffect(() => {
    if (!hasSameTypeConflict || addShopMode) return;
    if (wizardStep > 0) setWizardStep(0);
  }, [hasSameTypeConflict, addShopMode, wizardStep]);

  const canSearchLookup = Boolean(lookupEmail.trim() || lookupPhone.trim() || form.email.trim() || form.phone.trim());
  const lookupBusy = lookupMut.isPending || lookupAutoAdvancing;

  const step1RequiredKeys = useMemo(() => {
    if (!typeConfig) return [];
    const keys = ['fullname'];
    if (usesOneId) {
      keys.push('email', 'phone', 'country_code', 'dob', 'gender');
    } else if (selectedType === 'END_USER') {
      keys.push('email', 'phone');
    }
    if (!isInstallerAttachFlow) {
      for (const key of ['cnic_number']) {
        if (isRequired(fieldReq(typeConfig, 1, key))) keys.push(key);
      }
    }
    if (!isRetailerAttachFlow && !isCorporateAttachFlow && !isInstallerAttachFlow) {
      for (const key of ['gst_number', 'company_name']) {
        if (isRequired(fieldReq(typeConfig, 1, key))) keys.push(key);
      }
      if (showsTaxRegistrationSection(typeConfig)) {
        if (taxRegistrationType === TAX_REG_NTN) keys.push('ntn_number');
        if (taxRegistrationType === TAX_REG_FTN) keys.push('ftn_number');
      } else {
        for (const key of ['ntn_number', 'ftn_number']) {
          if (isRequired(fieldReq(typeConfig, 1, key))) keys.push(key);
        }
      }
    }
    return keys;
  }, [
    typeConfig,
    usesOneId,
    selectedType,
    taxRegistrationType,
    isRetailerAttachFlow,
    isCorporateAttachFlow,
    isInstallerAttachFlow,
  ]);

  const isStep1Valid = useMemo(() => {
    if (!typeConfig) return false;
    return Object.keys(buildStep1Errors()).length === 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    form,
    typeConfig,
    schema,
    usesOneId,
    taxRegistrationType,
    selectedType,
    secondaryContacts,
  ]);

  function toggleCategory(key) {
    setCategorySoftWarning(null);
    setCategorySkipConfirmed(false);
    setCategoryTags((prev) => {
      const removing = prev.includes(key);
      const next = removing ? prev.filter((k) => k !== key) : [...prev, key];
      if (key === 'OTHER_CUSTOM' && removing) {
        setCustomCategoryLabels([]);
        setCustomCategoryDraft('');
        setForm((f) => ({ ...f, custom_category_label: '' }));
      }
      return next;
    });
  }

  function addCustomCategoryLabel() {
    const label = String(customCategoryDraft || '').trim();
    if (!label) return;
    setCustomCategoryLabels((prev) => {
      const exists = prev.some((item) => item.toLowerCase() === label.toLowerCase());
      if (exists) return prev;
      const next = [...prev, label].slice(0, 20);
      setForm((f) => ({ ...f, custom_category_label: next[0] || '' }));
      return next;
    });
    setCustomCategoryDraft('');
    if (!categoryTags.includes('OTHER_CUSTOM')) {
      setCategoryTags((prev) => [...prev, 'OTHER_CUSTOM']);
    }
    setCategorySoftWarning(null);
    setCategorySkipConfirmed(false);
  }

  function removeCustomCategoryLabel(label) {
    setCustomCategoryLabels((prev) => {
      const next = prev.filter((item) => item !== label);
      setForm((f) => ({ ...f, custom_category_label: next[0] || '' }));
      return next;
    });
  }

  function renderCustomCategoryLabelsEditor() {
    if (!categoryTags.includes('OTHER_CUSTOM')) return null;
    return (
      <div className="space-y-2">
        <FormField label="Custom categories" optional>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              name="custom_category_draft"
              value={customCategoryDraft}
              onChange={(e) => setCustomCategoryDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomCategoryLabel();
                }
              }}
              placeholder="Type a custom category, then Add"
              className="input flex-1 min-h-[44px]"
              maxLength={120}
            />
            <button
              type="button"
              className="btn-secondary min-h-[44px] px-4 shrink-0"
              onClick={addCustomCategoryLabel}
              disabled={!String(customCategoryDraft || '').trim()}
            >
              Add
            </button>
          </div>
        </FormField>
        {customCategoryLabels.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {customCategoryLabels.map((label) => (
              <button
                key={label}
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/50 bg-surface-900/60 px-2.5 py-1 text-xs text-slate-200 hover:border-rose-400/40"
                onClick={() => removeCustomCategoryLabel(label)}
                title="Remove"
              >
                {label}
                <span className="text-slate-500">×</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 normal-case">
            Add one or more custom categories (e.g. Solar Accessories Retailer).
          </p>
        )}
      </div>
    );
  }

  const resetForm = () => {
    setSelectedType(null);
    resetFormState();
  };

  function renderShopBusinessSection(showShopProgress = false) {
    return (
            <FormSection className="register-form-section">
              <WizardProgress step={showShopProgress ? 2 : 1} totalSteps={wizardTotalSteps} stepLabels={wizardStepLabels} />
              <h3 className="register-form-section-title">Business Profile</h3>
              <div className="register-form-grid">
                {!isHidden(fieldReq(typeConfig, 1, 'company_name')) && (
                  <FormInput
                    label={(isRetailerAttachFlow || isCorporateAttachFlow) ? 'Business name' : 'Company Name'}
                    required={isRequired(fieldReq(typeConfig, 1, 'company_name'))}
                    optional={!isRequired(fieldReq(typeConfig, 1, 'company_name'))}
                    name="company_name"
                    value={form.company_name}
                    onChange={onInput}
                    onBlur={handleBlur}
                    error={showFieldError('company_name')}
                    placeholder={isRetailerAttachFlow
                      ? 'e.g. Raza Electronics'
                      : (isCorporateAttachFlow ? 'e.g. Acme Industries (Pvt) Ltd' : 'Company Legal Name')}
                  />
                )}

                {showsTaxRegistrationSection(typeConfig) && (
                  <>
                    <FormField
                      label="Tax Registration Type"
                      optional
                      helperText="Choose NTN, FTN, or Not Registered if the business has no FBR registration."
                      error={showFieldError('tax_registration_type')}
                    >
                      <DarkSelect
                        name="tax_registration_type"
                        value={taxRegistrationType}
                        onChange={(e) => {
                          handleTaxRegistrationTypeChange(e?.target?.value ?? e);
                          clearFieldError('tax_registration_type');
                        }}
                        onBlur={handleSelectBlur('tax_registration_type')}
                        options={taxRegistrationOptionsForType(typeConfig)}
                        placeholder="Select Tax Registration Type"
                        isSearchable={false}
                        hasError={Boolean(showFieldError('tax_registration_type'))}
                      />
                    </FormField>

                    {taxRegistrationType === TAX_REG_NTN && (
                      <FormInput
                        label="NTN Number"
                        required
                        helperText="For individuals, companies, and associations of persons registered with FBR."
                        name="ntn_number"
                        value={form.ntn_number}
                        onChange={onInput}
                        onBlur={handleBlur}
                        error={showFieldError('ntn_number')}
                        placeholder="Enter NTN Number"
                      />
                    )}

                    {taxRegistrationType === TAX_REG_FTN && (
                      <FormInput
                        label="FTN Number"
                        required
                        helperText="For eligible government departments, ministries, and other government entities."
                        name="ftn_number"
                        value={form.ftn_number}
                        onChange={onInput}
                        onBlur={handleBlur}
                        error={showFieldError('ftn_number')}
                        placeholder="Enter FTN Number"
                      />
                    )}
                  </>
                )}

                {!isHidden(fieldReq(typeConfig, 1, 'gst_number')) && (
                  <FormInput
                    label="GST Number"
                    optional
                    helperText="Sales Tax Registration Number (STRN), if available."
                    name="gst_number"
                    value={form.gst_number}
                    onChange={onInput}
                    onBlur={handleBlur}
                    error={showFieldError('gst_number')}
                    placeholder="Enter GST / STRN Number"
                  />
                )}

                <FormInput
                  label="Year established"
                  optional
                  helperText="Year this business started operating."
                  name="year_established"
                  type="number"
                  min="1900"
                  max={String(new Date().getFullYear())}
                  value={form.year_established}
                  onChange={onInput}
                  onBlur={handleBlur}
                  error={showFieldError('year_established')}
                  placeholder="e.g. 2015"
                />
                <FormInput
                  label="Business WhatsApp"
                  optional
                  helperText="Shop/orders WhatsApp — separate from the OneID login mobile number."
                  name="business_whatsapp"
                  type="tel"
                  value={form.business_whatsapp}
                  onChange={onInput}
                  onBlur={handleBlur}
                  error={showFieldError('business_whatsapp')}
                  placeholder="03001234567"
                />
              </div>
            </FormSection>

    );
  }

  function renderSecondaryContactsSection() {
    return (
      <FormSection className="register-form-section">
        <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-600/40">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <h3 className="register-form-section-title !pb-0 !border-b-0 min-w-0">
              Secondary Contacts
            </h3>
            <SectionInfoHint
              label="Secondary contacts help"
              text="Optional business contacts for this retailer. They do not receive portal access or OneID accounts."
            />
          </div>
          <span className="shrink-0 text-xs font-medium text-slate-400 tabular-nums">
            {secondaryContacts.length} / {SECONDARY_CONTACTS_MAX}
          </span>
        </div>

        {secondaryContacts.length > 0 && (
          <div className="space-y-4">
            {secondaryContacts.map((contact, index) => (
              <div
                key={`secondary-contact-${index}`}
                className="rounded-xl border border-surface-600/40 bg-surface-900/40 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-200">
                    Contact {index + 1}
                  </p>
                  <button
                    type="button"
                    className="btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5"
                    onClick={() => removeSecondaryContact(index)}
                    aria-label={`Remove contact ${index + 1}`}
                  >
                    <Icon name="trash" className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
                <div className="register-form-grid">
                  <FormInput
                    label="Full Name"
                    required
                    name={secondaryContactFieldKey(index, 'fullname')}
                    value={contact.fullname}
                    onChange={(e) => onSecondaryContactChange(index, 'fullname', e.target.value)}
                    onBlur={() => handleSecondaryContactBlur(index, 'fullname')}
                    error={showFieldError(secondaryContactFieldKey(index, 'fullname'))}
                    placeholder="Ali Khan"
                    autoComplete="off"
                    maxLength={100}
                  />
                  <FormInput
                    label="Designation"
                    optional
                    name={secondaryContactFieldKey(index, 'designation')}
                    value={contact.designation}
                    onChange={(e) => onSecondaryContactChange(index, 'designation', e.target.value)}
                    onBlur={() => handleSecondaryContactBlur(index, 'designation')}
                    placeholder="Manager"
                    autoComplete="off"
                    maxLength={100}
                  />
                  <FormInput
                    label="Email"
                    optional
                    name={secondaryContactFieldKey(index, 'email')}
                    value={contact.email}
                    onChange={(e) => onSecondaryContactChange(index, 'email', e.target.value)}
                    onBlur={() => handleSecondaryContactBlur(index, 'email')}
                    error={showFieldError(secondaryContactFieldKey(index, 'email'))}
                    type="email"
                    placeholder="ali@example.com"
                    autoComplete="off"
                  />
                  <FormInput
                    label="Phone"
                    optional
                    name={secondaryContactFieldKey(index, 'phone')}
                    value={contact.phone}
                    onChange={(e) => onSecondaryContactChange(index, 'phone', e.target.value)}
                    onBlur={() => handleSecondaryContactBlur(index, 'phone')}
                    type="tel"
                    placeholder="03009876543"
                    autoComplete="off"
                    maxLength={30}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
          <button
            type="button"
            className="btn-secondary text-sm min-h-[40px] px-4 inline-flex items-center justify-center gap-2 w-full sm:w-auto"
            onClick={addSecondaryContact}
            disabled={secondaryContacts.length >= SECONDARY_CONTACTS_MAX}
          >
            <Icon name="plus" className="w-4 h-4" />
            Add Contact
          </button>
          {secondaryContacts.length >= SECONDARY_CONTACTS_MAX && (
            <p className="text-xs text-slate-400 capitalize">Maximum of {SECONDARY_CONTACTS_MAX} secondary contacts reached.</p>
          )}
        </div>
      </FormSection>
    );
  }

  if (success) {
    if (success.add_shop) {
      const retailer = success.retailer || {};
      const shop = success.shop || {};
      return (
        <div className="px-8 py-6 space-y-5 w-full max-w-5xl">
          <FormSection className="register-form-section">
            <h3 className="register-form-section-title">Shop added</h3>
            <p className="text-sm text-slate-300 normal-case">
              {shop.shop_name || 'Shop'} was attached to {retailer.full_name || retailer.company_name || addShopRetailerLabel || 'the retailer'}.
              {success.shops_count ? ` This retailer now has ${success.shops_count} shops.` : ''}
            </p>
            <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-4 w-full sm:justify-end">
              <button type="button" className="btn-secondary w-full sm:w-auto min-h-[44px] px-5" onClick={resetForm}>
                Register another partner
              </button>
              <button
                type="button"
                className="btn-primary w-full sm:w-auto min-h-[44px] px-5"
                onClick={() => {
                  const retailerId = addShopRetailerId
                    || success?.retailer?._id
                    || success?.retailer?.id;
                  setSuccess(null);
                  if (!retailerId) return;
                  setAddShopMode(true);
                  setAddShopRetailerId(String(retailerId));
                  setExistingShopsCount(Number(success?.shops_count) || existingShopsCount || 1);
                  setLocationLocked(false);
                  const draft = createEmptyShopDraft({
                    country_code: form.country_code || 'PK',
                    country: form.country || '',
                  });
                  setRetailerShops([draft]);
                  setActiveShopIndex(0);
                  setForm((f) => applyShopDraftToForm(f, draft));
                  setClientError(null);
                  setSubmitAttempted(false);
                  setFieldErrors({});
                  setWizardStep(2);
                }}
              >
                Add another shop
              </button>
            </div>
          </FormSection>
        </div>
      );
    }
    const customer = success.retailer || success.partner || success.customer || {};
    const oneid = success.oneid || {};
    const activation = success.activation || {};
    const registeredEmail = customer.email || form.email;
    const oneidUsername = oneid.username || registeredEmail;
    const oneidSkipped = success.oneid_skipped === true
      || oneid.skipped === true
      || selectedType === 'END_USER'
      || !usesOneId
      || (!oneid.oneid && !oneid.username);
    const typeLabel = typeConfig?.label || selectedType || 'Partner';
    const kycRequested = success.kyc_requested === true || Boolean(success.kyc);
    const kycDoc = success.kyc;
    const kycError = success.kyc_error;
    const kycLink = kycDoc?._id ? `/partners/kyc?id=${kycDoc._id}` : '/partners/kyc';
    const isInstallerSuccess = selectedType === 'INSTALLER';
    const isKycEligibleSuccess = selectedType === 'RETAILER'
      || selectedType === 'CORPORATE'
      || selectedType === 'DISTRIBUTOR';
    const emailOmitted = customer.extra_fields?.email_omitted === true
      || activation.email_omitted === true
      || !String(form.email || '').trim()
      || String(registeredEmail || '').endsWith('@noreply.local');
    const displayEmail = emailOmitted ? '—' : (registeredEmail || '—');
    const credentialsEmailTo = emailOmitted
      ? null
      : (activation.credentials_email_sent_to || registeredEmail || null);
    const successActionBtnClass = 'min-h-[36px] px-4 py-1.5 text-sm rounded-lg w-full sm:w-auto text-center';

    return (
      <>
      {successToast && (
        <SuccessToast
          title={successToast.title}
          message={successToast.message}
          variant={successToast.variant || 'success'}
          durationMs={successToast.durationMs || 5000}
          onClose={() => setSuccessToast(null)}
        />
      )}
      <div className="form-section space-y-5">
        <div className="text-center space-y-2 py-2">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
            <Icon name="checkCircle" className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-white">
            {oneidSkipped ? 'Partner Registered' : 'Registered in OneID'}
          </h3>
          <p className="text-slate-400 text-sm max-w-lg mx-auto leading-relaxed">
            {typeLabel} registration is complete.
            {isInstallerSuccess
              ? (oneidSkipped
                ? ' The installer record was saved.'
                : ' OneID account created; CNIC identity saved on the local record.')
              : isKycEligibleSuccess
                ? (kycDoc
                  ? ' KYC application created. Complete the KYC form now or later under Partners → KYC.'
                  : ' KYC is optional and can be completed later under Partners → KYC.')
                : ''}
          </p>
        </div>

        <div className="rounded-xl border border-surface-600/40 bg-surface-900/50 p-4 sm:p-5 space-y-3">
          <h4 className="text-sm font-semibold text-white">Account details</h4>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <dt className="text-slate-500 text-xs">Partner type</dt>
              <dd className="text-white font-medium">{typeLabel}</dd>
            </div>
            <div>
              <dt className="text-slate-500 text-xs">Email</dt>
              <dd className="text-white font-medium break-all">{displayEmail}</dd>
            </div>
            {isInstallerSuccess && (
              <div>
                <dt className="text-slate-500 text-xs">Phone</dt>
                <dd className="text-white font-medium">{customer.mobile_no || customer.phone || form.phone || '—'}</dd>
              </div>
            )}
            {!oneidSkipped && (
              <>
                <div>
                  <dt className="text-slate-500 text-xs">OneID username</dt>
                  <dd className="text-brand-300 font-medium break-all">{oneidUsername}</dd>
                </div>
                {oneid.oneid && (
                  <div>
                    <dt className="text-slate-500 text-xs">OneID</dt>
                    <dd className="text-white font-mono">{oneid.oneid}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-500 text-xs">Role</dt>
                  <dd className="text-brand-300">{formatGrantRoleLabel(oneid.granted_role || grantRoleCode)}</dd>
                </div>
              </>
            )}
          </dl>
        </div>

        {oneidSkipped ? (
          <div className="rounded-xl border border-surface-600/40 bg-surface-900/50 p-4 sm:p-5 space-y-2">
            <h4 className="text-sm font-semibold text-white">Local record created</h4>
            <p className="text-slate-300 text-sm leading-relaxed">
              {isInstallerSuccess
                ? 'This installer was saved in your organization. No Partner Portal login or credentials email was created.'
                : 'This customer was saved in your organization without a Partner Portal login. No credentials email was sent.'}
            </p>
          </div>
        ) : emailOmitted ? (
          <div className="register-notice-amber !p-4 sm:!p-5 space-y-2 text-sm">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white capitalize">No Credentials Email</h4>
            <p className="text-amber-900 text-sm leading-relaxed dark:text-amber-100 capitalize">
              Partner registered successfully. No email address was provided, so no welcome email was sent.
              The account was created using the provided phone number.
              {!oneidSkipped ? ' Share the OneID username with the partner manually if they need portal access.' : ''}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-brand-300 bg-brand-50 p-4 sm:p-5 space-y-2 dark:border-brand-500/20 dark:bg-brand-500/5">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white capitalize">OneID Welcome Email</h4>
            <p className="text-brand-900 text-sm leading-relaxed dark:text-brand-300 capitalize">
              Partner registered successfully. OneID has been requested to send the welcome email to the provided email address
              {credentialsEmailTo ? (
                <>
                  {' '}(
                  <span className="font-medium text-slate-900 dark:text-white normal-case">{credentialsEmailTo}</span>
                  )
                </>
              ) : null}
              .
              The customer can sign in using the username and password included in that email.
            </p>
            <p className="text-slate-600 text-xs dark:text-slate-500 capitalize">
              If the email is not in the inbox, ask them to check spam or promotions folders.
            </p>
          </div>
        )}

        {isKycEligibleSuccess && (
          kycDoc ? (
            <div className="register-notice-emerald text-sm">
              KYC application created. Complete the KYC form now or later under Partners → KYC.
            </div>
          ) : kycRequested && kycError ? (
            <div className="register-notice-amber text-sm">
              {kycError}
            </div>
          ) : (
            <div className="register-notice-slate text-sm">
              KYC skipped — you can complete it later
            </div>
          )
        )}

        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 justify-center sm:justify-end">
          {isKycEligibleSuccess && kycDoc?._id && (
            <button
              type="button"
              onClick={() => navigate(`/partners/kyc?id=${kycDoc._id}`)}
              className={`btn-primary ${successActionBtnClass}`}
            >
              Fill KYC Form Now
            </button>
          )}
          <button
            type="button"
            onClick={resetForm}
            className={`${isKycEligibleSuccess && kycDoc?._id ? 'btn-secondary' : 'btn-primary'} ${successActionBtnClass}`}
          >
            Register Another Partner
          </button>
          {isKycEligibleSuccess && (
            <Link to={kycLink} className={`btn-secondary ${successActionBtnClass}`}>
              Open KYC
            </Link>
          )}
        </div>
      </div>
      </>
    );
  }

  if (!selectedType && !hideTypePicker) {
    return (
      <div key={`type-${formInstanceKey}`} className="register-customer-form register-retailer-form space-y-5 sm:space-y-6">
        <FormSection className="register-form-section">
          <h3 className="register-form-section-title">Select Partner Type</h3>
          <p className="register-form-section-desc">
            Choose how this partner will be onboarded. Field requirements and portal access differ by type.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {customerTypes.map((type) => (
              <button
                key={type.key}
                type="button"
                onClick={() => handleSelectType(type.key)}
                className="text-left rounded-xl border border-surface-600/50 bg-surface-900/60 hover:border-brand-500/40 hover:bg-surface-900/90 px-4 py-4 sm:px-5 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-white font-medium text-sm">{type.label}</p>
                    <p className="text-slate-400 text-xs leading-relaxed">{type.description}</p>
                    <p className="text-slate-500 text-[11px] mt-1">
                      {type.key === 'INSTALLER'
                        ? (type.oneid_account === false
                          ? 'CNIC identity — local record only (no portal login)'
                          : 'OneID account + CNIC — credentials emailed on register')
                        : (type.oneid_account === false
                          ? 'Local record only — no portal credentials email'
                          : 'OneID account — credentials emailed on register')}
                    </p>
                  </div>
                  <span className="text-brand-400 text-sm shrink-0">→</span>
                </div>
              </button>
            ))}
          </div>
        </FormSection>
      </div>
    );
  }

  if (!selectedType) {
    return (
      <div className="register-customer-form register-retailer-form py-8 text-sm text-slate-400">
        Loading partner type…
      </div>
    );
  }

  return (
    <>
    {successToast && (
      <SuccessToast
        title={successToast.title}
        message={successToast.message}
        variant={successToast.variant || 'success'}
        durationMs={successToast.durationMs || 5000}
        onClose={() => setSuccessToast(null)}
      />
    )}
    {phoneVerifyOpen ? (
      <RegistrationPhoneVerifyModal
        phone={form.phone}
        countryCode={form.country_code || 'PK'}
        customerType={selectedType || 'RETAILER'}
        onClose={() => setPhoneVerifyOpen(false)}
        onVerified={({ verification_token, phone, country_code }) => {
          setPhoneVerified({
            verification_token,
            phone: String(phone || form.phone || '').trim(),
            country_code: String(country_code || form.country_code || 'PK').trim().toUpperCase(),
            phone_key: `${String(form.phone || '').trim()}|${String(form.country_code || 'PK').trim().toUpperCase()}`,
          });
          setPhoneVerifyOpen(false);
          setClientError(null);
          showToast({
            title: 'Phone verified',
            message: 'Primary mobile number verified. You can continue registration.',
          });
        }}
      />
    ) : null}
    <FormHintsProvider helperAsIcon showOptionalLabel={false}>
    <form
      key={formInstanceKey}
      onSubmit={handleSubmit}
      className="register-customer-form register-retailer-form space-y-5 sm:space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-slate-500 text-xs uppercase tracking-wide">Partner type</p>
            <p className="text-white text-sm font-medium">{typeConfig.label}</p>
          </div>
          <SectionInfoHint
            align="start"
            label="Partner type registration note"
            text={
              isInstallerAttachFlow
                ? `${schema.registration_note || FALLBACK_SCHEMA.registration_note} Installer registration also stores CNIC identity on the local commercial record. KYC is not started at registration.`
                : (!usesOneId
                  ? 'End User / Walk-in customers are stored as a local record only. No Partner Portal login or credentials email is created.'
                  : (schema.registration_note || FALLBACK_SCHEMA.registration_note))
            }
          />
        </div>
        {!hideTypePicker && (
          <button
            type="button"
            className="btn-secondary text-sm w-full sm:w-auto min-h-[40px] px-4"
            onClick={() => {
              if (formHasData()) {
                const ok = window.confirm('Changing partner type will reset the form');
                if (!ok) return;
              }
              setSelectedType(null);
              resetFormState();
            }}
          >
            Change type
          </button>
        )}
      </div>

      {wizardStep === 0 && (
      <FormSection className="register-form-section">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-600/40">
          <h3 className="register-form-section-title !pb-0 !border-b-0 flex-1 min-w-0">
            {isLocalOnlyLookup ? 'Local Database Lookup' : 'Lookup Existing Profile'}
          </h3>
          <SectionInfoHint
            label="Lookup existing profile help"
            text={isLocalOnlyLookup
              ? 'Search existing partner records in your organization\'s Sales Portal database by email or phone. Same partner type already registered shows a conflict screen. No OneID lookup or OneID registration is performed for End User or Installer.'
              : 'Search OneID by email or phone. Matching profiles auto-fill the form. Same partner type already in your organization shows a conflict screen instead of opening registration.'}
          />
        </div>
        <p className="text-slate-400 text-xs leading-relaxed -mt-1 mb-1">
          {isLocalOnlyLookup
            ? 'Checks existing partner records in your Sales Portal database for this organization only. No OneID lookup or registration is performed. Registration fields stay hidden until lookup finishes.'
            : 'Validate against OneID before opening the registration form. Registration fields stay hidden until lookup finishes.'}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end sm:gap-4">
          <FormInput
            label="Email"
            type="email"
            value={lookupEmail}
            onChange={(e) => {
              clearLookupAdvanceTimer();
              lookupAdvanceTokenRef.current += 1;
              setLookupEmail(e.target.value);
              setLookupError(null);
              setLookupDone(false);
              setLookupResult(null);
              setLookupNotice(null);
            }}
            onKeyDown={handleLookupKeyDown}
            placeholder="partner@example.com"
            disabled={lookupBusy}
          />
          <FormInput
            label="Phone"
            type="tel"
            value={lookupPhone}
            onChange={(e) => {
              clearLookupAdvanceTimer();
              lookupAdvanceTokenRef.current += 1;
              setLookupPhone(e.target.value);
              setLookupError(null);
              setLookupDone(false);
              setLookupResult(null);
              setLookupNotice(null);
            }}
            onKeyDown={handleLookupKeyDown}
            placeholder="03001234567"
            disabled={lookupBusy}
          />
          <button
            type="button"
            onClick={handleLookupSearch}
            disabled={lookupBusy || !canSearchLookup}
            className="btn-secondary text-sm w-full sm:w-auto min-h-[44px] px-5 sm:mb-0"
          >
            {lookupMut.isPending
              ? 'Searching…'
              : (lookupAutoAdvancing
                ? 'Opening…'
                : (isLocalOnlyLookup ? 'Search Local Database' : 'Search OneID'))}
          </button>
        </div>

        {locationLocked && lookupDone && !hasSameTypeConflict && (
          <div className="register-notice-sky">
            Existing profile found — location fields will be locked on the next step
          </div>
        )}
        {hasSameTypeConflict && (
          <div
            className="register-notice-amber !py-4 space-y-3"
            role="alert"
            data-lookup-conflict="same-type"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 w-8 h-8 rounded-lg border border-amber-300 bg-amber-100 text-amber-800 flex items-center justify-center flex-shrink-0 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
                <Icon name="warning" className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-white capitalize">
                  {selectedType === 'RETAILER'
                    ? 'Already Registered As A Retailer'
                    : 'Partner Already Registered'}
                </p>
                <p className="text-xs text-amber-900 leading-relaxed dark:text-amber-100/90 capitalize">
                  {selectedType === 'RETAILER'
                    ? `This person is already registered as a Retailer in your organization${sameTypeConflictPartner?.shops_count ? ` with ${sameTypeConflictPartner.shops_count} shop(s)` : ''}. Do not create another retailer record — view the profile or add another shop.`
                    : SAME_TYPE_CONFLICT_MESSAGE}
                </p>
              </div>
            </div>
            {(sameTypeConflictOneIdPerson || sameTypeConflictPartner) && (
              <div
                className="rounded-lg border border-sky-300 bg-white/80 px-3 py-3 space-y-2 dark:border-sky-500/25 dark:bg-sky-500/10"
                data-lookup-conflict="oneid-summary"
              >
                <p className="text-[10px] uppercase tracking-wider text-sky-800 font-semibold dark:text-sky-300/80">
                  {sameTypeConflictOneIdPerson ? 'OneID Person Summary' : 'Existing Partner Summary'}
                </p>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-slate-500 uppercase tracking-wider text-[10px] mb-0.5">Name</dt>
                    <dd className="text-slate-900 font-medium break-words dark:text-slate-100">
                      {sameTypeConflictOneIdPerson?.fullname
                        || sameTypeConflictOneIdPerson?.autofill?.fullname
                        || sameTypeConflictPartner?.fullname
                        || sameTypeConflictPartner?.company_name
                        || sameTypeConflictPartner?.autofill?.fullname
                        || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 uppercase tracking-wider text-[10px] mb-0.5">Partner type</dt>
                    <dd className="text-slate-900 font-medium dark:text-slate-100">
                      {partnerTypeDisplayLabel(
                        sameTypeConflictPartner?.partner_type
                          || sameTypeConflictPartner?.customer_type
                          || selectedType,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 uppercase tracking-wider text-[10px] mb-0.5">Email</dt>
                    <dd className="text-slate-800 break-all dark:text-slate-200">
                      {sameTypeConflictOneIdPerson?.email
                        || sameTypeConflictOneIdPerson?.autofill?.email
                        || sameTypeConflictPartner?.email
                        || sameTypeConflictPartner?.autofill?.email
                        || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 uppercase tracking-wider text-[10px] mb-0.5">Phone</dt>
                    <dd className="text-slate-800 break-all dark:text-slate-200">
                      {sameTypeConflictOneIdPerson?.phone
                        || sameTypeConflictOneIdPerson?.autofill?.phone
                        || sameTypeConflictPartner?.phone
                        || sameTypeConflictPartner?.autofill?.phone
                        || '—'}
                    </dd>
                  </div>
                  {(sameTypeConflictPartner?.partner_id
                    || sameTypeConflictPartner?.oneid
                    || sameTypeConflictOneIdPerson?.oneid) && (
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500 uppercase tracking-wider text-[10px] mb-0.5">Reference</dt>
                      <dd className="text-slate-700 font-mono text-[11px] break-all dark:text-slate-300">
                        {sameTypeConflictPartner?.partner_id
                          ? `ID ${sameTypeConflictPartner.partner_id}`
                          : null}
                        {sameTypeConflictPartner?.partner_id
                          && (sameTypeConflictPartner?.oneid || sameTypeConflictOneIdPerson?.oneid)
                          ? ' · '
                          : null}
                        {(sameTypeConflictPartner?.oneid || sameTypeConflictOneIdPerson?.oneid)
                          ? `OneID ${sameTypeConflictPartner?.oneid || sameTypeConflictOneIdPerson?.oneid}`
                          : null}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end pt-1">
              {selectedType === 'RETAILER' && (sameTypeConflictPartner?.partner_id || sameTypeConflictPartner?._id) ? (
                <button
                  type="button"
                  className="btn-primary w-full sm:w-auto min-h-[44px] px-5"
                  onClick={beginAddShopToExistingRetailer}
                  data-lookup-action="add-another-shop"
                >
                  Add Another Shop
                </button>
              ) : null}
              {canViewPartnerDirectory && sameTypeConflictViewHref ? (
                <Link
                  to={sameTypeConflictViewHref}
                  className="btn-secondary w-full sm:w-auto min-h-[44px] px-5 inline-flex items-center justify-center"
                  data-lookup-action="view-profile"
                >
                  View Profile
                </Link>
              ) : null}
            </div>
            {!canViewPartnerDirectory && (
              <p className="text-[11px] text-slate-500">
                You do not have permission to open the partner directory.
              </p>
            )}
            {canViewPartnerDirectory && !sameTypeConflictViewHref && (
              <p className="text-[11px] text-slate-500">
                Partner details are shown above. A directory detail page is not available for this partner type
                {selectedType === 'DISTRIBUTOR' ? ' (Distributor profile route is not implemented).' : '.'}
              </p>
            )}
          </div>
        )}

      </FormSection>
      )}

      {wizardStep === 1 && !hasSameTypeConflict && (
        <>
          {!isMultiSiteAttachFlow && renderShopBusinessSection(false)}

          {/* Section B — Primary Person / OneID Details */}
          <FormSection className="register-form-section">
            {(isMultiSiteAttachFlow || isInstallerAttachFlow) && (
              <WizardProgress step={1} totalSteps={wizardTotalSteps} stepLabels={wizardStepLabels} />
            )}
            {isRetailerAttachFlow && lookupResult?.has_oneid_account === true && (
              <div className="register-notice-sky mb-3" role="status">
                OneID profile found — person details are locked from OneID. Continue to add shop information for this retailer.
              </div>
            )}
            {isDistributorAttachFlow && lookupResult?.has_oneid_account === true && (
              <div className="register-notice-sky mb-3" role="status">
                Pulled from the verified OneID profile. Edit it in OneID, not here. Continue to complete the distributor business profile and warehouses.
              </div>
            )}
            {isCorporateAttachFlow && lookupResult?.has_oneid_account === true && (
              <div className="register-notice-sky mb-3" role="status">
                OneID profile found — person details are locked from OneID. Continue to complete the corporate business profile and offices.
              </div>
            )}
            {isInstallerAttachFlow && lookupResult?.has_oneid_account === true && (
              <div className="register-notice-sky mb-3" role="status">
                OneID profile found — person details are locked from OneID. Continue to CNIC identity and work location.
              </div>
            )}
            <div className="flex items-center gap-2 pb-2 border-b border-slate-600/40">
              <h3 className="register-form-section-title !pb-0 !border-b-0 flex-1 min-w-0">
                {isDistributorAttachFlow
                  ? 'Identity'
                  : (usesOneId ? 'Primary Person / OneID Details' : 'Identification')}
              </h3>
              {usesOneId && (
                <GrantRoleSectionHint roleCode={grantRoleCode} customerTypeKey={selectedType} />
              )}
            </div>
            <div className="register-form-grid">
              <FormInput
                label="Full Name"
                required
                helperText={oneIdProfileLocked
                  ? 'Locked from OneID profile'
                  : `${schema.fullname_min_length || 3}–${schema.fullname_max_length || 49} characters`}
                name="fullname"
                value={form.fullname}
                onChange={onInput}
                onBlur={handleBlur}
                error={showFieldError('fullname')}
                placeholder="Muhammad Ali"
                autoComplete="name"
                maxLength={schema.fullname_max_length || 49}
                disabled={oneIdProfileLocked}
                readOnly={oneIdProfileLocked}
              />

              <FormInput
                label="Email Address"
                required={false}
                optional
                helperText={
                  oneIdProfileLocked
                    ? 'Locked from OneID profile'
                    : (usesOneId
                      ? 'Optional — needed if you want OneID login credentials emailed to the partner'
                      : 'Optional')
                }
                name="email"
                value={form.email}
                onChange={onInput}
                onBlur={handleBlur}
                error={showFieldError('email')}
                type="email"
                placeholder="ali@example.com"
                autoComplete="email"
                disabled={oneIdProfileLocked}
                readOnly={oneIdProfileLocked}
              />

              {usesOneId && (
                <FormField
                  label="Country"
                  htmlFor="country_code"
                  required
                  helperText={oneIdProfileLocked
                    ? 'Locked from OneID profile'
                    : 'Search by country name or ISO code (e.g. PK). Sent to OneID as a 2-letter code.'}
                  error={showFieldError('country_code')}
                >
                  <DarkSelect
                    inputId="country_code"
                    name="country_code"
                    value={form.country_code}
                    onChange={onCountryCodeChange}
                    onBlur={handleSelectBlur('country_code')}
                    options={countryOptions}
                    placeholder={countriesLoading ? 'Loading…' : 'Select country'}
                    isLoading={countriesLoading}
                    isDisabled={oneIdProfileLocked}
                    hasError={Boolean(showFieldError('country_code'))}
                    filterOption={filterCountryOption}
                  />
                </FormField>
              )}

              <FormField
                label="Mobile Number"
                htmlFor="register-phone"
                required={
                  usesOneId
                  || selectedType === 'INSTALLER'
                  || selectedType === 'END_USER'
                  || isRequired(fieldReq(typeConfig, 1, 'phone'))
                }
                optional={!(
                  usesOneId
                  || selectedType === 'INSTALLER'
                  || selectedType === 'END_USER'
                  || isRequired(fieldReq(typeConfig, 1, 'phone'))
                )}
                helperText={
                  oneIdProfileLocked
                    ? 'Locked from OneID profile — phone verification is not required.'
                    : (phoneVerificationRequired
                      ? 'Phone verification is required when email is not provided.'
                      : (usesOneId
                        ? 'Local format (e.g. 03001234567). Normalized to E.164 for OneID using the selected country. Verification is optional when email is provided.'
                        : 'Local format, e.g. 03001234567. Verification is optional when email is provided.'))
                }
                error={showFieldError('phone')}
              >
                <div className="flex flex-col sm:flex-row gap-2 sm:items-stretch">
                  <input
                    id="register-phone"
                    name="phone"
                    value={form.phone}
                    onChange={onInput}
                    onBlur={handleBlur}
                    type="tel"
                    placeholder="03001234567"
                    autoComplete="tel"
                    disabled={oneIdProfileLocked}
                    readOnly={oneIdProfileLocked}
                    aria-invalid={Boolean(showFieldError('phone')) || undefined}
                    className={joinClasses('input flex-1 min-w-0', showFieldError('phone') && 'input-error', oneIdProfileLocked && 'opacity-70 cursor-not-allowed')}
                  />
                  {!oneIdProfileLocked && (isPhoneVerifiedForCurrent ? (
                    <button
                      type="button"
                      disabled
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 cursor-default min-h-[40px] shrink-0"
                    >
                      Verified
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-brand-600 hover:bg-brand-500 text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed min-h-[40px] shrink-0"
                      disabled={!String(form.phone || '').trim() || Boolean(validatePhone(form.phone, 'Mobile number'))}
                      title={
                        String(form.phone || '').trim()
                          ? 'Send OTP to verify this phone'
                          : 'Enter a mobile number first'
                      }
                      onClick={() => {
                        const phoneErr = validatePhone(form.phone, 'Mobile number');
                        if (phoneErr) {
                          setFieldErrors((prev) => ({ ...prev, phone: phoneErr }));
                          setTouched((prev) => ({ ...prev, phone: true }));
                          showErrorToast(phoneErr, 'Invalid phone');
                          return;
                        }
                        setPhoneVerifyOpen(true);
                      }}
                    >
                      Verify Phone
                    </button>
                  ))}
                </div>
              </FormField>

              {usesOneId && (
                <>
                  <FormField
                    label="Date of Birth"
                    htmlFor="dob"
                    required
                    helperText={oneIdProfileLocked
                      ? 'Locked from OneID profile'
                      : 'Select date of birth (stored as YYYY-MM-DD for OneID).'}
                    error={showFieldError('dob')}
                  >
                    <DatePicker
                      id="dob"
                      name="dob"
                      value={form.dob}
                      onChange={onInput}
                      onBlur={handleBlur}
                      disabled={oneIdProfileLocked}
                      placeholder="dd/mm/yyyy"
                      min={DOB_MIN_ISO}
                      max={dobMaxIso()}
                      clearable={!oneIdProfileLocked}
                      aria-invalid={Boolean(showFieldError('dob')) || undefined}
                      inputClassName={showFieldError('dob') ? 'input-error' : undefined}
                    />
                  </FormField>

                  <FormField
                    label="Gender"
                    htmlFor="gender"
                    required
                    helperText={oneIdProfileLocked
                      ? 'Locked from OneID profile'
                      : 'Required by OneID (Male, Female, or Other)'}
                    error={showFieldError('gender')}
                  >
                    <DarkSelect
                      inputId="gender"
                      name="gender"
                      value={form.gender}
                      onChange={onInput}
                      onBlur={handleSelectBlur('gender')}
                      options={GENDER_OPTIONS}
                      placeholder="Select Gender"
                      isDisabled={oneIdProfileLocked}
                      hasError={Boolean(showFieldError('gender'))}
                    />
                  </FormField>
                </>
              )}

            </div>
          </FormSection>

          <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-2 w-full sm:justify-end">
            <button
              type="button"
              className="btn-secondary w-full sm:w-auto min-h-[36px] px-4 py-1.5 text-sm"
              onClick={() => {
                // Leaving OneID / returning to lookup forgets all filled progress.
                clearWizardProgressForLookup({ keepLookupInputs: false, goToLookupStep: true });
                setSuccessToast(null);
              }}
            >
              Back to lookup
            </button>
            <button
              type="button"
              className="btn-primary w-full sm:w-auto min-h-[36px] px-4 py-1.5 text-sm"
              disabled={blockRegister || (cnicUploadBusy && !isInstallerAttachFlow)}
              title={
                !isStep1Valid
                  ? 'Fill required OneID fields (date of birth and gender) to continue'
                  : undefined
              }
              onClick={handleContinueStep1}
            >
              {cnicUploadBusy && !isInstallerAttachFlow
                ? 'Uploading CNIC…'
                : (isMultiSiteAttachFlow
                  ? 'Continue to business profile'
                  : (isInstallerAttachFlow ? 'Continue to CNIC' : 'Continue'))}
            </button>
          </div>
        </>
      )}

      {wizardStep === 2 && isInstallerAttachFlow && !hasSameTypeConflict && (
        <>
          <FormSection className="register-form-section" data-installer-cnic-step>
            <WizardProgress step={2} totalSteps={wizardTotalSteps} stepLabels={wizardStepLabels} />
            <div className="flex items-center gap-2 pb-2 border-b border-slate-600/40">
              <h3 className="register-form-section-title !pb-0 !border-b-0 flex-1 min-w-0">
                CNIC Identity
              </h3>
              <SectionInfoHint
                label="Sensitive identity data notice"
                text="CNIC number and scan are sensitive identity documents. Collect only for verification, handle securely, and do not share outside authorized use."
              />
            </div>
            <div
              className="register-notice-amber"
              role="note"
            >
              <p className="font-medium text-amber-900 flex items-center gap-2 dark:text-amber-400 capitalize">
                <Icon name="warning" className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                Sensitive Identity Data
              </p>
              <p className="mt-1.5 text-amber-900 dark:text-amber-200 capitalize">
                Collect the CNIC number and optional Front / Back scans (photo or PDF) to verify
                installer identity. Treat these as confidential — use only for onboarding verification
                and authorized compliance checks.
              </p>
              <p className="mt-1.5 text-amber-800 dark:text-amber-300 capitalize">
                Accepted scan formats: {CNIC_SCAN_FORMAT_HINT}.
              </p>
            </div>
            <div className="register-form-grid pt-3">
              <FormInput
                label="CNIC Number"
                required={isRequired(fieldReq(typeConfig, 1, 'cnic_number'))}
                optional={!isRequired(fieldReq(typeConfig, 1, 'cnic_number'))}
                helperText="13 digits — format 12345-1234567-1"
                name="cnic_number"
                value={form.cnic_number}
                onChange={(e) => {
                  setClientError(null);
                  clearFieldError('cnic_number');
                  setForm((f) => ({ ...f, cnic_number: normalizeCnicInput(e.target.value) }));
                }}
                onBlur={handleBlur}
                error={showFieldError('cnic_number')}
                placeholder="12345-1234567-1"
                inputMode="numeric"
                autoComplete="off"
                maxLength={15}
              />
              {!isHidden(fieldReq(typeConfig, 1, 'cnic_picture_url')) && (
                <div className="sm:col-span-2 space-y-3">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-white min-w-0">
                      CNIC Scans
                    </p>
                    <SectionInfoHint
                      align="start"
                      label="CNIC scans help"
                      text={`Upload front and back separately for clearer verification. ${CNIC_SCAN_FORMAT_HINT}.`}
                    />
                  </div>
                  {showFieldError('cnic_scan_front') && (
                    <p className="text-red-400 text-xs">{showFieldError('cnic_scan_front')}</p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {CNIC_SCAN_SIDES.map((side) => {
                      const slot = cnicSlotState[side.key] || {};
                      const fileUrl = String(form[side.field] || '').trim();
                      const meta = slot.meta;
                      const pending = Boolean(slot.pending);
                      const error = slot.error || null;
                      const inputId = `cnic_scan_file_${side.key}`;
                      const hasFile = Boolean(fileUrl || meta || pending);
                      const isPdf = Boolean(
                        meta?.isPdf || (fileUrl && /\.pdf(\?|$)/i.test(fileUrl))
                      );
                      return (
                        <FormField
                          key={side.key}
                          label={side.label}
                          htmlFor={inputId}
                          optional={!isRequired(fieldReq(typeConfig, 1, 'cnic_picture_url'))}
                          required={false}
                          error={error}
                        >
                          <div className="space-y-3">
                            <input
                              id={inputId}
                              type="file"
                              accept={CNIC_SCAN_ACCEPT}
                              onChange={(e) => handleCnicScanFile(side.key, side.field, e)}
                              disabled={pending}
                              className="sr-only"
                            />
                            <button
                              type="button"
                              className="btn-secondary text-sm min-h-[36px] px-4 py-1.5 w-full"
                              onClick={() => document.getElementById(inputId)?.click()}
                              disabled={pending}
                            >
                              {pending
                                ? 'Uploading…'
                                : (fileUrl || meta ? `Replace ${side.label}` : `Choose ${side.label}`)}
                            </button>

                            {hasFile && (
                              <div
                                className={`shop-picture-slot${error ? ' shop-picture-slot--error' : ' shop-picture-slot--filled'}`}
                              >
                                <div className="shop-picture-slot__preview">
                                  {isPdf ? (
                                    <span className="shop-picture-slot__placeholder px-2">
                                      <Icon name="note" className="w-5 h-5 mx-auto mb-1 text-slate-400" />
                                      PDF
                                    </span>
                                  ) : (
                                    <img
                                      src={meta?.previewUrl || fileUrl}
                                      alt={`${side.label} preview`}
                                      className="shop-picture-slot__img"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  )}
                                  {pending && (
                                    <span className="shop-picture-slot__overlay">Uploading…</span>
                                  )}
                                  {!pending && (fileUrl || meta) && (
                                    <>
                                      <button
                                        type="button"
                                        className="shop-picture-slot__remove"
                                        aria-label={`Remove ${side.label}`}
                                        title="Remove"
                                        onClick={() => handleRemoveCnicScan(side.key, side.field)}
                                      >
                                        <Icon name="x" className="w-3.5 h-3.5" />
                                      </button>
                                      {(meta?.previewUrl || fileUrl) && !isPdf && (
                                        <button
                                          type="button"
                                          className="shop-picture-slot__view"
                                          aria-label={`View ${side.label}`}
                                          title="View"
                                          onClick={() => setCnicViewerUrl(meta?.previewUrl || fileUrl)}
                                        >
                                          <Icon name="eye" className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                                <div className="shop-picture-slot__meta min-w-0">
                                  <p
                                    className="shop-picture-slot__name"
                                    title={meta?.name || (fileUrl ? `${side.label} uploaded` : '')}
                                  >
                                    {pending
                                      ? `Uploading ${side.label}…`
                                      : (meta?.name
                                        ? `${meta.name}${meta.size ? ` (${formatCnicScanSize(meta.size)})` : ''}`
                                        : (fileUrl ? `${side.label} uploaded` : 'Selected'))}
                                  </p>
                                  {(fileUrl || meta?.previewUrl) && !pending && (
                                    isPdf && fileUrl ? (
                                      <a
                                        href={fileUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-sky-400 hover:text-sky-300 text-xs font-semibold underline underline-offset-2"
                                      >
                                        Open
                                      </a>
                                    ) : (
                                      <button
                                        type="button"
                                        className="text-sky-400 hover:text-sky-300 text-xs font-semibold underline underline-offset-2"
                                        onClick={() => setCnicViewerUrl(meta?.previewUrl || fileUrl)}
                                      >
                                        Open
                                      </button>
                                    )
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </FormField>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            {cnicViewerUrl && (
              <div
                className="shop-picture-viewer"
                role="dialog"
                aria-modal="true"
                aria-label="CNIC scan preview"
                onClick={() => setCnicViewerUrl(null)}
              >
                <button
                  type="button"
                  className="shop-picture-viewer__close"
                  aria-label="Close preview"
                  onClick={() => setCnicViewerUrl(null)}
                >
                  <Icon name="x" className="w-4 h-4" />
                </button>
                <img
                  src={cnicViewerUrl}
                  alt="CNIC scan preview"
                  className="shop-picture-viewer__img"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            )}
          </FormSection>
          <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-2 w-full sm:justify-end">
            <button
              type="button"
              className="btn-secondary w-full sm:w-auto min-h-[44px] px-5"
              onClick={() => { setWizardStep(1); setClientError(null); setSubmitAttempted(false); }}
            >
              Back
            </button>
            <button
              type="button"
              className="btn-primary w-full sm:w-auto min-h-[44px] px-5"
              disabled={blockRegister || cnicUploadBusy}
              onClick={handleContinueInstallerCnic}
            >
              {cnicUploadBusy ? 'Uploading CNIC…' : 'Continue to location'}
            </button>
          </div>
        </>
      )}

      {wizardStep === 2 && isDistributorAttachFlow && !hasSameTypeConflict && (
        <DistributorBusinessProfileStep
          form={form}
          onInput={onInput}
          handleBlur={handleBlur}
          handleSelectBlur={handleSelectBlur}
          showFieldError={showFieldError}
          clearFieldError={clearFieldError}
          businessTypeOptions={businessTypeOptions}
          paymentTermsOptions={paymentTermsOptions}
          taxRegistrationType={taxRegistrationType}
          onTaxRegistrationTypeChange={handleTaxRegistrationTypeChange}
          wizardTotalSteps={wizardTotalSteps}
          wizardStepLabels={wizardStepLabels}
          onBack={() => { setWizardStep(1); setClientError(null); }}
          onContinue={handleContinueDistributorBusiness}
          lookupHasOneId={lookupResult?.has_oneid_account === true}
          lookupHasRetailerRole={Boolean(
            lookupResult?.roles?.includes?.('RETAILER')
            || lookupResult?.has_retailer_role
            || lookupResult?.other_type_roles?.includes?.('RETAILER')
            || lookupResult?.existing_roles?.includes?.('RETAILER'),
          )}
        />
      )}

      {wizardStep === 2 && isCorporateAttachFlow && !hasSameTypeConflict && (
        <>
          {renderShopBusinessSection(true)}
          <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-2 w-full sm:justify-end">
            <button type="button" className="btn-secondary w-full sm:w-auto min-h-[44px] px-5" onClick={() => { setWizardStep(1); setClientError(null); }}>
              Back
            </button>
            <button type="button" className="btn-primary w-full sm:w-auto min-h-[44px] px-5" onClick={handleContinueBusiness}>
              Continue to offices
            </button>
          </div>
        </>
      )}

      {wizardStep === 2 && isRetailerAttachFlow && !addShopMode && !hasSameTypeConflict && (
        <>
          {renderShopBusinessSection(true)}
          <FormSection className="register-form-section">
            <div className="register-form-grid">
              <FormField
                label="Business type"
                required
                helperText="Legal structure of the business (not the sales channel)."
                error={showFieldError('business_type')}
              >
                <DarkSelect
                  name="business_type"
                  value={form.business_type}
                  onChange={onInput}
                  onBlur={handleSelectBlur('business_type')}
                  options={businessTypeOptions.map((o) => ({ value: o.key, label: o.label }))}
                  placeholder="Select business type"
                  isSearchable={false}
                  hasError={Boolean(showFieldError('business_type'))}
                />
              </FormField>
              <FormField
                label="Retailer scale"
                required
                helperText="Single shop, multi-shop chain, or enterprise."
                error={showFieldError('retailer_scale')}
              >
                <DarkSelect
                  name="retailer_scale"
                  value={form.retailer_scale}
                  onChange={(e) => {
                    onInput(e);
                    clearFieldError('ntn_number');
                  }}
                  onBlur={handleSelectBlur('retailer_scale')}
                  options={retailerScaleOptions.map((o) => ({ value: o.key, label: o.label }))}
                  placeholder="Select retailer scale"
                  isSearchable={false}
                  hasError={Boolean(showFieldError('retailer_scale'))}
                />
              </FormField>
              <FormField
                label="Product categories sold"
                optional
                helperText="What this retailer sells from your catalog. Pick one or more from the list."
              >
                <DarkSelect
                  name="product_category_pick"
                  value=""
                  onChange={(e) => {
                    const key = String(e?.target?.value || '').trim();
                    if (key) toggleProductCategory(key);
                  }}
                  options={productCategoryOptions
                    .filter((o) => !productCategories.includes(o.key))
                    .map((o) => ({ value: o.key, label: o.label }))}
                  placeholder={productCategories.length ? 'Add another product category' : 'Select product category'}
                  isSearchable={false}
                />
              </FormField>
            </div>
            {productCategories.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {productCategories.map((key) => {
                  const label = productCategoryOptions.find((o) => o.key === key)?.label || key;
                  return (
                    <button
                      key={key}
                      type="button"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/50 bg-surface-900/60 px-2.5 py-1 text-xs text-slate-200 hover:border-rose-400/40"
                      onClick={() => toggleProductCategory(key)}
                      title="Remove"
                    >
                      {label}
                      <span className="text-slate-500">×</span>
                    </button>
                  );
                })}
              </div>
            )}
          </FormSection>

          {(typeConfig.size_classification !== false || typeConfig.business_categories !== false) && (
            <FormSection className="register-form-section">
              {typeConfig.size_classification !== false && (
                <>
                  <h3 className="register-form-section-title">Size classification</h3>
                  <p className="text-xs text-slate-400 mb-3 normal-case">
                    Optional inputs used to score Small / Medium / Large.
                  </p>
                  <div className="register-form-grid">
                    <FormInput label="Employees" name="employees" type="number" min="0" value={form.employees} onChange={onInput} optional />
                    <FormInput label="Branches" name="branches" type="number" min="0" value={form.branches} onChange={onInput} optional />
                    <FormInput label="Monthly Revenue (PKR)" name="monthly_revenue_pkr" type="number" min="0" value={form.monthly_revenue_pkr} onChange={onInput} optional />
                    <FormInput label="Monthly Purchase (PKR)" name="monthly_purchase_pkr" type="number" min="0" value={form.monthly_purchase_pkr} onChange={onInput} optional />
                    <FormInput label="Inventory Value (PKR)" name="inventory_value_pkr" type="number" min="0" value={form.inventory_value_pkr} onChange={onInput} optional />
                  </div>
                  <p className="text-xs text-slate-500 mt-2 normal-case">
                    Shop size (sq ft) is collected per shop on the Shops step.
                  </p>
                </>
              )}
              {typeConfig.business_categories !== false && (
                <div className="space-y-3 pt-4">
                  <h3 className="register-form-section-title !pb-0 !border-b-0">Business category</h3>
                  <p className="text-xs text-slate-400 normal-case">
                    Industry vertical for pricing/docs (e.g. Electronics Retailer). Different from Business type and Product categories.
                  </p>
                  <FormField label="Business category" optional>
                    <DarkSelect
                      name="business_category_pick"
                      value=""
                      onChange={(e) => {
                        const key = String(e?.target?.value || '').trim();
                        if (key) toggleCategory(key);
                      }}
                      options={businessCategories
                        .filter((o) => !categoryTags.includes(o.key))
                        .map((o) => ({ value: o.key, label: o.label }))}
                      placeholder={categoryTags.length ? 'Add another business category' : 'Select business category'}
                      isSearchable
                    />
                  </FormField>
                  {categoryTags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {categoryTags.map((key) => {
                        const label = businessCategories.find((o) => o.key === key)?.label || key;
                        return (
                          <button
                            key={key}
                            type="button"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/50 bg-surface-900/60 px-2.5 py-1 text-xs text-slate-200 hover:border-rose-400/40"
                            onClick={() => toggleCategory(key)}
                            title="Remove"
                          >
                            {label}
                            <span className="text-slate-500">×</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {renderCustomCategoryLabelsEditor()}
                  {categorySoftWarning && (
                    <p className="text-amber-300/90 text-xs">{categorySoftWarning}</p>
                  )}
                </div>
              )}
            </FormSection>
          )}
          <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-2 w-full sm:justify-end">
            <button type="button" className="btn-secondary w-full sm:w-auto min-h-[44px] px-5" onClick={() => { setWizardStep(1); setClientError(null); }}>
              Back
            </button>
            <button type="button" className="btn-primary w-full sm:w-auto min-h-[44px] px-5" onClick={handleContinueBusiness}>
              Continue
            </button>
          </div>
        </>
      )}

      {wizardStep === 3 && isDistributorAttachFlow && !hasSameTypeConflict && (
        <DistributorCoverageAreasStep
          coverageAreas={coverageAreas}
          onCoverageChange={(index, patch) => {
            setCoverageAreas((prev) => prev.map((area, i) => (
              i === index ? { ...area, ...patch } : area
            )));
          }}
          onAddCoverage={() => {
            setCoverageAreas((prev) => {
              const last = prev[prev.length - 1] || {};
              return [
                ...prev,
                createEmptyCoverageDraft({
                  country_code: last.country_code || form.country_code || 'PK',
                  country: last.country || form.country || '',
                  province: last.province || '',
                }),
              ];
            });
          }}
          onRemoveCoverage={(index) => {
            setCoverageAreas((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
          }}
          showFieldError={showFieldError}
          clearFieldError={clearFieldError}
          countryOptions={countryOptions}
          countriesLoading={countriesLoading}
          filterCountryOption={filterCountryOption}
          wizardTotalSteps={wizardTotalSteps}
          wizardStepLabels={wizardStepLabels}
          onBack={() => { setWizardStep(2); setClientError(null); }}
          onContinue={handleContinueDistributorCoverage}
        />
      )}

      {wizardStep === 4 && isDistributorAttachFlow && !hasSameTypeConflict && (
        <DistributorWarehousesStep
          warehouses={distributorWarehouses}
          onWarehouseChange={updateDistributorWarehouseDraft}
          onAddWarehouse={addDistributorWarehouseDraft}
          onRemoveWarehouse={removeDistributorWarehouseDraft}
          showFieldError={showFieldError}
          clearFieldError={clearFieldError}
          countryOptions={countryOptions}
          countriesLoading={countriesLoading}
          filterCountryOption={filterCountryOption}
          onboardWarehousesMax={onboardWarehousesMax}
          setShopUploadBusy={setShopUploadBusy}
          wizardTotalSteps={wizardTotalSteps}
          wizardStepLabels={wizardStepLabels}
          onBack={() => {
            setWizardStep(3);
            setClientError(null);
          }}
          onContinue={handleContinueDistributorWarehouses}
        />
      )}

      {((wizardStep === 3 && isRetailerAttachFlow && !addShopMode && !hasSameTypeConflict)
        || (wizardStep === 3 && isCorporateAttachFlow && !hasSameTypeConflict)
        || (wizardStep === 3 && isInstallerAttachFlow && !hasSameTypeConflict)
        || (wizardStep === 2 && addShopMode)
        || (wizardStep === 2 && !isMultiSiteAttachFlow && !isInstallerAttachFlow && !hasSameTypeConflict)) && (
        <>
        {false && isRetailerAttachFlow && !addShopMode && renderShopBusinessSection(true)}
        {(isRetailerAttachFlow || isCorporateAttachFlow) && (
          <FormSection className="register-form-section" data-retailer-shops-editor>
            {addShopMode ? (
              <WizardProgress step={1} totalSteps={wizardTotalSteps} stepLabels={wizardStepLabels} />
            ) : (
              <WizardProgress step={3} totalSteps={wizardTotalSteps} stepLabels={wizardStepLabels} />
            )}
            <div className="flex items-start justify-between gap-3 pb-2 border-b border-slate-600/40">
              <div className="min-w-0">
                <h3 className="register-form-section-title !pb-0 !border-b-0">
                  {addShopMode
                    ? 'Add shop'
                    : (isCorporateAttachFlow ? 'Offices' : 'Shops')}
                </h3>
                <p className="text-xs text-slate-400 mt-1 normal-case">
                  {addShopMode
                    ? `Adding an outlet to ${addShopRetailerLabel || 'this retailer'}${existingShopsCount ? ` (currently ${existingShopsCount})` : ''}. Each shop has its own location and POC.`
                    : (isCorporateAttachFlow
                      ? 'Add every office / site now (min 1, max 3 during onboarding). More offices can be added later on this record.'
                      : 'Add every branch now (min 1, max 3 during onboarding). More shops can be added later on this record.')}
                </p>
              </div>
              {!addShopMode && (
                <button
                  type="button"
                  className="btn-secondary text-sm min-h-[40px] px-4 inline-flex items-center gap-2 shrink-0"
                  onClick={addRetailerShopDraft}
                  disabled={retailerShops.length >= (addShopMode ? RETAILER_SHOPS_MAX : onboardShopsMax)}
                >
                  <Icon name="plus" className="w-4 h-4" />
                  {isCorporateAttachFlow ? 'Add office' : 'Add shop'}
                </button>
              )}
            </div>

            {retailerShops.length > 1 && !addShopMode && (
              <div
                className="flex flex-wrap items-center gap-1 pt-2"
                role="tablist"
                aria-label={isCorporateAttachFlow ? 'Offices' : 'Shops'}
              >
                {retailerShops.map((shop, index) => {
                  const draftName = String(shop.shop_name || '').trim();
                  const activeName = String(form.shop_name || '').trim();
                  const siteNoun = isCorporateAttachFlow ? 'Office' : 'Shop';
                  const label = (index === activeShopIndex ? activeName : draftName) || `${siteNoun} ${index + 1}`;
                  const active = index === activeShopIndex;
                  return (
                    <div
                      key={shop.client_key || `shop-${index}`}
                      role="tab"
                      aria-selected={active}
                      className={`inline-flex items-center gap-0.5 h-8 pl-2.5 pr-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                          : 'border-slate-600/50 bg-surface-900/40 text-slate-400 hover:text-slate-200 hover:border-slate-500'
                      }`}
                      onClick={() => selectRetailerShop(index)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectRetailerShop(index);
                        }
                      }}
                      tabIndex={0}
                    >
                      <span className="max-w-[9rem] truncate px-0.5">{label}</span>
                      <button
                        type="button"
                        className="relative inline-flex items-center justify-center w-6 h-6 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors group/remove"
                        aria-label={`Remove ${label}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          removeRetailerShopDraft(index);
                        }}
                      >
                        <Icon name="x" className="w-3.5 h-3.5" />
                        <span
                          role="tooltip"
                          className="pointer-events-none absolute left-1/2 top-full z-20 mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border border-surface-600/60 bg-surface-900 px-2 py-1 text-[10px] font-medium text-slate-200 opacity-0 shadow-lg transition-opacity group-hover/remove:opacity-100"
                        >
                          {isCorporateAttachFlow ? 'Remove this office' : 'Remove this shop'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="register-form-grid pt-3">
              <FormInput
                label={isCorporateAttachFlow ? 'Office Name' : 'Shop Name'}
                required
                name="shop_name"
                value={form.shop_name}
                onChange={onInput}
                onBlur={handleBlur}
                error={showFieldError('shop_name')}
                placeholder={isCorporateAttachFlow
                  ? 'Office name (e.g. Head Office — Gulberg)'
                  : 'Shop name (e.g. Branch 2 - Gulberg)'}
              />
              {!isCorporateAttachFlow && (
                <>
                  <FormField label="Shop format" optional>
                    <DarkSelect
                      name="shop_format"
                      value={form.shop_format}
                      onChange={onInput}
                      options={shopFormatOptions.map((o) => ({ value: o.key, label: o.label }))}
                      placeholder="Select shop format"
                      isSearchable={false}
                      isClearable
                    />
                  </FormField>
                  <FormInput
                    label="Shop Size (Sq Ft)"
                    optional
                    name="shop_size_sqft"
                    type="number"
                    min="0"
                    value={form.shop_size_sqft}
                    onChange={onInput}
                    onBlur={handleBlur}
                    error={showFieldError('shop_size_sqft')}
                    placeholder="e.g. 1200"
                    helperText="Optional. Used for retailer size classification (largest shop wins)."
                  />
                </>
              )}
            </div>

            <div className="pt-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <h4 className="text-sm font-medium text-white">
                    {isCorporateAttachFlow ? 'Office POC' : 'Shop POC'}
                  </h4>
                  <SectionInfoHint
                    label={isCorporateAttachFlow ? 'Office POC help' : 'Shop POC help'}
                    text={isCorporateAttachFlow
                      ? 'Primary and optional extra points of contact for this office only. Different offices can have different POCs. These are not OneID logins.'
                      : 'Primary and optional extra points of contact for this shop only. Different shops can have different POCs. These are not OneID logins.'}
                  />
                </div>
                <button
                  type="button"
                  className="btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5 shrink-0"
                  onClick={addShopAdditionalPoc}
                  disabled={(form.additional_pocs || []).length >= SHOP_ADDITIONAL_POCS_MAX}
                >
                  <Icon name="plus" className="w-3.5 h-3.5" />
                  Add another POC
                </button>
              </div>

              <div className="rounded-xl border border-surface-600/40 bg-surface-900/40 p-4 space-y-3">
                <p className="text-xs font-medium text-slate-300">Primary POC</p>
                <div className="register-form-grid">
                  <FormInput
                    label="POC Full Name"
                    required
                    name="poc_fullname"
                    value={form.poc_fullname}
                    onChange={onInput}
                    onBlur={handleBlur}
                    error={showFieldError('poc_fullname')}
                    placeholder="Ali Khan"
                  />
                  <FormInput
                    label="POC Designation"
                    optional
                    name="poc_designation"
                    value={form.poc_designation}
                    onChange={onInput}
                    onBlur={handleBlur}
                    placeholder="Store Manager"
                  />
                  <FormInput
                    label="POC Email"
                    optional
                    name="poc_email"
                    value={form.poc_email}
                    onChange={onInput}
                    onBlur={handleBlur}
                    error={showFieldError('poc_email')}
                    type="email"
                    placeholder="ali@example.com"
                  />
                  <FormInput
                    label="POC Phone"
                    optional
                    name="poc_phone"
                    value={form.poc_phone}
                    onChange={onInput}
                    onBlur={handleBlur}
                    type="tel"
                    placeholder="03009876543"
                  />
                </div>
              </div>

              {(form.additional_pocs || []).map((contact, index) => (
                <div
                  key={`shop-additional-poc-${index}`}
                  className="rounded-xl border border-surface-600/40 bg-surface-900/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-300">
                      Additional POC {index + 1}
                    </p>
                    <button
                      type="button"
                      className="btn-secondary text-xs min-h-[36px] px-3 inline-flex items-center gap-1.5"
                      onClick={() => removeShopAdditionalPoc(index)}
                      aria-label={`Remove additional POC ${index + 1}`}
                    >
                      <Icon name="trash" className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                  <div className="register-form-grid">
                    <FormInput
                      label="POC Full Name"
                      required
                      name={shopAdditionalPocFieldKey(index, 'fullname')}
                      value={contact.fullname}
                      onChange={(e) => onShopAdditionalPocChange(index, 'fullname', e.target.value)}
                      onBlur={() => handleShopAdditionalPocBlur(index, 'fullname')}
                      error={showFieldError(shopAdditionalPocFieldKey(index, 'fullname'))}
                      placeholder="Ali Khan"
                    />
                    <FormInput
                      label="POC Designation"
                      optional
                      name={shopAdditionalPocFieldKey(index, 'designation')}
                      value={contact.designation}
                      onChange={(e) => onShopAdditionalPocChange(index, 'designation', e.target.value)}
                      onBlur={() => handleShopAdditionalPocBlur(index, 'designation')}
                      placeholder="Assistant Manager"
                    />
                    <FormInput
                      label="POC Email"
                      optional
                      name={shopAdditionalPocFieldKey(index, 'email')}
                      value={contact.email}
                      onChange={(e) => onShopAdditionalPocChange(index, 'email', e.target.value)}
                      onBlur={() => handleShopAdditionalPocBlur(index, 'email')}
                      error={showFieldError(shopAdditionalPocFieldKey(index, 'email'))}
                      type="email"
                      placeholder="ali@example.com"
                    />
                    <FormInput
                      label="POC Phone"
                      optional
                      name={shopAdditionalPocFieldKey(index, 'phone')}
                      value={contact.phone}
                      onChange={(e) => onShopAdditionalPocChange(index, 'phone', e.target.value)}
                      onBlur={() => handleShopAdditionalPocBlur(index, 'phone')}
                      type="tel"
                      placeholder="03009876543"
                    />
                  </div>
                </div>
              ))}

              {(form.additional_pocs || []).length >= SHOP_ADDITIONAL_POCS_MAX && (
                <p className="text-xs text-slate-400">
                  Maximum of {SHOP_ADDITIONAL_POCS_MAX} additional POCs per {isCorporateAttachFlow ? 'office' : 'shop'}.
                </p>
              )}
            </div>
          </FormSection>
        )}
          {/* Secondary Contacts removed from retailer onboarding — shop POC covers per-outlet contact */}
        <FormSection className="register-form-section">
          {!isRetailerAttachFlow && !isCorporateAttachFlow && (
            <WizardProgress
              step={isInstallerAttachFlow ? 3 : 2}
              totalSteps={wizardTotalSteps}
              stepLabels={wizardStepLabels}
            />
          )}
          <h3 className="register-form-section-title">
            {isCorporateAttachFlow
              ? 'Office Location'
              : (isRetailerAttachFlow
                ? 'Shop Location'
                : (isInstallerAttachFlow ? 'Work Location' : 'Business / Location Profile'))}
          </h3>
          {locationLocked && (
            <div className="register-notice-sky">
              Existing profile found — reusing record, location fields are locked
            </div>
          )}

          <div className="register-form-grid">
            {!isHidden(fieldReq(typeConfig, 2, 'country')) && (
              <FormField
                label="Country"
                htmlFor="step2_country_code"
                required={isRequired(fieldReq(typeConfig, 2, 'country')) && !locationLocked}
                optional={!isRequired(fieldReq(typeConfig, 2, 'country'))}
                helperText={
                  locationLocked
                    ? 'Locked from existing profile'
                    : 'Changing country reloads provinces and cities.'
                }
                error={showFieldError('country') || showFieldError('country_code')}
              >
                <DarkSelect
                  inputId="step2_country_code"
                  name="country_code"
                  value={form.country_code}
                  onChange={onCountryCodeChange}
                  onBlur={handleSelectBlur('country_code')}
                  options={countryOptions}
                  placeholder={countriesLoading ? 'Loading…' : 'Select country'}
                  isLoading={countriesLoading}
                  isClearable={!locationLocked}
                  isDisabled={locationLocked}
                  hasError={Boolean(showFieldError('country') || showFieldError('country_code'))}
                  filterOption={filterCountryOption}
                />
              </FormField>
            )}

            {!isHidden(fieldReq(typeConfig, 2, 'province')) && (
              <FormField
                label="Province"
                htmlFor="province"
                required={isRequired(fieldReq(typeConfig, 2, 'province')) && !locationLocked}
                optional={!isRequired(fieldReq(typeConfig, 2, 'province'))}
                helperText={
                  locationLocked
                    ? 'Locked from existing profile'
                    : (useOneIdProvinceCityCascade
                      ? (citiesError
                        ? 'Could not load provinces for this country. Try again or change country.'
                        : ((citiesLoading || citiesFetching)
                          ? 'Loading provinces from OneID…'
                          : (!selectedGeoCountryId
                            ? 'Select a country to load provinces'
                            : (oneIdProvinceOptions.length === 0 && Array.isArray(apiCities)
                              ? (apiCities.length === 0
                                ? 'No cities returned for this country'
                                : 'No province data in city list for this country')
                              : undefined))))
                      : undefined)
                }
                error={showFieldError('province')}
              >
                <DarkSelect
                  inputId="province"
                  name="province"
                  value={form.province}
                  onChange={onInput}
                  onBlur={handleSelectBlur('province')}
                  options={useOneIdProvinceCityCascade ? oneIdProvinceOptions : []}
                  placeholder={
                    useOneIdProvinceCityCascade && (citiesLoading || citiesFetching)
                      ? 'Loading Provinces…'
                      : 'Select Province'
                  }
                  isLoading={useOneIdProvinceCityCascade && (citiesLoading || citiesFetching)}
                  isClearable={!locationLocked}
                  isDisabled={
                    locationLocked
                    || (useOneIdProvinceCityCascade
                      && (citiesLoading || citiesFetching || !selectedGeoCountryId || Boolean(citiesError)))
                  }
                  hasError={Boolean(showFieldError('province'))}
                />
              </FormField>
            )}

            {!isHidden(fieldReq(typeConfig, 2, 'city')) && (
              useOneIdProvinceCityCascade ? (
                <FormField
                  label="City"
                  htmlFor="city"
                  required={isRequired(fieldReq(typeConfig, 2, 'city')) && !locationLocked}
                  optional={!isRequired(fieldReq(typeConfig, 2, 'city'))}
                  helperText={
                    locationLocked
                      ? 'Locked from existing profile'
                      : ((citiesLoading || citiesFetching)
                        ? 'Loading cities from OneID…'
                        : (form.province
                          ? 'Cities shown for the selected province'
                          : 'Select a province first to load cities'))
                  }
                  error={showFieldError('city')}
                >
                  <DarkSelect
                    inputId="city"
                    name="city"
                    value={form.city}
                    onChange={onInput}
                    onBlur={handleSelectBlur('city')}
                    options={oneIdProvinceCityOptions}
                    placeholder={
                      (citiesLoading || citiesFetching)
                        ? 'Loading Cities…'
                        : (form.province ? 'Select City' : 'Select Province First')
                    }
                    isLoading={citiesLoading || citiesFetching}
                    isClearable={!locationLocked}
                    isDisabled={
                      locationLocked
                      || citiesLoading
                      || citiesFetching
                      || !form.province
                      || !selectedProvinceOption
                      || Boolean(citiesError)
                    }
                    hasError={Boolean(showFieldError('city'))}
                  />
                </FormField>
              ) : useCitySelect ? (
                <FormField
                  label="City"
                  htmlFor="city"
                  required={isRequired(fieldReq(typeConfig, 2, 'city')) && !locationLocked}
                  optional={!isRequired(fieldReq(typeConfig, 2, 'city'))}
                  error={showFieldError('city')}
                >
                  <DarkSelect
                    inputId="city"
                    name="city"
                    value={form.city}
                    onChange={onInput}
                    onBlur={handleSelectBlur('city')}
                    options={cityOptions}
                    placeholder={citiesLoading ? 'Loading Cities…' : 'Select City'}
                    isLoading={citiesLoading}
                    isClearable={!locationLocked}
                    isDisabled={locationLocked}
                    hasError={Boolean(showFieldError('city'))}
                  />
                </FormField>
              ) : (
                <FormInput
                  label="City"
                  required={isRequired(fieldReq(typeConfig, 2, 'city')) && !locationLocked}
                  optional={!isRequired(fieldReq(typeConfig, 2, 'city'))}
                  name="city"
                  value={form.city}
                  onChange={onInput}
                  onBlur={handleBlur}
                  error={showFieldError('city')}
                  placeholder="Karachi"
                  disabled={locationLocked}
                  helperText={
                    isInstaller && !selectedGeoCountryId
                      ? 'Select a country in Step 1 to load city list, or type the city name'
                      : undefined
                  }
                />
              )
            )}

            {!isHidden(fieldReq(typeConfig, 2, 'address')) && (
              <FormInput
                label={isInstaller ? 'Address' : 'Live Address'}
                required={isRequired(fieldReq(typeConfig, 2, 'address')) && !locationLocked}
                optional={!isRequired(fieldReq(typeConfig, 2, 'address'))}
                name="address"
                value={form.address}
                onChange={onInput}
                onBlur={handleBlur}
                error={showFieldError('address')}
                placeholder={isInstaller
                  ? 'Street / Area Address'
                  : (isCorporateAttachFlow ? 'Street / Office Address' : 'Street / Shop Address')}
                helperText={
                  locationLocked
                    ? `Country, province, and city are locked from the existing profile. You can still set the ${isCorporateAttachFlow ? 'office' : 'shop'} pin and street address.`
                    : (isInstaller
                      ? 'Enter the installer work or home address.'
                      : 'Filled from the map pin when you drop or drag it. You can still edit the text.')
                }
              />
            )}
          </div>

          {!isHidden(fieldReq(typeConfig, 2, 'location_pin')) && (
            <div className="pt-1">
              <button
                type="button"
                className="btn-secondary text-sm w-full sm:w-auto min-h-[44px] px-5"
                onClick={() => locationMapRef.current?.useCurrentLocation()}
                disabled={locationLocked || mapGeoPending}
              >
                {mapGeoPending ? 'Locating…' : 'Use Current Location'}
              </button>
            </div>
          )}

          <div className="register-form-grid">
            {!isHidden(fieldReq(typeConfig, 2, 'location_pin')) && (
              <>
                <FormField
                  label={isCorporateAttachFlow ? 'Office location on map' : 'Shop location on map'}
                  required={isRequired(fieldReq(typeConfig, 2, 'location_pin')) && !locationLocked}
                  optional={!isRequired(fieldReq(typeConfig, 2, 'location_pin'))}
                  helperText={isCorporateAttachFlow
                    ? 'Search for the office, use current location, or tap the map to drop a pin. Drag to fine-tune.'
                    : 'Search for the shop, use current location, or tap the map to drop a pin. Drag to fine-tune.'}
                  error={showFieldError('location_pin')}
                  className="sm:col-span-2"
                >
                  <div>
                    <LocationPinMap
                      ref={locationMapRef}
                      lat={form.lat}
                      lng={form.lng}
                      placeFocus={placeFocus}
                      onChange={handleLocationPinChange}
                      onAddressResolved={handleMapAddressResolved}
                      onGeoPendingChange={setMapGeoPending}
                      disabled={locationLocked}
                      countryCode={form.country_code || 'pk'}
                      hideToolbar
                      hideHint
                      searchPlaceholder={
                        isCorporateAttachFlow
                          ? 'Search office address, area, or landmark…'
                          : 'Search shop address, area, or landmark…'
                      }
                    />
                  </div>
                </FormField>
                <FormInput
                  label="Latitude"
                  required={isRequired(fieldReq(typeConfig, 2, 'location_pin')) && !locationLocked}
                  optional={!isRequired(fieldReq(typeConfig, 2, 'location_pin'))}
                  helperText="Filled from the map pin"
                  name="lat"
                  type="number"
                  step="any"
                  value={form.lat}
                  onChange={onInput}
                  onBlur={handleBlur}
                  error={showFieldError('lat')}
                  placeholder="24.8607"
                />
                <FormInput
                  label="Longitude"
                  required={isRequired(fieldReq(typeConfig, 2, 'location_pin')) && !locationLocked}
                  optional={!isRequired(fieldReq(typeConfig, 2, 'location_pin'))}
                  helperText="Filled from the map pin"
                  name="lng"
                  type="number"
                  step="any"
                  value={form.lng}
                  onChange={onInput}
                  onBlur={handleBlur}
                  error={showFieldError('lng')}
                  placeholder="67.0011"
                />
              </>
            )}
          </div>

          {!isHidden(fieldReq(typeConfig, 2, 'shop_pictures')) && (
            <ShopPictureUploader
              max={shopPictureMax}
              maxBytes={shopPictureMaxBytes}
              label={isCorporateAttachFlow ? 'Office Pictures' : undefined}
              values={{
                1: form.shop_picture_1,
                2: form.shop_picture_2,
                3: form.shop_picture_3,
                4: form.shop_picture_4,
                5: form.shop_picture_5,
              }}
              required={isRequired(fieldReq(typeConfig, 2, 'shop_pictures'))}
              optional={!isRequired(fieldReq(typeConfig, 2, 'shop_pictures'))}
              error={showFieldError('shop_pictures')}
              onChange={handleShopPictureChange}
              onBusyChange={setShopUploadBusy}
            />
          )}

          {isRetailerAttachFlow && (
            <div className="space-y-3 pt-4 mt-2 border-t border-slate-600/40">
              <div>
                <h4 className="text-sm font-medium text-white">Company banner on shop</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Choose one status. Upload a photo only when the company banner is already installed.
                </p>
              </div>
              <div className="space-y-2">
                <label className="flex items-start gap-3 rounded-lg border border-surface-600/40 bg-surface-900/40 px-3 py-2.5 cursor-pointer hover:border-brand-500/30">
                  <input
                    type="radio"
                    name="company_banner_status"
                    className="mt-0.5"
                    checked={form.company_banner_present === true}
                    onChange={() => setForm((f) => ({
                      ...f,
                      company_banner_present: true,
                      wants_company_banner: false,
                      wants_banner_image_url: '',
                    }))}
                  />
                  <span className="min-w-0">
                    <span className="block text-slate-200 text-xs font-medium">Already on this shop</span>
                    <span className="block text-slate-500 text-[11px] mt-0.5">
                      Banner is installed — upload a photo so it can be shown on the retailer profile.
                    </span>
                  </span>
                </label>
                {form.company_banner_present === true && (
                  <div className="pl-7">
                    <UploadedFileOpenField
                      value={form.company_banner_proof_url}
                      accept="image/*,application/pdf"
                      disabled={shopUploadBusy}
                      chooseLabel="Choose photo"
                      replaceLabel="Replace photo"
                      openLabel="Open"
                      error={showFieldError('company_banner_proof_url')}
                      onChange={(e) => handleSimpleDocUpload('company_banner_proof_url', e)}
                    />
                  </div>
                )}
                <label className="flex items-start gap-3 rounded-lg border border-surface-600/40 bg-surface-900/40 px-3 py-2.5 cursor-pointer hover:border-brand-500/30">
                  <input
                    type="radio"
                    name="company_banner_status"
                    className="mt-0.5"
                    checked={form.company_banner_present !== true && form.wants_company_banner === true}
                    onChange={() => setForm((f) => ({
                      ...f,
                      company_banner_present: false,
                      company_banner_proof_url: '',
                      wants_company_banner: true,
                      wants_banner_image_url: '',
                    }))}
                  />
                  <span className="min-w-0">
                    <span className="block text-slate-200 text-xs font-medium">Not installed — wants a banner</span>
                    <span className="block text-slate-500 text-[11px] mt-0.5">
                      No company banner on site; shop wants one added.
                    </span>
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-lg border border-surface-600/40 bg-surface-900/40 px-3 py-2.5 cursor-pointer hover:border-brand-500/30">
                  <input
                    type="radio"
                    name="company_banner_status"
                    className="mt-0.5"
                    checked={form.company_banner_present !== true && form.wants_company_banner !== true}
                    onChange={() => setForm((f) => ({
                      ...f,
                      company_banner_present: false,
                      company_banner_proof_url: '',
                      wants_company_banner: false,
                      wants_banner_image_url: '',
                    }))}
                  />
                  <span className="min-w-0">
                    <span className="block text-slate-200 text-xs font-medium">Not installed — does not want a banner</span>
                    <span className="block text-slate-500 text-[11px] mt-0.5">
                      No company banner on site; shop does not want one.
                    </span>
                  </span>
                </label>
              </div>
            </div>
          )}

          <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-2 w-full sm:justify-end">
            <button
              type="button"
              className="btn-secondary w-full sm:w-auto min-h-[44px] px-5"
              onClick={() => {
                // Keep shop/office drafts when leaving this step.
                if (isRetailerAttachFlow || isCorporateAttachFlow) commitActiveShopFromForm();
                setWizardStep(
                  ((isRetailerAttachFlow || isCorporateAttachFlow) && !addShopMode)
                    ? 2
                    : (isInstallerAttachFlow ? 2 : 1),
                );
                setClientError(null);
                setSubmitAttempted(false);
                setFieldErrors({});
              }}
            >
              Back
            </button>
            <button
              type="button"
              className="btn-primary w-full sm:w-auto min-h-[44px] px-5"
              disabled={blockRegister || shopUploadBusy || cnicUploadBusy || (isInstaller && registerMut.isPending) || addShopMut.isPending}
              onClick={handleContinueStep2}
            >
              {isInstaller
                ? (registerMut.isPending ? 'Registering…' : 'Register Installer')
                : selectedType === 'END_USER'
                  ? (registerMut.isPending ? 'Registering…' : 'Register End User')
                  : (addShopMode
                    ? (addShopMut.isPending ? 'Saving shop…' : 'Save shop')
                    : (shopUploadBusy || cnicUploadBusy
                      ? 'Uploading…'
                      : ((isRetailerAttachFlow || isCorporateAttachFlow)
                        ? 'Continue to Credit & Terms'
                        : 'Continue')))}
            </button>
          </div>
        </FormSection>
        </>
      )}

      {false && wizardStep === 2
        && selectedType === 'RETAILER'
        && !addShopMode
        && (
          typeConfig.size_classification !== false
          || typeConfig.business_categories !== false
        ) && (
        <FormSection className="register-form-section">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-600/40">
            <h3 className="register-form-section-title !pb-0 !border-b-0 flex-1 min-w-0">
              Size & Business Categories
            </h3>
            <SectionInfoHint
              label="Size and business categories help"
              text="Optional business profile details used for retailer classification and catalog relevance."
            />
          </div>

          {typeConfig.size_classification !== false && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-medium text-white">Size Classification Inputs</h4>
                <SectionInfoHint
                  label="Size classification help"
                  text="Company-level inputs for Small / Medium / Large. Shop size (sq ft) is entered per shop on the Shops step."
                />
              </div>
              <div className="register-form-grid">
                <FormInput label="Employees" name="employees" type="number" min="0" value={form.employees} onChange={onInput} optional />
                <FormInput label="Branches" name="branches" type="number" min="0" value={form.branches} onChange={onInput} optional />
                <FormInput label="Monthly Revenue (PKR)" name="monthly_revenue_pkr" type="number" min="0" value={form.monthly_revenue_pkr} onChange={onInput} optional />
                <FormInput label="Monthly Purchase (PKR)" name="monthly_purchase_pkr" type="number" min="0" value={form.monthly_purchase_pkr} onChange={onInput} optional />
                <FormInput label="Inventory Value (PKR)" name="inventory_value_pkr" type="number" min="0" value={form.inventory_value_pkr} onChange={onInput} optional />
              </div>
              {sizePreview && (
                <p className="text-xs text-slate-400">
                  {sizePreview.complete
                    ? (
                      <>
                        Preview size:{' '}
                        <span className="text-brand-300 font-medium">{sizePreview.label}</span>
                        {' '}(score {sizePreview.total})
                      </>
                    )
                    : `Size preview incomplete — ${sizePreview.scored}/${sizePreview.needed} inputs filled. Backend will classify when complete.`}
                </p>
              )}
            </div>
          )}

          {typeConfig.business_categories !== false && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-medium text-white">Business Categories</h4>
                <SectionInfoHint
                  label="Business categories help"
                  text="Search and select one or more. Other/Custom supports multiple labels. You may skip for now (soft warning only)."
                />
              </div>
              <FormField label="Business category" optional>
                <DarkSelect
                  name="business_category_pick_step2"
                  value=""
                  onChange={(e) => {
                    const key = String(e?.target?.value || '').trim();
                    if (key) toggleCategory(key);
                  }}
                  options={businessCategories
                    .filter((o) => !categoryTags.includes(o.key))
                    .map((o) => ({ value: o.key, label: o.label }))}
                  placeholder={categoryTags.length ? 'Add another business category' : 'Search or select business category'}
                  isSearchable
                />
              </FormField>
              {categoryTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {categoryTags.map((key) => {
                    const label = businessCategories.find((o) => o.key === key)?.label || key;
                    return (
                      <button
                        key={key}
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600/50 bg-surface-900/60 px-2.5 py-1 text-xs text-slate-200 hover:border-rose-400/40"
                        onClick={() => toggleCategory(key)}
                        title="Remove"
                      >
                        {label}
                        <span className="text-slate-500">×</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {renderCustomCategoryLabelsEditor()}
              {categorySoftWarning && (
                <p className="text-amber-300/90 text-xs">{categorySoftWarning}</p>
              )}
            </div>
          )}

          <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-2 w-full sm:justify-end">
            <button
              type="button"
              className="btn-secondary w-full sm:w-auto min-h-[44px] px-5"
              onClick={() => {
                setWizardStep(1);
                setClientError(null);
                setSubmitAttempted(false);
              }}
            >
              Back
            </button>
            <button
              type="button"
              className="btn-primary w-full sm:w-auto min-h-[44px] px-5"
              disabled={blockRegister || shopUploadBusy}
              onClick={handleContinueStep2}
            >
              {shopUploadBusy ? 'Uploading pictures…' : 'Continue'}
            </button>
          </div>
        </FormSection>
      )}

      
      {wizardStep === 4
        && (selectedType === 'RETAILER' || selectedType === 'CORPORATE')
        && !addShopMode
        && !hasSameTypeConflict && (
        <FormSection className="register-form-section">
          <WizardProgress step={4} totalSteps={wizardTotalSteps} stepLabels={wizardStepLabels} />
          <h3 className="register-form-section-title">Credit limit & settlement</h3>
          <p className="text-xs text-slate-400 mb-3 normal-case">
            {selectedType === 'CORPORATE'
              ? 'Request a credit limit and settlement terms. Credit stays pending until an admin approves it on the partner profile.'
              : 'Request a credit limit and settlement terms. Credit stays pending until an admin approves it on the partner profile.'}
          </p>
          <div className="register-form-grid">
            <FormInput
              label="Requested credit limit (PKR)"
              name="credit_limit_pkr"
              type="number"
              min="0"
              value={form.credit_limit_pkr}
              onChange={onInput}
              onBlur={handleBlur}
              error={showFieldError('credit_limit_pkr')}
              placeholder="e.g. 500000"
              optional
              helperText={selectedType === 'CORPORATE'
                ? 'Requested maximum outstanding balance. Not usable until admin approval.'
                : 'Requested maximum outstanding balance. Not usable until admin approval.'}
            />
            <FormField
              label="How they pay for stock"
              optional
              helperText={selectedType === 'CORPORATE'
                ? 'Settlement terms used when this partner orders on credit (partial payment).'
                : 'Settlement terms used when this partner orders on credit (partial payment).'}
            >
              <DarkSelect
                name="payment_terms"
                value={form.payment_terms}
                onChange={onInput}
                options={paymentTermsOptions}
                placeholder="Choose when they settle invoices…"
                isSearchable={false}
                isClearable
              />
            </FormField>
          </div>

          <p className="text-xs text-slate-500 mt-4 normal-case">
            Contractual terms are managed later on the partner profile (Contractual Terms).
          </p>

          <div className="register-form-actions flex flex-col-reverse sm:flex-row gap-3 pt-2 w-full sm:justify-end">
            <button type="button" className="btn-secondary w-full sm:w-auto min-h-[44px] px-5" onClick={() => { setWizardStep(3); setClientError(null); }}>
              Back
            </button>
            <button type="button" className="btn-primary w-full sm:w-auto min-h-[44px] px-5" onClick={handleContinueCredit}>
              Continue to KYC
            </button>
          </div>
        </FormSection>
      )}

      {((wizardStep === 5 && selectedType === 'RETAILER' && !hasSameTypeConflict)
        || (wizardStep === 5 && selectedType === 'DISTRIBUTOR' && !hasSameTypeConflict)
        || (wizardStep === 5 && selectedType === 'CORPORATE' && !hasSameTypeConflict)) && (
        <FormSection className="register-form-section">
          <WizardProgress
            step={5}
            totalSteps={wizardTotalSteps}
            stepLabels={wizardStepLabels}
          />
          <div className="flex items-center gap-2 pb-2 border-b border-slate-600/40">
            <h3 className="register-form-section-title !pb-0 !border-b-0 flex-1 min-w-0">
              Review & submit / KYC (Optional)
            </h3>
            <SectionInfoHint
              label="KYC registration help"
              text={'Completing KYC is optional at registration. You can start a KYC application now or skip and do it later under Partners → KYC. Note: Grant Role permission "Submit and maintain KYC" is optional — registration does not require KYC.'}
            />
          </div>

          <div className="space-y-3 pt-1">
            <label className="flex items-start gap-3 rounded-lg border border-surface-600/40 bg-surface-900/40 px-4 py-3 cursor-pointer hover:border-brand-500/30">
              <input
                type="radio"
                name="start_kyc"
                className="mt-0.5"
                checked={!startKyc}
                onChange={() => setStartKyc(false)}
              />
              <span className="min-w-0">
                <span className="block text-slate-200 text-sm font-medium">Complete KYC later</span>
                <span className="block text-slate-500 text-xs mt-0.5 capitalize">Register now; KYC can be started anytime under Partners → KYC.</span>
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-lg border border-surface-600/40 bg-surface-900/40 px-4 py-3 cursor-pointer hover:border-brand-500/30">
              <input
                type="radio"
                name="start_kyc"
                className="mt-0.5"
                checked={startKyc}
                onChange={() => setStartKyc(true)}
              />
              <span className="min-w-0">
                <span className="block text-slate-200 text-sm font-medium">Start KYC at registration</span>
                <span className="block text-slate-500 text-xs mt-0.5 capitalize">Create a KYC application now with details from this registration.</span>
              </span>
            </label>
          </div>

          <FormActions
            compact
            onCancel={() => {
              setWizardStep(
                selectedType === 'RETAILER'
                  || selectedType === 'DISTRIBUTOR'
                  || selectedType === 'CORPORATE'
                  ? 4
                  : 3,
              );
              setClientError(null);
              setSubmitAttempted(false);
            }}
            cancelLabel="Back"
            submitLabel={startKyc ? 'Register & Start KYC' : 'Register Partner'}
            submittingLabel="Registering"
            isSubmitting={registerMut.isPending}
            values={form}
            requiredFields={[]}
            extraDisabled={blockRegister || !areRequiredFieldsFilled(
              form,
              step1RequiredKeys.filter((k) => (
                usesOneId || selectedType === 'END_USER'
                  ? true
                  : (k === 'fullname' || !['email', 'phone'].includes(k))
              )),
            )}
            className="register-form-actions"
          />
        </FormSection>
      )}
    </form>
    </FormHintsProvider>
    </>
  );
}
