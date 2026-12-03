# VeevoTech — NodeJS Development Standards v8

> **Scope:** All VT NodeJS backend applications.  
> **Dual use:** This document serves as both a developer reference and as system-prompt context for AI-assisted code generation. All generated code **must** comply with every standard in this document — no exceptions, no shortcuts.  
> **Enforcement:** When writing or reviewing code, treat every **Rule**, **CRITICAL**, **NEVER**, **ALWAYS**, and **MUST** statement as a hard constraint. If a standard conflicts with convenience, the standard wins.

---

## 1. Directory Structure

```
app_home_dir/
├── _bg_services/              # Background services (long-running workers, interval tasks)
├── _core_app_connectivities/  # Core connectivity layer (MySQL, MongoDB, Redis, Memcached, RabbitMQ, Emitter) — PROTECTED, DO NOT MODIFY
├── classes/                   # Class definitions for core entities and shared abstractions
├── controllers/               # Request handlers — parse input, call services, return response. NO business logic here.
├── data_repositories/         # (Optional) Dedicated data-access layer when project uses one — query-only, no business logic
├── event_driven_services/     # Event listeners + VT shared libs (Event Router, Munshi, Data Pulse, Events HUB, Honeybee)
├── global_config/             # All environment-specific config — every `gc_` prefixed variable lives here
├── middlewares/               # Request-processing middleware (auth, validation, rate-limiting, IP filtering)
├── models/                    # Mongoose schemas (MongoDB) — one file per model
├── oneid-sdk/                 # OneID authentication & permissions SDK — PROTECTED, DO NOT MODIFY
├── plugins/                   # Third-party integration plugins (e.g., OpenAI, payment gateways)
├── routes/                    # API route definitions + inline Swagger JSDoc — one file per domain
├── services/                  # Core business logic — one service per domain, all DB access and orchestration lives here
├── technical_dev_docs/        # Mandatory registries: error_codes_data.json, permissions_implemented.json, data_pulse_activities.json, events_hub_published_events.json
├── utils/                     # Pure utility/helper functions — stateless, reusable, no business logic
├── validations/               # Joi request-validation schemas
├── vt_services_libs/          # Shared VT service clients (Elephant SDK, AI Platform SDK, etc.) — PROTECTED, DO NOT MODIFY
├── app.js                     # Consumer API entry point
├── admin_app.js               # Admin API entry point
└── ecosystem.config.js        # PM2 configuration
```

### 1.1. Protected Infrastructure — Do NOT Modify

The following are **shared, versioned infrastructure components** used across all VT applications. They are replaced as complete units when newer versions are released — any local edit will be silently overwritten on the next upgrade.

| Folder / Library | Why Protected |
|---|---|
| `_core_app_connectivities/` | Core data-service connectors (MySQL, MongoDB, Redis, Memcached, RabbitMQ, Emitter). Modifying these breaks data access across the entire app. |
| `oneid-sdk/` | Versioned OneID auth SDK. Replaced whole on SDK upgrades — local edits will be lost. |
| `event_driven_services/data_pulse.service.js` | Shared analytics lib across all VT apps. |
| `event_driven_services/munshi.service.js` | Shared error-monitoring lib across all VT apps. |
| `event_driven_services/event_router.service.js` | Shared event-routing lib across all VT apps. |
| `event_driven_services/events_hub.service.js` | Shared event-envelope lib across all VT apps. |
| `event_driven_services/honeybee_integration_lib/` | Shared job-scheduling integration lib across all VT apps. |
| `vt_services_libs/*` | Shared VT service clients (Elephant, AI Platform, etc.). |
| Any lib in `event_driven_services/` with its own README | Treat as a shared standard lib. |

**Rule:** If a change inside a protected area appears necessary, **stop and raise it with the project owner**. Propose the change — do not apply it. This rule applies equally to AI-generated code: never auto-modify these files.

### 1.2. API Surface: User-Facing (JWT) vs Server-to-Server (S2S)

VT backends expose **two distinct API families**. Treat them as separate concerns in routing, middleware, Swagger tags, and documentation.

| Surface | Purpose | Typical Caller | Authentication | URL Convention |
|---------|---------|----------------|----------------|----------------|
| **User / session APIs** | Actions on behalf of a logged-in end user (portal, mobile app) | First-party UIs, mobile apps | **Bearer JWT** via `authenticate` middleware | Main API base path (no `/s2s/` prefix) |
| **S2S APIs** | Full-trust platform integrations: billing, provisioning, internal services, partner systems | Backend services, cron workers, trusted partners | **App secret** (`x-api-key` or project header) via `authenticate_s2s` middleware | **Must** be under `/s2s/` prefix |

**When building a new route, decide first:** Is the caller a logged-in user or a backend service? This determines your middleware, path prefix, and Swagger documentation.

**S2S network protection:** S2S endpoints **must** only accept traffic from the VT internal Docker range `172.18.0.0/16`. Enforcement lives in a dedicated middleware (`s2s_client_ip_allowlist.middleware.js`), not in individual route files. Config lives in `global_config/s2s_network_allowlist.config.js`.

**Rules:**
- **Never** register the same path twice with different middleware on the same router — Express matches the first; ambiguous duplicates have caused production bugs.
- **Always** give S2S routes dedicated Swagger tags (e.g., `S2S - Billing APIs`) with descriptions stating they are **not** end-user JWT routes.
- JWT "wrapper" endpoints that internally call S2S remain **without** `/s2s/` prefix but **must** be clearly labeled as user-authenticated in Swagger.

---

## 2. Naming Conventions

### 2.1. Files & Directories — `snake_case`

All file and directory names use `snake_case`. No exceptions.

```
worker_service.js   rate_limit.middleware.js   event_driven_services/   global_config/
```

### 2.2. Code Identifiers

| Element | Convention | Example |
|---------|-----------|---------|
| Variables & functions | `snake_case` | `user_token`, `validate_session()` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_ATTEMPTS`, `DEFAULT_TIMEOUT` |
| Classes | `snake_case` (VT convention — differs from typical JS) | `class worker_service {}` |
| DB models | Singular `snake_case` noun | `mongoose.model('ai_worker', schema)` |
| Config variables | `gc_` prefix + `snake_case` | `gc_debug_logs_enabled`, `gc_db_oneid` |
| Error codes | `VTAPP-<APP>-<MODULE><NUM>` | `VTAPP-CRM-C001` |
| Permission tags | Multiple accepted formats (see section 6.3) | `CRM_CONTACTS_VIEW`, `contacts.read`, `contacts:create` |
| Data Pulse activity IDs | `SCREAMING_SNAKE_CASE` | `NETWORK_WISE_TRAFFIC` |
| Events HUB event names | `DOMAIN.ENTITY.ACTION` | `USER.ACCOUNT.CREATED` |

---

## 3. Core Connectivity & Services

### 3.1. Database Connections — Use Existing Connectors Only

**What:** Pre-built connection modules for every data service in the VT stack.  
**When to use:** Every time you need to interact with MySQL, MongoDB, Redis, Memcached, or RabbitMQ.  
**Rule: NEVER** implement your own connection/connector code. **ALWAYS** import from `_core_app_connectivities/`:

```javascript
const mongoose_connection = require('../_core_app_connectivities/db_mongo_mongoose');
const mysql_connection     = require('../_core_app_connectivities/db_mysql');
const redis                = require('../_core_app_connectivities/redis');
const memcached_ops        = require('../_core_app_connectivities/memcache');
const rabbitmq_ops         = require('../_core_app_connectivities/rabbitmq');
const eventEmitter         = require('../_core_app_connectivities/emitter');
```

### 3.2. Event Emitter — Internal In-Process Events

**What:** Node.js EventEmitter instance shared across the app for lightweight internal communication within a single process.  
**When to use:** When you need to decouple in-process logic — e.g., triggering side-effects (logging, analytics, cache invalidation) after a primary operation completes, without making the caller wait.  
**When NOT to use:** For cross-service or cross-process communication — use Events HUB (section 3.9) or RabbitMQ directly instead.

```javascript
eventEmitter.on('event_name', async (event_data) => {
    try {
        // Handle event — delegate to service layer (see 3.6)
    } catch (error) {
        console.error(`FILE: file_name.js | event_name | Error:`, error);
    }
});
```

### 3.3. Event Router Service

**What:** A centralized event routing system built on top of the Event Emitter. Provides a single event listener that routes by event ID, with priority-based handler execution, middleware support, built-in RabbitMQ integration, timeout protection, and comprehensive logging.  
**When to use:** When you have multiple event types flowing through the system and need structured routing, prioritization, or middleware processing — instead of registering dozens of individual `eventEmitter.on()` listeners.  
**When NOT to use:** For simple one-off event listeners where the overhead of routing is unnecessary — use the basic Event Emitter (3.2) instead.

```javascript
const event_router = require('./event_driven_services/event_router.service');
const eventEmitter = require('./_core_app_connectivities/emitter');

