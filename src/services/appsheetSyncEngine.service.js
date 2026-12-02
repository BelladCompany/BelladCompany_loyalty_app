require('dotenv').config();
const { pool } = require('../config/db');
const { hashIdentifier, encrypt, lastDigits } = require('../utils/crypto.util');
const VehiclePointsEngine = require('./vehiclePointsEngine.service');
const VehicleGstService = require('./vehicleGst.service');

const APPSHEET_APP_ID = process.env.APPSHEET_APP_ID || '85112c57-b39f-4afc-b060-e02d6f0c62de';
const APPSHEET_ACCESS_KEY = process.env.APPSHEET_ACCESS_KEY || 'V2-bBqbC-E7Azn-N1ZiX-0rP1U-VWziM-7N84O-F9LCE-1eYrY';
const TABLE_NAME = process.env.APPSHEET_TABLE_NAME || 'VIN order form';
const DEFAULT_TENANT_ID = process.env.DEFAULT_TENANT_ID || 'bellad_and_company';
const CUTOFF_DATE = '2026-04-01';

class AppSheetSyncEngine {
  /**
   * Parse various date strings and Excel serial numbers into standard YYYY-MM-DD format
   * Supports Excel serial (e.g. 45508), DD-MM-YYYY, DD/MM/YYYY, MM/DD/YYYY, ISO, and standard Date strings
   */
  static parseDmsDate(str) {
    if (str === null || str === undefined || str === '') return null;

    // 1. Excel serial date (e.g. 45508 or "45508.00011574074")
    const num = Number(str);
    if (!isNaN(num) && num >= 30000 && num <= 65000) {
      const excelEpoch = new Date(Date.UTC(1899, 11, 30));
      const ms = Math.round(num * 86400 * 1000);
      const d = new Date(excelEpoch.getTime() + ms);
      return isNaN(d.getTime()) ? null : d.toISOString().split('T')[0];
    }

    const trimmed = String(str).trim();
    if (!trimmed) return null;

    // 2. YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
    if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(trimmed)) {
      const parts = trimmed.split(/[-/.]/);
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const d = parseInt(parts[2], 10);
      const dObj = new Date(Date.UTC(y, m - 1, d));
      return isNaN(dObj.getTime()) ? null : dObj.toISOString().split('T')[0];
    }

