/**
 * Zod schemas for Distributor onboarding (business + warehouses).
 */
import { z } from 'zod';
import { zodIssuesToFieldErrors } from './retailerRegistrationZod';

const requiredTrimmed = (label, min = 1, max = 200) => z.preprocess(
  (v) => (v == null ? '' : String(v).trim()),
  z.string()
    .min(min, `${label} is required.`)
    .max(max, `${label} must be at most ${max} characters.`),
);

export const distributorBusinessZodSchema = z.object({
  company_name: requiredTrimmed('Business name', 1, 200),
  business_type: z.preprocess(
    (v) => String(v || '').trim().toUpperCase(),
    z.enum(['SOLE_PROPRIETOR', 'PARTNERSHIP', 'PRIVATE_LIMITED', 'OTHER'], {
      errorMap: () => ({ message: 'Select a business type.' }),
    }),
  ),
  tax_registration_type: z.preprocess(
    (v) => String(v || '').trim().toUpperCase(),
    z.union([
      z.literal(''),
      z.enum(['NTN', 'FTN', 'NOT_REGISTERED']),
    ]),
  ).optional(),
  ntn_number: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(50).optional(),
  ),
  ftn_number: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(50).optional(),
  ),
  years_in_distribution: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(40).optional(),
  ),
  credit_limit_pkr: z.preprocess(
    (v) => (v === '' || v == null ? 0 : Number(v)),
    z.number({ invalid_type_error: 'Enter a valid credit limit.' })
      .min(0, 'Credit limit cannot be negative.'),
  ),
  payment_terms: z.preprocess(
    (v) => String(v || '').trim().toUpperCase(),
    z.union([
      z.literal(''),
      z.enum(['ADVANCE', 'NET_7', 'NET_15', 'NET_30', 'NET_60', 'NET_90', 'NET_120', 'NET_150', 'NET_180', 'CONSIGNMENT']),
    ]),
  ).optional(),
}).superRefine((data, ctx) => {
  if (data.tax_registration_type === 'NTN' && !String(data.ntn_number || '').trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['ntn_number'],
      message: 'NTN number is required when Tax Registration Type is NTN.',
    });
  }
  if (data.tax_registration_type === 'FTN' && !String(data.ftn_number || '').trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['ftn_number'],
      message: 'FTN number is required when Tax Registration Type is FTN.',
    });
  }
});

export const distributorWarehouseZodSchema = z.object({
  warehouse_name: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(200).optional(),
  ),
  country_code: requiredTrimmed('Country', 2, 8),
  province: requiredTrimmed('Province', 1, 100),
  city: requiredTrimmed('City', 1, 100),
  address: requiredTrimmed('Warehouse address', 1, 500),
  lat: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.number({ invalid_type_error: 'Pin the warehouse GPS location.' })
      .min(-90, 'Enter a valid latitude.')
      .max(90, 'Enter a valid latitude.'),
  ),
  lng: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.number({ invalid_type_error: 'Pin the warehouse GPS location.' })
      .min(-180, 'Enter a valid longitude.')
      .max(180, 'Enter a valid longitude.'),
  ),
  storage_capacity: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.union([
      z.null(),
      z.number({ invalid_type_error: 'Enter a valid storage capacity.' })
        .min(0, 'Storage capacity cannot be negative.'),
    ]),
  ).optional(),
  storage_capacity_unit: z.preprocess(
    (v) => String(v || 'BATTERY_UNITS').trim().toUpperCase(),
    z.enum(['BATTERY_UNITS', 'SQ_FT', 'PALLETS', 'OTHER']),
  ).optional(),
  staff_count: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.union([
      z.null(),
      z.number({ invalid_type_error: 'Enter a valid staff count.' })
        .int('Enter a whole number.')
        .min(0, 'Staff count cannot be negative.'),
    ]),
  ).optional(),
  delivery_fleet: z.preprocess(
    (v) => String(v || '').trim().toUpperCase(),
    z.union([
      z.literal(''),
      z.enum(['OWNS_VEHICLES', 'THIRD_PARTY', 'NONE']),
    ]),
  ).optional(),
  fleet_size: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(100).optional(),
  ),
  warehouse_photo: z.string().optional(),
}).superRefine((wh, ctx) => {
  const latOk = Number.isFinite(wh.lat);
  const lngOk = Number.isFinite(wh.lng);
  if (!latOk || !lngOk) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['location_pin'],
      message: 'Pin the warehouse GPS location.',
    });
  }
});

export function validateDistributorBusinessWithZod(form, { taxRegistrationType } = {}) {
  const result = distributorBusinessZodSchema.safeParse({
    company_name: form?.company_name,
    business_type: form?.business_type,
    tax_registration_type: taxRegistrationType ?? form?.tax_registration_type,
    ntn_number: form?.ntn_number,
    ftn_number: form?.ftn_number,
    years_in_distribution: form?.years_in_distribution,
    credit_limit_pkr: form?.credit_limit_pkr,
    payment_terms: form?.payment_terms,
  });
  return zodIssuesToFieldErrors(result);
}

export function validateDistributorWarehouseWithZod(warehouse) {
  const result = distributorWarehouseZodSchema.safeParse(warehouse || {});
  return zodIssuesToFieldErrors(result);
}

export const distributorCoverageZodSchema = z.object({
  country_code: requiredTrimmed('Country', 2, 8),
  province: requiredTrimmed('Province', 1, 100),
  city: requiredTrimmed('City', 1, 100),
  coverage_scope: z.preprocess(
    (v) => String(v || 'ENTIRE_CITY').trim().toUpperCase(),
    z.enum(['ENTIRE_CITY', 'SPECIFIC_AREAS']),
  ),
  specific_areas: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(500).optional(),
  ),
  estimated_retailers: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.union([
      z.null(),
      z.number().int().min(0),
    ]),
  ).optional(),
  poc_fullname: requiredTrimmed('POC full name', 1, 100),
  poc_designation: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(100).optional(),
  ),
  poc_phone: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(30).optional(),
  ),
  poc_email: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.union([
      z.literal(''),
      z.string().email('Enter a valid POC email.'),
    ]),
  ).optional(),
}).superRefine((area, ctx) => {
  if (area.coverage_scope === 'SPECIFIC_AREAS' && !String(area.specific_areas || '').trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['specific_areas'],
      message: 'List the specific areas covered in this city.',
    });
  }
});

export function validateDistributorCoverageWithZod(area) {
  const result = distributorCoverageZodSchema.safeParse(area || {});
  return zodIssuesToFieldErrors(result);
}