// Register a handler for a specific event ID
event_router.registerHandler('USER_CREATED', async (event_data) => {
    // Delegate to service layer — never put business logic here (see 3.6)
});

// Emit an event through the router
eventEmitter.emit('event_router', 'USER_CREATED', { user_id: '12345', email: 'user@example.com' });
```

> Full docs: `event_driven_services/EVENT_ROUTER_README.md`

### 3.4. Data Pulse — Aggregated Count-Based Analytics

**What:** VT's centralized analytics service that tracks **how many times** something happened within a configurable time window (hourly, daily, monthly, etc.). It stores aggregated counts, not individual event details.  
**When to use:** Whenever you need traffic/throughput metrics, usage trends, or billing-related counters — e.g., "SMS sent per network per hour", "API calls per plan tier per day", "user registrations per platform per day".  
**When NOT to use:** When you need full details of individual events (who did what, at what exact second) — use Munshi general logs or your own DB for that. Also not suitable for querying sub-window data (if aggregation is hourly, you cannot query 00:15–00:20).

```javascript
const eventEmitter = require('./_core_app_connectivities/emitter');

// Report an analytics event — call this at the point where the action occurs
eventEmitter.emit('report_to_datapulse', {
    datapulse_user_id: user_id,
    datapulse_activity_id: 'USER_REGISTRATION',     // SCREAMING_SNAKE_CASE — must be registered
    datapulse_activity_ref_id: 'web',                // free-form dimension for slicing (network, platform, plan, etc.)
    datapulse_event_label: 'New User Registration'
});
```

**Aggregation windows** (configured on Data Pulse platform when registering the activity, not in code): `custom_minutes` | `hourly` | `daily` | `monthly` | `yearly` | `lifetime`.

**Choose aggregation based on need:** `hourly` for traffic/throughput metrics, `daily` for usage trends, `monthly`/`yearly` for billing and long-term analysis.

**Registry (mandatory):** Every `activity_id` **must** be registered in `technical_dev_docs/data_pulse_activities.json` **in the same commit** it is first used in code. Format:

```json
{
  "activity_id": "USER_REGISTRATION",
  "description": "Counts new user registrations. activity_ref_id = platform (web, ios, android).",
  "activity_ref_id_example": "web",
  "suggested_aggregation": "daily",
  "module_name": "Auth",
  "file": "registration.service.js",
  "function": "register_user"
}
```

**Rules:**
- `activity_id` values **must** be globally unique — check the registry before adding.
- **Do not** store personal or sensitive data in `activity_ref_id` — it is an aggregation dimension, not a record identifier.
- The registry file is handed to the platform team for registration on the Data Pulse service — keeping it accurate is mandatory.

> Full docs: `event_driven_services/Data Pulse Lib Readme.md`

### 3.5. Munshi — Error Monitoring & Activity Logging

**What:** VT's centralized error monitoring and activity logging service. Captures two log types: **System Logs** (errors, exceptions, failures) and **General Logs** (user activity, audit trails, state changes).  
**When to use System Logs:** Every time a `catch` block handles an error that should be tracked, investigated, or alerted on — database failures, API timeouts, auth failures, unexpected exceptions.  
**When to use General Logs:** When you need an audit trail of user actions — logins, record modifications, permission changes, sensitive operations — with before/after change tracking.

**System error reporting:**
```javascript
const eventEmitter = require('./_core_app_connectivities/emitter');

try {
    await database.findOne({ _id: user_id });
} catch (error) {
    console.error(`FILE: user.service.js | get_user | Database query error:`, error);

    // Report to Munshi — do this for every caught error worth tracking
    eventEmitter.emit('event_router', 'MUNSHI_EVENT', {
        error: error,
        error_code: 'DB-ERROR-1001',
        error_title: 'Database Query Failure',
        error_type: 'DB_ERROR',
        metadata: { ip_address: req.ip, user_agent: req.headers['user-agent'] },
        other_data: { user_id: user_id },
        ttl: 2592000 // 30 days
    });
    throw error;
}
```

**General activity logging:**
```javascript
// Log user actions for audit trails — do this for logins, data changes, permission modifications
eventEmitter.emit('event_router', 'GENERAL_LOG_EVENT', {
    log_type: 'USER_LOGIN',
    plain_text: 'User logged in successfully',
    oneid: user.id,
    org_id: user.org_id,
    entity_id: user.id,
    entity_type: 'user',
    metadata: { ip_address: req.ip },
    changes: [{ field: 'status', old_value: 'offline', new_value: 'online' }],
    other_data: { session_id: req.sessionID },
    ttl: 1209600 // 14 days
});
```

**Standard error types:** `DB_ERROR` | `API_ERROR` | `AUTH_ERROR` | `VALIDATION_ERROR` | `SYSTEM_ERROR` | `CACHE_ERROR` | `NETWORK_ERROR` | `FILE_ERROR` | `CONFIG_ERROR` | `UNKNOWN_ERROR`

**TTL guidelines:** Critical errors: 90d (7776000s) | Standard errors: 30d (2592000s) | Activity logs: 14d (1209600s) | Debug: 7d (604800s)

> `app_id` is configured inside `munshi.service.js` via `munshi_app_id` — **do not** pass it in the event payload. Full docs: `event_driven_services/Munshi Lib Readme.md`

### 3.6. Business Logic & Event Handling Separation

**What:** An architectural pattern that keeps business logic in `services/` and event wiring in `event_driven_services/`.  
**When to apply:** Every time you implement event-driven functionality. No exceptions.

```
services/feature_name.service.js                      → ALL business logic, DB access, orchestration
event_driven_services/feature_name_events.service.js  → Event listeners that ONLY receive events and delegate to service methods
```

**What event handlers DO:** Receive event → validate basic structure → call `service.method(event_data)` → catch and log errors.  
**What event handlers DO NOT DO:** Database queries, business rules, data transformation, calling other services.

**Rules — strictly enforced:**
- **Never** place business logic directly in event handler methods.
- **Always** delegate from event handlers to service methods.
- **Never** create circular dependencies between services and event handlers.
- **Always** pass complete event data from handlers to services — let the service decide what to use.
- **Always** implement error handling in both layers (handler catches to prevent crash; service catches for business-level handling).

### 3.7. Search-First Policy for Database Operations

**CRITICAL: Before writing ANY database query, always search the existing codebase for a function that already does the job.**

The codebase accumulates shared, tested, business-logic-aware data-access functions over time. Re-implementing the same query creates duplicates, diverges business logic, and forces multi-spot updates when tables change.

**Mandatory search process before writing any DB code:**
```bash
grep -r "table_name" app_dir/services/
grep -r "table_name" app_dir/data_repositories/
grep -r "get_user" app_dir/services/  # search by function keyword if table name unclear
```

**If no existing function covers your case:**
1. Write the query inside the **owning service** for that table (see section 3.8).
2. If the project has an existing `data_repositories/` file for that table, add the method there for consistency.
3. **Never** scatter one-off queries in controllers or event handlers.

**Rules:**
- **SEARCH FIRST** — always grep the codebase before writing new database code.
- **DO** reuse existing functions even if they return slightly more data than you need.
- **DO NOT** duplicate data-access logic across multiple files.

### 3.8. Cross-Module Data Access

**CRITICAL: Never write direct DB queries to tables owned by other modules.** Use the owning service's methods instead.

**Why this matters:** Each table/collection has **one primary owning service** that manages all access to that data. This owning service encodes business rules, caching, and validation. Bypassing it with direct queries breaks all of that.

**When you need data from another module's table:**
1. Search the codebase for existing functions that access that table.
2. Import and call the owning service's method.
3. Never duplicate data-access logic.

```javascript
// ❌ VIOLATION — direct query to another module's table
const query = `SELECT COUNT(*) FROM oneid.allowed_app WHERE user_id = ? AND app_id = ?`;

