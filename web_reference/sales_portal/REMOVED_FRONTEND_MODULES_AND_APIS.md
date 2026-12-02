# Sales Portal — Removed Frontend Modules & APIs

This document records modules, routes, UI pages, and API integrations **removed from the Sales Portal frontend** during the architecture simplification (retailer-first scope aligned with the Factory Pulse Sales Portal requirements).

**Date:** June 2026  
**Scope:** `sales_portal/` frontend only. Backend route files may still exist on the server but are **no longer called** by this app unless noted otherwise.

---

## Summary

| Metric | Before (approx.) | After |
|--------|------------------|-------|
| Sidebar modules | 15+ | 7 |
| Page components | 35+ | 13 |
| Model / API client files | 22+ | 10 |

---

## Removed sidebar modules & routes

These entries were removed from the main navigation (`Layout.jsx`) and `App.jsx` routing.

| Module (UI label) | Former route(s) | Notes |
|-------------------|-----------------|-------|
| Products | `/batteries` | Redirects to `/dashboard` |
| Distributors | `/partners/distributors`, `/distributors` | — |
| Service Partners | `/partners/service-partners`, `/service-partners` | — |
| Customers | `/partners/customers`, `/customers` | Direct / end customers |
| Territories | `/partners/territories`, `/territories` | — |
| Beat Management | `/beat-management` | Partner visit / beat planning |
| Price Lists | `/price-lists` | — |
| Schemes | `/schemes` | Promotional schemes |
| RMA | `/rma` | Returns / warranty claims |
| Sales Returns | `/returns` | Return orders |
| Reports | `/reports` | Analytics & operational reports |
| Serial Trace | `/serial-trace` | Standalone serial lookup |
| Assignments | `/assignments` | Battery-to-distributor assignments |
| Audit Log | `/audit-log` | — |
| Ledger (multi-tab shell) | `/ledger/*` | Replaced by single `/invoices` |
| Cheques | `/ledger/cheques`, `/cheques` | — |
| Bank Statement | `/ledger/bank-statement`, `/bank-statement` | — |
| Dunning | `/ledger/dunning`, `/dunning` | — |
| AR Aging | `/ledger/ar-aging`, `/ar-aging` | Dedicated aging page removed |
| Feature Flags | `/settings/feature-flags`, `/feature-flags` | — |
| API Keys | `/settings/api-keys`, `/api-keys` | — |
| Partner Applications (old path) | `/settings/partner-applications` | Moved to `/settings/onboarding` |
| Partner 360 | `/partners/:id/360` | — |
| Product Families | `/product-families` | — |

### Route redirects still in place

| Old path | Redirects to |
|----------|----------------|
| `/batteries` | `/dashboard` |
| `/dispatch` | `/deliveries` |
| `/ledger` | `/invoices` |
| `/retailers` | `/partners/retailers` |
| `/kyc` | `/partners/kyc` |
| `/organization` | `/settings/organization` |
| `/applications` | `/settings/onboarding` |
| `/settings/partner-applications` | `/settings/onboarding` |

---

## Removed page & component files

### Pages deleted

| File | Module |
|------|--------|
| `src/views/pages/BatteriesPage.jsx` | Products |
| `src/views/pages/DistributorsPage.jsx` | Distributors |
| `src/views/pages/ServicePartnersPage.jsx` | Service Partners |
| `src/views/pages/CustomersPage.jsx` | Customers |
| `src/views/pages/TerritoriesPage.jsx` | Territories |
| `src/views/pages/AssignmentsPage.jsx` | Assignments |
| `src/views/pages/ApiKeysPage.jsx` | API Keys |
| `src/views/pages/PriceListsPage.jsx` | Price Lists |
| `src/views/pages/SchemesPage.jsx` | Schemes |
| `src/views/pages/RmaPage.jsx` | RMA |
| `src/views/pages/ReturnOrdersPage.jsx` | Sales Returns |
| `src/views/pages/ReportsPage.jsx` | Reports |
| `src/views/pages/SerialTracePage.jsx` | Serial Trace |
| `src/views/pages/BeatManagementPage.jsx` | Beat Management |
| `src/views/pages/PartnerDetailPage.jsx` | Partner 360 |
| `src/views/pages/AuditLogPage.jsx` | Audit Log |
| `src/views/pages/FeatureFlagsPage.jsx` | Feature Flags |
| `src/views/pages/ProductFamiliesPage.jsx` | Product Families |
| `src/views/pages/ChequeManagementPage.jsx` | Cheques |
| `src/views/pages/BankStatementPage.jsx` | Bank Statement |
| `src/views/pages/DunningPage.jsx` | Dunning |
| `src/views/pages/AgingPage.jsx` | AR Aging |
| `src/views/pages/ledger/LedgerLayout.jsx` | Ledger tab shell |

