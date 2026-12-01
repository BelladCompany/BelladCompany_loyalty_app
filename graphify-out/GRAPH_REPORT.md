# Graph Report - final-loyaly-app-nov  (2026-12-01)

## Corpus Check
- 413 files · ~353,481 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 17 file(s) not represented in the graph (top: (none) 9, .example 2, .pptx 2)

## Summary
- 2402 nodes · 4615 edges · 153 communities (110 shown, 43 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 80 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5aa961fe`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ApiService
- db.js
- react
- invoiceV2.controller.js
- d_kavya_k_bellad_p_devops_apps_loyalty_loyalty_backup_src_final_loyaly_app_nov_src_config_db_pool
- IntegrationController
- environment
- rules.controller.js
- DirectorCommandCenter.jsx
- containers
- spec
- schemas.js
- client/package.json
- containers
- Automobile Dealership Loyalty Program — Design System
- rateLimiter.js
- BuilderErrorBoundary
- PDF Invoice Parts Capture & RealBooks Ledger Push Engine
- package.json
- GPS & Geolocation-Based Offer Engine
- VehiclePointsEngine
- containers
- annotations
- scopeBranchAccess
- app.js
- CampaignEngineService
- RealBooksService
- .syncTransaction
- SYSTEM AUDIT & ARCHITECTURE SPECIFICATION (PHASE 0 - REVISED & EXPANDED)
- data
- CustomerService
- NetworkPolicy database-isolation-policy
- MULTI-TENANT SAAS ARCHITECTURE & IMPLEMENTATION SPECIFICATION (PHASE 1 - REVISED)
- GiftEngineService
- customer.service.js
- MasterEditorController
- redemption.service.js
- Bellad & Co. Dealership Loyalty & Rewards Platform
- services
- StandaloneMasterEditorPortal
- ui/index.js
- KycController
- ports
- ports
- AddReceiptModal
- CorrectionService
- AdminController
- DirectorCommandCenter.jsx
- NotificationService
- pg
- RealBooks Integration Explained Simply: Complete Non-Technical Guide
- PodDisruptionBudget backend-pdb
- Bellad & Co Loyalty Platform - Enterprise Kubernetes Architecture & Deployment Guide
- src/index.js
- auth.js
- publicBalance.service.js
- containers
- env.js
- labels
- SearchService
- AppSheetSyncEngine
- appsheet.routes.js
- containers
- initContainers
- scripts
- create-before-gst-backup.js
- baseline-migrations.js
- RedemptionEligibilityService
- import.routes.js
- run-migration-012.js
- labels
- PersistentVolumeClaim postgres-pvc
- Service postgres-service
- spec
- kustomization.yaml
- CashierDashboard.jsx
- TenantController
- PersistentVolumeClaim postgres-pvc
- Skeleton.jsx
- GiftCardService
- OfferService
- ErrorBoundary
- Project Context: Multi-Tenant Loyalty App Builder Platform (SaaS)
- spec
- labels
- RealBooksClient
- VehicleController
- engines
- OPERATIONS RUNBOOK: WHITE-LABEL LOYALTY PLATFORM & STUDIO
- template
- livenessProbe
- readinessProbe
- PlatformLedgerService
- app.js
- Loyalty App — Audit Brief for Claude Code
- BranchController
- RealBooksSegmentResolver
- RaiseCorrectionModal.jsx
- integration.routes.js
- fix-login.js
- strategy
- BrandController
- apply-bellad-branches.js
- run-migrations-010-011.js
- reset-render.js
- vercel.json
- CashierDashboard
- startupProbe
- appsheet.js
- ref_path
- CashierInviteService
- search.routes.js
- .getCustomerById
- PublicOffersScreen.jsx
- run-migration-019.js
- sync-columns.js
- fetch-sheet.js
- client/vercel.json
- compare-counts.js
- SaaS Loyalty App Builder: Implementation Progress
- export_all_tables_json.js
- check-migrations.js
- ReferralService
- _tmp_schema.js
- deploy.sh script
- ref_fs
- backfill_sale_transactions.js
- RulesStudio
- kyc.routes.js
- App
- whatsapp.provider.js
- CampaignScreen
- .getVehicleRedemptionStatus
- MasterRuleEngineService
- test-api.js
- reltigrow.provider.js
- uploadCorrectionProof.js
- test-integration-endpoints.js
- offer.routes.js
- create-full-db-backup.js
- EarnPointsModal
- probe_realbooks_api.js
- run-migration-017.js
- NotificationController

## God Nodes (most connected - your core abstractions)
1. `ApiService` - 201 edges
2. `{ Pool }` - 108 edges
3. `react` - 57 edges
4. `lucide-react` - 48 edges
5. `App()` - 34 edges
6. `express` - 33 edges
7. `MasterEditorController` - 30 edges
8. `authenticateToken()` - 29 edges
9. `NotificationService` - 28 edges
10. `ReferralService` - 27 edges

## Surprising Connections (you probably didn't know these)
- `5. Existing Data Reconciliation Audit (A3 Findings)` --references--> `VehicleSalesPointsService`  [INFERRED]
  AUDIT.md → src/services/vehicleSalesPoints.service.js
- `9.1 Customer Merge Mechanics (`merge.service.js:203`)` --references--> `MergeService`  [INFERRED]
  AUDIT.md → src/services/merge.service.js
- `Business Rules & Flow` --references--> `startGiftExpiryCron()`  [INFERRED]
  RUNBOOK.md → src/cron/gift_expiry_cron.js
- `7.1 `SidebarLayout`` --references--> `SidebarLayout()`  [INFERRED]
  DESIGN_SYSTEM.md → client/src/components/layout/SidebarLayout.jsx
- `7.3 `Input`` --references--> `Input()`  [INFERRED]
  DESIGN_SYSTEM.md → client/src/components/ui/Input.jsx

## Import Cycles
- 2-file cycle: `src/services/customer.service.js -> src/services/notification.service.js -> src/services/customer.service.js`
- 2-file cycle: `src/services/appsheetPull.service.js -> src/services/customer.service.js -> src/services/appsheetPull.service.js`
- 2-file cycle: `src/services/whatsapp/reltigrow.provider.js -> src/services/whatsapp/whatsapp.provider.js -> src/services/whatsapp/reltigrow.provider.js`
- 3-file cycle: `src/services/customer.service.js -> src/services/transaction.service.js -> src/services/referral.service.js -> src/services/customer.service.js`
- 4-file cycle: `src/services/customer.service.js -> src/services/transaction.service.js -> src/services/vehicleSalesPoints.service.js -> src/services/notification.service.js -> src/services/customer.service.js`
- 4-file cycle: `src/services/appsheetPull.service.js -> src/services/points.service.js -> src/services/notification.service.js -> src/services/customer.service.js -> src/services/appsheetPull.service.js`
- 4-file cycle: `src/services/customer.service.js -> src/services/transaction.service.js -> src/services/points.service.js -> src/services/notification.service.js -> src/services/customer.service.js`
- 4-file cycle: `src/services/customer.service.js -> src/services/transaction.service.js -> src/services/referral.service.js -> src/services/notification.service.js -> src/services/customer.service.js`
- 4-file cycle: `src/services/appsheetPull.service.js -> src/services/transaction.service.js -> src/services/referral.service.js -> src/services/customer.service.js -> src/services/appsheetPull.service.js`
- 5-file cycle: `src/services/appsheetPull.service.js -> src/services/transaction.service.js -> src/services/vehicleSalesPoints.service.js -> src/services/notification.service.js -> src/services/customer.service.js -> src/services/appsheetPull.service.js`
- 5-file cycle: `src/services/appsheetPull.service.js -> src/services/transaction.service.js -> src/services/points.service.js -> src/services/notification.service.js -> src/services/customer.service.js -> src/services/appsheetPull.service.js`
- 5-file cycle: `src/services/appsheetPull.service.js -> src/services/transaction.service.js -> src/services/referral.service.js -> src/services/notification.service.js -> src/services/customer.service.js -> src/services/appsheetPull.service.js`

## Communities (153 total, 43 thin omitted)

### Community 0 - "ApiService"
Cohesion: 0.05
Nodes (4): PortalDashboardScreen(), SendGiftModal(), ReferralsScreen(), ApiService

### Community 1 - "db.js"
Cohesion: 0.04
Nodes (13): bcrypt, parseDateRobust(), runRepair(), parseDmsDate(), updatePurchaseDates(), bcrypt, isLocalOrContainer, isRemoteDb (+5 more)

### Community 2 - "react"
Cohesion: 0.13
Nodes (15): CARD_THEMES, PRESET_AMOUNTS, BRAND_MODELS_MAP, DICTIONARY, STATUS_BADGES, DEALERSHIPS, TEST_CUSTOMERS, DEALERSHIPS (+7 more)

### Community 3 - "invoiceV2.controller.js"
Cohesion: 0.10
Nodes (38): advisorUpload(), deleteAdvisorQueueItem(), fs, getAdvisorQueue(), getAdvisorQueueItem(), getAdvisorQueuePdf(), getCustomerSpareParts(), getInvoiceDetails() (+30 more)

### Community 6 - "environment"
Cohesion: 0.04
Nodes (47): build, command, container_name, depends_on, environment, networks, ports, restart (+39 more)

### Community 7 - "rules.controller.js"
Cohesion: 0.07
Nodes (23): crypto, PlatformRulesController, express, router, calculateNetSalesBasePaise(), evaluateRules(), EXCLUDED_CATEGORIES, isExcludedCategory() (+15 more)

### Community 8 - "DirectorCommandCenter.jsx"
Cohesion: 0.23
Nodes (11): SidebarLayout(), INITIAL_MONTHLY_OFFERS, LedgerRow, PassSkeleton(), TIER_BENEFITS_DATA, APP_VERSIONS, getAppVersion(), isFeatureEnabled() (+3 more)

### Community 9 - "containers"
Cohesion: 0.05
Nodes (41): apiVersion, image, imagePullPolicy, livenessProbe, name, ports, readinessProbe, resources (+33 more)

### Community 10 - "spec"
Cohesion: 0.06
Nodes (39): scaleDown, scaleUp, HorizontalPodAutoscaler backend-hpa, HorizontalPodAutoscaler frontend-hpa, apiVersion, kind, metadata, spec (+31 more)

### Community 11 - "schemas.js"
Cohesion: 0.07
Nodes (37): validate(), { ZodError }, express, router, express, router, express, router (+29 more)

### Community 12 - "client/package.json"
Cohesion: 0.07
Nodes (37): dependencies, clsx@^2.1.1, lucide-react@^0.395.0, react@^18.3.1, react-dom@^18.3.1, tailwind-merge@^2.3.0, xlsx@^0.18.5, devDependencies (+29 more)

### Community 13 - "containers"
Cohesion: 0.06
Nodes (38): command, image, imagePullPolicy, livenessProbe, name, ports, readinessProbe, resources (+30 more)

### Community 14 - "Automobile Dealership Loyalty Program — Design System"
Cohesion: 0.05
Nodes (35): 1.1 Action Colors, 1.2 Surface Colors, 1.3 Text (Ink) Colors, 1.4 Sidebar Colors, 1. Color Palette — Light Theme Only, 2.1 Scale, 2. Typography, 3. Spacing Scale (+27 more)

### Community 15 - "rateLimiter.js"
Cohesion: 0.08
Nodes (27): appsheetIpRequestCounts, giftCardRateLimiter(), giftCardRequestCounts, globalApiRateLimiter(), globalApiRequestCounts, ipRequestCounts, loginIpRequestCounts, otpRequestCounts (+19 more)

### Community 17 - "PDF Invoice Parts Capture & RealBooks Ledger Push Engine"
Cohesion: 0.09
Nodes (21): 1. Executive Summary & Objective, 2. End-to-End System Architecture, 3.1 Data Fields Extracted from Invoice PDFs, 3.2 Preventing Floating-Point Rounding Errors (`Paise` Integer Math), 3.3 Database Schema Implementation, 3. Stage A: PDF Data Capture & Database Storage, 4.1 RealBooks API Standards & Authentication, 4.2 Dynamic Segment Routing (`CID` and `SEGID`) (+13 more)

### Community 18 - "package.json"
Cohesion: 0.08
Nodes (30): author, dependencies, bcryptjs@^2.4.3, cors@^2.8.5, dotenv@^16.4.5, express@^4.19.2, helmet@^7.1.0, morgan@^1.10.0 (+22 more)

### Community 19 - "GPS & Geolocation-Based Offer Engine"
Cohesion: 0.11
Nodes (17): 1. Executive Summary & Purpose, 2. Technology Stack & Architectural Decisions, 3. How the Location is Fetched (Step-by-Step), 4.1 Why Simple Pythagorean Distance Fails, 4.2 The Haversine Great-Circle Formulation, 4.3 Production Code Implementation, 4. Mathematical Logic: The Haversine Formula, 5. Bellad Territory Hubs & Centroid Geofences (+9 more)

### Community 20 - "VehiclePointsEngine"
Cohesion: 0.09
Nodes (12): main(), assert, fixAndVerify(), recalculateAllVehicleSales(), assert, assert, runVerification(), TransactionController (+4 more)

### Community 21 - "containers"
Cohesion: 0.07
Nodes (28): apiVersion, command, envFrom, image, imagePullPolicy, name, resources, command (+20 more)

### Community 22 - "annotations"
Cohesion: 0.07
Nodes (27): cert-manager.io/cluster-issuer, kubernetes.io/ingress.class, nginx.ingress.kubernetes.io/proxy-body-size, nginx.ingress.kubernetes.io/proxy-read-timeout, nginx.ingress.kubernetes.io/proxy-send-timeout, nginx.ingress.kubernetes.io/ssl-redirect, nginx.ingress.kubernetes.io/websocket-services, apiVersion (+19 more)

### Community 23 - "scopeBranchAccess"
Cohesion: 0.14
Nodes (9): testPhase6Reports(), DirectorController, ReportController, isAdminOrDirector(), scopeBranchAccess(), express, router, DirectorService (+1 more)

### Community 24 - "app.js"
Cohesion: 0.12
Nodes (18): express, authenticateToken(), publicBalanceRateLimiter(), requireRole(), uploadCorrectionProof, express, router, express (+10 more)

### Community 25 - "CampaignEngineService"
Cohesion: 0.16
Nodes (5): DUMMY_MODELS, seed(), runCampaignSuite(), CampaignController, CampaignEngineService

### Community 26 - "RealBooksService"
Cohesion: 0.18
Nodes (4): runTests(), runTests(), verifyAll(), RealBooksService

### Community 27 - ".syncTransaction"
Cohesion: 0.12
Nodes (5): 3. Exhaustive Loophole & Security Vulnerability Audit (LOOP-01 to LOOP-25), testPhase2(), PointsController, PointsService, RuleEngineService

### Community 28 - "SYSTEM AUDIT & ARCHITECTURE SPECIFICATION (PHASE 0 - REVISED & EXPANDED)"
Cohesion: 0.08
Nodes (25): 10.1 Frontend Screens (18 Screens), 10.2 Backend API Routes (21 Route Modules), 10. Existing Features Inventory (18 Screens & 21 API Route Modules), 11.1 How Vehicle Redemption Expiry Works Today (`redemption_eligibility.service.js:201`), 11.2 Step-by-Step Timeline Example, 11. Redemption Expiry Reset Mechanics & Step-by-Step Business Verification Example, 1. System Overview & Technology Stack, 2. Exhaustive Hardcoded Business Values & Config Mapping (+17 more)

### Community 29 - "data"
Cohesion: 0.08
Nodes (23): apiVersion, data, DB_SSL, DEFAULT_TENANT_ID, ENABLE_DEBUG_OTP, FRONTEND_URL, LOG_LEVEL, NODE_ENV (+15 more)

### Community 30 - "CustomerService"
Cohesion: 0.08
Nodes (14): 8.1 Queue Implementation Analysis, CustomerController, bcrypt, jwt, express, ipRateLimitStore, router, AuditLogService (+6 more)

### Community 31 - "NetworkPolicy database-isolation-policy"
Cohesion: 0.11
Nodes (22): NetworkPolicy database-isolation-policy, NetworkPolicy redis-isolation-policy, podSelector, from, ports, app, name, namespace (+14 more)

### Community 32 - "MULTI-TENANT SAAS ARCHITECTURE & IMPLEMENTATION SPECIFICATION (PHASE 1 - REVISED)"
Cohesion: 0.09
Nodes (22): 10. Provisioning, Privacy & Aadhaar Compliance (Fixing B14, B15, LOOP-25), 11.1 Golden Test Suite & Baseline Capture (B17), 11.2 Phased Rollout Schedule (B16), 11. Testing, Rollout & Phased Timeline (Fixing B16, B17), 12. Business Decisions Summary Table (Section C), 1.1 Complete Rule Categories & Constant Mapping Table (Fixing B1), 1.2 Comprehensive Schema SQL Definition (Fixing B2, B3, B4, B7, B8), 1. Complete Schema Changes & Migration Strategy (Fixing B1, B2, B3, B4, B7, B8) (+14 more)

### Community 33 - "GiftEngineService"
Cohesion: 0.17
Nodes (3): runTests(), GiftController, GiftEngineService

### Community 34 - "customer.service.js"
Cohesion: 0.14
Nodes (15): fetchAppSheetPRDoneRows(), parseDmsDate(), wipeAndSync(), seedRahulSharma(), bcrypt, seed(), xlsx, crypto (+7 more)

### Community 36 - "redemption.service.js"
Cohesion: 0.07
Nodes (18): bcryptjs, bcrypt, fs, path, assert, bcrypt, testPhase3Kyc(), testDatabaseTransaction() (+10 more)

### Community 37 - "Bellad & Co. Dealership Loyalty & Rewards Platform"
Cohesion: 0.10
Nodes (20): 1. Executive Summary & Core Philosophy, 1. Multi-Tenant Isolation, 1. Points Earning Engine (`points.service.js` & `masterRuleEngine.service.js`), 2. Points Redemption Workflow (`redemption.service.js`), 2. Role-Based Access Control (RBAC), 2. System Architecture & Tech Stack, 3. Gift Card & Voucher System (`giftCard.service.js` & `giftEngine.service.js`), 4. Deep Dive: Core Business Logic & Workflows (+12 more)

### Community 38 - "services"
Cohesion: 0.09
Nodes (21): databases, databaseName, name, plan, postgresMajorVersion, user, fromDatabase, generateValue (+13 more)

### Community 39 - "StandaloneMasterEditorPortal"
Cohesion: 0.14
Nodes (3): LoyaltyAppBuilder(), StandaloneMasterEditorPortal(), UserManagementScreen()

### Community 40 - "ui/index.js"
Cohesion: 0.15
Nodes (21): RequestKycModal(), Button(), ConfirmationModal(), CopyButton(), CustomerSummaryCard(), DataTable(), StatCard(), StatusBadge() (+13 more)

### Community 42 - "ports"
Cohesion: 0.11
Nodes (18): apiVersion, kind, app, app.kubernetes.io/component, app.kubernetes.io/name, metadata, labels, name (+10 more)

### Community 43 - "ports"
Cohesion: 0.11
Nodes (18): apiVersion, kind, app, app.kubernetes.io/component, app.kubernetes.io/name, metadata, labels, name (+10 more)

### Community 44 - "AddReceiptModal"
Cohesion: 0.11
Nodes (6): CorrectionsQueue(), AddReceiptModal(), Customer360View(), ViewCorrectionModal(), AdvisorInvoiceUploadScreen(), CorrectionsQueueScreen()

### Community 45 - "CorrectionService"
Cohesion: 0.17
Nodes (5): testCorrectionFlow(), CorrectionController, fs, path, CorrectionService

### Community 47 - "DirectorCommandCenter.jsx"
Cohesion: 0.29
Nodes (9): BranchNetworkChart(), DistributionPieChart(), CORE_DEPARTMENT_KEYS, DEPARTMENT_CONFIG, DirectorCommandCenter(), formatInr(), formatPoints(), formatPointsParts() (+1 more)

### Community 49 - "pg"
Cohesion: 0.12
Nodes (10): { Client }, c, { Client }, c, { Client }, { Client }, SKIP, pg (+2 more)

### Community 50 - "RealBooks Integration Explained Simply: Complete Non-Technical Guide"
Cohesion: 0.12
Nodes (16): 1. What is an API and RealBooks in Everyday Words?, 2. What is a "Ledger" and Why Must We Create It First?, 3. What is a "Voucher" and Double-Entry Accounting?, 4. What are `CID` and `SEGID`?, 5. Master Segment ID Lookup Table, 6. How the App Automatically Detects the Segment ID, 7. Step-by-Step Flow When a Cashier Clicks "Push to RealBooks", 8. Safe Sandbox Test Mode vs Live Production Mode (+8 more)

### Community 51 - "PodDisruptionBudget backend-pdb"
Cohesion: 0.15
Nodes (16): PodDisruptionBudget backend-pdb, PodDisruptionBudget frontend-pdb, app, name, namespace, apiVersion, kind, metadata (+8 more)

### Community 52 - "Bellad & Co Loyalty Platform - Enterprise Kubernetes Architecture & Deployment Guide"
Cohesion: 0.13
Nodes (14): 1. High-Level Kubernetes Topology, 1. Horizontal Pod Autoscaling (HPA), 2. Manifest Inventory (`k8s/` Directory), 2. Switching to Managed Cloud Database (AWS RDS / Cloud SQL), 3. Step-by-Step Deployment Instructions, 3. Zero-Downtime Rolling Updates, 4. Scaling & Production Best Practices, 5. Useful Troubleshooting Commands (+6 more)

### Community 53 - "src/index.js"
Cohesion: 0.27
Nodes (7): startAppSheetPullCron(), runGiftExpiryWorker(), startGiftExpiryCron(), fs, path, runMigrations(), server

### Community 54 - "auth.js"
Cohesion: 0.12
Nodes (14): jsonwebtoken@^9.0.2, jsonwebtoken, AuthController, bcrypt, crypto, jwt, invalidateSessionCache(), jwt (+6 more)

### Community 55 - "publicBalance.service.js"
Cohesion: 0.26
Nodes (4): testPhase5PublicBalance(), PublicBalanceController, crypto, PublicBalanceService

### Community 56 - "containers"
Cohesion: 0.15
Nodes (13): command, envFrom, image, imagePullPolicy, lifecycle, name, ports, resources (+5 more)

### Community 57 - "env.js"
Cohesion: 0.23
Nodes (3): crypto, env, crypto

### Community 58 - "labels"
Cohesion: 0.23
Nodes (12): StatefulSet postgres, app, app.kubernetes.io/component, app.kubernetes.io/name, labels, name, namespace, metadata (+4 more)

### Community 59 - "SearchService"
Cohesion: 0.30
Nodes (4): testSearchSpeed(), verify(), SearchController, SearchService

### Community 60 - "AppSheetSyncEngine"
Cohesion: 0.15
Nodes (4): AppSheetController, ImportController, AppSheetSyncEngine, ExcelOrderImportService

### Community 61 - "appsheet.routes.js"
Cohesion: 0.29
Nodes (5): appsheetAuth(), crypto, appsheetRateLimiter(), express, router

### Community 62 - "containers"
Cohesion: 0.20
Nodes (10): env, image, imagePullPolicy, livenessProbe, name, ports, readinessProbe, resources (+2 more)

### Community 63 - "initContainers"
Cohesion: 0.20
Nodes (10): command, image, name, initContainers, template, volumes, metadata, spec (+2 more)

### Community 64 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, build, db:backup, dev, migrate, migrate:dry-run, seed, start (+2 more)

### Community 65 - "create-before-gst-backup.js"
Cohesion: 0.20
Nodes (6): path, { spawnSync }, testSuites, { execSync }, fs, path

### Community 66 - "baseline-migrations.js"
Cohesion: 0.40
Nodes (4): baselineMigrations(), fs, path, { Pool }

### Community 67 - "RedemptionEligibilityService"
Cohesion: 0.31
Nodes (3): runRedemptionStatusCron(), startRedemptionStatusCron(), RedemptionEligibilityService

### Community 68 - "import.routes.js"
Cohesion: 0.11
Nodes (14): multer@^2.3.0, multer, express, fs, multer, path, router, storage (+6 more)

### Community 70 - "labels"
Cohesion: 0.22
Nodes (8): apiVersion, kind, app.kubernetes.io/name, app.kubernetes.io/part-of, environment, metadata, labels, name

### Community 71 - "PersistentVolumeClaim postgres-pvc"
Cohesion: 0.40
Nodes (5): spec, storage, requests, accessModes, resources

### Community 72 - "Service postgres-service"
Cohesion: 0.33
Nodes (6): name, port, targetPort, spec, ports, type

### Community 73 - "spec"
Cohesion: 0.22
Nodes (8): apiVersion, kind, app, matchLabels, spec, replicas, revisionHistoryLimit, selector

### Community 74 - "kustomization.yaml"
Cohesion: 0.22
Nodes (8): apiVersion, commonLabels, app.kubernetes.io/managed-by, app.kubernetes.io/name, app.kubernetes.io/part-of, kind, namespace, resources

### Community 75 - "CashierDashboard.jsx"
Cohesion: 0.13
Nodes (5): CATEGORIES, formatInr(), GST_SLABS, LogBadge(), MessageLogModal()

### Community 76 - "TenantController"
Cohesion: 0.23
Nodes (4): TenantController, express, router, TenantService

### Community 77 - "PersistentVolumeClaim postgres-pvc"
Cohesion: 0.29
Nodes (6): PersistentVolumeClaim postgres-pvc, Service postgres-service, apiVersion, kind, apiVersion, kind

### Community 78 - "Skeleton.jsx"
Cohesion: 0.47
Nodes (8): ShimmerBar(), Skeleton(), SkeletonCard(), SkeletonCustomerProfile(), SkeletonKycQueue(), SkeletonLine(), SkeletonStatCard(), SkeletonTable()

### Community 81 - "ErrorBoundary"
Cohesion: 0.18
Nodes (3): ErrorBoundary, ToastContext, ToastProvider()

### Community 82 - "Project Context: Multi-Tenant Loyalty App Builder Platform (SaaS)"
Cohesion: 0.29
Nodes (6): 1. Product Vision, 2. The Golden Rules (Strict Architectural Principles), 3. Technology Stack & Architecture, 4. 14 Implementation Modules in Sequential Order, 5. Working Rules, Project Context: Multi-Tenant Loyalty App Builder Platform (SaaS)

### Community 83 - "spec"
Cohesion: 0.29
Nodes (7): app, app, matchLabels, replicas, selector, serviceName, spec

### Community 84 - "labels"
Cohesion: 0.29
Nodes (7): app, app.kubernetes.io/component, app.kubernetes.io/name, metadata, labels, name, namespace

### Community 87 - "engines"
Cohesion: 0.67
Nodes (3): engines, node, npm

### Community 88 - "OPERATIONS RUNBOOK: WHITE-LABEL LOYALTY PLATFORM & STUDIO"
Cohesion: 0.11
Nodes (18): 1. Production Architecture Overview, 2.1 Pre-Flight Verification, 2.2 Applying Database Migrations, 2.3 Starting Services, 2. Zero-Downtime Deployment Procedure, 3.1 Publishing Rules Live (< 1 Second), 3.2 One-Click Rollback Flow, 3. Real-Time Publish & Instant Rollback Runbook (+10 more)

### Community 89 - "template"
Cohesion: 0.33
Nodes (6): template, volumes, metadata, spec, name, persistentVolumeClaim

### Community 90 - "livenessProbe"
Cohesion: 0.33
Nodes (6): livenessProbe, failureThreshold, httpGet, initialDelaySeconds, periodSeconds, timeoutSeconds

### Community 91 - "readinessProbe"
Cohesion: 0.33
Nodes (6): readinessProbe, failureThreshold, httpGet, initialDelaySeconds, periodSeconds, timeoutSeconds

### Community 92 - "PlatformLedgerService"
Cohesion: 0.36
Nodes (3): PlatformLedgerService, assert, runLedgerTests()

### Community 93 - "app.js"
Cohesion: 0.07
Nodes (26): assert, jwt, allowedOrigins, app, clientDistPath, cors, corsOptions, defaultOrigins (+18 more)

### Community 94 - "Loyalty App — Audit Brief for Claude Code"
Cohesion: 0.33
Nodes (5): Known confirmed bug (reproduce first), Loyalty App — Audit Brief for Claude Code, Output format, Requirements checklist to verify, Your task

### Community 97 - "RaiseCorrectionModal.jsx"
Cohesion: 0.48
Nodes (4): RaiseCorrectionModal(), EligibilityBanner(), RedemptionModal(), Input()

### Community 98 - "integration.routes.js"
Cohesion: 0.47
Nodes (4): authenticateApiKey(), requireScope(), express, router

### Community 99 - "fix-login.js"
Cohesion: 0.40
Nodes (4): bcrypt, c, { Client }, demo

### Community 100 - "strategy"
Cohesion: 0.40
Nodes (5): maxSurge, maxUnavailable, strategy, rollingUpdate, type

### Community 102 - "apply-bellad-branches.js"
Cohesion: 0.50
Nodes (4): BELLAD_BRANCHES, { Pool }, run(), updateDbBranches()

### Community 104 - "reset-render.js"
Cohesion: 0.33
Nodes (4): c, { Client }, files, fs

### Community 105 - "vercel.json"
Cohesion: 0.40
Nodes (4): buildCommand, framework, outputDirectory, rewrites

### Community 106 - "CashierDashboard"
Cohesion: 0.20
Nodes (3): AddCustomerModal(), BulkImportModal(), CashierDashboard()

### Community 107 - "startupProbe"
Cohesion: 0.50
Nodes (4): startupProbe, failureThreshold, httpGet, periodSeconds

### Community 108 - "appsheet.js"
Cohesion: 0.83
Nodes (3): extractCustomerPrDetails(), fetchAppSheetPRDoneRows(), main()

### Community 109 - "ref_path"
Cohesion: 0.18
Nodes (5): fs, path, fs, path, path

### Community 111 - "search.routes.js"
Cohesion: 0.40
Nodes (4): searchRateLimiter(), express, router, searchSchema

### Community 112 - ".getCustomerById"
Cohesion: 0.18
Nodes (3): testGetCustomer(), AppSheetSearchService, TierService

### Community 113 - "PublicOffersScreen.jsx"
Cohesion: 0.19
Nodes (11): ALL_DEALERSHIP_BRANCHES, ALL_DEALERSHIP_BRANDS, BRAND_ICONS, PublicOffersScreen(), BELLAD_CITY_HUBS, calculateHaversineDistanceKm(), getCachedUserCity(), isLocationPromptDismissed() (+3 more)

### Community 116 - "fetch-sheet.js"
Cohesion: 0.20
Nodes (8): fetchUrl(), fs, https, run(), https, options, origin, req

### Community 122 - "ReferralService"
Cohesion: 0.07
Nodes (6): testPhase4ReferralSlabs(), runTest(), testReferralWhatsAppFlow(), CustomerPortalController, ReferralController, ReferralService

### Community 134 - "ref_fs"
Cohesion: 0.18
Nodes (5): fs, path, fs, path, fs

### Community 136 - "RulesStudio"
Cohesion: 0.17
Nodes (3): ModelRedemptionCapStudio(), RulesStudio(), MasterRuleEditorScreen()

### Community 137 - "kyc.routes.js"
Cohesion: 0.18
Nodes (9): kycRateLimiter(), fs, multer, path, storage, uploadDir, uploadKycProof, express (+1 more)

### Community 138 - "App"
Cohesion: 0.08
Nodes (10): App(), EnrollmentScreen(), CustomerPortalScreen(), GiftCardsScreen(), PublicBalancePassScreen(), PublicGiftClaimScreen(), PublicReferralLeadScreen(), ReportsScreen() (+2 more)

### Community 139 - "whatsapp.provider.js"
Cohesion: 0.28
Nodes (3): 🛠️ Tech Stack & Key Rules, BaseWhatsAppProvider, MockWhatsAppProvider

### Community 143 - "test-api.js"
Cohesion: 0.28
Nodes (6): http, makeRequest(), runTests(), http, makeRequest(), runSessionTest()

### Community 144 - "reltigrow.provider.js"
Cohesion: 0.32
Nodes (4): http, https, normalizeToE164India(), ReltigrowWhatsAppProvider

### Community 145 - "uploadCorrectionProof.js"
Cohesion: 0.29
Nodes (5): fs, multer, path, storage, uploadDir

### Community 146 - "test-integration-endpoints.js"
Cohesion: 0.53
Nodes (5): http, run(), startServer(), stopServer(), testEndpoint()

### Community 147 - "offer.routes.js"
Cohesion: 0.40
Nodes (3): express, router, STAFF_ROLES

### Community 150 - "probe_realbooks_api.js"
Cohesion: 0.67
Nodes (3): https, run(), testEndpoint()

## Knowledge Gaps
- **43 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Automobile Dealership Group Loyalty Program - Backend & POS Counter` connect `Automobile Dealership Loyalty Program — Design System` to `whatsapp.provider.js`?**
  _High betweenness centrality (0.231) - this node is a cross-community bridge._
- **Should `ApiService` be split into smaller, more focused modules?**
  _Cohesion score 0.052160493827160495 - nodes in this community are weakly interconnected._
- **Why does `🛠️ Tech Stack & Key Rules` connect `whatsapp.provider.js` to `Automobile Dealership Loyalty Program — Design System`?**
  _High betweenness centrality (0.230) - this node is a cross-community bridge._
- **Should `db.js` be split into smaller, more focused modules?**
  _Cohesion score 0.035854341736694675 - nodes in this community are weakly interconnected._
- **Why does `Automobile Dealership Loyalty Program — Design System` connect `Automobile Dealership Loyalty Program — Design System` to `ui/index.js`?**
  _High betweenness centrality (0.223) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.1282051282051282 - nodes in this community are weakly interconnected._
- **Should `invoiceV2.controller.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09615384615384616 - nodes in this community are weakly interconnected._