// ✅ CORRECT — use the owning service
const access_check = await app_operations_service.is_app_allowed(user_id, app_id);
```

**When your service needs data from multiple modules**, coordinate through service calls — not cross-table joins:

```javascript
class invitation_service {
    async create_invitation(data) {
        // ✅ Call each owning service — never query their tables directly
        const app = await app_operations_service.get_app_detail(data.app_id);
        const role = await roles_permissions_ops_service.get_role_id_by_name(data.app_id, data.role_name);
        const user = await registration_ops_service.get_user_oneid(0, data.email);

        // ✅ Only use your own repository for your own data
        await enroll_app_invitations_data_repository.create_invitation(invitation_record);
    }
}
```

**When handling errors from cross-module service calls**, decide based on business requirements whether to fail the whole operation or continue gracefully:

```javascript
try {
    const access = await app_operations_service.is_app_allowed(user_id, app_id);
} catch (service_error) {
    console.error('invitation.service.js:010 | create_invitation | Service call error:', service_error);
    // Business decision: fail hard or continue with degraded functionality
}
```

### 3.9. Events HUB — Cross-App Event Publishing

**What:** A standardized event-envelope system that wraps the Event Router with consistent metadata, correlation tracking, auto-categorization, and MIS auto-discovery. It ensures events published by one VT app can be reliably consumed by any other VT app.  
**When to use:** Whenever an event needs to be consumed by **other VT applications** or tracked for cross-system analytics. Use it for significant domain events: user created, order placed, payment completed, subscription changed.  
**When NOT to use:** For purely internal, in-process events that no other app cares about — use the basic Event Emitter (3.2) or Event Router (3.3) instead.

**Event naming convention:** `DOMAIN.ENTITY.ACTION` (e.g., `USER.ACCOUNT.CREATED`, `BILLING.PAYMENT.COMPLETED`)

**Publishing an event:**
```javascript
const events_hub = require('./event_driven_services/events_hub.service');

// Signature: publish(event_name, meta_data, data)
await events_hub.publish('USER.ACCOUNT.CREATED', {
    oneid: 12345,
    org_id: 456,
    correlation_id: req.correlation_id,
    client_info: { ip: req.ip, user_agent: req.headers['user-agent'], session_id: req.session?.id }
}, {
    user_id: new_user.id,
    email: new_user.email
});
```

**For multiple events in the same request**, use a scoped publisher to avoid repeating context:
```javascript
const scoped = events_hub.create_scoped_publisher({
    oneid: req.user_oneid, org_id: req.user_org_id, correlation_id: req.correlation_id
});
await scoped.publish('BILLING.ORDER.CREATED', {}, order_data);
await scoped.publish('BILLING.PAYMENT.PROCESSED', {}, payment_data);
```

**Consuming events:** Register handlers via the Event Router (section 3.3). Access data via `event_envelope.payload` and metadata via `event_envelope.event_metadata`.

**Registry (mandatory):** Every event name published through Events HUB **must** be registered in `technical_dev_docs/events_hub_published_events.json` **in the same commit** that introduces it. Format:

```json
{
  "event_name": "BILLING.ORDER.CREATED",
  "description": "Published when a new billing order is created. Payload contains order_id, plan details, and pricing. Metadata includes oneid and org_id of the purchasing user."
}
```

**Rules:**
- Add or update a registry entry **in the same commit** that introduces or materially changes an event.
- Prefer stable event names — if semantics change incompatibly, introduce a new event name rather than changing an existing one.
- **Configuration:** Set `app_id`, `environment`, and `auto_discovery_enabled` in the service's `events_hub_config`. Control sampling rates per environment to manage MIS overhead.

> Full docs: `event_driven_services/Events HUB Lib Readme.md`

### 3.10. Honeybee — Job Scheduling

**What:** VT's centralized job scheduler. It handles all scheduled, delayed, and recurring job execution via Redis-based scheduling and RabbitMQ-based delivery.  
**When to use:** Any time you need to execute work **later** — delayed emails, retry logic, recurring reports, scheduled cleanups, time-based triggers. Use Honeybee instead of `setTimeout`, `setInterval`, or cron on the host machine.  
**How it works:** Honeybee schedules the job and, when the time arrives, publishes a message to the specified RabbitMQ queue. Your app must implement a RabbitMQ consumer with a **matching queue name** to process the job.

```javascript
const HoneybeeClient = require('./event_driven_services/honeybee_integration_lib/src/honeybee');
const honeybee = new HoneybeeClient({ baseUrl: app_config.gc_honeybee_url });

// Immediate execution (enqueue for next available consumer)
await honeybee.enqueue({ queueName: 'emailQueue', jobName: 'sendWelcome', data: { userId } });

// Delayed execution (fires after specified milliseconds)
await honeybee.scheduleIn({ queueName: 'emailQueue', jobName: 'followUp', data: { userId } }, 172800000); // 48 hours

// Recurring execution (cron expression)
await honeybee.recurring({ queueName: 'reportQueue', jobName: 'dailyReport', data: {} }, '0 6 * * *'); // daily at 6 AM
```

**Priority guidelines:** 1–3 = critical (OTP, password reset) | 4–7 = standard | 8–10 = background/low-priority tasks.

**Rules:**
- **Queue names in Honeybee must exactly match** the RabbitMQ consumer queue names in your app — mismatches silently drop jobs.
- **Always** use `app_config.gc_honeybee_url` for the base URL — never hardcode.
- **Prefer Honeybee** over native `setTimeout`/`setInterval` — Honeybee survives process restarts; in-memory timers don't.

> Full docs: `event_driven_services/honeybee_integration_lib/Honeybee Integration Doc.md`

### 3.11. OneID SDK — Authentication, Permissions & Multi-Tenancy

**What:** The OneID SDK is VT's centralized identity platform client. It handles SSO/OAuth authentication, JWT issuance and verification, permission-based route protection, role management, internal user (sub-user) lifecycle, S2S user operations, and billing checks.  
**When to use:** Every time your app needs to authenticate users, check permissions, manage team members, or interact with VT's identity layer. Do **not** build custom auth systems — OneID is the single source of truth for identity across all VT apps.  
**SDK version:** **5.0.0** — located at `oneid-sdk/`.

**Step 1 — Initialize once at app startup (`app.js`):**
```javascript
const oneIdSdk = require('./oneid-sdk');
const sdk = oneIdSdk.init(); // reads oneid_config.local.js automatically

// Config file: oneid-sdk/oneid_config.local.js (copy from oneid_config.default.js)
// This file is gitignored — secrets never go in source control
// Required fields: app_id, app_secret, api_base_url
```

**Step 2 — Mount OAuth routes (recommended — plug & play):**
```javascript
const cookieParser = require('cookie-parser');
app.use(cookieParser()); // REQUIRED before OAuth routes
app.use('/auth', sdk.oauth.express_routes());
// Mounts: GET /auth/login, GET /auth/callback, POST /auth/logout, GET /auth/status
```

**Step 3 — Protect routes with middleware:**
```javascript
// Require login — returns 401 if no valid JWT
app.get('/dashboard', sdk.middleware.authenticated_only(), handler);

// Require specific permission — returns 403 if user lacks it
app.get('/reports', sdk.middleware.require_permission('REPORTS_VIEW'), handler);

// Require specific role — returns 403 if user doesn't have the role
app.get('/mgmt', sdk.middleware.require_role('MANAGER'), handler);

// Require multiple permissions — user needs ALL listed permissions
app.get('/admin', sdk.middleware.require_permissions(['ADMIN_ACCESS', 'USERS_MANAGE'], { require_all: true }), handler);

// Admin shortcut — restricts to admin role
app.get('/settings', sdk.middleware.admin_only(), handler);

// Optional auth — sets req.user if token present, never blocks the request
app.get('/public', sdk.middleware.require_auth({ required: false }), handler);
```

**JWT payload key fields available on `req.user`:** `sub`/`oneid` = user ID | `org_id` = tenant | `app_id` | `scope` = role name(s) | `exp` = expiry

**Standard error responses from SDK middleware (handle these in frontend):**
- `ERROR_FILTER: "USER_NOT_AUTHENTICATED"` (HTTP 401) → User not logged in → **redirect to login**.
- `ERROR_FILTER: "USER_NOT_AUTHORIZED"` (HTTP 403) → User logged in but missing permission → **show access-denied message, do NOT redirect to login**.
- Error codes `ONEID-148736154` (auth) and `ONEID-142696702` (authz) are **stable** — safe to match on programmatically.

> Full docs: `oneid-sdk/integration_docs/Overall Implementation Guide.md` and `SDK Functions Quick Reference.md`

#### 3.11.1. Multi-Tenancy with OneID `org_id`

OneID is the **single source of truth for tenant identity**. Every authenticated JWT contains `org_id` — your app never manages tenancy independently.

- `org_id` is available on every authenticated request via `req.user.org_id` (set by SDK middleware)
- Multi-tenant data isolation is achieved by **always** scoping queries to `org_id`
- OneID also manages organization membership, so user-to-tenant assignment is centralized

```javascript
// Controller receives authenticated request
async get_dashboard_data(req, res) {
    const org_id = req.user.org_id; // ALWAYS from JWT — never trust client-supplied tenant ID
    const data = await dashboard_service.get_data_for_org(org_id);
    return res.json({ STATUS: 'SUCCESSFUL', DB_DATA: data });
}