### Models deleted

| File | Primary API prefix |
|------|-------------------|
| `src/models/batteryModel.js` | `/admin/sp/products`, `/admin/sp/batteries` |
| `src/models/distributorModel.js` | `/admin/sp/distributors` |
| `src/models/customerModel.js` | `/admin/sp/customers` |
| `src/models/assignmentModel.js` | `/admin/sp/assignments` |
| `src/models/apiKeyModel.js` | `/admin/sp/api-keys` |
| `src/models/territoryModel.js` | `/admin/sp/territories` |
| `src/models/priceListModel.js` | `/admin/sp/price-lists` |
| `src/models/schemeModel.js` | `/admin/sp/schemes` |
| `src/models/rmaModel.js` | `/admin/sp/rma` |
| `src/models/reportsModel.js` | `/admin/sp/reports`, `/admin/sp/partner-visits` |
| `src/models/productFamilyModel.js` | `/admin/sp/product-families` |
| `src/models/partnerVisitModel.js` | `/admin/sp/partner-visits` |

### View models deleted

| File |
|------|
| `src/viewmodels/useBatteriesViewModel.js` |
| `src/viewmodels/useDistributorsViewModel.js` |
| `src/viewmodels/useCustomersViewModel.js` |
| `src/viewmodels/useAssignmentsViewModel.js` |
| `src/viewmodels/useApiKeysViewModel.js` |

### Components removed or simplified

| File | Change |
|------|--------|
| `src/views/components/TerritorySelect.jsx` | **Deleted** |
| `src/views/components/EntitySearchSelect.jsx` | **Simplified** — removed `DistributorSelect`, `CommercialPartnerSelect`; retailer-only search |
| `src/lib/entitySearchOptions.js` | **Simplified** — removed distributor & customer search helpers |
| `src/views/components/PartnerApplicationForm.jsx` | **Simplified** — retailer-only; removed territory & multi partner-type picker |

---

## Removed API endpoints (no longer called from frontend)

All paths are relative to `/api`. Method + path listed per removed module.

### Products & manufacturing catalog

| Method | Endpoint | Former usage |
|--------|----------|--------------|
| `GET` | `/admin/sp/products` | Product list (Batteries page) |
| `GET` | `/admin/sp/products/:product_id/telemetry` | ThingsBoard telemetry panel |
| `PATCH` | `/admin/sp/products/:product_id/warranty` | Warranty assignment on product |
| `GET` | `/admin/sp/batteries` | FactoryPulse batch list (legacy) |

### Distributors

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/distributors` |
| `GET` | `/admin/sp/distributors/:id` |
| `POST` | `/admin/sp/distributors` |
| `PUT` | `/admin/sp/distributors/:id` |
| `DELETE` | `/admin/sp/distributors/:id` |
| `GET` | `/admin/sp/distributors/:id/360` |
| `GET` | `/admin/sp/retailers/:id/360` |

### Customers (direct sales)

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/customers` |
| `POST` | `/admin/sp/customers` |
| `PUT` | `/admin/sp/customers/:id` |
| `DELETE` | `/admin/sp/customers/:id` |

### Battery assignments

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/assignments` |
| `POST` | `/admin/sp/assignments` |
| `DELETE` | `/admin/sp/assignments/:id` |

### Service partners

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/service-partners` |
| `POST` | `/admin/sp/service-partners` |
| `PATCH` | `/admin/sp/service-partners/:id` |
| `DELETE` | `/admin/sp/service-partners/:id` |

### Territories

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/territories` |
| `GET` | `/admin/sp/territories/hierarchy` |
| `GET` | `/admin/sp/territories/:territory_id/partners` |
| `POST` | `/admin/sp/territories` |
| `PATCH` | `/admin/sp/territories/:id` |
| `DELETE` | `/admin/sp/territories/:id` |
| `POST` | `/admin/sp/territories/seed-regions` |

### Price lists

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/price-lists` |
| `GET` | `/admin/sp/price-lists/:id` |
| `POST` | `/admin/sp/price-lists` |
| `PUT` | `/admin/sp/price-lists/:id` |

### Schemes

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/schemes` |
| `GET` | `/admin/sp/schemes/:id` |
| `POST` | `/admin/sp/schemes` |
| `GET` | `/admin/sp/schemes/:id/accruals` |

### RMA

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/rma` |
| `GET` | `/admin/sp/rma/:id` |
| `POST` | `/admin/sp/rma` |
| `PATCH` | `/admin/sp/rma/:id/transition` |
| `POST` | `/admin/sp/rma/:id/replacement-do` |
| `POST` | `/admin/sp/rma/:id/fp-feedback` |

