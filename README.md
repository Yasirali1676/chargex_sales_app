# ChargeX Sales Mobile

Flutter field-sales app for the ChargeX Sales Portal (`https://sales.chargex.pk`).

## Run

```shell
flutter pub get
flutter run
```

Uses live portal APIs (`lib/config/api_config.dart` → `https://sales.chargex.pk/api`) with OneID login handoff.

## Modules

- **Home** — dashboard metrics / queues (portal APIs)
- **Partners** — directory, filters, onboard wizard (geo cities, map focus, OneID lookup)
- **Orders** — list/filters, **New purchase order** with live retailer search (same API as web PartnerSelect), order detail **Submitted / Cancel / Approved / On hold** via `PATCH /admin/sp/orders/:id/transition`

## Session handoff

For continuing work across chats, see **[SESSION_HANDOFF.md](./SESSION_HANDOFF.md)** — full list of recent implementations, file map, and known follow-ups.

## Web reference (read-only)

Partner Portal sales UI:  
`\\172.18.0.104\applications\vt_factorypulse\Partner Portal\sales_portal`
# chargex_sales_app
