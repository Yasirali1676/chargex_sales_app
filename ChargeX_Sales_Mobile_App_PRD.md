# ChargeX Sales Mobile App: Product Requirements Document (PRD)

| | |
|---|---|
| **Product** | ChargeX Sales Mobile App (companion to the ChargeX Sales Portal, `sales.chargex.pk`) |
| **Owner** | Veevo Tech, internal product |
| **Version** | 1.0 (Draft) |
| **Date** | 12 November 2026 |
| **Platforms** | iOS and Android |

---

## 1. Overview

The ChargeX Sales Portal is a web app used to manage partners, KYC, purchase orders, inventory, deliveries and invoices for ChargeX batteries. The sales team often works in the field (at retailer shops, corporate sites and installer locations), where a desktop web app is not practical.

This PRD defines a **mobile app for field sales** that offers **only the functionality that already exists in the web portal**, redesigned for mobile and for field conditions (camera, GPS, one-handed use). **No new business features are introduced.** The mobile app is a mobile-friendly version of existing functions, not a new product.

## 2. Goals and Non-Goals

### 2.1 Goals
1. Let the sales team **onboard partners** (Retailer, End User, Corporate, Installer) in the field, with **GPS location** and **photos** captured on the spot.
2. Let reps **view partners** and **start and complete KYC**, including document capture by camera.
3. Let reps **create and track purchase orders** for retailers.
4. Give reps a **simple dashboard** of their key numbers.
5. Deliver a **clean, modern UI** that is consistent with ChargeX branding.

### 2.2 Non-Goals (stay on web only)
- Inventory management (inward stock, serials, warehouses, movements)
- Deliveries and dispatch (allocation, serial scanning, handover)
- Invoice creation, payment recording and ledger
- PO approval and rejection, and KYC review and approval
- Settings and administration
- Any feature not present in the web portal today (for example offline mode, check-ins, collections, chat, push campaigns)

## 3. Users

| User | Description | Mobile use |
|---|---|---|
| **Sales Representative** (primary) | Field team member who visits shops and sites | Onboard partners, start KYC, create POs |
| **Sales Admin / Manager** | Admin account (such as the one in the screenshots) | Same features, plus an overview of numbers |

## 4. Scope: Feature Parity Matrix

| Web Portal Module | Web Feature | In Mobile v1? | Mobile Notes |
|---|---|---|---|
| Dashboard | Key metrics (Partners, Pending Orders, Open Invoices, Active Deliveries) | Yes | Shown as scrollable cards |
| Dashboard | Quick actions | Yes | Limited to mobile-scope actions |
| Dashboard | Priority queue (KYC tasks) | Yes | Task list |
| Dashboard | Operational stream | Yes | Simple activity list |
| Dashboard | Quick stock snapshot | Yes | Read-only |
| Partners | Directory (search, type filter) | Yes | List with chips |
| Partners | Onboard Partner (4 types) | **Yes (core)** | Guided wizard |
| Partners | KYC and Verifications list | Yes | Segment inside Partners |
| Partners | Start KYC and KYC form (3 steps) | Yes | Camera for documents |
| Partners | Export CSV | No | Web only |
| Orders | Purchase order list and filters | Yes | List with status chips |
| Orders | New Purchase Order | Yes | Mobile form |
| Orders | View PO detail | Yes | Read-only |
| Orders | Cancel Draft PO | Yes | Only for drafts, as on web |
| Inventory | Stock Position | Read-only | Stock is shown inside the New Order flow and on the Home snapshot |
| Inventory | Inward stock, warehouses, serials, movements | No | Web only |
| Deliveries | All | No | Web only |
| Invoices | All | No | Web only |
| Settings | All | No | Web only (the app has only a minimal Profile screen) |

## 5. App Structure and Navigation

**Bottom navigation (4 tabs plus a center action button):**

```
[ Home ]   [ Partners ]   ( + Onboard )   [ Orders ]   [ Profile ]
```

| Tab | Purpose |
|---|---|
| **Home** | Dashboard |
| **Partners** | Segmented view: **Directory** and **KYC** |
| **+ (center button)** | Starts the **Onboard Partner** flow |
| **Orders** | Purchase orders list and New PO |
| **Profile** | User info, theme, logout |

## 6. Functional Requirements

### 6.1 Authentication
- **FR-AUTH-1:** The user signs in with the same credentials as the web portal.
- **FR-AUTH-2:** Session persists until logout or expiry.
- **FR-AUTH-3:** Logout is available from Profile.
- *(Assumption: reuses the existing web portal auth. See Open Questions.)*

