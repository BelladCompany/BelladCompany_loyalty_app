# PDF Invoice Parts Capture & RealBooks Ledger Push Engine
## Comprehensive Architecture, Database Specification & JSON Integration Blueprint

> **System**: Bellad CRM Loyalty & Dealership Management Platform  
> **Topic**: End-to-End Technical Specification for Capturing All Spare Parts & Invoice Data from PDFs, Storing in Database, and Pushing to RealBooks Ledgers without Error  
> **Status**: Ready for Review & Sign-Off (Pre-Implementation Architecture)  
> **Author**: Antigravity AI Engineering Team  
> **Version**: 1.0.0  

---

## 1. Executive Summary & Objective

In dealership service centers across Karnataka (Tata Motors, Hyundai, Hero MotoCorp, MG Motors, Swaraj, and Ather Energy), customer service invoices contain **dozens of itemized spare parts, lubricants, consumables, and labour line items**.

### The Core Problem:
1. Currently, customer loyalty points are credited on the before-tax bill, but **individual spare parts and labour line items** extracted from invoice PDFs need to be stored reliably in the database without data loss, formatting failures, or rounding discrepancies.
2. In **RealBooks ERP**, accounting entries must not merely record a generic lumped bill amount. They must credit the exact **revenue and inventory ledgers** (e.g. *Sale of Spares*, *Lubricants & Oils*, *Labour Charges / Workshop Service Income*, *Output CGST/SGST*) and properly debit the *Customer Ledger* (under *Sundry Debtors*), *Cash/Bank*, and *Loyalty Discount Allowed*.
3. Any mismatch in debits and credits, missing customer ledger ID, or incorrect segment routing (`cid` and `segid`) causes RealBooks to return an error (such as `"One Transaction must have minimum two Ledgers"` or `"Ledger does not exist"`).

### Objective:
Build an error-free, two-stage data pipeline:
* **Stage A (PDF Extraction & Database Persistence)**: Parse every single spare part (code, description, HSN/SAC, quantity, unit rate, GST %, taxable value, total amount) from multi-brand invoice PDFs and store them in PostgreSQL (`invoice_records`, `invoice_line_items`, and `spare_parts_catalog`).
* **Stage B (RealBooks Ledger & Voucher Dispatch)**: Translate the invoice header and itemized parts into RealBooks's official JSON format, dynamically resolve the correct `cid` and `segid` by vehicle model/brand/branch, sync the customer ledger, and post a balanced double-entry voucher without any errors.

---

## 2. End-to-End System Architecture

```mermaid
flowchart TD
    subgraph Ingestion ["1. Document Ingestion & Parsing"]
        A["Service Advisor / Cashier uploads PDF Invoice"] --> B["PDF Parser & Text Extractor (pdf-parse)"]
        B --> C["Brand Pattern Matcher: Hero / Hyundai / Tata / MG / Swaraj"]
        C --> D["Line Item & Financial Normalizer (Paise Conversion)"]
    end

    subgraph Database ["2. Database Storage & Cataloging"]
        D --> E[("invoice_records: Header Totals & Context")]
        D --> F[("invoice_line_items: Itemized Parts & Labour")]
        D --> G[("spare_parts_catalog: Price Tracking & MRP Master")]
    end

    subgraph SegmentEngine ["3. RealBooks Routing & Segment Resolver"]
        E --> H["Segment Resolver Engine"]
        H --> I["Resolve CID & SEGID: e.g. Hyundai Hubli WS (6482) vs Hero SR (6475)"]
    end

    subgraph AccountingSync ["4. RealBooks ERP Sync Pipeline"]
        I --> J{"Customer Ledger Exists in RealBooks?"}
        J -->|No / Update| K["POST /AMSSERVICE/api/ledger/update/ledgerdetails/{cid}/{segid}"]
        J -->|Yes| L["Fetch RealBooks LID"]
        K --> L
        L --> M["Construct Double-Entry Voucher JSON with Itemized Parts Ledgers"]
        M --> N["POST /AMSSERVICE/api/accv/v2/vcreate/{cid}/{segid}"]
        N --> O{RealBooks HTTP Status 200?}
        O -->|Success| P["Record Voucher ID in realbooks_sync_log (Status: synced)"]
        O -->|Failure| Q["Exponential Backoff Retry Worker (Status: failed)"]
    end
```

