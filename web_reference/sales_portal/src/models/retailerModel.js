import api, { extractDbData } from '../lib/apiClient';

export const DIRECTORY_SUMMARY_QUERY_KEY = ['sp', 'retailers', 'directory-summary'];

export async function fetchRetailers({
  page = 1,
  page_size = 20,
  search,
  distributor_id,
  customer_type,
  source,
  city,
  kyc_status,
  is_active,
  needs_kyc,
} = {}) {
  const params = { page, page_size };
  if (search)         params.search         = search;
  if (distributor_id) params.distributor_id = distributor_id;
  if (customer_type)  params.customer_type  = customer_type;
  if (source)         params.source         = source;
  if (city)           params.city           = city;
  if (kyc_status)     params.kyc_status     = kyc_status;
  if (needs_kyc === true || needs_kyc === 'true' || needs_kyc === 1 || needs_kyc === '1') {
    params.needs_kyc = true;
  }
  if (is_active === true || is_active === false || is_active === 'true' || is_active === 'false') {
    params.is_active = is_active;
  }
  const response = await api.get('/admin/sp/retailers', { params });
  return extractDbData(response);
}

export async function fetchDirectorySummary() {
  const response = await api.get('/admin/sp/retailers/directory-summary');
  return extractDbData(response);
}

export async function fetchRetailerById(id) {
  const response = await api.get(`/admin/sp/retailers/${id}`);
  return extractDbData(response);
}

/** Partner detail — retailer-collection types or distributor (same GET, server fallthrough). */
export async function fetchPartnerById(id) {
  return fetchRetailerById(id);
}

export async function createRetailer(data) {
  const response = await api.post('/admin/sp/retailers', data);
  return extractDbData(response);
}

/** Register partner via OneID (Settings → Register Partner). */
export async function registerPartnerViaOneId(data) {
  const response = await api.post('/admin/sp/partners/register-oneid', data);
  return extractDbData(response);
}


/** Append a shop (location + POC) to an existing retailer — no new OneID. */
export async function addRetailerShop(retailerId, shop) {
  const response = await api.post(`/admin/sp/partners/register-oneid/retailer/${retailerId}/shops`, { shop });
  return extractDbData(response);
}

/** Update an existing retailer shop. */
export async function updateRetailerShop(retailerId, shopId, shop) {
  const response = await api.put(
    `/admin/sp/partners/register-oneid/retailer/${retailerId}/shops/${shopId}`,
    { shop },
  );
  return extractDbData(response);
}

/** Delete a retailer shop (requires PARTNERS delete permission). */
export async function deleteRetailerShop(retailerId, shopId) {
  const response = await api.delete(
    `/admin/sp/partners/register-oneid/retailer/${retailerId}/shops/${shopId}`,
  );
  return extractDbData(response);
}

/** Append a warehouse to an existing distributor — no new OneID. */
export async function addDistributorWarehouse(distributorId, warehouse) {
  const response = await api.post(
    `/admin/sp/partners/register-oneid/distributor/${distributorId}/warehouses`,
    { warehouse },
  );
  return extractDbData(response);
}

/** Update an existing distributor warehouse. */
export async function updateDistributorWarehouse(distributorId, warehouseId, warehouse) {
  const response = await api.put(
    `/admin/sp/partners/register-oneid/distributor/${distributorId}/warehouses/${warehouseId}`,
    { warehouse },
  );
  return extractDbData(response);
}

/** Delete a distributor warehouse (requires PARTNERS delete; last warehouse blocked). */
export async function deleteDistributorWarehouse(distributorId, warehouseId) {
  const response = await api.delete(
    `/admin/sp/partners/register-oneid/distributor/${distributorId}/warehouses/${warehouseId}`,
  );
  return extractDbData(response);
}

/** Append a coverage area to an existing distributor. */
export async function addDistributorCoverage(distributorId, coverage_area) {
  const response = await api.post(
    `/admin/sp/partners/register-oneid/distributor/${distributorId}/coverage-areas`,
    { coverage_area },
  );
  return extractDbData(response);
}

/** Update an existing distributor coverage area. */
export async function updateDistributorCoverage(distributorId, coverageId, coverage_area) {
  const response = await api.put(
    `/admin/sp/partners/register-oneid/distributor/${distributorId}/coverage-areas/${coverageId}`,
    { coverage_area },
  );
  return extractDbData(response);
}

/** Delete a distributor coverage area (requires PARTNERS delete). */
export async function deleteDistributorCoverage(distributorId, coverageId) {
  const response = await api.delete(
    `/admin/sp/partners/register-oneid/distributor/${distributorId}/coverage-areas/${coverageId}`,
  );
  return extractDbData(response);
}

/** OneID sdk.internal_users.register_user form schema for the static registration form. */
export async function fetchRegisterOneIdSchema(partner_type = 'RETAILER') {
  const response = await api.get('/admin/sp/partners/register-oneid/schema', {
    params: partner_type ? { partner_type } : undefined,
  });
  return extractDbData(response);
}

/** Pre-registration lookup — tenant local + OneID profile by email/phone. */
export async function lookupPartnerBeforeRegister({ email, phone, country_code = 'PK', partner_type = 'RETAILER' } = {}) {
  const params = { partner_type };
  if (email?.trim()) params.email = email.trim().toLowerCase();
  if (phone?.trim()) params.phone = phone.trim();
  if (country_code) params.country_code = country_code;
  const response = await api.get('/admin/sp/partners/register-oneid/lookup', { params });
  return extractDbData(response);
}

/** Customer type configs, business categories, and size-classification bands. */
export async function fetchCustomerRegistrationTypes() {
  const response = await api.get('/admin/sp/partners/register-oneid/customer-types');
  return extractDbData(response);
}

