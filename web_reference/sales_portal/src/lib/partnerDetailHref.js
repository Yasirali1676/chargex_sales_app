/**
 * Canonical Partners directory → full-page profile URL.
 *
 * Prefer commercial record `_id`. Do not prefer Mongo `partner_id` — on
 * sp_retailer / sp_distributor that field is the Partner Portal login account
 * link, not the directory document id (using it 404s profile GET).
 * Lookup conflict payloads still expose commercial id as `partner_id` when `_id`
 * is absent; that remains the fallback.
 */

export function partnerDetailHref(partner) {
  const id = partner?._id || partner?.partner_id;
  if (!id) return null;
  const type = String(partner?.partner_type || partner?.customer_type || 'RETAILER')
    .trim()
    .toUpperCase() || 'RETAILER';
  return `/partners/${encodeURIComponent(String(id))}?type=${encodeURIComponent(type)}`;
}