---

## 3. Stage A: PDF Data Capture & Database Storage

### 3.1 Data Fields Extracted from Invoice PDFs

The parser captures every single data point from the invoice across 3 distinct levels:

```mermaid
classDiagram
    class InvoiceHeader {
        +string invoice_number
        +datetime invoice_date
        +string job_card_number
        +string repair_order_number
        +string brand_name
        +string customer_id
        +string customer_name
        +string customer_phone
        +string registration_number
        +string vin_chassis
        +string model
        +int odometer_kms
        +bigint parts_taxable_paise
        +bigint labour_taxable_paise
        +bigint cgst_paise
        +bigint sgst_paise
        +bigint discount_paise
        +bigint net_amount_paise
    }

    class LineItem {
        +string item_type (part | labour | oil | consumable)
        +string item_code (Part / Op Code)
        +string item_description
        +string hsn_sac_code
        +decimal quantity
        +string uom (PC | LTR | SET)
        +bigint unit_rate_paise
        +bigint taxable_value_paise
        +decimal cgst_rate_percent
        +bigint cgst_amount_paise
        +decimal sgst_rate_percent
        +bigint sgst_amount_paise
        +bigint total_amount_paise
    }

    class SparePartsMaster {
        +string part_number
        +string part_name
        +string hsn_code
        +bigint latest_unit_rate_paise
        +bigint latest_mrp_paise
        +decimal tax_rate_percent
        +string[] compatible_models
        +jsonb price_history
    }

    InvoiceHeader "1" *-- "many" LineItem : contains
    LineItem ..> SparePartsMaster : updates price history
```

### 3.2 Preventing Floating-Point Rounding Errors (`Paise` Integer Math)
To prevent currency rounding bugs (e.g. `₹183.75000000000003`):
* All financial monetary amounts in the database are stored as **64-bit BigInt in `paise`** ($1\text{ Rupee} = 100\text{ paise}$).
* For example, a part costing ₹508.47 is stored as `50847`.
* Taxes and totals are summed in integers and formatted to 2 decimal places only at the presentation layer.

### 3.3 Database Schema Implementation