// Service ALWAYS scopes queries to org_id
async get_data_for_org(org_id) {
    const query = `SELECT * FROM ${app_config.gc_db_app}.records WHERE org_id = ?`;
    return await mysql_connection.execute(query, [org_id]);
}
```

**Rules — strictly enforced:**
- **NEVER** accept `org_id` as a client-supplied request parameter for data access — **always** read from `req.user.org_id`.
- **ALWAYS** include `org_id` as a column in every tenant-scoped table and **always** index it.
- **ALWAYS** filter by `org_id` in every query that touches tenant-specific data — no exceptions.
- **DO NOT** build a separate auth/tenant-management system — OneID handles it; your app only consumes `org_id`.
- When creating records via S2S internal operations, pass `org_id` explicitly to the SDK call so OneID associates data with the correct organization.

#### 3.11.2. Internal Users — Sub-User Management

**What:** Internal users are the sub-users of your application — people who operate *within* your app under a specific organization (tenant). Examples: sales reps in a CRM, employees in an HR tool, team members in a project management platform.  
**When to use:** Whenever an org admin needs to invite, onboard, or manage their team members — each with different roles and permissions — all scoped under the same `org_id`.  
**Why OneID handles this:** Rather than building a custom user-invitation and role-management system, OneID provides the complete lifecycle: programmatic registration, invitation-based onboarding with email, role assignment/expiry, deactivation/reactivation, permanent deletion, and billing-aware tracking.

```javascript
// Invite a team member into your app under the current org
const invite_result = await sdk.internal_users.create_invitation({
    email: 'team.member@company.com',
    role_name: 'SALES_REP',           // must exist in OneID for your app
    org_id: req.user.org_id,          // ALWAYS from the authenticated admin's JWT
    invited_by_oneid: req.user.oneid
});
// OneID sends the invitation email — your app does nothing else.
// When the user accepts and logs in, their JWT contains the correct org_id and role.
```

**Rule:** Always pass `org_id` from `req.user.org_id` (the authenticated admin's token) — never accept it as a client-supplied parameter.

> Full lifecycle docs (registration, invitation, roles, deactivation, deletion): `oneid-sdk/integration_docs/Managing Internal Users & Roles.md`

#### 3.11.3. Permission System — How It Works

**The full chain:**
```
Permission Tags  →  assigned to Role (in OneID admin)  →  JWT carries role name in `scope`  →  SDK resolves tags at runtime (cached)
```

**Key points:**
1. You define granular permission tags and assign them to roles in OneID. A role is simply a named bundle of tags.
2. The JWT carries only role **names** in `scope` (e.g., `["MANAGER"]`), not individual permission tags.
3. The SDK resolves permissions from roles at runtime and caches the result.
4. **Protect routes by permission tag, not role name** — this makes gates role-agnostic, so adding new roles never requires code changes.

```javascript
// ✅ CORRECT — gate by permission tag (role-agnostic, future-proof)
router.post('/users', sdk.middleware.require_permission('USER_CREATE'), handler);

// ❌ AVOID — gating by role name is brittle and role-dependent
router.post('/users', sdk.middleware.require_role('MANAGER'), handler);
```

**Resolving permissions programmatically** (when you need the list, not just a gate):
```javascript
const permissions = await sdk.permissions.getUserPermissions(
    req.user.id,     // OneID of the user
    false,           // forceRefresh — use cache
    null,            // appId — use SDK default
    req.user.scope   // JWT roles — avoids extra S2S call
);
// → [{ permission_tag: "USER_CREATE" }, { permission_tag: "REPORT_VIEW" }, ...]

// Quick synchronous check on already-resolved array:
const can_create = sdk.utils.check_user_permission({ permissions }, 'USER_CREATE');
```

#### 3.11.4. Permission Tag Naming — Accepted Formats

Permission tags **must** follow one of these three accepted formats. Choose the format that best fits your project and **stay consistent within the same application** — do not mix formats.

| Format | Convention | Examples | Best For |
|--------|-----------|---------|----------|
| **SCREAMING_SNAKE_CASE** | `APP_MODULE_ACTION` | `CRM_CONTACTS_VIEW`, `CRM_DEALS_CREATE`, `ADMIN_SETTINGS_EDIT` | Legacy VT apps, simple permission structures |
| **Dot notation** | `module.action` or `app.module.action` | `contacts.read`, `contacts.create`, `deals.export`, `crm.contacts.delete` | Hierarchical systems, REST-aligned naming |
| **Colon notation** | `module:action` or `app:module:action` | `contacts:read`, `contacts:create`, `deals:export`, `crm:contacts:delete` | OAuth-scope-style, API-key permission scoping |

**Rules:**
- **Pick one format per application** and use it consistently across all permission tags in that app.
- **Never** hard-code a permission tag string in multiple places — define it as a named constant or import from a central file.
- Register every permission tag in `technical_dev_docs/permissions_implemented.json` (see below for format).
- Tags must be descriptive enough that an admin understands the grant without reading code.

**Permission Tags Registry (mandatory):** Every permission tag **must** be registered in `technical_dev_docs/permissions_implemented.json` **in the same commit** it is introduced in code:

```json
[
  {
    "permission_tag": "CRM_CONTACTS_VIEW",
    "description": "Can view contact records and the contact list.",
    "permission_label": "View Contacts",
    "module_name": "Contacts"
  },
  {
    "permission_tag": "contacts.create",
    "description": "Can create new contact records.",
    "permission_label": "Create Contacts",
    "module_name": "Contacts"
  },
  {
    "permission_tag": "deals:export",
    "description": "Can export deal records to CSV or Excel.",
    "permission_label": "Export Deals",
    "module_name": "Deals"
  }
]
```

**Field definitions:**
- `permission_tag` — Exact string used in code (passed to `require_permission()`, `check_user_permission()`, etc.).
- `description` — Complete sentence starting with "Can …" explaining what is granted.
- `permission_label` — Short human-readable label for admin UIs and role-builder screens.
- `module_name` — Groups permissions by feature area for filtered display in admin panels.

### 3.12. Elephant — File Storage SDK

**What:** VT's central file/object storage service, providing upload, download, access control, and URL signing for files across all VT apps.  
**When to use:** Any time your app needs to store, retrieve, or serve files (user uploads, generated reports, media). Use the packaged client — do not build ad-hoc HTTP calls.  
**Where:** `vt_services_libs/elephant-sdk/`

> Docs: `README.md`, `Full Integration Guide.md`, `docs/Protected File Access.md`. Do **not** duplicate specifications inside app code comments — link to these docs and keep code to calling the SDK API surface.

### 3.13. `vt_services_libs/` — Shared VT Service Clients

**What:** A directory of versioned, shared client libraries for VT central services (Elephant, AI Platform, and more as the set grows).  
**When to use:** Before building **any** new HTTP client to an internal VT platform, **always list this directory and read each package's README first**. An existing client likely exists.

**Rules:**
- **Prefer** the shared lib over copy-paste `axios` wrappers — shared libs keep auth headers, base URLs, and error shapes consistent.
- **Treat** packages under `vt_services_libs/` like other protected infrastructure — consume the public API, don't modify internals.

---

### 3.14. Pigeon — Push Notifications SDK

**What:** VT's centralized multi-channel notification microservice (V2.1). Delivers notifications via **Email, SMS, WhatsApp, Mobile Push (FCM/APNs), WEB_INBOX, and Webhook** — all routed from a single `notify()` call. The SDK is a zero-dependency single-file client located at `vt_services_libs/pigeon-sdk/`.  
**When to use:** Any time your app needs to push out-of-process notifications to users — task assignments, alerts, mentions, status changes, OTPs. Use Pigeon instead of building ad-hoc email/SMS calls.  
**When NOT to use:** For real-time in-process signals routed via Socket.IO — those stay in the existing app. Pigeon supplements real-time sockets; it does not replace them.

#### 3.14.1. Initialise Once as a Singleton Service

Create a **dedicated singleton service** at `services/pigeon_notification.service.js`. **Never** initialise the Pigeon client in routes, controllers, or event handlers.

```javascript
// services/pigeon_notification.service.js
const Pigeon     = require('../vt_services_libs/pigeon-sdk');
const app_config = require('../global_config/app_config');