/** Send Installer registration OTP SMS. */
export async function sendInstallerOtp({ phone, country_code = 'PK' } = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/installer/otp/send', {
    phone,
    country_code,
  });
  return extractDbData(response);
}

/** Verify Installer OTP → otp_verification_token. */
export async function verifyInstallerOtp({ phone, otp, country_code = 'PK' } = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/installer/otp/verify', {
    phone,
    otp,
    country_code,
  });
  return extractDbData(response);
}

/** Send Retailer Primary Mobile OTP (admin Sales Portal). */
export async function sendRetailerPhoneOtp({ phone, country_code = 'PK' } = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/retailer/otp/send', {
    phone,
    country_code,
  });
  return extractDbData(response);
}

/** Verify Retailer Primary Mobile OTP → short-lived verification_token. */
export async function verifyRetailerPhoneOtp({
  phone,
  otp,
  challenge_id,
  country_code = 'PK',
} = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/retailer/otp/verify', {
    phone,
    otp,
    challenge_id,
    country_code,
  });
  return extractDbData(response);
}

/** Send Corporate Primary Mobile OTP (admin Sales Portal). */
export async function sendCorporatePhoneOtp({ phone, country_code = 'PK' } = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/corporate/otp/send', {
    phone,
    country_code,
  });
  return extractDbData(response);
}

/** Verify Corporate Primary Mobile OTP → short-lived verification_token. */
export async function verifyCorporatePhoneOtp({
  phone,
  otp,
  challenge_id,
  country_code = 'PK',
} = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/corporate/otp/verify', {
    phone,
    otp,
    challenge_id,
    country_code,
  });
  return extractDbData(response);
}

/**
 * Send Installer Admin Primary Mobile OTP (Sales Portal).
 * Uses shared INSTALLER_REGISTRATION — not legacy /installer/otp/* (S2S keys).
 */
export async function sendInstallerAdminPhoneOtp({ phone, country_code = 'PK' } = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/installer-admin/otp/send', {
    phone,
    country_code,
  });
  return extractDbData(response);
}

/** Verify Installer Admin Primary Mobile OTP → short-lived verification_token. */
export async function verifyInstallerAdminPhoneOtp({
  phone,
  otp,
  challenge_id,
  country_code = 'PK',
} = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/installer-admin/otp/verify', {
    phone,
    otp,
    challenge_id,
    country_code,
  });
  return extractDbData(response);
}

/**
 * Send End User Primary Mobile OTP (Sales Portal).
 * Uses shared END_USER_REGISTRATION — Admin only (not S2S CUSTOMER).
 */
export async function sendEndUserPhoneOtp({ phone, country_code = 'PK' } = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/end-user/otp/send', {
    phone,
    country_code,
  });
  return extractDbData(response);
}

/** Verify End User Primary Mobile OTP → short-lived verification_token. */
export async function verifyEndUserPhoneOtp({
  phone,
  otp,
  challenge_id,
  country_code = 'PK',
} = {}) {
  const response = await api.post('/admin/sp/partners/register-oneid/end-user/otp/verify', {
    phone,
    otp,
    challenge_id,
    country_code,
  });
  return extractDbData(response);
}

/** Resend password setup email when retailer has not completed activation. */
export async function resendPartnerPasswordSetup({ email, partner_type = 'RETAILER' } = {}) {
  const response = await api.post('/admin/sp/partners/resend-password-setup', { email, partner_type });
  return extractDbData(response);
}

/** @deprecated Use registerPartnerViaOneId — kept for existing retailer form callers. */
export async function registerRetailerViaOneId(data) {
  return registerPartnerViaOneId({ partner_type: 'RETAILER', ...data });
}

export async function updateRetailer(id, data) {
  const response = await api.put(`/admin/sp/retailers/${id}`, data);
  return extractDbData(response);
}

/**
 * Credit limit history + usage timeline (grants, updates, invoices, payments, open orders).
 * GET /admin/sp/retailers/:id/credit-summary
 */
export async function fetchPartnerCreditSummary(partnerId) {
  const response = await api.get(`/admin/sp/retailers/${partnerId}/credit-summary`);
  return extractDbData(response);
}

/**
 * Record a manual credit usage cut (or restore).
 * POST /admin/sp/retailers/:id/credit-usage  body: { amount_pkr, note?, kind? }
 */
export async function recordPartnerCreditUsage(partnerId, { amount_pkr, note, kind = 'USAGE' } = {}) {
  const response = await api.post(`/admin/sp/retailers/${partnerId}/credit-usage`, {
    amount_pkr,
    kind,
    ...(note ? { note } : {}),
  });
  return extractDbData(response);
}

/**
 * Phase 3/6 — post-registration primary-phone OTP (DB phone only; body phone ignored).
 * POST /admin/sp/retailers/:id/phone/otp/send
 */
export async function sendPartnerPhoneVerificationOtp(partnerId) {
  const response = await api.post(`/admin/sp/retailers/${partnerId}/phone/otp/send`);
  return extractDbData(response);
}

/**
 * Phase 3/6 — verify OTP and persist phone_verified*.
 * POST /admin/sp/retailers/:id/phone/otp/verify  body: { challenge_id, otp }
 */
export async function verifyPartnerPhoneVerificationOtp(partnerId, { challenge_id, otp } = {}) {
  const response = await api.post(`/admin/sp/retailers/${partnerId}/phone/otp/verify`, {
    challenge_id,
    otp,
  });
  return extractDbData(response);
}

export async function deleteRetailer(id) {
  await api.delete(`/admin/sp/retailers/${id}`);
}

export async function exportRetailersCsv(params = {}) {
  const response = await api.get('/admin/sp/retailers/export', { params, responseType: 'blob' });
  return response.data;
}