### Sales returns

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/returns` |
| `GET` | `/admin/sp/returns/:id` |
| `POST` | `/admin/sp/returns` |
| `PATCH` | `/admin/sp/returns/:id/state` |

### Reports & partner visits

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/reports/*` | Various report endpoints |
| `GET` | `/admin/sp/reports/ar-aging` | AR aging report & CSV export |
| `GET` | `/admin/sp/partner-visits` |
| `POST` | `/admin/sp/partner-visits` |
| `PATCH` | `/admin/sp/partner-visits/:id` |

### Serial trace

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/serials/:serial/trace` |

### Product families

| Method | Endpoint |
|--------|----------|
| `GET` | `/admin/sp/product-families` |
| `POST` | `/admin/sp/product-families` |
| `PUT` | `/admin/sp/product-families/:id` |
| `DELETE` | `/admin/sp/product-families/:id` |

### Finance sub-modules (dedicated pages removed)

| Method | Endpoint | Module |
|--------|----------|--------|
| `GET` | `/admin/sp/cheques` | Cheques |
| `POST` | `/admin/sp/cheques` | Cheques |
| `PATCH` | `/admin/sp/cheques/:id/deposit` | Cheques |
| `PATCH` | `/admin/sp/cheques/:id/clear` | Cheques |
| `PATCH` | `/admin/sp/cheques/:id/bounce` | Cheques |
| `PATCH` | `/admin/sp/cheques/:id/return` | Cheques |
| `POST` | `/admin/sp/bank-statement/upload` | Bank reconciliation |
| `GET` | `/admin/sp/bank-statement/sessions` | Bank reconciliation |
| `POST` | `/admin/sp/bank-statement/row/:upload_id/:row_id/apply` | Bank reconciliation |
| `GET` | `/admin/sp/dunning` | Dunning |
| `POST` | `/admin/sp/dunning/run` | Dunning |
| `PATCH` | `/admin/sp/dunning/:id` | Dunning |

### Settings & admin utilities

| Method | Endpoint | Module |
|--------|----------|--------|
| `GET` | `/admin/sp/feature-flags` | Feature flags |
| `POST` | `/admin/sp/feature-flags` | Feature flags |
| `PATCH` | `/admin/sp/feature-flags/:id` | Feature flags |
| `POST` | `/admin/sp/feature-flags/:id/toggle` | Feature flags |
| `GET` | `/admin/sp/api-keys` | S2S API keys |
| `POST` | `/admin/sp/api-keys` | S2S API keys |
| `PATCH` | `/admin/sp/api-keys/:id/revoke` | S2S API keys |
| `DELETE` | `/admin/sp/api-keys/:id` | S2S API keys |
| `GET` | `/admin/sp/audit-log` | Audit log |

### Dashboard API field removed

| Field | Description |
|-------|-------------|
| `total_batteries` / `total_products` | Removed from dashboard stats response usage |
| `total_distributors` | Removed |
| `branding_partners` | Removed |
| `total_assignments` | Removed |

**Current dashboard fields:** `total_retailers`, `pending_orders`, `pending_kyc`

---

## Modules still active in the frontend

| Sidebar label | Route | API prefix / key endpoints |
|---------------|-------|----------------------------|
| Dashboard | `/dashboard` | `GET /admin/sp/dashboard` |
| Partners → Retailers | `/partners/retailers` | `GET/POST/PUT/DELETE /admin/sp/retailers` |
| Partners → KYC | `/partners/kyc` | `/admin/sp/kyc/*` |
| Orders | `/orders` | `/admin/sp/orders/*` |
| Inventory | `/inventory` | `/admin/sp/inventory/*` |
| Deliveries | `/deliveries` | `/admin/sp/dispatch/*` |
| Invoices | `/invoices` | `/admin/sp/ledger/*` |
| Settings → Organization | `/settings/organization` | `GET/PUT /admin/sp/organization/me` |
| Settings → Onboarding | `/settings/onboarding` | `/admin/sp/applications/*` |

**Shared / supporting APIs still used**

- `GET /admin/sp/geo/countries`, `GET /admin/sp/geo/countries/:id/cities`
- `POST /admin/sp/upload/picture/presign`, `POST /admin/sp/upload/picture/confirm`
- `/admin/sp/notifications/*` (notification bell)
- `/auth/*` (OneID login & handoff)

---

## Notes

1. **Backend routes** for many removed modules may still be mounted in `backend/admin_app.js` or exist as route files for other portals (e.g. Partner Portal). This list reflects **Sales Portal frontend consumption only**.
2. **Inventory APIs** are referenced by the frontend but may not yet be fully mounted on the backend — tracked separately from this removal list.
3. **Ledger aging** (`GET /admin/sp/ledger/aging`) remains in `ledgerModel.js` but the dedicated AR Aging page and Reports AR aging export UI were removed.
4. Re-adding a module requires restoring its page, model, route in `App.jsx`, and nav entry in `Layout.jsx`.
