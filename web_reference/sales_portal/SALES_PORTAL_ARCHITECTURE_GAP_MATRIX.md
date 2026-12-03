# Sales Portal Architecture — Gap Matrix

Cross-match of the Factory Pulse Sales Portal architecture specification against the current implementation (retailer-first phase).

| Architecture Requirement | Status | Implementation |
|---|---|---|
| Multi-tenant SaaS (org-scoped) | **Integrated** | OneID JWT + `org_context.middleware`; all SP models use `org_id` |
| Retailer onboarding via OneID | **Integrated** | Applications → convert → KYC workflow; direct retailer create blocked |
| Dynamic Form Builder | **Integrated** | `sp_onboarding_form` model, `/api/admin/sp/onboarding-forms/*`, Settings → Form Builder, `DynamicFormRenderer` |
| Conditional / multi-step forms | **Integrated** | Form schema supports `steps`, `visible_when`, step navigation in renderer |
| Version-controlled forms | **Integrated** | Draft → publish archives prior active version |
| Document uploads (KYC) | **Integrated** | KYC document upload routes + Elephant Storage |
| KYC validation & approval | **Integrated** | `kyc.service.js` state machine, Partners → KYC tab |
| PO management (retailer) | **Integrated** | `order.service.js`, `/api/admin/sp/orders/*`, Orders page |
| Sales rep on-behalf PO | **Integrated** | `POST /orders/po` and `POST /orders` (admin create) |
| Rule-based approval workflow | **Integrated** | `approval_workflow.service.js` + `sp_approval_rule` model; hooks on SUBMITTED→APPROVED |
| Credit limit validation | **Integrated** | `_check_credit()` on approval; auto ON_HOLD when exceeded |
| EventHub: PO_APPROVED | **Integrated** | `sp_events.service.js` → `ORDER.PO.APPROVED` |
| EventHub: PO_REJECTED | **Integrated** | Workflow reject + manual cancel from SUBMITTED |
| EventHub: RETAILER_ONBOARDED | **Integrated** | Application convert + KYC ACTIVE |
| EventHub: DELIVERY_COMPLETED | **Integrated** | Dispatch DELIVERED / POD completion |
| EventHub: INVOICE_GENERATED | **Integrated** | Ledger service on manual + auto generation |
| Inventory view | **Integrated** | `/api/admin/sp/inventory/*`, Inventory page |
| Stock reserve on allocation | **Integrated** | `reserve_inventory_for_order()` |
| MES manufacturing request on shortfall | **Integrated** | `manufacturing.service.js` on APPROVED→ALLOCATED |
| Proforma after PO approval | **Integrated** | Auto `PROFORMA` invoice on APPROVED transition |
| Tax invoice after delivery | **Integrated** | Auto `TAX` invoice on delivery completion |
| Manage Deliveries module | **Integrated** | Dispatch service + Deliveries page |
| QR/barcode scan validation (MES) | **Integrated** | `scan_unit()` validates serial against `sp_product` |
| Quantity cap (no over-scan) | **Integrated** | Pick line `quantity_scanned` vs `quantity` |
| Partial delivery + reason | **Integrated** | `PARTIALLY_DELIVERED` requires `partial_delivery_reason` |
| Ownership transfer on delivery | **Integrated** | Product `stock_state` → `delivered`; stock movements logged |
| Dashboard (retailer metrics) | **Integrated** | Retailers, pending orders, pending KYC/applications |
| Distributor phase | **Deferred** | Routes/models exist; UI retailer-only per phase-1 scope |
| Products/Batteries admin UI | **Removed** | Per scope — MES data used backend-only for scan validation |

## API Routes Mounted (`admin_app.js`)

- `/api/admin/sp` — dashboard, geo, upload
- `/api/admin/sp/orders` — PO lifecycle
- `/api/admin/sp/retailers` — retailer CRUD
- `/api/admin/sp/inventory` — warehouses, stock, movements
- `/api/admin/sp/dispatch` — deliveries
- `/api/admin/sp/ledger` — invoices, payments, aging
- `/api/admin/sp/kyc` — KYC workflow
- `/api/admin/sp/applications` — onboarding applications
- `/api/admin/sp/proformas` — proforma generation
- `/api/admin/sp/onboarding-forms` — dynamic form builder
- `/api/admin/sp/organization` — org settings

## Remaining Enhancements (non-blocking)

- Admin UI for approval rule CRUD (rules can be seeded in MongoDB)
- Live FP MES HTTP callback for manufacturing request status (currently persisted as SUBMITTED_TO_MES)
- Parallel / multi-level approval assignee queues (workflow engine supports rule actions; UI pending)

_Last updated: architecture integration pass._
