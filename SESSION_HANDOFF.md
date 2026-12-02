# ChargeX Sales Mobile — Session Handoff

Use this doc to continue work in a new chat. Scope is the Flutter app at  
`C:\FlutterDev\projects\veevotech\chargex_sales`. Web reference (read-only):  
`\\172.18.0.104\applications\vt_factorypulse\Partner Portal\sales_portal`.

**Do not edit OneID SDK or Partner Portal web unless explicitly asked.** Prefer mobile-only fixes.

---

## Latest fix (this turn)

### Order detail — Submit and Cancel (and the rest of the web approval buttons)

**Problem:** Web order modal (`OrdersPage` detail) shows status buttons from `ORDER_APPROVAL_TRANSITIONS` and PATCHes them. Mobile order detail only offered “Cancel draft”, and the dialog still said the order was removed from a local preview. There was no Submitted action.

**Web reference (read-only)**
- `sales_portal/src/constants/orderWorkflow.js` → `ORDER_APPROVAL_TRANSITIONS`
  - `DRAFT` → `SUBMITTED`, `CANCELLED`
  - `SUBMITTED` → `APPROVED`, `CANCELLED`, `ON_HOLD`
  - `ON_HOLD` → `APPROVED`, `CANCELLED`
- `sales_portal/src/models/orderModel.js` → `transitionOrderState`
- `PATCH /admin/sp/orders/:id/transition` body `{ new_state, notes }`
- `useOrdersViewModel.start_transition` — modal buttons call this with no notes
- Allocation, scan, dispatch, and delivery stay on portal Deliveries (not on the Orders modal)

**Mobile fix**
- `lib/constants/order_workflow.dart` — same approval map and button labels (Submitted, Cancel, Approved, On hold)
- `SalesApi.transition_order` was already the PATCH; `SalesStore.transition_order_state` now uses it for every approval step, then refreshes orders
- `OrderDetailScreen` shows those buttons, confirms, PATCHes, and stays on the screen with the new status
- Cancel copy no longer talks about a local preview
- Create-order note no longer says approval is portal-only

**Files:** `lib/constants/order_workflow.dart`, `lib/app_state.dart`, `lib/orders_screen.dart`

**Retest:** Hot-restart → Orders → open a Draft → **Submitted** and **Cancel** should appear. Submitted should move the pill to Submitted and then show Approved / On hold / Cancel. Confirm the same order on the web modal.

---

## Previous fix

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
- Live API retailer search for create-order picker
- **This turn:** order detail approval buttons (Submit, Cancel, Approve, Hold) via `PATCH /orders/:id/transition`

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
| Order approval map | `lib/constants/order_workflow.dart` |
| Config | `lib/config/api_config.dart` |
| Web order retailer select | `sales_portal/.../entitySearchOptions.js`, `EntitySearchSelect.jsx`, `OrdersPage.jsx` |
| Web order status buttons | `sales_portal/src/constants/orderWorkflow.js`, `src/models/orderModel.js`, `OrdersPage.jsx` |

---

## Known follow-ups / risks

1. Approval on mobile matches the web Orders modal only (`DRAFT` / `SUBMITTED` / `ON_HOLD`). Allocate, invoice, dispatch, deliver, and close are still portal Deliveries — do not add those buttons unless asked.
2. Mobile asks for confirmation before the PATCH. Web modal buttons fire immediately. Same endpoint and body.
3. Order picker returns first page of 30 per search (same as web AsyncSelect). Typing is required to find partners beyond the first page — intentional parity with web.
4. Partners directory screen still uses `refresh_partners` (local page). Don’t confuse with order picker search.
5. Geo cities for onboarding need auth + network; empty list → tap city to retry.
6. Not verified on a device this turn (`flutter analyze` on the three order files was clean). Hot-restart and tap Draft → Submitted, then Cancel on another draft.

---

## How to continue in a new chat

Suggested prompt:

> Continue ChargeX Sales Flutter from `SESSION_HANDOFF.md`. Order detail now PATCHes approval states like the web modal (Submitted, Cancel, Approved, On hold). Do not change sales_portal web. Fulfillment stays on portal Deliveries. Next issue: …