### 6.2 Home (Dashboard)
Mirrors the web dashboard, in a single scrolling column:
- **Greeting:** "Good morning, {Name}" and the date.
- **Key Metrics cards** (horizontally swipeable or stacked):
  - Partners: total, with active and onboarding counts
  - Orders: pending count and PKR backlog
  - Invoices: open count and PKR outstanding
  - Deliveries: active count
- **Quick Actions:** Onboard Partner, New Order, KYC Directory, Purchase Orders, Inventory Position.
- **Today's Priority Queue:** KYC applications awaiting action, each with **View** (and **Verify**, only if the user's role allows it on web).
- **Operational Stream:** filter chips (All, Orders, Dispatches, Alerts) and a list of recent events.
- **Quick Stock Snapshot:** battery models with units in stock (5 kW, 7 kW, 14 kW).
- Pull-to-refresh replaces the web "Refresh" button.

### 6.3 Partners: Directory
- **FR-PD-1:** List of partners showing name, partner ID, type badge (Installer, Retailer, Corporate, End User), contact name, phone, city and status.
- **FR-PD-2:** Search by name, NTN, shop title or phone.
- **FR-PD-3:** Filter chips by type: All, Retailer, End User, Corporate, Installer (with counts).
- **FR-PD-4:** Additional filters in a bottom sheet: city, status, source.
- **FR-PD-5:** Summary row: total partners and pending KYC count.
- **FR-PD-6:** Tapping a partner opens a detail screen with the profile information already stored on web (contact, location, tax and NTN, orders count, status).

### 6.4 Onboard Partner (core flow)
Entry: center "+" button or the Partners screen.

**Step 0: Choose partner type** (cards, one choice):

| Type | Description | Portal login |
|---|---|---|
| Retailer | Resale partner | OneID portal login |
| End User | Walk-in, local record only | None |
| Corporate | Business procurement | OneID login |
| Installer | Field installer, CNIC local record | None |

- For **Retailer** and **Corporate**, show a notice: *"No manual password is required. When you register, OneID creates the account and emails the login credentials."*

**Lookup Existing Profile (optional, top of the flow):**
- Fields: Lookup Email, Lookup Phone, **Search OneID** button.
- Auto-fills form fields from existing records or OneID when a match is found.

**Step 1 of 3: Identification and OneID Details** (fields as in web, Retailer example):
- Full Name* (3 to 49 characters)
- Role (fixed, read-only), shown as an "Assigned" card
- Email Address*
- Country* (default Pakistan, PK; sent to OneID as a 2-letter code)
- Mobile Number* (format 0300-1234567, normalized to +92…)
- Date of Birth* (YYYY-MM-DD, date picker)
- Gender* (Male or Female, required by OneID)
- Company Name*
- NTN Number*
- GST Number (optional)
- FTN Number (optional)
- Channel Type (optional, defaults to Independent)
- **Continue** is disabled until required fields are valid.

*(Field sets for End User, Corporate and Installer follow the web form for each type. Installer uses CNIC.)*

**Step 2 of 3: Business / Location Profile**
- Country (display name), auto-filled
- Province* (dropdown)
- City* (dropdown, loads after Province is chosen)
- Live Address* (street or shop address; auto-filled from the map pin, still editable)
- **Shop location on map*:**
  - "Use current location" button (device GPS)
  - Tap the map to drop a pin, drag to adjust
  - Latitude* and Longitude* (read-only, filled from the pin)
- **Shop / Office Pictures (optional):** up to **5 images**, JPEG, PNG, WebP or GIF, **max 5 MB each**. On mobile this offers **Take Photo** or **Choose from Gallery**.
- **Size Classification Inputs (all optional):** Employees, Shop size (sq ft), Branches, Monthly revenue (PKR), Monthly purchase (PKR), Inventory value (PKR). Show the "Size preview incomplete, N/6 inputs filled" helper text.
- **Business Categories (multi-select, soft warning if none):** Electronics Retailer, Electrical Equipment & Components Retailer, Home Appliances Retailer, Automotive & Auto Parts Retailer, Glass, Mirror & Aluminum Products Retailer, Furniture & Interior Retailer, Industrial Equipment & Hardware Retailer, Other / Custom.

**Step 3 of 3: KYC (Optional)**
- Radio choice: **Complete KYC later** (default) or **Start KYC at registration** (creates a KYC application from the registration details).
- Buttons: **Back** and **Register Partner**.

