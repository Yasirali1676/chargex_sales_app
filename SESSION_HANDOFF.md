# ChargeX Sales Mobile — Session Handoff

Use this doc to continue work in a new chat. Scope is the Flutter app at  
`C:\FlutterDev\projects\veevotech\chargex_sales`. Web reference (read-only):  
`\\172.18.0.104\applications\vt_factorypulse\Partner Portal\sales_portal`.

**Do not edit OneID SDK or Partner Portal web unless explicitly asked.** Prefer mobile-only fixes.

---

## Latest fix (this turn)

### New purchase order — retailer list too short vs web

**Problem:** Web `PartnerSelect` on `/orders` searches live via API and shows many active retailers. Mobile only showed the first cached `store.partners` page (≤50) and then filtered locally to Retailer/Corporate — so the picker looked nearly empty.

**Web reference**
- `sales_portal/src/lib/entitySearchOptions.js` → `searchRetailers`
- `fetchRetailers({ page: 1, page_size: 30, search, is_active: true })`
- No `customer_type` filter (backend default excludes Installers)
- AsyncSelect `defaultOptions` + type-to-search

**Mobile fix**
- `SalesApi.fetch_retailers` now supports `is_active`
- `SalesStore.search_order_retailers()` — same contract as web (`is_active: true`, `page_size: 30`, server `search`)
- `CreateOrderScreen` retailer sheet searches the API (debounced), not a truncated local list

**Files:** `lib/services/sales_api.dart`, `lib/app_state.dart`, `lib/orders_screen.dart`

**Retest:** Hot-restart → Orders → New purchase order → tap Retailer → list should load active partners; type name/email/company to find more (same as web).

---

## Implementations from this chat (prior turns)

### Auth / OneID mobile
- Production-safe web OAuth handoff (avoid REDIRECT_URI_MISMATCH without breaking web)
- `oauth_webview_screen.dart`, `auth_service.dart`, API config for login/callback/handoff
- Native CORS: no-Origin requests allowed on backend earlier in chat history

### Branding
- ChargeX light logo asset / UI (avoid dark logo tiles)

### Partner onboarding (`lib/onboarding_screen.dart`)
- Register payload aligned with web: `phone`, `create_kyc`, auto password for Retailer/Corporate
- **City:** OneID geo API `/admin/sp/geo/countries` + `/cities` for all partner types (not hardcoded city list)
- **Province:** from geo city `province` when present; else small admin-region fallback for map/registration (OneID has no provinces endpoint)
- Backend (Partner Portal) `get_cities` may forward optional `province` fields — mobile consumes them
- **Smart map:** province/city selection focuses map + pin (same coords/geocode pattern as web `pakistanCitiesByProvince.js`)
  - Map helpers live in `lib/data/pakistan_cities_by_province.dart` (map focus only; cities come from API)
- **Lookup email/phone:** was stubbed; now calls `GET /admin/sp/partners/register-oneid/lookup`, autofills form, conflict notice, location lock — like web

### Orders
- Retailer field made tappable via `AppField` readOnly + bottom sheet (earlier InkWell issues)
- Line-item / create PO wired to portal APIs
- **This turn:** live API retailer search for create-order picker

### Shared UI
- `lib/common.dart` `AppField`: picker-friendly `readOnly` + `onTap` (unfocus so first tap opens sheet)

### Config / API
- `lib/config/api_config.dart` — sales.chargex.pk `/api`, geo paths, register/lookup paths
- `lib/services/sales_api.dart` — dashboard, retailers, orders, geo, register, lookup

---

## Key file map

| Area | Path |
|------|------|
| Entry / shell | `lib/main.dart` |
| Store / Partner model | `lib/app_state.dart` |
| Onboarding wizard | `lib/onboarding_screen.dart` |
| Orders + CreateOrder | `lib/orders_screen.dart` |
| API client | `lib/services/api_client.dart`, `sales_api.dart`, `auth_service.dart` |
| Map/city helpers | `lib/data/pakistan_cities_by_province.dart` |
| Config | `lib/config/api_config.dart` |
| Web order retailer select | `sales_portal/.../entitySearchOptions.js`, `EntitySearchSelect.jsx`, `OrdersPage.jsx` |

---

## Known follow-ups / risks

1. Order picker returns first page of 30 per search (same as web AsyncSelect). Typing is required to find partners beyond the first page — intentional parity with web.
2. Partners directory screen still uses `refresh_partners` (local page). Don’t confuse with order picker search.
3. Geo cities for onboarding need auth + network; empty list → tap city to retry.
4. Root `README.md` is still outdated (mentions demo/seeded data). Prefer this handoff file for current truth until README is rewritten.

---

## How to continue in a new chat

Suggested prompt:

> Continue ChargeX Sales Flutter from `SESSION_HANDOFF.md`. Verify New purchase order retailer picker matches web PartnerSelect (API search + is_active). Do not change sales_portal web. Next issue: …

