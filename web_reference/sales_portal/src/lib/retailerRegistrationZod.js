/**
 * Zod schemas for Retailer OneID registration wizard (person + business + shops + credit).
 * Used by RetailerOneIdRegistrationForm for step validation.
 */
import { z } from 'zod';

const optionalEmail = z.preprocess(
  (v) => (v == null ? '' : String(v).trim()),
  z.union([
    z.literal(''),
    z.string().email('Enter a valid email address.'),
  ]),
);

const optionalPhone = z.preprocess(
  (v) => (v == null ? '' : String(v).trim()),
  z.union([
    z.literal(''),
    z.string().min(7, 'Enter a valid mobile number (7–15 digits).').max(30),
  ]),
);

const requiredTrimmed = (label, min = 1, max = 200) => z.preprocess(
  (v) => (v == null ? '' : String(v).trim()),
  z.string()
    .min(min, `${label} is required.`)
    .max(max, `${label} must be at most ${max} characters.`),
);

export const retailerPersonZodSchema = z.object({
  fullname: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string()
      .min(3, 'Full name must be between 3 and 49 characters.')
      .max(49, 'Full name must be between 3 and 49 characters.'),
  ),
  email: optionalEmail,
  phone: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string()
      .min(1, 'Mobile number is required.')
      .refine((v) => {
        const digits = v.replace(/\D/g, '');
        return digits.length >= 7 && digits.length <= 15;
      }, 'Enter a valid mobile number (7–15 digits).'),
  ),
  country_code: requiredTrimmed('Country', 2, 8),
  dob: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string()
      .min(1, 'Date of birth is required.')
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date of birth in YYYY-MM-DD format.'),
  ),
  gender: z.preprocess(
    (v) => String(v || '').trim().toLowerCase(),
    z.enum(['male', 'female', 'other'], {
      errorMap: () => ({ message: 'Select Male, Female, or Other.' }),
    }),
  ),
});

export const retailerBusinessZodSchema = z.object({
  company_name: requiredTrimmed('Business name', 1, 200),
  business_type: z.preprocess(
    (v) => String(v || '').trim().toUpperCase(),
    z.enum(['SOLE_PROPRIETOR', 'PARTNERSHIP', 'PRIVATE_LIMITED', 'OTHER'], {
      errorMap: () => ({ message: 'Select a business type.' }),
    }),
  ),
  retailer_scale: z.preprocess(
    (v) => String(v || '').trim().toUpperCase(),
    z.enum(['SINGLE_SHOP', 'MULTI_SHOP_CHAIN', 'ENTERPRISE'], {
      errorMap: () => ({ message: 'Select retailer scale.' }),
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
  year_established: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.union([
      z.null(),
      z.number({ invalid_type_error: 'Enter a valid year.' })
        .int('Enter a whole year.')
        .min(1900, 'Year established must be 1900 or later.')
        .max(new Date().getFullYear(), `Year established cannot be after ${new Date().getFullYear()}.`),
    ]),
  ).optional(),
  business_whatsapp: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.union([
      z.literal(''),
      z.string()
        .min(7, 'Enter a valid Business WhatsApp number (7–15 digits).')
        .max(30)
        .refine((v) => {
          const digits = v.replace(/\D/g, '');
          return digits.length >= 7 && digits.length <= 15;
        }, 'Enter a valid Business WhatsApp number (7–15 digits).'),
    ]),
  ).optional(),
}).superRefine((data, ctx) => {
  // NTN is only required when Tax Registration Type is NTN.
  // "Not Registered" is always valid (business is not tax-registered).
  if (data.tax_registration_type === 'NTN' && !String(data.ntn_number || '').trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['ntn_number'],
      message: 'NTN number is required when Tax Registration Type is NTN.',
    });
  }
});