**Success screen: "Registered in OneID"**
- Shows partner type, email, OneID username, OneID number and role.
- Message: OneID has sent a welcome email with Partner Portal credentials. Ask the customer to check spam or promotions if it is not in the inbox.
- Status line: "KYC skipped, you can complete it later" (or KYC started).
- Actions: **Register Another Partner** and **Open KYC**.

**Rules:**
- **FR-ON-1:** Progress indicator (3 segments) at the top.
- **FR-ON-2:** Validation errors appear inline per field.
- **FR-ON-3:** Back never loses entered data within the flow.
- **FR-ON-4:** Location permission and camera permission requests include a clear explanation.

### 6.5 Partners: KYC
- **FR-KYC-1:** KYC list with state filter chips: All, Application, Under Review, Approved, Rejected. Each row shows partner, type, state, last updated and **View**.
- **FR-KYC-2:** **Start KYC for Retailer** opens a sheet with a searchable Retailer selector ("Creates a KYC application for an already-onboarded retailer, then opens the form") and **Start KYC** / **Cancel**.
- **FR-KYC-3:** The KYC Application screen header shows Partner, Type, State and Email.
- **FR-KYC-4:** The KYC form has **3 steps**:
  1. **Identity & Tax:** CNIC Number*, NTN Number, FBR STRN, Registered Business Name*, City*, Territory / Region.
  2. **Banking Details:** Bank Name*, Bank Account Number, IBAN*.
  3. **Supporting Documents:** Trade License and Shop / Business Photo (camera or file picker).
- **FR-KYC-5:** The **Documents** area lists attached documents. The user picks a Document type* (for example CNIC / National ID), sees its guidance (readable, no blur or glare, name and number match, JPEG/PNG/PDF), selects a file and taps **Attach Document**. Uploading the same type again replaces the previous file. Max **25 MB** per file. Accepted: JPEG, PNG, PDF, Word.
- **FR-KYC-6:** Buttons: **Back**, **Continue**, **Save KYC Form**.
- **FR-KYC-7:** The **Transition Action** control (move state, for example to UNDER_REVIEW once all required documents are attached) appears **only when permitted** for the user, as on web.

### 6.6 Orders
- **FR-ORD-1 (List):** Purchase orders with order number, date and time, partner, source (Sales Portal or Partner Portal), type, amount (PKR) and state chip (Draft, Submitted, On Hold, Approved, Dispatched, Delivered, Closed).
- **FR-ORD-2:** Status summary strip (horizontally scrollable counts), search by order number or partner, and filters for state, retailer and source.
- **FR-ORD-3 (View):** Read-only order detail.
- **FR-ORD-4 (Cancel):** The delete or cancel action is available only for **Draft** orders, as on web.
- **FR-ORD-5 (New Purchase Order):**
  - Retailer* (searchable; "Retailer is required")
  - Order Type (default Standard Order)
  - Notes (optional)
  - **Battery Line Items*:** Battery Variant (dropdown), SKU (auto), Qty (default 1), UOM (PCS), Price (PKR), **Add Battery Line**, remove line
  - **Create Order** is disabled until required fields are valid.
- **FR-ORD-6:** Approval, allocation and dispatch happen on web and are shown in the app as status only.

### 6.7 Profile
- User name and role, theme toggle (light or dark, as the web has), logout, app version.

## 7. Mobile-Specific Adaptations (same functions, better input)

These change *how* an existing field is filled on a phone, not *what* the product does:

| Existing web function | Mobile adaptation |
|---|---|
| "Use current location" and map pin | Device GPS with a native permission prompt |
| "Choose image" | **Take Photo** or **Choose from Gallery** |
| "Choose file" for KYC documents | Camera scan, gallery or file picker |
| Date input | Native date picker |
| Large data tables | Card-style list rows |
| Refresh button | Pull-to-refresh |
| Multi-column forms | Single column with sticky action button |

## 8. UX and Visual Design

### 8.1 Principles
- **Beautiful and simple:** generous spacing, soft cards, one primary action per screen.
- **Thumb-friendly:** primary actions at the bottom, tap targets of at least 44 px.
- **Clear progress:** step indicators for long flows (Onboarding, KYC).
- **Consistent with the web:** same names, same terms, same status colors.

### 8.2 Visual Style (derived from the web portal)
- **Brand color:** ChargeX red (accent for primary buttons, active tab and key numbers)
- **Surfaces:** white and soft off-white cards with rounded corners (about 16 px) and subtle shadows
- **Typography:** a modern geometric sans-serif (as on web); monospace for IDs such as PO numbers and SKUs
- **Status chips:** Draft (grey), Submitted (blue), Approved (green), On Hold (amber), Application (grey outline), Rejected (red)
- **Themes:** light and dark (the web has a theme toggle)
- **Icons:** line icons consistent with the web sidebar (Dashboard, Partners, Orders)
- **Feedback:** inline validation, skeleton loaders, friendly empty states, toast messages for success and error

