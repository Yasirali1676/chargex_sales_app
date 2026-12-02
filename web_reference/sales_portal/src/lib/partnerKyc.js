/**
 * Partner KYC approval helpers.
 * Sales can start KYC; only admin (SP_KYC_APPROVE) can approve.
 * Credit / Partial orders require approved KYC; Full payment does not.
 */

export function resolvePartnerKyc(partner) {
  if (partner?.is_kyc_done === true) {
    return { status: 'APPROVED', approved: true, label: 'KYC approved' };
  }
  const raw = String(partner?.kyc_status || '').trim().toUpperCase();
  if (raw === 'APPROVED' || raw === 'ACTIVE') {
    return { status: 'APPROVED', approved: true, label: 'KYC approved' };
  }
  if (raw === 'REJECTED') {
    return { status: 'REJECTED', approved: false, label: 'KYC rejected' };
  }
  if (
    raw === 'PENDING'
    || raw === 'IN_PROGRESS'
    || raw === 'SUBMITTED'
    || raw === 'UNDER_REVIEW'
    || raw === 'DOCUMENTS_UPLOADED'
    || raw === 'APPLICATION'
  ) {
    return { status: 'PENDING', approved: false, label: 'KYC pending approval' };
  }
  if (!raw || raw === 'NOT_SUBMITTED' || raw === 'NONE') {
    return { status: 'NONE', approved: false, label: 'KYC not submitted' };
  }
  return { status: raw, approved: false, label: `KYC ${raw}` };
}

export function kycStatusTone(status) {
  const key = String(status || '').toUpperCase();
  if (key === 'APPROVED' || key === 'ACTIVE') {
    return 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40';
  }
  if (key === 'PENDING' || key === 'IN_PROGRESS' || key === 'SUBMITTED' || key === 'UNDER_REVIEW') {
    return 'text-amber-300 bg-amber-500/15 border-amber-500/40';
  }
  if (key === 'REJECTED') {
    return 'text-red-300 bg-red-500/15 border-red-500/40';
  }
  return 'text-slate-300 bg-slate-500/15 border-slate-500/40';
}