export const retailerShopZodSchema = z.object({
  shop_name: requiredTrimmed('Shop name', 1, 200),
  country_code: requiredTrimmed('Country', 1, 8),
  country: z.preprocess((v) => (v == null ? '' : String(v).trim()), z.string().optional()),
  province: requiredTrimmed('Province', 1, 100),
  city: requiredTrimmed('City', 1, 100),
  area: z.preprocess((v) => (v == null ? '' : String(v).trim()), z.string().max(100).optional()),
  address: requiredTrimmed('Shop address', 1, 500),
  shop_format: z.preprocess(
    (v) => String(v || '').trim().toUpperCase(),
    z.union([
      z.literal(''),
      z.enum(['SMALL_COUNTER', 'STANDARD', 'LARGE_SHOWROOM']),
    ]),
  ).optional(),
  shop_size_sqft: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.union([
      z.null(),
      z.number({ invalid_type_error: 'Enter a valid shop size.' })
        .min(0, 'Shop size cannot be negative.'),
    ]),
  ).optional(),
  lat: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.number({ invalid_type_error: 'Drop a pin on the map for this shop.' })
      .min(-90, 'Enter a valid latitude.')
      .max(90, 'Enter a valid latitude.'),
  ),
  lng: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.number({ invalid_type_error: 'Drop a pin on the map for this shop.' })
      .min(-180, 'Enter a valid longitude.')
      .max(180, 'Enter a valid longitude.'),
  ),
  poc_fullname: requiredTrimmed('Shop POC full name', 1, 100),
  poc_designation: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(100).optional(),
  ),
  poc_email: optionalEmail,
  poc_phone: optionalPhone,
  additional_pocs: z.array(z.object({
    fullname: z.preprocess((v) => (v == null ? '' : String(v).trim()), z.string()),
    designation: z.preprocess((v) => (v == null ? '' : String(v).trim()), z.string().max(100).optional()),
    email: optionalEmail,
    phone: optionalPhone,
  })).max(3).optional(),
  company_banner_present: z.boolean().optional(),
  company_banner_proof_url: z.string().optional(),
  wants_company_banner: z.boolean().optional(),
  wants_banner_image_url: z.string().optional(),
  shop_picture_1: z.string().optional(),
  shop_picture_2: z.string().optional(),
  shop_picture_3: z.string().optional(),
  shop_picture_4: z.string().optional(),
  shop_picture_5: z.string().optional(),
  shop_front_url: z.string().optional(),
}).superRefine((shop, ctx) => {
  const latOk = Number.isFinite(shop.lat);
  const lngOk = Number.isFinite(shop.lng);
  if (!latOk || !lngOk) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['location_pin'],
      message: 'Drop a pin on the map for this shop.',
    });
  }
  if (shop.company_banner_present && shop.wants_company_banner) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['wants_company_banner'],
      message: 'Choose one banner status: already installed, wants a banner, or does not want a banner.',
    });
  }
  if (shop.company_banner_present && !String(shop.company_banner_proof_url || '').trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['company_banner_proof_url'],
      message: 'Upload a photo of the company banner already on this shop.',
    });
  }
  const extra = Array.isArray(shop.additional_pocs) ? shop.additional_pocs : [];
  extra.forEach((contact, index) => {
    if (!String(contact?.fullname || '').trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['additional_pocs', index, 'fullname'],
        message: 'Additional POC full name is required.',
      });
    }
  });
});

export const retailerCreditZodSchema = z.object({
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
  bank_name: z.string().optional(),
  account_title: z.string().optional(),
  iban: z.string().optional(),
  wallet_provider: z.string().optional(),
  wallet_number: z.string().optional(),
});