```sql
-- 1. Invoice Records (Header)
CREATE TABLE IF NOT EXISTS invoice_records (
  id                      SERIAL PRIMARY KEY,
  tenant_id               VARCHAR(64) NOT NULL DEFAULT 'bellad_and_company',
  invoice_number          VARCHAR(64) NOT NULL,
  invoice_date            TIMESTAMPTZ,
  job_card_number         VARCHAR(64),
  repair_order_number     VARCHAR(64),
  brand_name              VARCHAR(64) NOT NULL,
  branch_id               INTEGER,
  branch_name             VARCHAR(255),
  customer_id             VARCHAR(32),
  customer_name           VARCHAR(255),
  customer_phone          VARCHAR(32),
  vehicle_id              INTEGER,
  registration_number     VARCHAR(32),
  vin                     VARCHAR(64),
  model                   VARCHAR(128),
  odometer_kms            INTEGER,
  parts_taxable_paise     BIGINT DEFAULT 0,
  parts_total_paise       BIGINT DEFAULT 0,
  labour_taxable_paise    BIGINT DEFAULT 0,
  labour_total_paise      BIGINT DEFAULT 0,
  cgst_paise              BIGINT DEFAULT 0,
  sgst_paise              BIGINT DEFAULT 0,
  discount_paise          BIGINT DEFAULT 0,
  round_off_paise         BIGINT DEFAULT 0,
  net_amount_paise        BIGINT NOT NULL DEFAULT 0,
  raw_pdf_name            VARCHAR(255),
  raw_extracted_json      JSONB,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_invoice_records_tenant_num UNIQUE (tenant_id, invoice_number)
);

-- 2. Invoice Line Items (Parts & Labour Breakdown)
CREATE TABLE IF NOT EXISTS invoice_line_items (
  id                      SERIAL PRIMARY KEY,
  tenant_id               VARCHAR(64) NOT NULL DEFAULT 'bellad_and_company',
  invoice_id              INTEGER NOT NULL REFERENCES invoice_records(id) ON DELETE CASCADE,
  invoice_number          VARCHAR(64) NOT NULL,
  customer_id             VARCHAR(32),
  customer_name           VARCHAR(255),
  customer_phone          VARCHAR(32),
  vehicle_id              INTEGER,
  item_type               VARCHAR(32) NOT NULL, -- 'part', 'labour', 'oil', 'consumable'
  item_code               VARCHAR(64),          -- Part / Op Code e.g. 'SPDMCYL02SS', '97133H6100'
  item_description        TEXT NOT NULL,        -- 'HERO 4T PLUS 10W30', 'FILTER ASSY-AIR'
  hsn_sac_code            VARCHAR(32),          -- '27101972', '87089900', '998729'
  billing_type            VARCHAR(32) DEFAULT 'Paid',
  quantity                NUMERIC(10, 4) NOT NULL DEFAULT 1,
  uom                     VARCHAR(16) DEFAULT 'PC',
  unit_rate_paise         BIGINT NOT NULL DEFAULT 0,
  total_value_paise       BIGINT NOT NULL DEFAULT 0,
  discount_paise          BIGINT NOT NULL DEFAULT 0,
  taxable_value_paise     BIGINT NOT NULL DEFAULT 0,
  cgst_rate_percent       NUMERIC(5, 2) DEFAULT 0,
  cgst_amount_paise       BIGINT DEFAULT 0,
  sgst_rate_percent       NUMERIC(5, 2) DEFAULT 0,
  sgst_amount_paise       BIGINT DEFAULT 0,
  total_amount_paise      BIGINT NOT NULL DEFAULT 0,
  brand_name              VARCHAR(64),
  vehicle_model           VARCHAR(128),
  registration_number     VARCHAR(32),
  vin                     VARCHAR(64),
  invoice_date            TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Spare Parts Master Catalog (Historical Price Register)
CREATE TABLE IF NOT EXISTS spare_parts_catalog (
  id                      SERIAL PRIMARY KEY,
  tenant_id               VARCHAR(64) NOT NULL DEFAULT 'bellad_and_company',
  brand_name              VARCHAR(64) NOT NULL,
  part_number             VARCHAR(64) NOT NULL,
  part_name               TEXT NOT NULL,
  hsn_code                VARCHAR(32),
  category                VARCHAR(32) DEFAULT 'spares',
  latest_unit_rate_paise  BIGINT NOT NULL DEFAULT 0,
  latest_mrp_paise        BIGINT NOT NULL DEFAULT 0,
  tax_rate_percent        NUMERIC(5, 2) DEFAULT 18.00,
  compatible_models       TEXT[] DEFAULT '{}',
  last_seen_date          TIMESTAMPTZ DEFAULT NOW(),
  last_seen_invoice_no    VARCHAR(64),
  price_history           JSONB DEFAULT '[]',
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_spare_parts_brand_part UNIQUE (tenant_id, brand_name, part_number)
);
```

---

## 4. Stage B: RealBooks Accounting Ledger & Voucher Synchronization

### 4.1 RealBooks API Standards & Authentication
All requests to the RealBooks API follow these strict rules:
* **Base URL**: `https://api.realbooks.in`
* **Mandatory HTTP Headers**:
  ```http
  Content-Type: application/json
  accountName: bellad group
  ```
* **Payload Credentials**:
  Each request body must contain `accessKey`, `secretKey`, and `emailid` (`accounts@bellad.in`).

### 4.2 Dynamic Segment Routing (`CID` and `SEGID`)
RealBooks requires every transaction to be assigned to a specific **Segment ID (`segid`)** under the Company ID (`cid = 6460`). Money cannot cross between Hero MotoCorp and Hyundai, or between Workshop (`WS`) and Showroom (`SR`):