const pigeon = new Pigeon({
    app_id:   app_config.gc_pigeon_app_id,
    api_key:  app_config.gc_pigeon_api_key,
    base_url: app_config.gc_pigeon_base_url,
});
module.exports = pigeon;
```

Config keys (add these to `global_config/app_config.js`):

```javascript
gc_pigeon_app_id:   process.env.PIGEON_APP_ID   || '',
gc_pigeon_api_key:  process.env.PIGEON_API_KEY  || '',
gc_pigeon_base_url: process.env.PIGEON_BASE_URL || 'http://172.18.0.44:7414',
```

Environment variables (`.env`, never hard-code):

```env
PIGEON_APP_ID=accelerate_v3
PIGEON_API_KEY=pgn_your_raw_key_here
PIGEON_BASE_URL=http://172.18.0.44:7414
```

#### 3.14.2. Calling Pigeon — Fire-and-Forget, Never Block

Pigeon calls are **always non-blocking**. Fire and forget using `.catch()` so a Pigeon failure never breaks the primary API response.

```javascript
// ✅ CORRECT — fire-and-forget, non-blocking
pigeon_notification_service.notify_card_dropped(slate_owner_oneid, org_id, card_title, dropped_by_name)
    .catch(err => console.error('pigeon_notification.service | notify_card_dropped | Error:', err.message));

// ❌ WRONG — awaiting Pigeon blocks the API response on a third-party call
await pigeon_notification_service.notify_card_dropped(...);
```

#### 3.14.3. Event Keys — Named per Domain Action

Each Pigeon notification maps to a registered **`event_key`** in the Pigeon Admin Portal. Event keys are **application-scoped** (unique per app) and must be registered before use.

**Naming convention:** `acc_{domain}_{action}` (all lowercase with underscores)

| Event Key | Trigger |
|-----------|---------|
| `acc_card_dropped` | Card dropped onto a user's Slate by someone else |
| `acc_card_blocked` | Assignee flagged card as Blocked |
| `acc_card_done` | Dropped card moved to Done by assignee |
| `acc_card_mentioned` | @mention in a card thread |


All event keys **must** be registered in `technical_dev_docs/pigeon_events_registered.json` (see registry below).

#### 3.14.4. Frontend Access — JWT-Authenticated Wrapper Routes Only

The Pigeon `api_key` is a fixed server-side secret. **Never expose it to the browser.** All frontend-needed inbox operations (unread count, inbox listing, mark-as-read) go through dedicated JWT-authenticated wrapper routes that call Pigeon server-side.

```javascript
// routes/pigeon.routes.js — example wrapper
router.get('/notifications/inbox', auth.authenticate, async (req, res) => {
    const inbox = await pigeon.get_inbox(req.user.oneid, {
        org_id: String(req.user.org_id),
        limit:  20,
    });
    return res.json({ STATUS: 'SUCCESSFUL', DB_DATA: inbox });
});
```

**Rule:** Any call to the Pigeon SDK from a route **must** use `auth.authenticate` middleware. Never use `authenticate_s2s` for user-facing inbox routes.

#### 3.14.5. Org ID Handling — Always String

Pigeon expects `org_id` as a **string** (`'org_456'`). The Accelerate `org_id` is stored as a Number in MongoDB/JWT — always convert with `String(org_id)`.

```javascript
// ✅ CORRECT
org_id: String(req.user.org_id)

// ❌ WRONG — numeric org_id will fail Pigeon validation
org_id: req.user.org_id
```

#### 3.14.6. Priority Guidelines

| Scenario | Priority |
|----------|----------|
| OTP, account security | 1 (Critical) |
| Card blocked, urgent mentions | 3 (High) |
| Card dropped, broadcast, got-it | 5 (Normal) |
| Card done, card seen | 7 (Low) |
| Digest, analytics | 10 (Bulk) |

#### 3.14.7. Error Handling — Never Crash Primary Flow

Pigeon errors must be caught at the call site and logged — they must **never** propagate up and disrupt the main business flow.

```javascript
try {
    await pigeon_notification_service.notify_card_blocked(poster_oneid, org_id, title, blocker_name);
} catch (pigeon_err) {
    // Log only — do NOT re-throw. Pigeon failure is non-fatal.
    console.error('pigeon_notification.service | notify_card_blocked | Pigeon error:', pigeon_err.message);
    // Optionally report to Munshi for tracking
}
```

#### 3.14.8. Idempotency Keys — Prevent Duplicate Notifications

Use `idempotency_key` for any notification that could be triggered more than once for the same event (e.g., retry on transient failure, duplicate webhook). Format: `{event_key}_{entity_id}_{timestamp_rounded_to_minute}`.

```javascript
await pigeon.notify({
    event_key:       'acc_card_dropped',
    org_id:          String(org_id),
    receiver_oneids: [slate_owner_oneid],
    idempotency_key: `acc_card_dropped_${card_id}`,  // card_id makes it naturally unique per drop
    data_parameters: { card_title, dropped_by_name },
    priority: 5,
});
```

#### 3.14.9. Registry (mandatory)

Every `event_key` used in code **must** be registered in `technical_dev_docs/pigeon_events_registered.json` in the same commit. This file is handed to the Pigeon Admin Portal team to register events before the feature goes live.

```json
[
  {
    "event_key":       "acc_card_dropped",
    "category_key":    "task_alerts",
    "description":     "Sent when a colleague or manager drops a card onto the user's Slate.",
    "receiver":        "slate_owner (the assignee)",
    "data_parameters": ["card_title", "dropped_by_name", "card_url"],
    "priority":        5,
    "channels_hint":   ["WEB_INBOX", "MOBILE_PUSH", "EMAIL"],
    "trigger_file":    "services/pigeon_notification.service.js",
    "trigger_function":"notify_card_dropped"
  }
]
```

**Fields:**
- `event_key` — Exact string passed to `pigeon.notify({ event_key: ... })`.
- `category_key` — Admin Portal grouping (create categories before registering events).
- `description` — What triggers this notification.
- `receiver` — Who receives it and under what business rule.
- `data_parameters` — Template variable names the notification body uses.
- `priority` — Default priority level (1–10).
- `channels_hint` — Suggested channels to configure in Pigeon Admin Portal.
- `trigger_file` / `trigger_function` — Where in code the call originates.

> Full SDK docs: `vt_services_libs/pigeon-sdk/Pigeon SDK Integration.md`

---

## 4. Code Structure & Organization

### 4.1. Module Imports — Top of File Only

**CRITICAL: All `require` statements MUST be declared at the top of the file.** Never require modules inside functions or class methods — this makes dependencies invisible and can cause repeated module resolution.

**Mandatory import grouping order:**
```javascript
// 1. Core Node.js modules
const crypto = require('crypto');
const path = require('path');

// 2. Third-party modules
const moment = require('moment');
const bcrypt = require('bcrypt');

// 3. Core app connectivities
const mysql_connection = require('../_core_app_connectivities/db_mysql');
const memcached_ops = require('../_core_app_connectivities/memcache');
const eventEmitter = require('../_core_app_connectivities/emitter');

// 4. Global configurations
const app_config = require('../global_config/app_config');
const auth_config = require('../global_config/auth.config');

// 5. Services
const registration_ops_service = require('../services/registration_ops.service');

// 6. Utils / helpers
const jwt_helper = require('../utils/jwt_helper');
```

### 4.2. MVC + Services Pattern

| Layer | Responsibility | Rules |
|-------|---------------|-------|
| **Routes** | Define endpoints, attach middleware chain, connect to controllers | One file per domain. Include Swagger JSDoc. |
| **Middleware** | Auth checks, validation, rate limiting, IP filtering | Export as class singleton. Return VT error envelope on failure. |
| **Controllers** | Parse request, call service(s), format and return VT response envelope | **NO** business logic. **NO** direct DB access. Controller is a thin adapter. |
| **Services** | All business logic, DB access, cross-service orchestration | One service per domain. Exported as singleton. All DB queries live here (or in `data_repositories/`). |
| **Models** | Mongoose schema definitions (MongoDB) | One file per model. Include indexes. |

### 4.3. Class / Singleton Pattern

**All** services, controllers, and middleware are implemented as classes, exported as singleton instances:

```javascript
class worker_service {
    constructor() {
        // Initialize — connection setup, state init
    }

