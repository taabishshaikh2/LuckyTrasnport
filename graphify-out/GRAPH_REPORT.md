# Graph Report - lucky-transport  (2026-12-05)

## Corpus Check
- 126 files · ~64,580 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 2, .log 2, .example 1)

## Summary
- 647 nodes · 2262 edges · 21 communities (13 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3d0fce71`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- React UI Components & HTTP Client
- Adhoc Trip Tables & Sheet Summaries
- Server Config & Test Harness
- Document & PDF Generators
- app.js
- External Dependencies & Database Harness
- Excel Trip Import & Column Mapping
- invoices.js
- Branded Fleet Import & Time Normalization
- Client Dependencies & React Core
- Root Scripts & Development Tooling
- Render Deployment & Cloud Config
- Collaboration & Agent Guidelines
- GST Invoice Billing Engine Spec
- Master Data Architecture
- Lucky Transport Project Overview
- Bulk Trips Planning Spec
- Site Billing Rules Spec
- Comprehensive User Manual

## God Nodes (most connected - your core abstractions)
1. `message()` - 88 edges
2. `AppError` - 55 edges
3. `useData()` - 45 edges
4. `Field()` - 40 edges
5. `react` - 37 edges
6. `currency()` - 30 edges
7. `State()` - 30 edges
8. `download()` - 26 edges
9. `App()` - 24 edges
10. `Masters()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `Kilometre Rate Chart UI (0-50, 50-150, Above 150 KM)` --conceptually_related_to--> `distanceRate()`  [INFERRED]
  docs/images/rate_chart_km.png → server/services/distanceRateService.js
- `Adhoc Trip Entry UI (Multi-day Overtime Calculation)` --conceptually_related_to--> `calculateTrip()`  [INFERRED]
  docs/images/trip_add.png → server/services/tripCalculationService.js
- `JWT Authentication & Role-Based Access Security` --implements--> `router`  [INFERRED]
  docs/security.md → server/routes/auth.js
- `GST Invoice Generation UI (Fixed/Adhoc & Tax Verification)` --conceptually_related_to--> `r`  [INFERRED]
  docs/images/invoice_create.jpg → server/routes/invoices.js
- `Vehicle Document Expiry Alerts & Reminders` --implements--> `router`  [INFERRED]
  docs/expiry-reminders.md → server/routes/reminders.js

## Import Cycles
- 2-file cycle: `client/src/features/BillingInvoiceForm.jsx -> client/src/pages/Invoices.jsx -> client/src/features/BillingInvoiceForm.jsx`

## Hyperedges (group relationships)
- **Core Transport Operational Lifecycle** — flow_system_lifecycle, server_services_tripcalculationservice_calculatetrip [INFERRED 0.85]

## Communities (21 total, 8 thin omitted)

### Community 0 - "React UI Components & HTTP Client"
Cohesion: 0.06
Nodes (112): api, download(), message(), Badge(), Calculation(), currency(), date(), Field() (+104 more)

### Community 1 - "Adhoc Trip Tables & Sheet Summaries"
Cohesion: 0.13
Nodes (41): AdhocTripTable(), config, f(), notes, status(), DurationField(), sheetFields, SheetSummary() (+33 more)

### Community 2 - "Server Config & Test Harness"
Cohesion: 0.16
Nodes (18): Vehicle Document Expiry Alerts & Reminders, app, validateEnv(), collection, old, server, stopReminders, ReminderDelivery (+10 more)

### Community 3 - "Document & PDF Generators"
Cohesion: 0.08
Nodes (26): pdfkit, docsDir, generatePdf(), imagesDir, mdPath, pdfPath, docxPath, generateDocx() (+18 more)

### Community 4 - "app.js"
Cohesion: 0.05
Nodes (89): GST Invoice Generation UI (Fixed/Adhoc & Tax Verification), Vehicle Registration UI (4 Permits Expiry Check), JWT Authentication & Role-Based Access Security, Roman English Layman Guide & Dependency Flow, End-to-End Execution Flow (Master to Payment), bcryptjs, express, jsonwebtoken (+81 more)

### Community 5 - "External Dependencies & Database Harness"
Cohesion: 0.06
Nodes (38): cors, docx, dotenv, express-rate-limit, helmet, mongodb-memory-server, supertest, xlsx-js-style (+30 more)

### Community 7 - "Excel Trip Import & Column Mapping"
Cohesion: 0.06
Nodes (49): xlsx, brandedHeaders, clock(), day(), norm(), parseBrandedWorkbook(), columns, aliases (+41 more)

### Community 8 - "invoices.js"
Cohesion: 0.07
Nodes (54): Kilometre Rate Chart UI (0-50, 50-150, Above 150 KM), Adhoc Trip Entry UI (Multi-day Overtime Calculation), decimal.js, roles(), AirportExpense, FleetManager, FleetRate, VehicleExpense (+46 more)

### Community 9 - "Branded Fleet Import & Time Normalization"
Cohesion: 0.23
Nodes (14): records(), dateValue(), gstRecordSchema, money, norm(), numberValue(), parseGstWorkbook(), text (+6 more)

### Community 12 - "Client Dependencies & React Core"
Cohesion: 0.12
Nodes (18): dependencies, axios@^1.12.2, lucide-react@^0.544.0, react@^19.1.1, react-dom@^19.1.1, react-router-dom@^7.9.3, devDependencies, vite@^7.1.7 (+10 more)

### Community 14 - "Root Scripts & Development Tooling"
Cohesion: 0.12
Nodes (17): devDependencies, concurrently@^9.2.1, prettier@^3.9.9, name, private, scripts, build, dev (+9 more)

### Community 15 - "Render Deployment & Cloud Config"
Cohesion: 0.14
Nodes (13): generateValue, key, sync, value, services, buildCommand, envVars, healthCheckPath (+5 more)

### Community 23 - "Lucky Transport Project Overview"
Cohesion: 0.67
Nodes (3): System Architecture & Billing Workflows, Verification & Integration Test Matrix, Lucky Transport Project Overview

## Knowledge Gaps
- **14 isolated node(s):** `Kilometre Rate Chart UI (0-50, 50-150, Above 150 KM)`, `GST Invoice Generation UI (Fixed/Adhoc & Tax Verification)`, `Vehicle Registration UI (4 Permits Expiry Check)`, `Agent Collaboration Rules`, `GST Invoice Billing Engine` (+9 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 148 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `message()` connect `React UI Components & HTTP Client` to `Adhoc Trip Tables & Sheet Summaries`?**
  _High betweenness centrality (0.104) - this node is a cross-community bridge._
- **What connects `Kilometre Rate Chart UI (0-50, 50-150, Above 150 KM)`, `GST Invoice Generation UI (Fixed/Adhoc & Tax Verification)`, `Vehicle Registration UI (4 Permits Expiry Check)` to the rest of the system?**
  _14 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `React UI Components & HTTP Client` be split into smaller, more focused modules?**
  _Cohesion score 0.06344519015659955 - nodes in this community are weakly interconnected._
- **Why does `AppError` connect `invoices.js` to `Adhoc Trip Tables & Sheet Summaries`, `Server Config & Test Harness`, `app.js`, `Excel Trip Import & Column Mapping`, `Branded Fleet Import & Time Normalization`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `Adhoc Trip Tables & Sheet Summaries` be split into smaller, more focused modules?**
  _Cohesion score 0.12594268476621417 - nodes in this community are weakly interconnected._
- **Why does `durationText()` connect `Adhoc Trip Tables & Sheet Summaries` to `React UI Components & HTTP Client`, `Document & PDF Generators`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `Document & PDF Generators` be split into smaller, more focused modules?**
  _Cohesion score 0.08246225319396051 - nodes in this community are weakly interconnected._