### 8.3 Key Screens (to design)
1. Sign in
2. Home dashboard
3. Partners: Directory, filter sheet, partner detail
4. Partners: KYC list, Start KYC sheet, KYC form (3 steps), document attach
5. Onboard Partner: type picker, lookup, Step 1, Step 2 (map, photos, categories), Step 3, success
6. Orders: list, filters, New PO, order detail
7. Profile

## 9. Non-Functional Requirements

| Area | Requirement |
|---|---|
| **Performance** | Screens load in under 2 s on 4G; image upload shows progress |
| **Security** | Authenticated API only; encrypted transport; tokens in secure storage |
| **Privacy** | Sensitive data (CNIC, NTN, IBAN) masked where the web masks it (for example `31231-********-3`); location used only during onboarding |
| **Compatibility** | iOS 15+ and Android 8+ (to be confirmed) |
| **Accessibility** | Readable font sizes, sufficient contrast, labels on all inputs |
| **Reliability** | Clear error messages and retry on failed uploads or network errors |
| **Parity** | Validation rules match the web portal exactly (same API) |

## 10. Technical Approach (proposed)
- **Backend:** reuse the existing web portal APIs and services (OneID lookup and registration, Partners, KYC, Orders, Inventory read, Elephant Storage for files). **No new backend features** are expected, apart from any needed to support mobile auth and image upload.
- **Mobile framework:** a cross-platform framework (React Native or Flutter) for a single codebase on iOS and Android. *(Team to confirm.)*
- **Maps:** OpenStreetMap or an equivalent tile source (the web uses Leaflet and OpenStreetMap).
- **Media:** client-side image compression to respect the 5 MB (partner photos) and 25 MB (KYC documents) limits.

## 11. Success Metrics
- Share of new partners onboarded via mobile versus web
- Average time to complete partner onboarding in the field
- Share of onboardings that include GPS location and at least one photo
- Number of POs created via mobile
- App crash-free rate above 99%
- Sales team satisfaction (short survey after the pilot)

## 12. Release Plan

| Phase | Content |
|---|---|
| **Phase 0: Design** | User flows, UI screens, prototype review |
| **Phase 1: MVP** | Auth, Home, Onboard Partner (all 4 types), Partners Directory |
| **Phase 2** | KYC (list, start, form, documents) and Orders (list, New PO, view, cancel draft) |
| **Phase 3: Pilot** | Internal pilot with a small field team, bug fixes, polish |
| **Phase 4: Launch** | Rollout to the full sales team |

## 13. Assumptions
1. Mobile uses the same user accounts and permissions as the web portal.
2. Role-based visibility (for example the **Verify** button) mirrors the web.
3. The mobile app targets internal staff; the Partner Portal for retailers is a separate product.
4. An internet connection is required (no offline mode in v1).

## 14. Open Questions
1. **Auth:** Does the sales portal login use OneID, or a separate login?
2. **Visibility:** Should a rep see all partners and orders, or only their own?
3. **End User, Corporate and Installer forms:** share the exact field lists, as only the Retailer form was in the screenshots.
4. **Order pricing:** Is the price typed manually, or auto-filled from a price list?
5. **Dashboard figures:** Should the mobile Home show company-wide numbers or the rep's own?
6. **Framework and platform:** confirm React Native or Flutter, and the minimum OS versions.
7. **Language:** English only, or Urdu as well?
8. **Data oddities seen on web** (to review before mobile reuses the data): the dashboard shows "17 Active • 17 In Onboarding"; the Partners count shows 17 on one screen and 18 on another; a PO shows stock "Short" while total stock is 23 units.

## 15. Appendix: Field Reference (from current web portal)

**Partner types:** Retailer, End User, Corporate, Installer
**KYC states:** Application, Under Review, Approved, Rejected
**PO states:** Draft, Submitted, On Hold, Approved, Dispatched, Delivered, Closed
**Order sources:** Sales Portal, Partner Portal
**Battery SKUs:** CX-BATT-5KW (5 kW), CX-BATT-7KW (7 kW), CX-BATT-14KW (14 kW)
**KYC document types:** CNIC / National ID, Trade License, Shop / Business Photo (others as configured on web)
**Limits:** Partner photos up to 5 images, 5 MB each; KYC documents 25 MB per file