    async get_worker(worker_id) {
        // Business logic — DB access, validation, transformation
    }
}

// Export singleton instance — never export the class itself
module.exports = new worker_service();
```

---

## 5. Logging Standards

### 5.1. Log Output Control — Mandatory

**Rule: ALL `console.log` / `console.info` / `console.debug` statements MUST be gated by `gc_debug_logs_enabled`.** This allows all non-error logs to be silenced in production with a single config change. **Errors (`console.error`) are NEVER gated** — they must always be captured.

```javascript
const app_config = require('../global_config/app_config');

// ✅ Debug/info — always gated
if (app_config.gc_debug_logs_enabled) {
    console.log(`worker_service.js:001 | get_worker | Getting worker: ${worker_id}`);
}

// ✅ Errors — never gated, always log
console.error(`worker_service.js:002 | get_worker | Error fetching worker:`, error);
```

### 5.2. Log Format

**Mandatory format:** `filename.js:XXX | function_name | message`

- `XXX` = unique numeric ID per log line within the file — static, zero-padded, incrementing. This enables direct correlation with Munshi error reports.
- **NEVER** log passwords, tokens, API keys, PII, or sensitive data.
- When logging data objects, gate with `gc_debug_logs_enabled` and consider what's being exposed.

```javascript
if (app_config.gc_debug_logs_enabled) {
    console.log('billing.service.js:014 | charge_user | Processing charge for org:', org_id);
}
console.error(`billing.service.js:015 | charge_user | Payment failed, ERROR:`, error);
```

---

## 6. Error Handling

### 6.1. Try-Catch Pattern

**Wrap ALL async operations in try-catch blocks.** Include descriptive error messages with file and function context. Rethrow errors when they need to be handled at a higher level.

```javascript
async function get_worker(worker_id) {
    try {
        const worker = await worker_model.findById(worker_id);
        if (!worker) {
            throw new Error(`Worker not found: ${worker_id}`);
        }
        return worker;
    } catch (error) {
        console.error(`FILE: worker_service.js | get_worker | Error:`, error);
        throw error; // Rethrow for controller-level handling
    }
}
```

### 6.2. Error Codes & Registry

**Error code format:** `VTAPP-<APP>-<MODULE><NUMBER>` (e.g., `VTAPP-CRM-C001`). Must be globally unique across the entire codebase.

**Standard `ERROR_FILTER` values** (do not invent new categories):
`USER_END_VIOLATION` | `TECHNICAL_ISSUE` | `INVALID_REQUEST` | `RATE_LIMIT_EXCEEDED` | `USER_NOT_AUTHENTICATED` | `USER_NOT_AUTHORIZED`

**Error response structure:**
```javascript
{
    STATUS: "ERROR",
    ERROR_FILTER: "TECHNICAL_ISSUE",
    ERROR_CODE: "VTAPP-CRM-C001",        // Must be registered in error_codes_data.json
    ERROR_DESCRIPTION: "Human-readable message displayed to end user"
}
```

**Registry (mandatory — both files, same commit as the code):**
- `technical_dev_docs/error_codes_data.md` — human-readable reference.
- `technical_dev_docs/error_codes_data.json` — machine-parseable:

```json
{
  "error_code": "VTAPP-CRM-C001",
  "error_filter": "TECHNICAL_ISSUE",
  "error_description": "Failed to retrieve contacts.",
  "module_name": "Contacts",
  "file": "contact.controller.js",
  "function": "get_contacts"
}
```

**Rules:**
- Register in **the same commit** you introduce the error code — never let registry and code drift.
- `error_code` must be globally unique — **check the file before assigning**.
- `error_filter` must be from the standard list — do not invent new filter categories.

### 6.3. Consumer-Ready APIs — Dual Auth Strategy

**What:** A design principle ensuring the same API serves both interactive users (JWT) and programmatic integrations (API key) with identical response contracts.  
**When to apply:** When building any API that external customers, partners, or automation scripts might consume — not just internal UIs.

**Principles:**
- **One logical API** with pluggable auth middleware — avoid maintaining parallel "internal" and "integration" routes that diverge in shape.
- **Document both auth modes in Swagger:** `security: [ { BearerAuth: [] }, { ApiKeyAuth: [] } ]`.
- **Stable response envelope** — `STATUS`, `ERROR_*`, and `DB_DATA` remain identical regardless of auth path.
- **Least privilege** — API keys are application- or tenant-scoped; they must not silently impersonate arbitrary users.
- **Operational clarity** — rate limits, audit logs, and Munshi metadata should record whether the caller was JWT or API key.

---

## 7. API Response Format

### 7.1. Standard Envelope

Every API response **must** follow this structure. No variations.

**Success:**
```json
{
  "STATUS": "SUCCESSFUL",
  "ERROR_CODE": "",
  "ERROR_FILTER": "",
  "ERROR_DESCRIPTION": "",
  "DB_DATA": { /* response data */ }
}
```

**Error:**
```json
{
  "STATUS": "ERROR",
  "ERROR_FILTER": "TECHNICAL_ISSUE",
  "ERROR_CODE": "VTAPP-CRM-C001",
  "ERROR_DESCRIPTION": "Human-readable error message"
}
```

### 7.2. Rate Limiting Response

**When to use:** Any time a rate limit is exceeded — IP-based, user-based, or global.

```json
{
  "STATUS": "ERROR",
  "ERROR_FILTER": "RATE_LIMIT_EXCEEDED",
  "ERROR_CODE": "VTWE-429001",
  "ERROR_DESCRIPTION": "Too many requests. Please try again in 30 minutes.",
  "RATE_LIMIT": { "type": "IP", "retry_after_seconds": 1800, "remaining_points": 0 }
}
```

**Required HTTP headers:** `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `X-RateLimit-Type`.  
**Standard limit types:** `IP` | `USER` | `USERNAME` | `GLOBAL` | `EMERGENCY_LIMIT`.  
**Error code pattern:** Use `VTWE-429XXX` for all rate-limiting errors.

### 7.3. Cloudflare → HAProxy → Express IP Extraction

**When relevant:** Any VT app behind the Cloudflare → HAProxy → Express proxy chain — which is most production deployments.

**Required Express config:** `app.set('trust proxy', true);`

