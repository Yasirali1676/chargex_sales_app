/**
 * Static ChargeX battery options for Sales Portal PO lines.
 * No API — prices and SKUs are fixed here.
 */

export const BATTERY_PO_CATALOG = {
  product_name: 'ChargeX Battery',
  default_uom:  'PCS',
  variants: [
    {
      variant_key:            '5KW',
      label:                  '5 kW',
      product_name:           'ChargeX Battery — 5 kW',
      sku_code:               'CX-BATT-5KW',
      uom:                    'PCS',
      default_unit_price_pkr: 450_000,
    },
    {
      variant_key:            '7KW',
      label:                  '7 kW',
      product_name:           'ChargeX Battery — 7 kW',
      sku_code:               'CX-BATT-7KW',
      uom:                    'PCS',
      default_unit_price_pkr: 630_000,
    },
    {
      variant_key:            '14KW',
      label:                  '14 kW',
      product_name:           'ChargeX Battery — 14 kW',
      sku_code:               'CX-BATT-14KW',
      uom:                    'PCS',
      default_unit_price_pkr: 1_190_000,
    },
  ],
};

export const EMPTY_BATTERY_LINE = {
  variant_key:    '',
  product_name:   '',
  sku_code:       '',
  quantity:       1,
  uom:            'PCS',
  unit_price_pkr: 0,
  discount_pct:   0,
  tax_pct:        0,
};

/** PO payload lines — variant + qty only; backend fills names/prices. */
export function toPoLinePayload(line) {
  return {
    variant_key: line.variant_key,
    quantity:    line.quantity,
    uom:         line.uom || 'PCS',
  };
}
