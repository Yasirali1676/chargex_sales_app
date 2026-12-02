# ChargeX Sales Portal

The Sales Portal is the internal desk for ChargeX sales operations. A sales person signs in, sees what needs attention today, onboards a partner, takes a battery order, and hands that order to the warehouse and to the factory when stock is short.

This guide explains **how the Sales Portal works**, module by module, as one story. No code was changed to write it. It is meant for a demonstration: open the screen, follow the example, and see why the next screen exists.

The running example is **Ahmed Traders**, a retailer in Lahore. Ahmed wants **two ChargeX 5 kW batteries**. Follow Ahmed from the dashboard through partners, orders, the factory, delivery, and the invoice.

---

## The story in one line

A partner is registered, a purchase order is approved, stock is checked against batteries that Factory Pulse already built, missing batteries are requested from the factory, serial numbers are scanned onto the truck, and money is collected on an invoice.

```text
Sign in
   │
   ▼
Dashboard          "What needs me today?"
   │
   ▼
Partners           "Who is Ahmed, and is his KYC done?"
   │
   ▼
Orders             "Ahmed ordered 2 × 5 kW. Approve it."
   │
   ▼
Factory Pulse      "We only have 1 on the shelf. Ask the factory for 1 more."
   │
   ▼
Inventory          "The finished battery arrives with a serial number."
   │
   ▼
Deliveries         "Scan both serials, send the truck, mark delivered."
   │
   ▼
Invoices           "Proforma at approval. Tax invoice after delivery. Record the payment."
```

Every screen talks to the same backend under `/api/admin/sp/...`. The browser keeps a OneID login token and sends it with each request. The backend only returns data for the signed-in organization.

---

## How you get in

1. Open the Sales Portal and choose **Sign in**.
2. OneID (the company login) asks who you are.
3. After a successful login, the portal stores the session in this browser tab and opens the home page you are allowed to see. For a full sales user that home page is the **Dashboard**.

The left menu only shows modules your OneID permissions allow. A user who can view orders but cannot manage partners will not see the partner actions. That is why two people can open the same portal and see a different menu.

---

## 1. Dashboard — the morning desk

**Screen:** Dashboard  
**Question it answers:** What is waiting, and where do I click next?

When the page opens it asks the backend for one snapshot (`GET /api/admin/sp/dashboard`) and a short activity list. The snapshot is built from partners, orders, invoices, deliveries, and stock that already exist. It is not a separate database. Refresh pulls a new snapshot. The activity list refreshes about every 30 seconds.

### What you see

| Card | What the number means | Where it goes |
|---|---|---|
| Total Partners | How many partner accounts exist, plus how many are active and how many are still in onboarding | Partners directory |
| Pending Orders | Purchase orders sitting in **Submitted** or **On Hold** | Orders |
| Open Invoices | Invoices that still need collection, with the outstanding PKR amount | Invoices |
| Active Deliveries | Trucks that have not finished (picking, packed, on the road, partial delivery) | Deliveries |

A small trend sits under a card when a comparison exists. Partners are compared with last month. Pending orders are compared with yesterday. Open invoices are compared with the previous 7 days.

Under the cards:

- **Quick actions** jump straight to KYC, purchase orders, inventory, deliveries, invoices, or partner registration.
- **Today's priority queue** lists the newest open purchase orders and unfinished KYC applications (up to six). Each row has **View** and a main button such as **Approve** or **Verify**.
- **Operational stream** is the live feed: orders, dispatches, and alerts (credit, dunning, warranty, system). Filter it with All, Orders, Dispatches, or Alerts.
- **Quick stock snapshot** shows a few SKUs with quantity in stock and quantity already reserved. Low quantities are highlighted.

The footer names the two systems behind the desk: **FactoryPulse** as the battery data source, and **OneID** as the person signed in.

### Ahmed on the dashboard

Monday morning the dashboard says:

- Pending Orders: **1**
- Priority queue: `PO-2026-00041` · Ahmed Traders · Submitted · PKR 900,000 · 1 line

That row is Ahmed's order for two 5 kW batteries. The sales person clicks **View** and lands on Orders. The rest of the story starts there, but first the partner has to exist.

---

## 2. Partners — who we sell to

**Screen:** Partners  
**Question it answers:** Who is allowed to buy, and have we checked their documents?

Partners has two tabs.

| Tab | What it is |
|---|---|
| Directory | The address book of partner accounts |
| KYC & Verifications | The document-and-credit workflow that makes an account trusted |

The header shows the account count and, when something is waiting, a **Pending** badge on KYC.