**IP extraction priority order:**
1. `CF-Connecting-IP` (Cloudflare's real client IP — if preserved by HAProxy)
2. First IP in `X-Forwarded-For` chain
3. `X-Real-IP` (may be set by HAProxy)
4. `req.ip` (Express with trust proxy enabled)

**IP normalization for Redis keys:** Convert IPv6 `::1` to `127.0.0.1`, strip `::ffff:` prefix, replace special characters (`:[]%`) with underscores, trim whitespace.

**Rules:**
- Ensure HAProxy config preserves `CF-Connecting-IP` from Cloudflare.
- **Always** normalize IPs before using as Redis rate-limit keys — inconsistent formats cause per-user limits to fail.

---

## 8. Controllers & Routes

### 8.1. Controller Pattern

Controllers are **thin adapters** — they parse the request, call the service, and format the response. **NO business logic in controllers.**

```javascript
async create_worker(req, res) {
    try {
        if (app_config.gc_debug_logs_enabled) {
            console.log(`worker.controller.js:001 | create_worker | Request received`);
        }
        const result = await worker_service.create_worker(req.body);
        return res.status(201).json({
            STATUS: "SUCCESSFUL", ERROR_CODE: "", ERROR_FILTER: "", ERROR_DESCRIPTION: "",
            DB_DATA: result
        });
    } catch (error) {
        console.error(`worker.controller.js:002 | create_worker | Error:`, error);
        return res.status(400).json({
            STATUS: "ERROR", ERROR_FILTER: "TECHNICAL_ISSUE",
            ERROR_CODE: "VTAPP-XXX-001", ERROR_DESCRIPTION: error.message
        });
    }
}
```

### 8.2. Route Definitions

Organize routes by domain — one file per domain. Attach the middleware chain in the route definition. Include Swagger JSDoc (see section 14).

```javascript
router.post('/',
    auth_middleware.authenticate,
    validator_middleware.validate_worker_create,
    worker_controller.create_worker
);
```

---

## 9. Model Definitions (Mongoose)

**One file per model.** Use `_core_app_connectivities/db_mongo_mongoose` for the connection. Include proper indexing. Always include `org_id` for tenant-scoped collections.

```javascript
const mongoose = require("mongoose");
const mongoose_connection = require("../_core_app_connectivities/db_mongo_mongoose");
const app_db = mongoose.connection.useDb("app_database");

const record_schema = new mongoose.Schema({
    _id: { type: mongoose.Types.ObjectId, default: () => new mongoose.Types.ObjectId() },
    ref_id: { type: String, required: true, unique: true },
    org_id: { type: Number, required: true, index: true }, // tenant scoping — mandatory for multi-tenant collections
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
});

record_schema.index({ ref_id: 1 }, { unique: true });
record_schema.index({ org_id: 1, created_at: -1 }); // composite index for tenant-scoped queries
module.exports = app_db.model("record", record_schema);
```

---

## 10. Middleware

Export as class singleton. Return VT standard error envelope on failure. **Middleware must not contain business logic** — it only validates, authenticates, or preprocesses requests.

```javascript
class auth_middleware {
    authenticate(req, res, next) {
        try {
            // Authentication logic (JWT verification, session check, etc.)
            next();
        } catch (error) {
            console.error(`auth.middleware.js:001 | authenticate | Error:`, error);
            return res.status(401).json({
                STATUS: "ERROR", ERROR_FILTER: "USER_NOT_AUTHENTICATED",
                ERROR_CODE: "VTAPP-XXX-001", ERROR_DESCRIPTION: "Authentication failed"
            });
        }
    }
}
module.exports = new auth_middleware();
```

---

## 11. Validation

**Use Joi for ALL request validation.** Implement as separate middleware. Validate **before** the request reaches the controller. Return `INVALID_REQUEST` error filter on failure.

```javascript
const Joi = require('joi');

class validator_middleware {
    validate_worker_create(req, res, next) {
        const schema = Joi.object({
            name: Joi.string().required().min(1).max(255),
            email: Joi.string().email().required(),
            org_id: Joi.number().forbidden() // org_id comes from JWT, not client input
        });

        const { error } = schema.validate(req.body);
        if (error) {
            return res.status(400).json({
                STATUS: "ERROR", ERROR_FILTER: "INVALID_REQUEST",
                ERROR_CODE: "VTAPP-XXX-002", ERROR_DESCRIPTION: error.details[0].message
            });
        }
        next();
    }
}
module.exports = new validator_middleware();
```

**Rules:**
- **Every** POST/PUT/PATCH route **must** have a corresponding Joi validation middleware.
- **Always** mark `org_id` as `Joi.forbidden()` in client-facing request bodies — it comes from the JWT, not the client.
- Use realistic constraints (`min`, `max`, `pattern`) — not just `required()`.

---

## 12. Caching (Memcached)

**What:** Centralized caching via a shared Memcached instance.  
**When to use:** Caching frequently-read, rarely-changed data — user profiles, config lookups, permission sets, API responses.  
**Key rule:** Memcached is a central shared service — **always prefix keys with your app name** to avoid collisions with other VT apps.

```javascript
const memcached_ops = require('../_core_app_connectivities/memcache');

// Get from cache
const cached_data = await memcached_ops.getJsonFromMemcache(`myapp_${cache_key}`);

// Set in cache — use setMemcache (failover + timeouts), not memcached.set directly
await memcached_ops.setMemcache(
    `myapp_${cache_key}`,
    JSON.stringify(data),
    memcached_ops.CentralcacheTime // optional; defaults to CentralcacheTime if omitted
);

// Clear from cache
await memcached_ops.deleteCacheKey(`myapp_${cache_key}`);
```

**Rules:**
- **Always** use `getJsonFromMemcache`, `setMemcache`, and `deleteCacheKey` for reads/writes/deletes — not the raw `memcached` proxy — so failover, key prefixing, and operation timeouts apply consistently.
- **Always** prefix cache keys with a short app identifier (e.g., `crm_`, `oneid_`, `billing_`).
- **Always** invalidate cache when the underlying data changes — stale cache causes subtle production bugs.
- **Never** cache sensitive data (passwords, tokens, PII) without explicit TTL and security review.

---

## 13. Plugin System

**What:** A pattern for integrating third-party services (OpenAI, payment gateways, etc.) via a consistent interface.  
**When to use:** When adding third-party integrations that might be swapped or extended later.

All plugins implement a base interface and are registered for dynamic loading:

```javascript
const base_plugin = require('./base.plugin');

class openai_plugin extends base_plugin {
    getName() { return 'openai'; }
    async execute(params) { /* implementation */ }
}
module.exports = openai_plugin;
```

---

## 14. API Documentation (Swagger / OpenAPI)

**Rule: Every route MUST have a `@swagger` JSDoc block** immediately above the `router.METHOD()` call. Documentation is co-located with code — no separate files.

**Setup:** Powered by `swagger-jsdoc` + `swagger-ui-express`. Config in `global_config/swagger_config.js`. UI at `/api-docs`, JSON spec at `/api-docs.json`.

### 14.1. Mandatory Elements Per Route

| Element | Required | Notes |
|---------|----------|-------|
| `summary` | ✅ | One-line description of what the route does |
| `description` | ✅ | Behaviour, business rules, special cases, key input rules |
| `tags` | ✅ | Group related routes (e.g., `[Contact Management]`) |
| `security` | ✅ | JWT: `[{ BearerAuth: [] }]` · Dual: both · S2S: app secret header · Public: `security: []` |
| `requestBody` with `example` | ✅ | **Realistic** example values — NEVER `"string"` or `0` placeholders |
| `responses` — success + error | ✅ | At minimum: one success `200` and one error response, both with realistic `example` bodies |

### 14.2. Route Documentation Template

```javascript
/**
 * @swagger
 * /bk-service-api/resource/action:
 *   post:
 *     summary: Short one-line summary of what this does
 *     description: |
 *       Multi-line description:
 *       - What this route does
 *       - Business rules and special behaviour
 *       - Key input field semantics
 *     tags: [Resource Management]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           example:
 *             name: "Acme Corp"
 *             email: "contact@acme.com"
 *             plan_id: 3
 *     responses:
 *       200:
 *         description: Resource created successfully
 *         content:
 *           application/json:
 *             example:
 *               STATUS: "SUCCESSFUL"
 *               DB_DATA: { "_id": 157, "name": "Acme Corp" }
 *               ERROR_FILTER: ""
 *               ERROR_CODE: ""
 *               ERROR_DESCRIPTION: ""
 *       400:
 *         description: Validation or business rule error
 *         content:
 *           application/json:
 *             example:
 *               STATUS: "ERROR"
 *               ERROR_FILTER: "USER_END_VIOLATION"
 *               ERROR_CODE: "VTAPP-XXX-001"
 *               ERROR_DESCRIPTION: "Email already registered."
 */
router.post('/action', auth_middleware.validate_jwt_token, controller.handler);
```

### 14.3. S2S Routes in Swagger

- Tags **must** clearly identify S2S (e.g., `S2S - Billing APIs`).
- Descriptions **must** state the route is for trusted server / app-secret callers, not browser JWT.
- May note "internal network only" where helpful for integrators.

### 14.4. Special Cases

**Multipart file uploads:** Use `multipart/form-data` with `type: string, format: binary` for file fields.  
**Public routes:** Explicitly set `security: []` so Swagger UI shows them as unauthenticated.  
**Binary responses (e.g., image stream):** Use `content: image/png: schema: type: string, format: binary`.

### 14.5. Rules

- **Document routes in Swagger at the same time you create them** — never after.
- **Use realistic example values** — never generic placeholders like `"string"` or `0`.
- **Set `security: []`** explicitly on public routes.
- **Add new tag names** to `global_config/swagger_config.js` under the `tags` array.
- Keep the `@swagger` block **immediately above** the `router.METHOD(...)` call — no other code between them.

---

## 15. Background Services

**What:** Long-running workers, interval tasks, and RabbitMQ consumers that run alongside the main API.  
**When to use:** For work that runs continuously or on intervals — session cleanup, queue consumers, health monitors.

Implement as classes with `start()`/`stop()` methods, exported as singletons. **Always** start background services on the `rabbitMQConnected` event to ensure message infrastructure is ready:

```javascript
class session_cleanup_service {
    constructor() {
        this.is_running = false;
        this.interval_id = null;
    }
    start(interval_minutes = 60) { /* start cleanup interval */ }
    stop() { /* clear interval, set is_running = false */ }
}
module.exports = new session_cleanup_service();

// In app.js:
eventEmitter.on('rabbitMQConnected', () => {
    console.log(`app.js:001 | rabbitMQConnected | Starting background services`);
    session_cleanup_service.start(60);
});
```

---

## 16. Scalability

- **Stateless APIs** — no in-process session state. Use Redis for sessions, Memcached for caching, RabbitMQ for async work. This enables horizontal scaling.
- **PM2 cluster mode** — use `ecosystem.config.js` with `exec_mode: 'cluster'` and `instances: 'max'`.
- **Rate limiting** — Redis distributed counters (see section 7.2). Never use in-memory counters — they don't share across cluster workers.
- **Offload heavy work** — use Honeybee (section 3.10) for delayed/recurring jobs, RabbitMQ consumers for async processing. Keep API response times fast.

---

## 17. Security Standards

### 17.1. Authentication

- **User-facing:** JWT (Bearer) via OneID SDK middleware — see sections 1.2 and 3.11.
- **S2S / partner:** App secret (`x-api-key`) under `/s2s/` routes with IP allowlisting — see section 1.2.
- **Consumer APIs:** Dual auth (JWT + API key) with identical response contracts — see section 6.3.

### 17.2. Environment Variables

- **All** secrets (API keys, passwords, DB credentials, app secrets) go in `.env` files accessed via `process.env`.
- `.env` files are **always** gitignored — secrets never go in source control.
- **Never** put secrets in `global_config/` files — config files hold non-sensitive, environment-specific values only.

### 17.3. Input Sanitization & SQL Injection Prevention

- **ALWAYS** use parameterized queries with `?` placeholders for MySQL — **NEVER** string-concatenate user input into SQL.
- **ALWAYS** validate and sanitize all request inputs via Joi schemas (section 11) **before** they reach service logic.
- **Escape or strip** HTML/script content from user-supplied strings before storing or returning them.
- For MongoDB, **never** pass raw user input as query operators — validate expected types to prevent operator injection (`$gt`, `$ne`, etc.).

```javascript
// ✅ SAFE — parameterized query
const query = `SELECT * FROM ${app_config.gc_db_app}.contacts WHERE org_id = ? AND email = ?`;
const [rows] = await mysql_connection.execute(query, [org_id, email]);

// ❌ DANGEROUS — SQL injection via string concatenation
const query = `SELECT * FROM contacts WHERE email = '${req.body.email}'`;
```

### 17.4. MySQL Transaction Handling

**When to use:** Any operation involving multiple related writes that must succeed or fail together — e.g., creating an order + updating inventory + recording payment.

```javascript
const connection = await mysql_connection.getConnection();
try {
    await connection.beginTransaction();
    await connection.execute(`INSERT INTO ${app_config.gc_db_app}.orders ...`, [/* params */]);
    await connection.execute(`UPDATE ${app_config.gc_db_app}.inventory ...`, [/* params */]);
    await connection.commit();
} catch (error) {
    await connection.rollback();
    console.error('order.service.js:020 | create_order | Transaction failed:', error);
    throw error;
} finally {
    connection.release(); // ALWAYS release — even on error
}
```

---

## 18. Central Configuration

**Rule: ALL environment-specific values — ports, IPs, hostnames, database names, feature flags, service URLs — MUST be controlled from config files in `global_config/`.** Hardcoded values scattered across the codebase make switching between dev and production error-prone.

### 18.1. Primary Config (`global_config/app_config.js`)

All variables use `gc_` prefix. Exported via `module.exports`.

```javascript
const app_config = {
    gc_consumer_endpoint_port: '5001',
    gc_admin_endpoint_port: '5002',
    gc_local_machine_ip: '172.18.0.35',
    gc_debug_logs_enabled: true,           // Set false in production
    gc_db_oneid: 'oneid',
    gc_db_app_platform: 'app_platform',
    gc_munshi_address: '172.18.0.26:7575',
    gc_honeybee_url: 'http://172.18.0.30:3005/honeybee/api',
    gc_oneid_api_base_url: 'https://oneid.veevotech.com',
    gc_oneid_app_id: 1234,
};
module.exports = app_config;
```

### 18.2. Database Names in Queries — Always Via Config

```javascript
// ✅ CORRECT — always reference via config
const query = `SELECT * FROM ${app_config.gc_db_oneid}.user_accounts WHERE id = ?`;

// ❌ WRONG — hardcoded DB name breaks when switching environments
const query = `SELECT * FROM oneid.user_accounts WHERE id = ?`;
```

### 18.3. IP Addresses and Service URLs — Always Via Config

```javascript
// ✅ CORRECT
const honeybee = new HoneybeeClient({ baseUrl: app_config.gc_honeybee_url });

// ❌ WRONG — hardcoded IP/URL
const honeybee = new HoneybeeClient({ baseUrl: 'http://172.18.0.30:3005/honeybee/api' });
```

### 18.4. Splitting Config by Domain

When `app_config.js` grows large, split into domain-specific files:

```
global_config/
  ├── app_config.js        # General settings, ports, flags, IPs
  ├── auth.config.js       # Auth-specific settings (JWT secrets, session URLs)
  ├── db.config.js         # Database names and connection config
  └── services.config.js   # Internal service addresses and API keys
```

### 18.5. Rules

- **NEVER** hardcode DB names, IPs, domains, or service URLs outside `global_config/`.
- **ALWAYS** add new environment-specific values to the appropriate config file **first**, then reference via the `gc_` variable.
- **DO** use `gc_debug_logs_enabled` to gate all non-error logs (see section 5.1).
- **DO** use descriptive `gc_` prefixed names that explain the value's purpose.
- Sensitive values (secrets, API keys, passwords) go in `.env` files via `process.env` — **not** in config files.

---

## 19. Health Check & Graceful Shutdown

### 19.1. Health Check Endpoint

**Every app must expose a `/health` endpoint** for load balancers, monitoring, and deployment readiness checks:

```javascript
router.get('/health', (req, res) => {
    res.status(200).json({ STATUS: 'HEALTHY', uptime: process.uptime() });
});
```

For deeper checks, optionally verify DB/cache connectivity — but keep total response time under 500ms.

### 19.2. Graceful Shutdown

**Every app must handle `SIGTERM` and `SIGINT`** to close connections cleanly before process exit. This prevents dropped requests during deployments and PM2 restarts.

```javascript
const graceful_shutdown = async (signal) => {
    console.log(`Received ${signal}. Starting graceful shutdown...`);
    server.close(async () => {
        // Close DB connections, flush caches, drain RabbitMQ consumers
        await mysql_connection.end();
        process.exit(0);
    });
    // Force exit after timeout to prevent hanging
    setTimeout(() => process.exit(1), 10000);
};

process.on('SIGTERM', () => graceful_shutdown('SIGTERM'));
process.on('SIGINT', () => graceful_shutdown('SIGINT'));
```

---

## 20. Dependency Management

- **Pin exact versions** in `package.json` (no `^` or `~`) for production stability and reproducible builds.
- **Run `npm audit` periodically** and address critical/high vulnerabilities promptly.
- **Document** any non-obvious dependency choices in comments or the project README.
- **Avoid** introducing dependencies for trivial tasks achievable with built-in Node.js APIs.
- **Before adding** a new dependency, check if `vt_services_libs/` already provides a shared client for that service.

---

## Appendix: Registry Files Checklist

Every VT app **must** maintain these registry files in `technical_dev_docs/` (or project root as fallback). All entries **must** be added **in the same commit** as the code that introduces them. Letting code and registries drift apart is a violation.

| File | What It Tracks | Format |
|------|---------------|--------|
| `error_codes_data.json` (+ `.md`) | All error codes, filters, descriptions | JSON array of `{ error_code, error_filter, error_description, module_name, file, function }` |
| `permissions_implemented.json` | All permission tags used in route protection | JSON array of `{ permission_tag, description, permission_label, module_name }` |
| `data_pulse_activities.json` | All Data Pulse analytics activity IDs | JSON array of `{ activity_id, description, activity_ref_id_example, suggested_aggregation, module_name, file, function }` |
| `events_hub_published_events.json` | All Events HUB event names | JSON array of `{ event_name, description }` |
