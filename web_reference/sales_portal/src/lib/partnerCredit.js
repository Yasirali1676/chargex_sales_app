/**
 * Partner credit approval helpers.
 * Sales-requested credit stays PENDING until an admin approves a usable limit.
 */

export function resolvePartnerCredit(partner) {
  const status_raw = String(partner?.credit_status || '').trim().toUpperCase();
  const limit = Math.max(0, Number(partner?.credit_limit_pkr) || 0);
  const requested = Math.max(0, Number(partner?.credit_requested_pkr) || 0);

  if (status_raw === 'PENDING') {
    return {
      status: 'PENDING',
      approved: false,
      limit: 0,
      requested: requested || limit,
      label: 'Credit not approved',
    };
  }
  if (status_raw === 'REJECTED') {
    return {
      status: 'REJECTED',
      approved: false,
      limit: 0,
      requested,
      label: 'Credit rejected',
    };
  }
  if (status_raw === 'APPROVED') {
    return {
      status: 'APPROVED',
      approved: true,
      limit,
      requested,
      label: 'Approved',
    };
  }

  // Legacy partners (no credit_status): a stored limit is treated as already approved.
  if (limit > 0) {
    return {
      status: 'APPROVED',
      approved: true,
      limit,
      requested: 0,
      label: 'Approved',
    };
  }

  return {
    status: 'NONE',
    approved: false,
    limit: 0,
    requested: 0,
    label: 'No credit',
  };
}

export function creditStatusTone(status) {
  const key = String(status || '').toUpperCase();
  if (key === 'APPROVED') return 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40';
  if (key === 'PENDING') return 'text-amber-300 bg-amber-500/15 border-amber-500/40';
  if (key === 'REJECTED') return 'text-red-300 bg-red-500/15 border-red-500/40';
  return 'text-slate-300 bg-slate-500/15 border-slate-500/40';
}