/** Map Zod issues → { field: message } (first message wins per field). Nested paths join with `.`. */
export function zodIssuesToFieldErrors(result) {
  if (result?.success) return {};
  const errors = {};
  for (const issue of result?.error?.issues || []) {
    const path = Array.isArray(issue.path) ? issue.path : [];
    const key = path.length ? path.map(String).join('.') : '_form';
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export function validateRetailerPersonWithZod(form) {
  const result = retailerPersonZodSchema.safeParse({
    fullname: form?.fullname,
    email: form?.email,
    phone: form?.phone,
    country_code: form?.country_code,
    dob: form?.dob,
    gender: form?.gender,
  });
  return zodIssuesToFieldErrors(result);
}

export function validateRetailerBusinessWithZod(form, { taxRegistrationType } = {}) {
  const result = retailerBusinessZodSchema.safeParse({
    company_name: form?.company_name,
    business_type: form?.business_type,
    retailer_scale: form?.retailer_scale,
    tax_registration_type: taxRegistrationType ?? form?.tax_registration_type,
    ntn_number: form?.ntn_number,
    year_established: form?.year_established,
    business_whatsapp: form?.business_whatsapp,
  });
  return zodIssuesToFieldErrors(result);
}

export function validateRetailerShopWithZod(shop, { minPictures = 0 } = {}) {
  const result = retailerShopZodSchema.safeParse(shop || {});
  const errors = zodIssuesToFieldErrors(result);
  if (minPictures > 0) {
    const pics = [];
    for (let i = 1; i <= 5; i += 1) {
      const val = String(shop?.[`shop_picture_${i}`] || '').trim();
      if (val) pics.push(val);
    }
    if (pics.length < minPictures) {
      errors.shop_pictures = minPictures === 1
        ? 'Upload at least 1 shop picture.'
        : `Upload at least ${minPictures} shop pictures.`;
    }
  }
  return errors;
}

export function validateRetailerCreditWithZod(form) {
  const result = retailerCreditZodSchema.safeParse({
    credit_limit_pkr: form?.credit_limit_pkr,
    payment_terms: form?.payment_terms,
    bank_name: form?.bank_name,
    account_title: form?.account_title,
    iban: form?.iban,
    wallet_provider: form?.wallet_provider,
    wallet_number: form?.wallet_number,
  });
  return zodIssuesToFieldErrors(result);
}

/** Corporate business profile — company + tax only (no retailer scale / business type). */
export const corporateBusinessZodSchema = z.object({
  company_name: requiredTrimmed('Company name', 1, 200),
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
  year_established: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.union([
      z.null(),
      z.number({ invalid_type_error: 'Enter a valid year.' })
        .int('Enter a whole year.')
        .min(1900, 'Year established must be 1900 or later.')
        .max(new Date().getFullYear(), `Year established cannot be after ${new Date().getFullYear()}.`),
    ]),
  ).optional(),
  business_whatsapp: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.union([
      z.literal(''),
      z.string()
        .min(7, 'Enter a valid Business WhatsApp number (7–15 digits).')
        .max(30)
        .refine((v) => {
          const digits = v.replace(/\D/g, '');
          return digits.length >= 7 && digits.length <= 15;
        }, 'Enter a valid Business WhatsApp number (7–15 digits).'),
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

/** Corporate office — same shape as retailer shop, office-facing labels. */
export const corporateOfficeZodSchema = z.object({
  shop_name: requiredTrimmed('Office name', 1, 200),
  country_code: requiredTrimmed('Country', 1, 8),
  country: z.preprocess((v) => (v == null ? '' : String(v).trim()), z.string().optional()),
  province: requiredTrimmed('Province', 1, 100),
  city: requiredTrimmed('City', 1, 100),
  area: z.preprocess((v) => (v == null ? '' : String(v).trim()), z.string().max(100).optional()),
  address: requiredTrimmed('Office address', 1, 500),
  lat: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.number({ invalid_type_error: 'Drop a pin on the map for this office.' })
      .min(-90, 'Enter a valid latitude.')
      .max(90, 'Enter a valid latitude.'),
  ),
  lng: z.preprocess(
    (v) => (v === '' || v == null ? null : Number(v)),
    z.number({ invalid_type_error: 'Drop a pin on the map for this office.' })
      .min(-180, 'Enter a valid longitude.')
      .max(180, 'Enter a valid longitude.'),
  ),
  poc_fullname: requiredTrimmed('Office POC full name', 1, 100),
  poc_designation: z.preprocess(
    (v) => (v == null ? '' : String(v).trim()),
    z.string().max(100).optional(),
  ),
  poc_email: optionalEmail,
  poc_phone: optionalPhone,
  additional_pocs: z.array(z.object({
    fullname: z.preprocess((v) => (v == null ? '' : String(v).trim()), z.string()),
    designation: z.preprocess((v) => (v == null ? '' : String(v).trim()), z.string().max(100).optional()),
    email: optionalEmail,
    phone: optionalPhone,
  })).max(3).optional(),
  shop_picture_1: z.string().optional(),
  shop_picture_2: z.string().optional(),
  shop_picture_3: z.string().optional(),
  shop_picture_4: z.string().optional(),
  shop_picture_5: z.string().optional(),
  shop_front_url: z.string().optional(),
}).superRefine((office, ctx) => {
  const latOk = Number.isFinite(office.lat);
  const lngOk = Number.isFinite(office.lng);
  if (!latOk || !lngOk) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['location_pin'],
      message: 'Drop a pin on the map for this office.',
    });
  }
  const extra = Array.isArray(office.additional_pocs) ? office.additional_pocs : [];
  extra.forEach((contact, index) => {
    if (!String(contact?.fullname || '').trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['additional_pocs', index, 'fullname'],
        message: 'Additional POC full name is required.',
      });
    }
  });
});

export function validateCorporateBusinessWithZod(form, { taxRegistrationType } = {}) {
  const result = corporateBusinessZodSchema.safeParse({
    company_name: form?.company_name,
    tax_registration_type: taxRegistrationType ?? form?.tax_registration_type,
    ntn_number: form?.ntn_number,
    ftn_number: form?.ftn_number,
    year_established: form?.year_established,
    business_whatsapp: form?.business_whatsapp,
  });
  return zodIssuesToFieldErrors(result);
}

export function validateCorporateOfficeWithZod(office, { minPictures = 0 } = {}) {
  const result = corporateOfficeZodSchema.safeParse({
    ...(office || {}),
    company_banner_present: false,
    wants_company_banner: false,
    company_banner_proof_url: '',
  });
  const errors = zodIssuesToFieldErrors(result);
  // Drop banner noise from base shop refine when present.
  delete errors.company_banner_proof_url;
  delete errors.wants_company_banner;
  if (minPictures > 0) {
    const pics = [];
    for (let i = 1; i <= 5; i += 1) {
      const val = String(office?.[`shop_picture_${i}`] || '').trim();
      if (val) pics.push(val);
    }
    if (pics.length < minPictures) {
      errors.shop_pictures = minPictures === 1
        ? 'Upload at least 1 office picture.'
        : `Upload at least ${minPictures} office pictures.`;
    }
  }
  return errors;
}