| Brand | City | Nature / Department | SEGID | SNAME | RealBooks Segment Name |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hero MotoCorp** | Hubli | Workshop / Service (`WS`) | **`6476`** | `HHWS_D` | Hero Hubli WS_Demo |
| **Hero MotoCorp** | Hubli | Showroom / Sales (`SR`) | **`6475`** | `HHSR_D` | Hero Hubli SR_Demo |
| **Hero MotoCorp** | Dharwad | Workshop / Service (`WS`) | **`6474`** | `HDWS_D` | Hero Dharwad WS_Demo |
| **Hero MotoCorp** | Dharwad | Showroom / Sales (`SR`) | **`6473`** | `HDSR_D` | Hero Dharwad SR_Demo |
| **Hyundai** | Hubli | Workshop / Service (`WS`) | **`6482`** | `HYWS_D` | Hyundai Hubli WS_Demo |
| **Hyundai** | Hubli | Showroom / Sales (`SR`) | **`6481`** | `HYSR_D` | Hyundai Hubli SR_Demo |
| **Hyundai** | Dharwad | Workshop / Service (`WS`) | **`6488`** | `DRWS_D` | Hyundai Dharwad WS_Demo |
| **Hyundai** | Gadag | Workshop / Service (`WS`) | **`6486`** | `HGWS_D` | Hyundai Gadag WS_Demo |
| **Hyundai** | Haveri | Workshop / Service (`WS`) | **`6484`** | `HVWS_D` | Hyundai Haveri WS_Demo |
| **Swaraj Tractors**| Hubli | Workshop / Service (`WS`) | **`6491`** | `SHWS_D` | Swaraj Hubli WS_Demo |
| **Swaraj Tractors**| Hubli | Showroom / Sales (`SR`) | **`6490`** | `SHSR_D` | Swaraj Hubli SR_Demo |
| **Tata Motors** | Bangalore Sarjapur | Workshop / Service (`WS`) | Dynamic | `TMBLR_WS`| Tata Motors Sarjapur WS |

The **Segment Resolver Engine** automatically matches the vehicle model (e.g. `Creta` $\rightarrow$ Hyundai Hubli WS `6482`, `Passion+` $\rightarrow$ Hero Hubli WS `6476`, `744 Tractor` $\rightarrow$ Swaraj Hubli WS `6491`).

---

## 5. Official RealBooks JSON Formats & Payload Schemas

### 5.1 JSON Payload 1: Customer Ledger Creation / Sync
> **Endpoint**: `POST /AMSSERVICE/api/ledger/update/ledgerdetails/{cid}/{segid}`  
> **Purpose**: Ensures the customer exists under **Sundry Debtors** before any invoice or payment is posted.

```json
{
  "accessKey": "BLGQ30912BX512LDJLLSKDF7921543P",
  "secretKey": "BLGQ30912BX512LDJLLSKDF7921543P",
  "emailid": "accounts@bellad.in",
  "ledger": {
    "id": 0,
    "ledgerName": "Rajesh Kumar Sharma (BAC-100069)",
    "printName": "Rajesh Kumar Sharma",
    "chqFavName": "Rajesh Kumar Sharma",
    "ledgerCode": "BAC-100069",
    "crLimit": 0.0,
    "crPeriod": 0,
    "ledgerGroupName": "Sundry Debtors",
    "ledgerCategory": "party",
    "groupNature": "Asset",
    "partyDet": {
      "contactPerson": "Rajesh Kumar Sharma",
      "address": "Bannigida Stop, Gokul Road",
      "phone": "9876561584",
      "email": "rajesh.sharma@example.com",
      "pan": "ABCDE1234F",
      "gstin": "29ABCDE1234F1Z5",
      "city": "Hubli",
      "stateName": "Karnataka",
      "country": "India"
    }
  }
}
```

#### RealBooks Response:
```json
{
  "status": "success",
  "id": 3084710,
  "msg": "Ledger created successfully"
}
```
*(If the ledger already exists, RealBooks returns `"Ledger already exists"`, and our client gracefully recovers the existing ID `3084710`)*.

---