### Directory

The directory lists retailers and the other buyer types the portal registers: retailer, end user, corporate buyer, and installer. You can search by name and filter by type, source, city, KYC status, and whether the account is active. **Export CSV** downloads the current list.

Each row is a real partner record. Later, an order must point at one of these records. You cannot approve a purchase order for a shop that is not in the directory.

### How a partner is created

Registration lives in **Settings → Register Partner** (the Partners screen also offers **Onboard Partner**, which opens the same place).

The sales person does not type a local-only account and stop. Registration goes through OneID:

1. Look up the email or phone first. If the person already exists in this organization or in OneID, the form says so instead of creating a duplicate.
2. Fill the registration form for the chosen partner type.
3. Installers confirm a phone OTP before the account is created.
4. Retailers and corporate buyers receive a password-setup email so they can sign in to the **Partner Portal** later.

After registration, Ahmed Traders appears in the directory. His source is Sales Portal, because a sales person created him. A shop that registered itself would show a partner-portal source.

### KYC — the trust check

KYC is a step-by-step file, not a single approve button.

```text
Application
   → Documents uploaded
   → Under review
   → Credit assessed
   → Agreement sent
   → Agreement signed
   → Active
```

A file can also be **Rejected** or, after it is active, **Suspended**.

On the KYC tab the sales person opens Ahmed's application, uploads or reviews documents (stored in Elephant file storage), moves the file to the next state, and records credit. When the file reaches **Active**, Ahmed is a trusted buyer. The dashboard priority queue drops his KYC row. The partners card counts him as active instead of "in onboarding".

The questions on that form are not hard-coded forever. **Settings → KYC Form Builder** lets an admin design the onboarding form (steps, fields, and fields that appear only when a condition is true), save a draft, and publish it. Publishing archives the previous version, so old applications still match the form they were filled on.

### Ahmed in Partners

- Directory shows **Ahmed Traders**, Lahore, retailer, KYC pending.
- KYC tab shows his application. Documents go in. Credit is set. The agreement is sent and signed.
- State becomes **Active**.
- He can now be selected on a purchase order.

---

## 3. Orders — the promise to sell

**Screen:** Orders  
**Question it answers:** What did the partner ask for, and have we accepted it?

An order here is a **purchase order (PO)**. It is the commercial promise: who is buying, which batteries, how many, and for how much.

Orders can be born in two places. The badge on the row tells you which:

| Source | Meaning |
|---|---|
| Sales Portal | A sales person created the PO on behalf of the partner |
| Partner Portal | The partner created the PO themselves after signing in |

Both land in this same list. Sales still reviews and approves them.

### What the page shows

Stat cards across the top are clickable filters. Each card shows a count and a PKR total:

Total, Draft, Submitted, On Hold, Approved, Dispatched, Delivered, Closed.

The table can be searched by order number or partner name, and filtered by state and source. Opening a row shows the lines, the ship-to address, and the buttons that move the order forward.

### Creating Ahmed's order

**New purchase order** (also reachable from Dashboard → New Quick Order):

1. Choose the partner. Search finds Ahmed Traders.
2. Add battery lines. The catalog is the three ChargeX variants:

   | Variant | SKU | List price |
   |---|---|---|
   | 5 kW | CX-BATT-5KW | PKR 450,000 |
   | 7 kW | CX-BATT-7KW | PKR 630,000 |
   | 14 kW | CX-BATT-14KW | PKR 1,190,000 |

3. Ahmed's line is **5 kW × 2**. The order total is **PKR 900,000**.
4. Enter the ship-to address in Lahore and save.

The new PO starts as **Draft**. The sales person submits it. It is now **Submitted** and appears on the dashboard as a pending order.

### Approval is the Orders job. The truck is not.

Orders only moves the commercial states:

```text
Draft → Submitted → Approved
                 ↘ On Hold
                 ↘ Cancelled
```

**On Hold** is the credit gate. If Ahmed's open orders would pass his credit limit, approval does not complete. The order is held automatically and he is notified. A manager can later approve it or cancel it.

When approval succeeds, three things happen together:

1. The state becomes **Approved** and the time is stamped.
2. A **proforma invoice** is created for PKR 900,000. If the proforma cannot be created, the approval is rolled back.
3. An event `ORDER.PO.APPROVED` is published so other systems (and the activity feed) know the sale was accepted.

From **Approved** onward, the order leaves the approval desk. Allocation, scanning, dispatch, and delivery happen on **Deliveries**. The Orders page still shows those later states so you can see the whole life of the PO, but you do not scan batteries here.