    // 3. DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY or MM/DD/YYYY
    if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}/.test(trimmed)) {
      const parts = trimmed.split(/[-/.]/);
      const p1 = parseInt(parts[0], 10);
      const p2 = parseInt(parts[1], 10);
      const y = parseInt(parts[2], 10);

      let day = p1;
      let month = p2;
      // In India, standard format is DD-MM-YYYY
      // Only if p2 > 12 and p1 <= 12 is it US format MM/DD/YYYY
      if (p2 > 12 && p1 <= 12) {
        day = p2;
        month = p1;
      }
      const dObj = new Date(Date.UTC(y, month - 1, day));
      return isNaN(dObj.getTime()) ? null : dObj.toISOString().split('T')[0];
    }

    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d.toISOString().split('T')[0];
  }

  /**
   * Determines if an AppSheet row is strictly "PR Done"
   */
  static isPrDone(row) {
    if (!row || typeof row !== 'object') return false;

    const billingStatus = String(row['Billing Status'] || '').trim().toLowerCase();
    const status = String(row['Status'] || '').trim().toLowerCase();
    const orderStatus = String(row['Order Form Status'] || '').trim().toLowerCase();
    const prStatus = String(row['PR Status'] || row['pr_status'] || '').trim().toLowerCase();

    // Positive indicators
    const isPr =
      billingStatus === 'pr done' ||
      billingStatus.includes('pr done') ||
      billingStatus.includes('ok for pr payment') ||
      billingStatus.includes('accounts updated for pr') ||
      billingStatus.includes('billed') ||
      billingStatus.includes('delivered') ||
      status.includes('pr done') ||
      status.includes('billed') ||
      status.includes('delivered') ||
      orderStatus.includes('pr done') ||
      orderStatus.includes('freeze') ||
      prStatus.includes('pr done');

    // Negative indicators (cancelled/rejected)
    const isCancelled =
      billingStatus.includes('cancel') ||
      billingStatus.includes('reject') ||
      status.includes('cancel') ||
      orderStatus.includes('cancel');

    return isPr && !isCancelled;
  }

  /**
   * Resolves the primary date of an AppSheet row and verifies it is >= cutoff date
   * Supports options.allowHistorical and options.customCutoffDate
   */
  static getEligibleDate(row, options = {}) {
    const rawDate =
      row['DMS Invoice Date'] ||
      row['Invoice Date'] ||
      row['DMS Booking Date'] ||
      row['Delivery Date'] ||
      row['Vehicle Delivery Date'] ||
      row['Order Date'] ||
      row['Created Time'] ||
      row['Upload Date Time'];

    const parsed = this.parseDmsDate(rawDate);
    if (!parsed) {
      return { eligible: false, parsedDate: null, reason: 'Missing or unparseable date' };
    }

    const minCutoff = options.allowHistorical ? (options.customCutoffDate || '2020-01-01') : CUTOFF_DATE;
    if (parsed < minCutoff) {
      return { eligible: false, parsedDate: parsed, reason: `Date ${parsed} is before cutoff ${minCutoff}` };
    }

    return { eligible: true, parsedDate: parsed };
  }

  /**
   * Resolves branch_id from branch_name or location
   */
  static async resolveBranchId(branchInput, tenantId) {
    if (!branchInput) return 1;
    const cleanBranch = String(branchInput).trim();

    try {
      const res = await pool.query(
        `SELECT branch_id FROM branches
         WHERE tenant_id = $1 AND (branch_id::text = $2 OR branch_name ILIKE $2 OR branch_city ILIKE $2)
         LIMIT 1;`,
        [tenantId, cleanBranch]
      );
      if (res.rows.length > 0) return res.rows[0].branch_id;

      // Fuzzy match
      const allBranches = await pool.query(`SELECT branch_id, branch_name, branch_city FROM branches WHERE tenant_id = $1`, [tenantId]);
      const lower = cleanBranch.toLowerCase();
      const match = allBranches.rows.find((b) => {
        const bName = (b.branch_name || '').toLowerCase();
        const bCity = (b.branch_city || '').toLowerCase();
        return bName.includes(lower) || lower.includes(bName) || (bCity && lower.includes(bCity));
      });

      return match ? match.branch_id : 1;
    } catch (err) {
      return 1;
    }
  }

  /**
   * Resolves or auto-creates customer in PostgreSQL using phone number or Aadhaar hash
   */
  static async resolveOrCreateCustomer(row, tenantId, client) {
    const custName = (row['Customer Name'] || row['Customer Ledger Name'] || 'Customer').trim();
    const mainPhone = (row['Customer Number'] || row['Customer Alt Number'] || '').trim().replace(/\D/g, '');
    const altPhone = (row['Customer Alt Number'] || '').trim().replace(/\D/g, '');
    const rawAadhaarStr = String(row['Aadhar Card No'] || row['Aadhaar Card No'] || '').trim();
    const hasScientific = /e[+-]/i.test(rawAadhaarStr);
    const aadhaarRaw = rawAadhaarStr.replace(/\D/g, '');
    const aadhaarNumber = (!hasScientific && aadhaarRaw.length === 12 && !/^0+$/.test(aadhaarRaw) && !aadhaarRaw.endsWith('00000') && !/^(.)\1{11}$/.test(aadhaarRaw)) ? aadhaarRaw : null;

    const orderId = row['Order Unique ID'] || row['DMS Booking ID'] || row['_RowNumber'];
    const preferredId = orderId ? `BAC-${orderId}` : null;

    let aadhaarHash = null;
    let aadhaarLast4Enc = null;
    if (aadhaarNumber) {
      aadhaarHash = hashIdentifier(aadhaarNumber);
      aadhaarLast4Enc = encrypt(lastDigits(aadhaarNumber, 4));
    }

    let resolvedCustomerId = null;

    // 1. Match by Aadhaar Number or Hash
    if (aadhaarNumber) {
      const aRes = await client.query(
        `SELECT customer_id FROM customers WHERE tenant_id = $1 AND aadhaar_number = $2 AND is_merged = FALSE LIMIT 1;`,
        [tenantId, aadhaarNumber]
      );
      if (aRes.rows.length > 0) resolvedCustomerId = aRes.rows[0].customer_id;
    }

    if (!resolvedCustomerId && aadhaarHash) {
      const aHashRes = await client.query(
        `SELECT customer_id FROM customers WHERE tenant_id = $1 AND aadhaar_hash = $2 AND is_merged = FALSE LIMIT 1;`,
        [tenantId, aadhaarHash]
      );
      if (aHashRes.rows.length > 0) resolvedCustomerId = aHashRes.rows[0].customer_id;
    }

    // 2. Match by Phone Number
    if (!resolvedCustomerId && mainPhone) {
      const pRes = await client.query(
        `SELECT c.customer_id, c.customer_name, c.aadhaar_number
         FROM customer_phones p
         JOIN customers c ON p.customer_id = c.customer_id
         WHERE p.tenant_id = $1 AND p.phone_number = $2 AND c.is_merged = FALSE LIMIT 1;`,
        [tenantId, mainPhone]
      );
      if (pRes.rows.length > 0) {
        const existing = pRes.rows[0];
        const existingName = (existing.customer_name || '').trim().toLowerCase();
        const currentName = custName.toLowerCase();
        if (existingName === currentName || !existing.aadhaar_number || !aadhaarNumber) {
          resolvedCustomerId = existing.customer_id;
        }
      }
    }

    let ageVal = parseInt(row['CX Age'] || row['Age'] || '0', 10);
    if (isNaN(ageVal) || ageVal <= 0 || ageVal > 120) {
      ageVal = null;
    }
    const addressVal = row['Address 1'] || row['Rental Address'] || row['Customer Address'] || null;
    const firmVal = row['Firm'] || row['Firm Name'] || null;
    const gstVal = row['GST Number'] || row['GST_Number'] || null;
    const nomineeVal = row['Nominee Name'] || null;
    const relationVal = row['Relation'] || null;
    const emailVal = row['Email'] || null;
    const branchName = row['Branch'] || row['Branch Name'] || null;
    const branchAddress = row['Branch Address'] || row['Branch Adress'] || null;
    const dmsInvoiceNo = row['DMS Invoice Number'] || null;
    const dmsInvoiceDate = row['DMS Invoice Date'] || null;
    const salesConsultant = row['Sales Consultant'] || null;

    // Safety check for Aadhaar hash uniqueness to prevent idx_customers_tenant_aadhaar_hash violation
    let safeAadhaarNumber = aadhaarNumber;
    let safeAadhaarHash = aadhaarHash;
    let safeAadhaarLast4Enc = aadhaarLast4Enc;

    if (aadhaarHash) {
      const aOwner = await client.query(
        `SELECT customer_id FROM customers WHERE tenant_id = $1 AND aadhaar_hash = $2 LIMIT 1;`,
        [tenantId, aadhaarHash]
      );
      if (aOwner.rows.length > 0) {
        if (!resolvedCustomerId) {
          resolvedCustomerId = aOwner.rows[0].customer_id;
        } else if (aOwner.rows[0].customer_id !== resolvedCustomerId) {
          // Another customer already owns this aadhaar_hash; do not duplicate
          safeAadhaarNumber = null;
          safeAadhaarHash = null;
          safeAadhaarLast4Enc = null;
        }
      }
    }

    if (resolvedCustomerId) {
      // Update existing customer record with any missing profile details or new valid Aadhaar
      await client.query('SAVEPOINT customer_upd_savepoint');
      try {
        await client.query(
          `UPDATE customers
           SET customer_name = COALESCE(customers.customer_name, $1),
               age = COALESCE($2, customers.age),
               aadhaar_number = CASE
                 WHEN (customers.aadhaar_number IS NULL OR customers.aadhaar_number = '' OR customers.aadhaar_number ~ '000000$') AND $3 IS NOT NULL
                 THEN $3
                 ELSE customers.aadhaar_number
               END,
               aadhaar_hash = CASE
                 WHEN customers.aadhaar_hash IS NULL AND $4 IS NOT NULL
                 THEN $4
                 ELSE customers.aadhaar_hash
               END,
               aadhaar_last4_enc = CASE
                 WHEN customers.aadhaar_last4_enc IS NULL AND $5 IS NOT NULL
                 THEN $5
                 ELSE customers.aadhaar_last4_enc
               END,
               address = COALESCE($6, customers.address),
               firm_name = COALESCE(customers.firm_name, $7),
               branch_name = COALESCE(customers.branch_name, $8),
               branch_address = COALESCE(customers.branch_address, $9),
               dms_invoice_number = COALESCE(customers.dms_invoice_number, $10),
               dms_invoice_date = COALESCE(customers.dms_invoice_date, $11),
               sales_consultant = COALESCE(customers.sales_consultant, $12),
               updated_at = NOW()
           WHERE customer_id = $13 AND tenant_id = $14;`,
          [
            custName, ageVal, safeAadhaarNumber, safeAadhaarHash, safeAadhaarLast4Enc, addressVal, firmVal,
            branchName, branchAddress, dmsInvoiceNo, dmsInvoiceDate, salesConsultant, resolvedCustomerId, tenantId
          ]
        );
        await client.query('RELEASE SAVEPOINT customer_upd_savepoint');
      } catch (updErr) {
        await client.query('ROLLBACK TO SAVEPOINT customer_upd_savepoint');
        console.warn(`[AppSheetSyncEngine] Safe Aadhaar update conflict ignored for customer ${resolvedCustomerId}:`, updErr.message);
      }
    } else {
      // Insert new customer with savepoint protection
      await client.query('SAVEPOINT customer_ins_savepoint');
      try {
        if (preferredId) {
          const cRes = await client.query(
            `INSERT INTO customers (
               customer_id, customer_name, age, aadhaar_number, aadhaar_hash, aadhaar_last4_enc,
               address, firm_name, gst_number, nominee_name, nominee_relation, email,
               branch_name, branch_address, dms_invoice_number, dms_invoice_date, sales_consultant, tenant_id
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
             ON CONFLICT (customer_id) DO UPDATE SET
               customer_name = EXCLUDED.customer_name,
               aadhaar_number = COALESCE(customers.aadhaar_number, EXCLUDED.aadhaar_number),
               aadhaar_hash = COALESCE(customers.aadhaar_hash, EXCLUDED.aadhaar_hash),
               aadhaar_last4_enc = COALESCE(customers.aadhaar_last4_enc, EXCLUDED.aadhaar_last4_enc),
               age = COALESCE(EXCLUDED.age, customers.age),
               address = COALESCE(EXCLUDED.address, customers.address),
               firm_name = COALESCE(EXCLUDED.firm_name, customers.firm_name),
               branch_name = COALESCE(EXCLUDED.branch_name, customers.branch_name),
               branch_address = COALESCE(EXCLUDED.branch_address, customers.branch_address),
               dms_invoice_number = COALESCE(EXCLUDED.dms_invoice_number, customers.dms_invoice_number),
               dms_invoice_date = COALESCE(EXCLUDED.dms_invoice_date, customers.dms_invoice_date),
               sales_consultant = COALESCE(EXCLUDED.sales_consultant, customers.sales_consultant),
               updated_at = NOW()
             RETURNING customer_id;`,
            [
              preferredId, custName, ageVal, safeAadhaarNumber, safeAadhaarHash, safeAadhaarLast4Enc,
              addressVal, firmVal, gstVal, nomineeVal, relationVal, emailVal,
              branchName, branchAddress, dmsInvoiceNo, dmsInvoiceDate, salesConsultant, tenantId
            ]
          );
          resolvedCustomerId = cRes.rows[0].customer_id;
        } else {
          const cRes = await client.query(
            `INSERT INTO customers (
               customer_name, age, aadhaar_number, aadhaar_hash, aadhaar_last4_enc,
               address, firm_name, gst_number, nominee_name, nominee_relation, email,
               branch_name, branch_address, dms_invoice_number, dms_invoice_date, sales_consultant, tenant_id
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
             RETURNING customer_id;`,
            [
              custName, ageVal, safeAadhaarNumber, safeAadhaarHash, safeAadhaarLast4Enc,
              addressVal, firmVal, gstVal, nomineeVal, relationVal, emailVal,
              branchName, branchAddress, dmsInvoiceNo, dmsInvoiceDate, salesConsultant, tenantId
            ]
          );
          resolvedCustomerId = cRes.rows[0].customer_id;
        }
        await client.query('RELEASE SAVEPOINT customer_ins_savepoint');
      } catch (insErr) {
        await client.query('ROLLBACK TO SAVEPOINT customer_ins_savepoint');
        console.warn(`[AppSheetSyncEngine] Customer insert fallback without aadhaar_hash for ${preferredId || custName}:`, insErr.message);
        const fallbackRes = await client.query(
          `INSERT INTO customers (
             customer_id, customer_name, age,
             address, firm_name, gst_number, nominee_name, nominee_relation, email,
             branch_name, branch_address, dms_invoice_number, dms_invoice_date, sales_consultant, tenant_id
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
           ON CONFLICT (customer_id) DO UPDATE SET
             customer_name = EXCLUDED.customer_name,
             updated_at = NOW()
           RETURNING customer_id;`,
          [
            preferredId || `BAC-CUST-${Date.now()}`, custName, ageVal,
            addressVal, firmVal, gstVal, nomineeVal, relationVal, emailVal,
            branchName, branchAddress, dmsInvoiceNo, dmsInvoiceDate, salesConsultant, tenantId
          ]
        );
        resolvedCustomerId = fallbackRes.rows[0].customer_id;
      }
    }

    // Insert phone records
    const phones = [...new Set([mainPhone, altPhone].filter((p) => p && p.length >= 10))];
    if (phones.length === 0) {
      phones.push(`999${Math.floor(1000000 + Math.random() * 9000000)}`);
    }

    for (let i = 0; i < phones.length; i++) {
      await client.query(
        `INSERT INTO customer_phones (customer_id, phone_number, is_verified, tenant_id)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (phone_number) DO NOTHING;`,
        [resolvedCustomerId, phones[i], i === 0, tenantId]
      );
    }

    return resolvedCustomerId;
  }

  /**
   * Resolves or auto-creates vehicle linked to customer
   */
  static async resolveOrCreateVehicle(row, customerId, tenantId, parsedDate, client) {
    const vin = (row['VIN Number'] || row['VIN No'] || row['Chassis Number'] || '').trim();
    const regNo = (row['Reg Number'] || row['Reg No'] || row['Registration Number'] || '').trim();
    const orderId = row['Order Unique ID'] || row['DMS Booking ID'] || row['_RowNumber'];
    const chassis = vin || regNo || orderId || `VIN-${Date.now()}`;

    const brandName = (row['Brand'] || '').trim() || null;
    const modelName = (row['Model'] || 'Vehicle').trim();
    const variantName = (row['Variant'] || row['Varient'] || '').trim() || null;
    const fuelType = (row['Fuel Type'] || row['Fuel'] || row['Engine Type'] || '').trim() || null;
    const firmName = (row['Firm'] || row['Firm Name'] || '').trim() || null;
    const branchName = (row['Branch'] || row['Branch Name'] || '').trim() || null;
    const branchAddress = (row['Branch Address'] || row['Branch Adress'] || '').trim() || null;
    const dmsInvoiceNo = (row['DMS Invoice Number'] || '').trim() || null;
    const dmsInvoiceDate = (row['DMS Invoice Date'] || '').trim() || null;
    const salesConsultant = (row['Sales Consultant'] || '').trim() || null;

    const exShowroomAmount = VehiclePointsEngine.cleanNumber(
      row['Ex-Showroom Price'] || row['Ex Showroom Price'] || row['Net Ex-Showroom Price'] || row['Total Vehicle Billing Amount'] || 0
    );
    const exShowroomPaise = Math.round(exShowroomAmount * 100);

    const vehCheck = await client.query(
      `SELECT vehicle_id FROM vehicles WHERE tenant_id = $1 AND (chassis_no = $2 OR (registration_number IS NOT NULL AND registration_number != '' AND registration_number = $3)) LIMIT 1;`,
      [tenantId, chassis, regNo || null]
    );

    if (vehCheck.rows.length > 0) {
      const existingVid = vehCheck.rows[0].vehicle_id;
      await client.query(
        `UPDATE vehicles
         SET customer_id = COALESCE(vehicles.customer_id, $1),
             model = COALESCE(model, $2),
             variant = COALESCE(variant, $3),
             fuel_type = COALESCE(fuel_type, $4),
             brand_name = COALESCE(brand_name, $5),
             branch_name = COALESCE(branch_name, $6),
             branch_address = COALESCE(branch_address, $7),
             ex_showroom_price = CASE WHEN ex_showroom_price IS NULL OR ex_showroom_price = 0 THEN $8 ELSE ex_showroom_price END,
             dms_invoice_number = COALESCE(dms_invoice_number, $9),
             dms_invoice_date = COALESCE(dms_invoice_date, $10::varchar),
             purchase_date = COALESCE(purchase_date, $11::date),
             updated_at = NOW()
         WHERE vehicle_id = $12 AND tenant_id = $13;`,
        [
          customerId, modelName, variantName, fuelType, brandName, branchName, branchAddress,
          exShowroomPaise, dmsInvoiceNo, dmsInvoiceDate || parsedDate, parsedDate, existingVid, tenantId
        ]
      );
      await VehicleGstService.ensureVehicleModelRegistered({
        tenant_id: tenantId,
        brand_name: brandName,
        model: modelName,
        variant: variantName,
        fuel_type: fuelType,
        branch_name: branchName,
        branch_address: branchAddress,
        source: 'appsheet_sync',
      }, client);
      return existingVid;
    }

    const insRes = await client.query(
      `INSERT INTO vehicles (
         customer_id, chassis_no, vin, registration_number, model, variant, fuel_type,
         brand_name, branch_name, branch_address, firm_name, ex_showroom_price,
         dms_invoice_number, dms_invoice_date, sales_consultant, purchase_date,
         redemption_eligible_at, redemption_expires_at, tenant_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::date,
               CASE WHEN $16::date IS NOT NULL THEN ($16::date + INTERVAL '12 months')::TIMESTAMPTZ ELSE NULL END,
               NULL,
               $17)
       RETURNING vehicle_id;`,
      [
        customerId, chassis, vin || chassis, regNo, modelName, variantName, fuelType,
        brandName, branchName, branchAddress, firmName, exShowroomPaise,
        dmsInvoiceNo, dmsInvoiceDate, salesConsultant, parsedDate, tenantId
      ]
    );

    await VehicleGstService.ensureVehicleModelRegistered({
      tenant_id: tenantId,
      brand_name: brandName,
      model: modelName,
      variant: variantName,
      fuel_type: fuelType,
      branch_name: branchName,
      branch_address: branchAddress,
      source: 'appsheet_sync',
    }, client);

    return insRes.rows[0].vehicle_id;
  }

  /**
   * Process a single line item pulled or received from AppSheet or Excel Importer
   * Strictly READ-ONLY with respect to AppSheet: never writes, edits, or pushes anything to AppSheet.
   */
  static async processSingleRow(row, tenantId = DEFAULT_TENANT_ID, options = {}) {
    const isManualOrExcel = options.alwaysCreateCustomer || options.skipPrCheck;
    const hasIdentity = Boolean((row['Customer Name'] || '').trim() || (row['Customer Number'] || '').trim() || (row['VIN Number'] || '').trim());

    // 1. Verify PR Done
    const prValid = options.skipPrCheck || this.isPrDone(row);
    if (!prValid && !options.alwaysCreateCustomer) {
      return {
        status: 'skipped',
        reason: 'Row is not in PR Done status',
        billing_status: row['Billing Status'] || row['Status'],
      };
    }

    // 2. Verify Date Eligibility (>= CUTOFF_DATE or custom cutoff)
    const dateCheck = this.getEligibleDate(row, options);
    if (!dateCheck.eligible && !options.alwaysCreateCustomer) {
      return {
        status: 'skipped',
        reason: dateCheck.reason,
        parsedDate: dateCheck.parsedDate,
      };
    }

    const orderId = row['Order Unique ID'] || row['DMS Booking ID'] || row['_RowNumber'];
    const exShowroomAmount = VehiclePointsEngine.cleanNumber(
      row['Ex-Showroom Price'] || row['Ex Showroom Price'] || row['Net Ex-Showroom Price'] || row['Total Vehicle Billing Amount'] || 0
    );

    if (exShowroomAmount <= 0 && !options.alwaysCreateCustomer) {
      return {
        status: 'skipped',
        reason: 'Ex-Showroom price is missing or zero',
        orderId,
      };
    }

    const effectiveDate = dateCheck.parsedDate || this.parseDmsDate(row['DMS Invoice Date']) || new Date().toISOString().split('T')[0];

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 3. Resolve / Upsert Customer (ALWAYS created in PostgreSQL if name/phone is present)
      const customerId = await this.resolveOrCreateCustomer(row, tenantId, client);

      // 4. Resolve / Upsert Vehicle (ALWAYS created in PostgreSQL)
      const vehicleId = await this.resolveOrCreateVehicle(row, customerId, tenantId, effectiveDate, client);

      // 5. Resolve Branch
      const branchId = await this.resolveBranchId(row['Branch'] || row['Branch Name'], tenantId);

      // Check if points should be calculated and credited
      const canAwardPoints = prValid && (dateCheck.eligible || options.allowHistorical) && exShowroomAmount > 0;

      let salesPoints = 0;
      let pointsCredited = 0;
      let isNewCredit = false;

      if (canAwardPoints) {
        // 6. Calculate Vehicle Points via Engine (Pre-GST Net Ex-Showroom based on vehicle_gst_rates)
        const tcsAmount = VehiclePointsEngine.cleanNumber(row['TCS % Amount'] || row['TCS Amount'] || row['TCS'] || 0);
        const dealerDiscount = VehiclePointsEngine.cleanNumber(row['Dealer Cash Discount'] || row['Dealer Discount'] || row['Discount/FAIM'] || 0);
        const empsDiscount = VehiclePointsEngine.cleanNumber(row['EMPS Discount'] || row['EMPS'] || row['Other Discount Amount'] || 0);
        const oemOffers = VehiclePointsEngine.cleanNumber(row['OEM Offers Amount'] || row['OEM Offers Total Amount'] || row['Offers Amount'] || 0);

        const rowBrandName = (row['Brand'] || '').trim() || null;
        const rowModelName = (row['Model'] || 'Vehicle').trim();
        const rowVariantName = (row['Variant'] || row['Varient'] || '').trim() || null;
        const rowFuelType = (row['Fuel Type'] || row['Fuel'] || row['Engine Type'] || '').trim() || null;
        const rowBranchName = (row['Branch'] || row['Branch Name'] || '').trim() || null;
        const rowBranchAddress = (row['Branch Address'] || row['Branch Adress'] || '').trim() || null;

        const gstInfo = await VehicleGstService.resolveGstRate({
          tenant_id: tenantId,
          brand_name: rowBrandName,
          model: rowModelName,
          variant: rowVariantName,
          fuel_type: rowFuelType,
          branch_name: rowBranchName,
          branch_address: rowBranchAddress,
        }, client);

        const calcResult = VehiclePointsEngine.calculatePoints(
          {
            ex_showroom_price: exShowroomAmount,
            tcs_amount: tcsAmount,
            dealer_cash_discount: dealerDiscount,
            emps_discount: empsDiscount,
            oem_offers_amount: oemOffers,
            gst_percent: gstInfo.total_gst_percent,
            cgst_percent: gstInfo.cgst_percent,
            sgst_percent: gstInfo.sgst_percent,
          },
          0.01
        );

        salesPoints = calcResult.points;
        const invoiceOrVin = (row['DMS Invoice Number'] || row['VIN Number'] || row['Chassis Number'] || vehicleId || '').trim();
        const sourceRef = invoiceOrVin ? `PR Done Sales Sync: ${orderId}-${invoiceOrVin}` : `PR Done Sales Sync: ${orderId}`;

        // 6b. Record sale transaction with exact discount & pre-GST amounts for Customer 360 & Analytics
        const orderRef = (orderId || '').trim();
        if (orderRef) {
          await client.query(
            `INSERT INTO sale_transactions (
               customer_id, vehicle_id, branch_id, ex_showroom_price_paise,
               tcs_amount_paise, dealer_cash_discount_paise, emps_discount_paise, oem_offers_amount_paise,
               gst_percent, cgst_percent, sgst_percent, post_gst_net_ex_showroom_paise, pre_gst_net_ex_showroom_paise,
               is_invoice_finalized, points_calculated, source, reference_id, tenant_id, created_at, updated_at
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, TRUE, TRUE, 'appsheet_bot', $14, $15, NOW(), NOW())
             ON CONFLICT (tenant_id, reference_id)
             DO UPDATE SET
               vehicle_id = EXCLUDED.vehicle_id,
               branch_id = EXCLUDED.branch_id,
               ex_showroom_price_paise = EXCLUDED.ex_showroom_price_paise,
               dealer_cash_discount_paise = EXCLUDED.dealer_cash_discount_paise,
               emps_discount_paise = EXCLUDED.emps_discount_paise,
               oem_offers_amount_paise = EXCLUDED.oem_offers_amount_paise,
               gst_percent = EXCLUDED.gst_percent,
               cgst_percent = EXCLUDED.cgst_percent,
               sgst_percent = EXCLUDED.sgst_percent,
               post_gst_net_ex_showroom_paise = EXCLUDED.post_gst_net_ex_showroom_paise,
               pre_gst_net_ex_showroom_paise = EXCLUDED.pre_gst_net_ex_showroom_paise,
               updated_at = NOW();`,
            [
              customerId,
              vehicleId,
              branchId || 1,
              Math.round(exShowroomAmount * 100),
              Math.round(tcsAmount * 100),
              Math.round(dealerDiscount * 100),
              Math.round(empsDiscount * 100),
              Math.round(oemOffers * 100),
              gstInfo.total_gst_percent,
              gstInfo.cgst_percent,
              gstInfo.sgst_percent,
              Math.round((calcResult.post_gst_net_ex_showroom_price || 0) * 100),
              Math.round((calcResult.pre_gst_net_ex_showroom_price || 0) * 100),
              orderRef,
              tenantId,
            ]
          );
        }

        // 7. Check if already credited in points_ledger (Idempotent guard scoped per vehicle)
        const existingLedger = await client.query(
          `SELECT entry_id, points FROM points_ledger
           WHERE customer_id = $1 AND tenant_id = $2 
             AND (
               (vehicle_id IS NOT NULL AND vehicle_id = $3 AND transaction_category = 'sale')
               OR (source_ref = $4)
             )
           LIMIT 1;`,
          [customerId, tenantId, vehicleId, sourceRef]
        );

        if (existingLedger.rows.length === 0 && salesPoints > 0) {
          await client.query(
            `INSERT INTO points_ledger (
               customer_id, vehicle_id, branch_id, type, transaction_category, points, source_ref, tenant_id, reason_type, reason_text
             )
             VALUES ($1, $2, $3, 'earn_sale', 'sale', $4, $5, $6, 'purchase', $7);`,
            [customerId, vehicleId, branchId, salesPoints, sourceRef, tenantId, calcResult.reason_text]
          );
          pointsCredited = salesPoints;
          isNewCredit = true;
        } else if (existingLedger.rows.length > 0) {
          pointsCredited = existingLedger.rows[0].points;
        }
      }

      await client.query('COMMIT');

      // 8. Fetch current total balance
      const balRes = await pool.query(
        `SELECT COALESCE(SUM(points), 0) AS balance FROM points_ledger WHERE customer_id = $1 AND tenant_id = $2;`,
        [customerId, tenantId]
      );
      const newBalance = parseInt(balRes.rows[0]?.balance || 0, 10);

      return {
        status: 'success',
        isNewCredit,
        orderId,
        customerId,
        vehicleId,
        pointsCredited,
        newBalance,
        date: effectiveDate,
        customerCreated: true
      };
      const custName = (row['Customer Name'] || row['Customer Ledger Name'] || 'Customer').trim();

      return {
        status: 'success',
        isNewCredit,
        orderId,
        customerId,
        vehicleId,
        pointsCredited,
        newBalance,
        date: dateCheck.parsedDate,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`[AppSheetSyncEngine Error] Row '${orderId}':`, err.message || err);
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Pulls and syncs all PR Done rows from April 01, 2026 to till date from AppSheet Cloud API
   */
  static async syncAllPrDoneFromCutoff(tenantId = DEFAULT_TENANT_ID) {
    const url = `https://www.appsheet.com/api/v2/apps/${APPSHEET_APP_ID}/tables/${encodeURIComponent(TABLE_NAME)}/Action`;
    console.log(`\n📡 [AppSheetSyncEngine] Fetching all PR Done rows from AppSheet (Cutoff: ${CUTOFF_DATE} to Till Date)...`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ApplicationAccessKey': APPSHEET_ACCESS_KEY,
      },
      body: JSON.stringify({
        Action: 'Find',
        Properties: { Locale: 'en-US' },
        Rows: [],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`AppSheet API fetch failed (${response.status}): ${errText}`);
    }

    const rows = await response.json();
    if (!Array.isArray(rows)) {
      throw new Error('Unexpected response format from AppSheet API');
    }

    console.log(`   📋 Total raw rows in AppSheet: ${rows.length}`);

    // Filter strictly for PR Done AND Date >= 2026-04-01
    const eligibleRows = rows.filter((r) => {
      if (!this.isPrDone(r)) return false;
      const dateCheck = this.getEligibleDate(r);
      return dateCheck.eligible;
    });

    console.log(`   🎯 Eligible PR Done rows (>= ${CUTOFF_DATE}): ${eligibleRows.length}`);

    let syncedCount = 0;
    let newCreditsCount = 0;
    let skippedCount = 0;
    let erroredCount = 0;
    const errors = [];

    for (const row of eligibleRows) {
      const orderId = row['Order Unique ID'] || row['DMS Booking ID'] || row['_RowNumber'];
      try {
        const res = await this.processSingleRow(row, tenantId);
        if (res.status === 'success') {
          syncedCount++;
          if (res.isNewCredit) newCreditsCount++;
        } else {
          skippedCount++;
        }
      } catch (rowErr) {
        erroredCount++;
        errors.push({ orderId, error: rowErr.message || rowErr });
      }
    }

    // Ensure any newly discovered vehicle models/variants/fuel types are mapped in vehicle_gst_rates
    try {
      await VehicleGstService.syncFromVehiclesTable(tenantId);
    } catch (gstSyncErr) {
      console.warn('[AppSheetSyncEngine GST Table Sync Warning]:', gstSyncErr.message || gstSyncErr);
    }

    // Record sync in appsheet_pull_log
    try {
      await pool.query(
        `INSERT INTO appsheet_pull_log (table_name, rows_fetched, rows_synced, rows_skipped, rows_errored, details, tenant_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7);`,
        [
          TABLE_NAME,
          eligibleRows.length,
          syncedCount,
          skippedCount,
          erroredCount,
          JSON.stringify({ newCreditsCount, errors: errors.slice(0, 20) }),
          tenantId,
        ]
      );
    } catch (logErr) {
      console.warn('[AppSheet Pull Log Warning]', logErr.message || logErr);
    }

    console.log(`\n🏁 [AppSheetSyncEngine] Batch sync complete!`);
    console.log(`   • Total Eligible : ${eligibleRows.length}`);
    console.log(`   • Synced         : ${syncedCount} (${newCreditsCount} newly credited)`);
    console.log(`   • Skipped        : ${skippedCount}`);
    console.log(`   • Errored        : ${erroredCount}\n`);

    return {
      totalFetched: rows.length,
      eligibleRows: eligibleRows.length,
      syncedCount,
      newCreditsCount,
      skippedCount,
      erroredCount,
      errors: errors.slice(0, 10),
    };
  }
}

module.exports = AppSheetSyncEngine;