### 5.2 JSON Payload 2: Invoice Voucher with Itemized Spare Parts & Labour Ledgers
> **Endpoint**: `POST /AMSSERVICE/api/accv/v2/vcreate/{cid}/{segid}`  
> **Purpose**: Creates the balanced double-entry accounting voucher breaking down parts, labour, GST, cash, and loyalty discount.

#### Accounting Rule:
$$\sum \text{Debits (Customer / Cash / Loyalty Discount)} \equiv \sum \text{Credits (Spare Parts Revenue + Labour Revenue + CGST + SGST)}$$

```json
{
  "secretKey": "BLGQ30912BX512LDJLLSKDF7921543P",
  "accessKey": "BLGQ30912BX512LDJLLSKDF7921543P",
  "emailid": "accounts@bellad.in",
  "json_obj": {
    "id": 0,
    "transactionDate": "30-11-2026",
    "transactionNumber": "INV-HERO-2026-9921",
    "transactionType": "Journal",
    "transactionDescription": "Workshop Service Invoice #INV-HERO-2026-9921 | Vehicle: KA25EC1021 (PASSION+) | Job Card: JC-8821 | Customer: Rajesh Kumar Sharma",
    "workOrderNumber": "JC-8821",
    "ledgerDetails": [
      {
        "ledger": {
          "id": 3084710,
          "ledgerName": "Rajesh Kumar Sharma (BAC-100069)",
          "ledgerGroupName": "Sundry Debtors"
        },
        "amountType": "dr",
        "amount": 4720.00,
        "ledgerType": "party",
        "date": "30-11-2026",
        "narration": "Total invoice payable by customer"
      },
      {
        "ledger": {
          "id": 0,
          "ledgerName": "Sale of Spare Parts - 18%",
          "ledgerGroupName": "Sales Accounts",
          "ledgerCode": "SALES-PARTS-18"
        },
        "amountType": "cr",
        "amount": 3000.00,
        "ledgerType": "general",
        "date": "30-11-2026",
        "narration": "Taxable parts revenue (Hero 4T Plus Oil, Filter Assy, Spark Plug)"
      },
      {
        "ledger": {
          "id": 0,
          "ledgerName": "Labour Charges / Workshop Service Income - 18%",
          "ledgerGroupName": "Direct Incomes",
          "ledgerCode": "INCOME-LABOUR-18"
        },
        "amountType": "cr",
        "amount": 1000.00,
        "ledgerType": "general",
        "date": "30-11-2026",
        "narration": "Routine maintenance & brake overhaul labour"
      },
      {
        "ledger": {
          "id": 0,
          "ledgerName": "Output CGST @ 9%",
          "ledgerGroupName": "Duties & Taxes",
          "ledgerCode": "GST-OUT-CGST-9"
        },
        "amountType": "cr",
        "amount": 360.00,
        "ledgerType": "general",
        "date": "30-11-2026",
        "narration": "Central GST 9% on ₹4,000 taxable spend"
      },
      {
        "ledger": {
          "id": 0,
          "ledgerName": "Output SGST @ 9%",
          "ledgerGroupName": "Duties & Taxes",
          "ledgerCode": "GST-OUT-SGST-9"
        },
        "amountType": "cr",
        "amount": 360.00,
        "ledgerType": "general",
        "date": "30-11-2026",
        "narration": "State GST 9% on ₹4,000 taxable spend"
      }
    ]
  }
}
```

$$\text{Debit Total } = \mathbf{₹4,720.00} \quad\Longleftrightarrow\quad \text{Credit Total } = 3000 + 1000 + 360 + 360 = \mathbf{₹4,720.00}$$

---

### 5.3 JSON Payload 3: Settlement / Receipt Voucher with Loyalty Points Redemption
When the cashier collects payment and applies **Loyalty Points Redemption Discount**:

```json
{
  "secretKey": "BLGQ30912BX512LDJLLSKDF7921543P",
  "accessKey": "BLGQ30912BX512LDJLLSKDF7921543P",
  "emailid": "accounts@bellad.in",
  "json_obj": {
    "id": 0,
    "transactionDate": "30-11-2026",
    "transactionNumber": "RDM-BAC-100069-20261130-9921",
    "transactionType": "Receipt",
    "transactionDescription": "Settlement for Invoice #INV-HERO-2026-9921 - Net Bill: ₹4,720, Loyalty Discount: ₹1,000 (4,000 PTS), Cash Received: ₹3,720",
    "workOrderNumber": "JC-8821",
    "ledgerDetails": [
      {
        "ledger": {
          "id": 0,
          "ledgerName": "Cash Account",
          "ledgerGroupName": "Cash-in-hand",
          "ledgerCode": "CASH-001"
        },
        "amountType": "dr",
        "amount": 3720.00,
        "ledgerType": "general",
        "date": "30-11-2026",
        "narration": "Cash payment collected at counter POS"
      },
      {
        "ledger": {
          "id": 0,
          "ledgerName": "Loyalty Points Discount Allowed",
          "ledgerGroupName": "Indirect Expenses",
          "ledgerCode": "DISC-LOYALTY"
        },
        "amountType": "dr",
        "amount": 1000.00,
        "ledgerType": "general",
        "date": "30-11-2026",
        "narration": "Loyalty discount (4,000 PTS redeemed at 4 PTS = ₹1)"
      },
      {
        "ledger": {
          "id": 3084710,
          "ledgerName": "Rajesh Kumar Sharma (BAC-100069)",
          "ledgerGroupName": "Sundry Debtors"
        },
        "amountType": "cr",
        "amount": 4720.00,
        "ledgerType": "party",
        "date": "30-11-2026",
        "narration": "Clearing invoice receivable balance"
      }
    ]
  }
}
```

$$\text{Debit Total (₹3,720 + ₹1,000 = ₹4,720)} \equiv \text{Credit Total (₹4,720)}$$

---

## 6. Error Handling & Edge Case Solutions

| Potential Error | Root Cause | Implemented Safeguard |
| :--- | :--- | :--- |
| **`One Transaction must have minimum two Ledgers`** | Passing only 1 ledger or unbalanced entry | Every voucher payload strictly validates that `ledgerDetails.length >= 2` and $\sum \text{Debit} \equiv \sum \text{Credit}$ before dispatching over HTTP. |
| **`Ledger already exist`** | RealBooks rejects duplicate ledger creation | When RealBooks returns `"already exist"`, the client extracts the existing `id` / `lid` and proceeds without throwing an exception. |
| **Invalid GSTIN / PAN format** | RealBooks rejects `"NA"`, `"N/A"` or lowercase | Regex validation `/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/`. Non-compliant or blank values are stripped to empty string `""` so RealBooks treats it as unregistered consumer. |
| **Network Timeout (Cloud lag)** | RealBooks cloud takes $>15\text{s}$ during peak hours | 35-second `AbortController` timeout + background retry worker with exponential backoff ($60\text{s}, 120\text{s}, 240\text{s}, 480\text{s}$). |
| **Safe Testing vs Live Accounting** | Fear of corrupting live tally during development | Supported by `REALBOOKS_MODE=test` (sandbox simulation with mock vouchers `RB-TEST-*`) and `REALBOOKS_MODE=live` (real HTTPS production push). |

---

## 7. Implementation Roadmap & Next Steps

Once this architecture and payload structure are approved, implementation will proceed through the following steps:

1. **Step 1: Database Migration**:
   - Ensure `invoice_records`, `invoice_line_items`, and `spare_parts_catalog` have all indexes and constraints active.
2. **Step 2: Service Layer Enhancement**:
   - Add `pushItemizedInvoiceVoucher` to `src/services/realbooks/realbooks.client.js` and `realbooks.service.js`.
   - Wire dynamic line item mapping from `invoice_line_items` into the RealBooks voucher payload.
3. **Step 3: Verification & Integration Testing**:
   - Run end-to-end test with multi-brand invoices (Hero, Hyundai, Tata, MG) in sandbox test mode (`REALBOOKS_MODE=test`).
   - Verify that all parts, labour, and taxes balance to the exact rupee.
4. **Step 4: UI Trigger**:
   - Add itemized sync status indicator to Cashier's Add Receipt Modal and Advisor Queue.