Cancelling a submitted order publishes `ORDER.PO.REJECTED`.

---

## 4. Factory Pulse — the factory in this story

Factory Pulse (also called FactoryPulse in the product) is the manufacturing system. It knows which battery was built, on which batch, by whom, and which serial number was printed on the case. The Sales Portal does not manufacture anything. It asks Factory Pulse for finished batteries and tells Factory Pulse when a battery has a new owner.

Think of three doors between the sales desk and the factory.

### Door 1 — The factory sends finished batteries in

When a battery finishes production, Factory Pulse pushes a batch record into this backend (server-to-server, using an API key from **Settings → API Keys**).

The payload is one finished unit: serial number, product code, product name, batch, station, operator, and timestamps. The backend saves that unit as stock for this organization. If the product text contains `5kW` or `CX-BATT-5KW`, the unit is filed under the **5 kW** SKU automatically, so it can be counted against Ahmed's order line.

A ThingsBoard device event can arrive for the same serial. When both exist, the portal links the physical battery to its device record. That link is how a serial on a shelf and a device in the field stay the same object.

Until this door opens, Inventory is empty and Ahmed's order cannot be allocated.

### Door 2 — Sales asks the factory to build what is missing

Approving Ahmed's order does **not** by itself call the factory. Approval only accepts the sale and raises the proforma. The stock check happens when someone tries to **allocate** the order on Deliveries.

The backend counts available 5 kW units (SKU `CX-BATT-5KW`, or a product name/code that says 5 kW). Suppose the shelf has **1** and Ahmed needs **2**.

Allocation is refused with a clear reason: 1 unit short. Use **Push to Factory Pulse** on Deliveries.

That button is allowed only when:

- the order is **Approved** or **Allocated**, and
- it has not already been pushed, and
- a fresh count still shows a shortfall.

The push then:

1. Writes a local manufacturing request, numbered like `MFG-202610-A1B2C3`, state **Submitted to MES**, quantity **1** (only the missing units, not the one already on the shelf).
2. Publishes event `ORDER.MFG.REQUEST_TO_FP` with the order, the partner, the ship-to city, the short lines, and the manufacturing request.
3. Marks the order **Pushed to Factory Pulse** so it cannot be pushed twice.

Factory Pulse receives that event and can schedule the missing 5 kW battery. When that unit is finished, Door 1 opens again and the new serial appears in Inventory. Allocation can then succeed.

If all 2 units are already in stock, the push button is the wrong action. The screen tells you to allocate instead.

### Door 3 — The truck tells the factory who owns the battery now

After both serials are scanned and the order is dispatched, the portal tells Factory Pulse which serials left with which partner (dispatch number, partner, organization, time). The factory's record of "this serial belongs to ChargeX stock" becomes "this serial belongs to Ahmed Traders".

That is the full Factory Pulse loop for a sales order:

```text
Factory builds a battery
        │  serial pushed in
        ▼
Sales Portal inventory
        │
        ├─ enough stock  → reserve serials → scan → dispatch → tell factory the new owner
        │
        └─ short stock   → manufacturing request event → factory builds the gap
                              → new serial pushed in → then the same reserve / scan / dispatch path
```

The dashboard footer says **Data Source: FactoryPulse API** because the batteries you allocate are the serials that came through this loop, not a hand-typed product catalog.

---

## 5. Inventory — the shelf

**Screen:** Inventory  
**Question it answers:** Which physical batteries do we have, and which are already promised?

Three tabs:

| Tab | What it is |
|---|---|
| Stock Position | One row per battery serial and its state |
| Warehouses | The locations those serials sit in |
| Movements | The history of receive, reserve, dispatch, and delivery |

A serial moves through states. The ones you meet in Ahmed's story:

```text
available → reserved → allocated → dispatched → delivered
```

**Available** means Factory Pulse (or a manual receive) put it on the shelf and no order owns it yet. **Reserved** means allocation locked it to Ahmed's PO so another order cannot take it. The dashboard stock snapshot is a short version of this list: name, SKU, warehouse, in stock, reserved.

You can also receive a battery by serial into a warehouse from this screen. That is the manual path when a unit is in the building before the factory push arrives.

---

## 6. Deliveries — keeping the promise

**Screen:** Deliveries  
**Question it answers:** The sale is approved. Did the batteries actually leave, and did Ahmed receive them?

This page lists orders from **Approved** through **Delivered**. It is the fulfillment desk.

```text
Approved → Allocated → Invoiced → Dispatched → Delivered
```

For Ahmed, after the second 5 kW serial exists:

1. **Allocate.** Both units are in stock, so reservation succeeds. The two serials are no longer available to anyone else. State becomes **Allocated**.
2. **Scan.** On the open delivery, scan each battery barcode. The scan is checked against a real serial in stock, and you cannot scan more units than the line quantity. Both 5 kW lines must be scanned before the truck can leave.
3. **Dispatch.** Enter the logistics provider, tracking number, and gate pass. State becomes **Dispatched**. Ahmed is notified. Factory Pulse is told the serials now belong to him (Door 3).
4. **Deliver.** Proof of delivery is recorded. State becomes **Delivered**. Ownership on the battery is **delivered**. A **tax invoice** is raised for the goods that actually arrived.

If only one battery can go on the truck, the delivery can be marked partial, and a reason is required.

Approved, allocated, and invoiced orders can still be cancelled from this desk. Once the truck is out, cancellation is no longer that button.

---

## 7. Invoices — the money

**Screen:** Invoices  
**Question it answers:** What does Ahmed owe, and what has he paid?

Two invoices appear for the same order, on purpose:

| When | Invoice | Why |
|---|---|---|
| The moment the PO is approved | Proforma | "This is the price we agreed" — PKR 900,000 |
| The moment delivery completes | Tax invoice | "These serials were delivered; this is the collectable bill" |

The page shows invoiced, paid, outstanding, and overdue totals. You can open an invoice, issue it, and record a payment. Open invoices are the **Open Invoices** card on the dashboard. Overdue ones show as follow-ups due.

Recording Ahmed's payment reduces the outstanding amount. When nothing is outstanding, his invoice leaves the pending collection count.

---

## 8. Settings — the desk behind the desk

Settings is not a daily sales screen. It is how the organization is prepared so the story above can run.

| Tab | Why it exists in the story |
|---|---|
| Organization | Whose company this portal is acting for |
| Team Invitations | Invite another sales person into this organization |
| API Keys | The key Factory Pulse uses when it pushes finished serials in |
| Price Lists | Commercial prices that can override the default battery list |
| Register Partner | Create Ahmed (or an end user, corporate buyer, or installer) through OneID |
| KYC Form Builder | Design the questions and documents the KYC tab will ask for |

---

## Walk Ahmed through a demo

Use this order on a call. Each step is one screen.

1. **Sign in** with a OneID user that can see Dashboard, Partners, Orders, Inventory, Deliveries, and Invoices.
2. **Dashboard.** Point at Pending Orders, the priority queue, and the stock snapshot. Say: "This is today's work, read from live orders and stock."
3. **Partners → Directory.** If Ahmed is missing, use **Onboard Partner**, register him, and show him in the list.
4. **Partners → KYC.** Open his file, show one document, and move the state forward until it is **Active**.
5. **Orders.** Create a PO: Ahmed Traders, 5 kW × 2, Lahore. Submit it. Show the **Sales Portal** source badge.
6. **Orders.** Approve it. Mention the proforma and that the order is now waiting for stock, not for another sales click.
7. **Inventory.** Show available 5 kW serials. If there is only one, say the factory has not finished the second unit yet.
8. **Deliveries.** Open the approved order. Try to allocate. With a shortfall, allocation stops.
9. **Deliveries → Push to Factory Pulse.** Explain the manufacturing request: "We asked the factory for the missing unit only."
10. After a new serial is ingested (or received), **allocate**, **scan both serials**, **dispatch**, then **mark delivered**.
11. **Invoices.** Show the proforma from step 6 and the tax invoice from delivery. Record a payment.
12. **Dashboard** again. Ahmed's row is gone from the priority queue. Pending orders and open invoices have moved.

---

## How the screens stay connected

Nothing on these pages is a separate app. They are views of the same organization records.

| You do this | These screens change |
|---|---|
| Register Ahmed | Partners directory count, dashboard partner card |
| Move KYC to Active | KYC pending badge, dashboard queue, Ahmed can be picked on an order |
| Submit a PO | Orders list, dashboard pending orders and priority queue |
| Approve a PO | Order state, a proforma on Invoices, an activity item |
| Factory Pulse sends a serial | Inventory stock, dashboard stock snapshot, allocation becomes possible |
| Push a shortfall | A manufacturing request, order marked pushed, factory event |
| Allocate | Serials become reserved; delivery state moves |
| Dispatch and deliver | Delivery card, partner owns the serials, tax invoice appears |
| Record payment | Invoice outstanding amount, dashboard open invoices |

Permissions decide which of those doors a person can open. The data behind the doors is one organization, one order, one serial.
