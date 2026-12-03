/**
 * Vehicle GST Master & Pre-GST Resolution Service
 *
 * Maintains `vehicle_gst_rates` mapped to every (brand, model, variant, fuel_type, state)
 * pulled from AppSheet or registered manually, and resolves CGST + SGST rates
 * so vehicle sales loyalty points are calculated strictly on Pre-GST Net Ex-Showroom price.
 *
 * Classification Defaults:
 *   - All EV vehicles (including Ather, Vida/Vids, EV fuel_type, EV models) -> 5% GST (2.5% CGST + 2.5% SGST)
 *   - Hyundai (non-EV):
 *       18% (9% + 9%): Prime, Venue, Exter, Grand (Grand i10 NIOS), Aura, i20
 *       40% (20% + 20%): Creta, Alcazar, Verna, Tucson
 *   - Tata Motors (non-EV):
 *       18% (9% + 9%): Altroz, Nexon, Punch, Tiago, Tigor, Xpress/Xpres-T, Aeris/Aeries
 *       40% (20% + 20%): Curvv, Harrier, Safari, Sierra
 *   - MG Motors (non-EV): All models -> 40% GST (20% CGST + 20% SGST); MG EVs -> 5%
 *   - Hero MotoCorp 2-Wheelers: All ICE models -> 18% GST (9% CGST + 9% SGST)
 */

const { pool } = require('../config/db');

const CANONICAL_BASELINE_MODELS = [
  // Hyundai 18%
  { brand_name: 'HYUNDAI', model: 'PRIME SD', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'PRIME SD', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'VENUE', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'VENUE', variant: 'ALL', fuel_type: 'DIESEL', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'EXTER', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'EXTER', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'GRAND I10 NIOS', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'GRAND I10 NIOS', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'AURA', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'AURA', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'HYUNDAI', model: 'I20', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  // Hyundai 40% & EV 5%
  { brand_name: 'HYUNDAI', model: 'CRETA', variant: 'ALL', fuel_type: 'PETROL', cgst: 20, sgst: 20 },
  { brand_name: 'HYUNDAI', model: 'CRETA', variant: 'ALL', fuel_type: 'DIESEL', cgst: 20, sgst: 20 },
  { brand_name: 'HYUNDAI', model: 'CRETA ELECTRIC', variant: 'ALL', fuel_type: 'ELECTRIC', cgst: 2.5, sgst: 2.5 },
  { brand_name: 'HYUNDAI', model: 'ALCAZAR', variant: 'ALL', fuel_type: 'PETROL', cgst: 20, sgst: 20 },
  { brand_name: 'HYUNDAI', model: 'ALCAZAR', variant: 'ALL', fuel_type: 'DIESEL', cgst: 20, sgst: 20 },
  { brand_name: 'HYUNDAI', model: 'VERNA', variant: 'ALL', fuel_type: 'PETROL', cgst: 20, sgst: 20 },

  // Tata Motors 18%
  { brand_name: 'TATA MOTORS', model: 'ALTROZ', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'ALTROZ', variant: 'ALL', fuel_type: 'DIESEL', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'ALTROZ', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'NEXON', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'NEXON', variant: 'ALL', fuel_type: 'DIESEL', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'NEXON', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'PUNCH', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'PUNCH', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'TIAGO', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'TIAGO', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'XPRES T', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'XPRES T', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'AERIS', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'AERIS', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'TIGOR', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },
  { brand_name: 'TATA MOTORS', model: 'TIGOR', variant: 'ALL', fuel_type: 'CNG', cgst: 9, sgst: 9 },
  // Tata Motors 40%
  { brand_name: 'TATA MOTORS', model: 'CURVV', variant: 'ALL', fuel_type: 'PETROL', cgst: 20, sgst: 20 },
  { brand_name: 'TATA MOTORS', model: 'CURVV', variant: 'ALL', fuel_type: 'DIESEL', cgst: 20, sgst: 20 },
  { brand_name: 'TATA MOTORS', model: 'HARRIER', variant: 'ALL', fuel_type: 'DIESEL', cgst: 20, sgst: 20 },
  { brand_name: 'TATA MOTORS', model: 'HARRIER', variant: 'ALL', fuel_type: 'PETROL', cgst: 20, sgst: 20 },
  { brand_name: 'TATA MOTORS', model: 'SAFARI', variant: 'ALL', fuel_type: 'DIESEL', cgst: 20, sgst: 20 },
  { brand_name: 'TATA MOTORS', model: 'SAFARI', variant: 'ALL', fuel_type: 'PETROL', cgst: 20, sgst: 20 },
  { brand_name: 'TATA MOTORS', model: 'SIERRA', variant: 'ALL', fuel_type: 'PETROL', cgst: 20, sgst: 20 },
  { brand_name: 'TATA MOTORS', model: 'SIERRA', variant: 'ALL', fuel_type: 'DIESEL', cgst: 20, sgst: 20 },
  // Tata EV 5%
  { brand_name: 'TATA MOTORS', model: 'NEXON EV', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },
  { brand_name: 'TATA MOTORS', model: 'PUNCH EV', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },
  { brand_name: 'TATA MOTORS', model: 'TIAGO EV', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },
  { brand_name: 'TATA MOTORS', model: 'CURVV EV', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },
  { brand_name: 'TATA MOTORS', model: 'HARRIER EV', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },
  { brand_name: 'TATA MOTORS', model: 'SIERRA EV', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },

  // MG Motors 40% & EV 5%
  { brand_name: 'MG MOTORS', model: 'HECTOR', variant: 'ALL', fuel_type: 'PETROL', cgst: 20, sgst: 20 },
  { brand_name: 'MG MOTORS', model: 'HECTOR', variant: 'ALL', fuel_type: 'DIESEL', cgst: 20, sgst: 20 },
  { brand_name: 'MG MOTORS', model: 'ASTOR', variant: 'ALL', fuel_type: 'PETROL', cgst: 20, sgst: 20 },
  { brand_name: 'MG MOTORS', model: 'GLOSTER', variant: 'ALL', fuel_type: 'DIESEL', cgst: 20, sgst: 20 },
  { brand_name: 'MG MOTORS', model: 'MAJESTOR', variant: 'ALL', fuel_type: 'DIESEL', cgst: 20, sgst: 20 },
  { brand_name: 'MG MOTORS', model: 'WINDSOR EV', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },
  { brand_name: 'MG MOTORS', model: 'COMET EV', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },
  { brand_name: 'MG MOTORS', model: 'ZS EV', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },

  // Hero 2W 18%
  { brand_name: 'HERO MOTO CORP', model: 'ALL', variant: 'ALL', fuel_type: 'PETROL', cgst: 9, sgst: 9 },

  // Ather & Vida EV 5%
  { brand_name: 'ATHER ENERGY', model: 'ALL', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },
  { brand_name: 'VIDA', model: 'ALL', variant: 'ALL', fuel_type: 'EV', cgst: 2.5, sgst: 2.5 },
];

class VehicleGstService {
  /**
   * Infers state from branch address/name, defaulting safely to 'Karnataka'.
   */
  static inferState({ state, branch_address, branch_name, vehicle_city } = {}) {
    if (state && String(state).trim()) return String(state).trim();
    const hay = `${branch_address || ''} ${branch_name || ''} ${vehicle_city || ''}`.toUpperCase();
    if (/MAHARASHTRA|PUNE|MUMBAI|KOLHAPUR|SOLAPUR|SANGLI/.test(hay)) return 'Maharashtra';
    if (/GOA|PANAJI|MARGAO/.test(hay)) return 'Goa';
    if (/TELANGANA|HYDERABAD/.test(hay)) return 'Telangana';
    if (/ANDHRA|VIJAYAWADA|VISAKHAPATNAM/.test(hay)) return 'Andhra Pradesh';
    if (/TAMIL\s*NADU|CHENNAI|COIMBATORE/.test(hay)) return 'Tamil Nadu';
    return 'Karnataka';
  }

  /**
   * Normalizes brand name into clean uppercase string.
   */
  static normalizeBrand(brand) {
    const raw = String(brand || '').trim();
    if (!raw || raw.toUpperCase() === 'UNKNOWN') return '';
    return raw.toUpperCase();
  }

  /**
   * Determines whether a vehicle entry represents an Electric Vehicle (EV) based on fuel_type, brand, model, or variant.
   */
  static isElectricVehicle({ brand_name = '', model = '', variant = '', fuel_type = '' }) {
    const b = String(brand_name || '').toUpperCase();
    const m = String(model || '').toUpperCase();
    const v = String(variant || '').toUpperCase();
    const f = String(fuel_type || '').toUpperCase();
    const combined = `${b} ${m} ${v}`;

    // Explicit EV brands (2W EVs)
    if (b.includes('ATHER') || /\bVIDA\b|\bVIDS\b/i.test(combined)) {
      return true;
    }

    // Swaraj tractors sometimes have noisy fuel_type = 'EV' from AppSheet imports; treat Swaraj separately unless explicitly electric model
    if (b.includes('SWARAJ')) {
      return /\bEV\b|ELECTRIC/i.test(`${m} ${v}`);
    }

    // Fuel type check (covers 'EV', 'ELECTRIC', 'ELECTRI', 'ELECTRICAL')
    if (/\bEV\b|ELECTRI/i.test(f)) {
      return true;
    }

    // Model/Variant check for EV naming conventions ('NEXON E.V', 'PUNCH.EV', 'TIAGO EV', 'CRETA ELECTRIC', 'COMET', 'WINDSOR', 'ZS EV')
    if (/(^|[\s._-])E\.?V\.?($|[\s._-])|ELECTRIC|COMET|WINDSOR|\bZS\b|450X|450S|450\s*APEX|RIZTA|VX2/i.test(`${m} ${v}`)) {
      return true;
    }

    return false;
  }

  /**
   * Classifies default CGST / SGST / Total GST % from OEM, model, variant, and fuel type.
   */
  static classifyDefaultGst({ brand_name = '', model = '', variant = '', fuel_type = '' }) {
    const b = String(brand_name || '').toUpperCase();
    const m = String(model || '').toUpperCase();
    const v = String(variant || '').toUpperCase();
    const f = String(fuel_type || '').toUpperCase();
    const combined = `${b} ${m} ${v}`;

    // 1. All EVs across all brands -> 5% GST (2.5% CGST + 2.5% SGST)
    if (this.isElectricVehicle({ brand_name: b, model: m, variant: v, fuel_type: f })) {
      return {
        cgst_percent: 2.50,
        sgst_percent: 2.50,
        total_gst_percent: 5.00,
        reason: 'EV Model (5% GST: 2.5% CGST + 2.5% SGST)',
      };
    }

    // 2. Hyundai (ICE)
    if (b.includes('HYUNDAI') || /\b(CRETA|ALCAZAR|ALEAZAR|VERNA|VENUE|EXTER|AURA|NIOS|I20|PRIME\s*SD|TUCSON)\b/i.test(combined)) {
      if (/\b(CRETA|ALCAZAR|ALEAZAR|VERNA|TUCSON)\b/i.test(combined)) {
        return {
          cgst_percent: 20.00,
          sgst_percent: 20.00,
          total_gst_percent: 40.00,
          reason: 'Hyundai 40% Slab (Creta / Alcazar / Verna)',
        };
      }
      if (/\b(PRIME|VENUE|EXTER|GRAND|AURA|I20|I10|BAYON)\b/i.test(combined)) {
        return {
          cgst_percent: 9.00,
          sgst_percent: 9.00,
          total_gst_percent: 18.00,
          reason: 'Hyundai 18% Slab (Prime / Venue / Exter / Grand / Aura / i20)',
        };
      }
      return { cgst_percent: 9.00, sgst_percent: 9.00, total_gst_percent: 18.00, reason: 'Hyundai Standard 18% Default' };
    }

    // 3. MG Motors (all non-EV models -> 40%)
    if (b.includes('MG') || /\b(HECTOR|ASTOR|GLOSTER|MAJESTOR|CYBERSTER)\b/i.test(combined)) {
      return {
        cgst_percent: 20.00,
        sgst_percent: 20.00,
        total_gst_percent: 40.00,
        reason: 'MG Motors Non-EV (40% GST: 20% CGST + 20% SGST)',
      };
    }

    // 4. Tata Motors (non-EV)
    if (b.includes('TATA') || /\b(ALTROZ|NEXON|PUNCH|TIAGO|TIGOR|XPRES|XPRESS|AERIS|AERIES|CURVV|CURRV|HARRIER|SAFARI|SIERRA)\b/i.test(combined)) {
      if (/\b(CURVV|CURRV|HARRIER|SAFARI|SIERRA)\b/i.test(combined)) {
        return {
          cgst_percent: 20.00,
          sgst_percent: 20.00,
          total_gst_percent: 40.00,
          reason: 'Tata Motors 40% Slab (Curvv / Harrier / Safari / Sierra)',
        };
      }
      if (/\b(ALTROZ|NEXON|PUNCH|TIAGO|TIGOR|XPRES|XPRESS|AERIS|AERIES)\b/i.test(combined)) {
        return {
          cgst_percent: 9.00,
          sgst_percent: 9.00,
          total_gst_percent: 18.00,
          reason: 'Tata Motors 18% Slab (Altroz / Nexon / Punch / Tiago / Xpress / Aeris)',
        };
      }
      return { cgst_percent: 9.00, sgst_percent: 9.00, total_gst_percent: 18.00, reason: 'Tata Motors Standard 18% Default' };
    }

    // 5. Jeep / FCA SUVs -> 40%
    if (b.includes('FCA') || /\b(JEEP|COMPASS|MERIDIAN)\b/i.test(combined)) {
      return { cgst_percent: 20.00, sgst_percent: 20.00, total_gst_percent: 40.00, reason: 'Jeep / SUV 40% Slab' };
    }

    // 6. Hero MotoCorp 2-Wheelers -> 18% GST
    if (b.includes('HERO') || /\b(SPLENDOR|SPENDOR|HF\s*100|HF100|DELUXE|DELUX|PASSION|DESTINI|GLAMOUR|PLEASURE|PLEASRE|XOOM|XPULSE|XTREME|KARIZMA|MAVRICK)\b/i.test(combined)) {
      return {
        cgst_percent: 9.00,
        sgst_percent: 9.00,
        total_gst_percent: 18.00,
        reason: 'Hero 2-Wheeler (18% GST: 9% CGST + 9% SGST)',
      };
    }

    // Fallback default: 18% GST (9% CGST + 9% SGST)
    return {
      cgst_percent: 9.00,
      sgst_percent: 9.00,
      total_gst_percent: 18.00,
      reason: 'Standard Default (18% GST: 9% CGST + 9% SGST)',
    };
  }

  /**
   * Ensures a single vehicle model/variant/fuel/state combination exists in `vehicle_gst_rates`.
   * Safe against concurrent calls and NEVER overwrites admin-edited CGST/SGST values.
   * Returns the matched or newly created row's GST rates.
   */
  static async ensureVehicleModelRegistered(input = {}, client = pool) {
    const tenant_id = input.tenant_id || 'bellad_and_company';
    const rawModel = String(input.model || '').trim();
    if (!rawModel || ['UNKNOWN', 'VEHICLE'].includes(rawModel.toUpperCase())) {
      const def = this.classifyDefaultGst(input);
      return { ...def, matched_row: null, source: 'fallback_generic' };
    }

    const brand_name = this.normalizeBrand(input.brand_name);
    const model = rawModel;
    const variant = String(input.variant || '').trim();
    const fuel_type = String(input.fuel_type || '').trim();
    const state = this.inferState(input);
    const source = input.source || 'appsheet_sync';

    try {
      // Check if an exact normalized record already exists
      const existing = await client.query(
        `SELECT *
         FROM vehicle_gst_rates
         WHERE tenant_id = $1
           AND UPPER(TRIM(brand_name)) = UPPER(TRIM($2))
           AND UPPER(TRIM(model)) = UPPER(TRIM($3))
           AND UPPER(TRIM(variant)) = UPPER(TRIM($4))
           AND UPPER(TRIM(fuel_type)) = UPPER(TRIM($5))
           AND UPPER(TRIM(state)) = UPPER(TRIM($6))
         LIMIT 1;`,
        [tenant_id, brand_name, model, variant, fuel_type, state]
      );

      if (existing.rows.length > 0) {
        const row = existing.rows[0];
        return {
          cgst_percent: Number(row.cgst_percent),
          sgst_percent: Number(row.sgst_percent),
          total_gst_percent: Number(row.total_gst_percent),
          matched_row: row,
          source: 'db_exact',
        };
      }

      // Compute default GST rates according to model/variant/fuel classification
      const classified = this.classifyDefaultGst({ brand_name, model, variant, fuel_type });

      // Use SAVEPOINT inside caller transaction if client !== pool so any edge failure never poisons caller txn
      const useSavepoint = client !== pool;
      if (useSavepoint) await client.query('SAVEPOINT sp_gst_upsert');
      try {
        await client.query(
          `INSERT INTO vehicle_gst_rates (
             tenant_id, brand_name, model, variant, fuel_type, state,
             cgst_percent, sgst_percent, total_gst_percent, source, notes, created_by, updated_by
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Auto-Sync', 'Auto-Sync')
           ON CONFLICT (
             tenant_id,
             UPPER(TRIM(brand_name)),
             UPPER(TRIM(model)),
             UPPER(TRIM(variant)),
             UPPER(TRIM(fuel_type)),
             UPPER(TRIM(state))
           ) DO NOTHING;`,
          [
            tenant_id,
            brand_name,
            model,
            variant,
            fuel_type,
            state,
            classified.cgst_percent,
            classified.sgst_percent,
            classified.total_gst_percent,
            source,
            classified.reason,
          ]
        );
        if (useSavepoint) await client.query('RELEASE SAVEPOINT sp_gst_upsert');
      } catch (insErr) {
        if (useSavepoint) await client.query('ROLLBACK TO SAVEPOINT sp_gst_upsert');
        throw insErr;
      }

      const fetched = await client.query(
        `SELECT *
         FROM vehicle_gst_rates
         WHERE tenant_id = $1
           AND UPPER(TRIM(brand_name)) = UPPER(TRIM($2))
           AND UPPER(TRIM(model)) = UPPER(TRIM($3))
           AND UPPER(TRIM(variant)) = UPPER(TRIM($4))
           AND UPPER(TRIM(fuel_type)) = UPPER(TRIM($5))
           AND UPPER(TRIM(state)) = UPPER(TRIM($6))
         LIMIT 1;`,
        [tenant_id, brand_name, model, variant, fuel_type, state]
      );

      const row = fetched.rows[0] || null;
      return {
        cgst_percent: row ? Number(row.cgst_percent) : classified.cgst_percent,
        sgst_percent: row ? Number(row.sgst_percent) : classified.sgst_percent,
        total_gst_percent: row ? Number(row.total_gst_percent) : classified.total_gst_percent,
        matched_row: row,
        source: row ? 'auto_registered' : 'classifier_default',
      };
    } catch (err) {
      // Never break main vehicle sync if table doesn't exist yet during early boot/migrations
      console.warn('[VehicleGstService.ensureVehicleModelRegistered Warning]:', err.message);
      const def = this.classifyDefaultGst(input);
      return { ...def, matched_row: null, source: 'classifier_fallback' };
    }
  }

  /**
   * Resolves effective CGST / SGST / Total GST % for a vehicle using priority hierarchy:
   *   1. Exact (brand, model, variant, fuel_type, state)
   *   2. Wildcard variant ('ALL' or '') with matching (brand, model, fuel_type, state)
   *   3. Wildcard variant + fuel_type ('ALL' or '') with matching (brand, model, state)
   *   4. Brand-wide wildcard (model = 'ALL', fuel_type = 'EV'/'ALL')
   *   5. Auto-register exact combo from classifier & return
   */
  static async resolveGstRate(input = {}, client = pool) {
    const tenant_id = input.tenant_id || 'bellad_and_company';
    const brand_name = this.normalizeBrand(input.brand_name);
    const model = String(input.model || '').trim();
    const variant = String(input.variant || '').trim();
    const fuel_type = String(input.fuel_type || '').trim();
    const state = this.inferState(input);

    try {
      // First check exact match, then hierarchical wildcard matches in vehicle_gst_rates
      const res = await client.query(
        `SELECT *,
           CASE
             WHEN UPPER(TRIM(brand_name)) = UPPER(TRIM($2))
              AND UPPER(TRIM(model)) = UPPER(TRIM($3))
              AND UPPER(TRIM(variant)) = UPPER(TRIM($4))
              AND UPPER(TRIM(fuel_type)) = UPPER(TRIM($5))
              AND UPPER(TRIM(state)) = UPPER(TRIM($6)) THEN 1
             WHEN UPPER(TRIM(brand_name)) = UPPER(TRIM($2))
              AND UPPER(TRIM(model)) = UPPER(TRIM($3))
              AND UPPER(TRIM(variant)) = UPPER(TRIM($4))
              AND UPPER(TRIM(fuel_type)) = UPPER(TRIM($5))
              AND UPPER(TRIM(state)) IN ('ALL', 'KARNATAKA') THEN 2
             WHEN UPPER(TRIM(brand_name)) = UPPER(TRIM($2))
              AND UPPER(TRIM(model)) = UPPER(TRIM($3))
              AND UPPER(TRIM(variant)) IN ('', 'ALL')
              AND UPPER(TRIM(fuel_type)) = UPPER(TRIM($5)) THEN 3
             WHEN UPPER(TRIM(brand_name)) = UPPER(TRIM($2))
              AND UPPER(TRIM(model)) = UPPER(TRIM($3))
              AND UPPER(TRIM(variant)) IN ('', 'ALL')
              AND UPPER(TRIM(fuel_type)) IN ('', 'ALL') THEN 4
             WHEN UPPER(TRIM(brand_name)) = UPPER(TRIM($2))
              AND UPPER(TRIM(model)) = 'ALL'
              AND UPPER(TRIM(fuel_type)) IN (UPPER(TRIM($5)), 'ALL', '') THEN 5
             ELSE 99
           END AS match_rank
         FROM vehicle_gst_rates
         WHERE tenant_id = $1
           AND is_active = true
           AND UPPER(TRIM(brand_name)) = UPPER(TRIM($2))
           AND (UPPER(TRIM(model)) = UPPER(TRIM($3)) OR UPPER(TRIM(model)) = 'ALL')
         ORDER BY match_rank ASC, updated_at DESC
         LIMIT 1;`,
        [tenant_id, brand_name, model, variant, fuel_type, state]
      );

      if (res.rows.length > 0 && res.rows[0].match_rank <= 2) {
        const row = res.rows[0];
        return {
          cgst_percent: Number(row.cgst_percent),
          sgst_percent: Number(row.sgst_percent),
          total_gst_percent: Number(row.total_gst_percent),
          matched_row: row,
          source: 'db_exact',
        };
      }

      // If model is specific and not yet stored with exact variant/fuel, auto-register it so it shows in Admin table
      if (model && !['UNKNOWN', 'VEHICLE', 'ALL'].includes(model.toUpperCase())) {
        const autoReg = await this.ensureVehicleModelRegistered(
          { tenant_id, brand_name, model, variant, fuel_type, state, source: 'appsheet_sync' },
          client
        );
        if (autoReg && autoReg.matched_row) {
          return autoReg;
        }
      }

      if (res.rows.length > 0 && res.rows[0].match_rank < 99) {
        const row = res.rows[0];
        return {
          cgst_percent: Number(row.cgst_percent),
          sgst_percent: Number(row.sgst_percent),
          total_gst_percent: Number(row.total_gst_percent),
          matched_row: row,
          source: 'db_wildcard',
        };
      }
    } catch (err) {
      console.warn('[VehicleGstService.resolveGstRate Warning]:', err.message);
    }

    const def = this.classifyDefaultGst({ brand_name, model, variant, fuel_type });
    return { ...def, matched_row: null, source: 'classifier_default' };
  }

  /**
   * Scans ALL vehicles already in `vehicles` plus canonical baseline models and upserts missing entries
   * into `vehicle_gst_rates` (never overwriting existing admin-edited entries).
   */
  static async syncFromVehiclesTable(tenant_id = 'bellad_and_company', client = pool) {
    let insertedFromDb = 0;
    let insertedCanonical = 0;

    // 1. Seed canonical model list first
    for (const item of CANONICAL_BASELINE_MODELS) {
      const res = await client.query(
        `INSERT INTO vehicle_gst_rates (
           tenant_id, brand_name, model, variant, fuel_type, state,
           cgst_percent, sgst_percent, total_gst_percent, source, notes, created_by, updated_by
         )
         VALUES ($1, $2, $3, $4, $5, 'Karnataka', $6, $7, $8, 'baseline_seed', 'Initial policy preset', 'System', 'System')
         ON CONFLICT (
           tenant_id,
           UPPER(TRIM(brand_name)),
           UPPER(TRIM(model)),
           UPPER(TRIM(variant)),
           UPPER(TRIM(fuel_type)),
           UPPER(TRIM(state))
         ) DO NOTHING;`,
        [
          tenant_id,
          item.brand_name,
          item.model,
          item.variant,
          item.fuel_type,
          item.cgst,
          item.sgst,
          item.cgst + item.sgst,
        ]
      );
      insertedCanonical += res.rowCount || 0;
    }

    // 2. Pull every distinct (brand_name, model, variant, fuel_type, inferred state) from vehicles
    const distinctRes = await client.query(
      `SELECT DISTINCT
         UPPER(COALESCE(NULLIF(TRIM(brand_name), ''), '')) AS brand_name,
         TRIM(model) AS model,
         COALESCE(TRIM(variant), '') AS variant,
         COALESCE(TRIM(fuel_type), '') AS fuel_type,
         MAX(COALESCE(branch_address, branch_name, vehicle_city, '')) AS loc_hint
       FROM vehicles
       WHERE tenant_id = $1
         AND model IS NOT NULL
         AND TRIM(model) != ''
         AND UPPER(TRIM(model)) NOT IN ('UNKNOWN', 'VEHICLE')
       GROUP BY 1, 2, 3, 4;`,
      [tenant_id]
    );

    // Batch insert cleanly inside one statement chunks or loop with ON CONFLICT DO NOTHING
    const existingSetRes = await client.query(
      `SELECT UPPER(TRIM(brand_name)) || '||' || UPPER(TRIM(model)) || '||' || UPPER(TRIM(variant)) || '||' || UPPER(TRIM(fuel_type)) || '||' || UPPER(TRIM(state)) AS key
       FROM vehicle_gst_rates
       WHERE tenant_id = $1;`,
      [tenant_id]
    );
    const existingKeys = new Set(existingSetRes.rows.map((r) => r.key));

    const toInsert = [];
    for (const v of distinctRes.rows) {
      const state = this.inferState({ branch_address: v.loc_hint });
      const key = `${v.brand_name.toUpperCase()}||${v.model.toUpperCase()}||${v.variant.toUpperCase()}||${v.fuel_type.toUpperCase()}||${state.toUpperCase()}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);

      const classified = this.classifyDefaultGst({
        brand_name: v.brand_name,
        model: v.model,
        variant: v.variant,
        fuel_type: v.fuel_type,
      });

      toInsert.push({
        tenant_id,
        brand_name: v.brand_name,
        model: v.model,
        variant: v.variant,
        fuel_type: v.fuel_type,
        state,
        cgst: classified.cgst_percent,
        sgst: classified.sgst_percent,
        total: classified.total_gst_percent,
        notes: classified.reason,
      });
    }

    // Batch insert 200 rows at a time for speed
    const CHUNK = 200;
    for (let i = 0; i < toInsert.length; i += CHUNK) {
      const slice = toInsert.slice(i, i + CHUNK);
      const values = [];
      const placeholders = slice.map((r, idx) => {
        const base = idx * 10;
        values.push(
          r.tenant_id,
          r.brand_name,
          r.model,
          r.variant,
          r.fuel_type,
          r.state,
          r.cgst,
          r.sgst,
          r.total,
          r.notes
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, 'appsheet_sync', $${base + 10}, 'AppSheet Auto-Sync', 'AppSheet Auto-Sync')`;
      });

      const insRes = await client.query(
        `INSERT INTO vehicle_gst_rates (
           tenant_id, brand_name, model, variant, fuel_type, state,
           cgst_percent, sgst_percent, total_gst_percent, source, notes, created_by, updated_by
         )
         VALUES ${placeholders.join(', ')}
         ON CONFLICT (
           tenant_id,
           UPPER(TRIM(brand_name)),
           UPPER(TRIM(model)),
           UPPER(TRIM(variant)),
           UPPER(TRIM(fuel_type)),
           UPPER(TRIM(state))
         ) DO NOTHING;`,
        values
      );
      insertedFromDb += insRes.rowCount || 0;
    }

    return {
      inserted_from_vehicles: insertedFromDb,
      inserted_canonical: insertedCanonical,
      total_distinct_scanned: distinctRes.rows.length,
    };
  }

  /**
   * Lists GST rate entries with search/filter + vehicle usage count + KPI summary stats.
   */
  static async listRates({
    tenant_id = 'bellad_and_company',
    brand,
    fuel_type,
    gst_slab,
    state,
    search,
    limit = 100,
    offset = 0,
  }) {
    const params = [tenant_id];
    const whereClauses = ['g.tenant_id = $1'];

    if (brand && brand !== 'ALL') {
      params.push(brand.trim());
      whereClauses.push(`UPPER(TRIM(g.brand_name)) = UPPER(TRIM($${params.length}))`);
    }

    if (fuel_type && fuel_type !== 'ALL') {
      const fUp = fuel_type.trim().toUpperCase();
      if (fUp === 'EV') {
        whereClauses.push(`(UPPER(g.fuel_type) LIKE '%EV%' OR UPPER(g.fuel_type) LIKE '%ELECTRI%')`);
      } else {
        params.push(fUp);
        whereClauses.push(`UPPER(TRIM(g.fuel_type)) = $${params.length}`);
      }
    }

    if (gst_slab && gst_slab !== 'ALL') {
      params.push(Number(gst_slab));
      whereClauses.push(`ROUND(g.total_gst_percent) = ROUND($${params.length}::numeric)`);
    }

    if (state && state !== 'ALL') {
      params.push(state.trim());
      whereClauses.push(`UPPER(TRIM(g.state)) = UPPER(TRIM($${params.length}))`);
    }

    if (search && search.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      whereClauses.push(`(
        LOWER(g.brand_name) LIKE $${params.length} OR
        LOWER(g.model) LIKE $${params.length} OR
        LOWER(g.variant) LIKE $${params.length} OR
        LOWER(g.fuel_type) LIKE $${params.length} OR
        LOWER(g.state) LIKE $${params.length} OR
        LOWER(COALESCE(g.notes, '')) LIKE $${params.length}
      )`);
    }

    const whereSql = whereClauses.join(' AND ');

    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS total FROM vehicle_gst_rates g WHERE ${whereSql};`,
      params
    );

    const safeLimit = Math.min(500, Math.max(1, parseInt(limit, 10) || 100));
    const safeOffset = Math.max(0, parseInt(offset, 10) || 0);
    const listParams = [...params, safeLimit, safeOffset];

    const rowsRes = await pool.query(
      `SELECT g.*,
         COALESCE(vc.veh_cnt, 0)::int AS vehicle_count
       FROM vehicle_gst_rates g
       LEFT JOIN (
         SELECT
           UPPER(COALESCE(NULLIF(TRIM(brand_name), ''), '')) AS b_key,
           UPPER(TRIM(model)) AS m_key,
           UPPER(COALESCE(TRIM(variant), '')) AS v_key,
           UPPER(COALESCE(TRIM(fuel_type), '')) AS f_key,
           COUNT(*)::int AS veh_cnt
         FROM vehicles
         WHERE tenant_id = $1 AND model IS NOT NULL
         GROUP BY 1, 2, 3, 4
       ) vc
         ON UPPER(TRIM(g.brand_name)) = vc.b_key
        AND UPPER(TRIM(g.model)) = vc.m_key
        AND UPPER(TRIM(g.variant)) = vc.v_key
        AND UPPER(TRIM(g.fuel_type)) = vc.f_key
       WHERE ${whereSql}
       ORDER BY vc.veh_cnt DESC NULLS LAST, g.brand_name ASC, g.model ASC, g.variant ASC, g.fuel_type ASC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length};`,
      listParams
    );

    const statsRes = await pool.query(
      `SELECT
         COUNT(*)::int AS total_rows,
         COUNT(CASE WHEN ROUND(total_gst_percent) = 5 AND is_active THEN 1 END)::int AS ev_5_count,
         COUNT(CASE WHEN ROUND(total_gst_percent) = 18 AND is_active THEN 1 END)::int AS std_18_count,
         COUNT(CASE WHEN ROUND(total_gst_percent) = 40 AND is_active THEN 1 END)::int AS luxury_40_count,
         COUNT(CASE WHEN ROUND(total_gst_percent) NOT IN (5, 18, 40) AND is_active THEN 1 END)::int AS other_count,
         COUNT(DISTINCT NULLIF(UPPER(TRIM(brand_name)), ''))::int AS distinct_brands,
         COUNT(DISTINCT UPPER(TRIM(model)))::int AS distinct_models
       FROM vehicle_gst_rates
       WHERE tenant_id = $1;`,
      [tenant_id]
    );

    const brandsRes = await pool.query(
      `SELECT DISTINCT UPPER(TRIM(brand_name)) AS brand_name
       FROM vehicle_gst_rates
       WHERE tenant_id = $1 AND TRIM(brand_name) != ''
       ORDER BY 1 ASC;`,
      [tenant_id]
    );

    return {
      rows: rowsRes.rows,
      total: countRes.rows[0]?.total || 0,
      stats: statsRes.rows[0] || {},
      brands: brandsRes.rows.map((r) => r.brand_name),
    };
  }

  /**
   * Creates or updates a GST rate row (Admin UI "+ Add New Model / Variant" or Edit).
   */
  static async saveRate({
    id,
    tenant_id = 'bellad_and_company',
    brand_name = '',
    model,
    variant = '',
    fuel_type = '',
    state = 'Karnataka',
    cgst_percent,
    sgst_percent,
    is_active = true,
    notes = '',
    updated_by = 'Admin',
  }) {
    if (!model || !String(model).trim()) {
      throw new Error('Model name is required.');
    }

    const cgst = Math.max(0, Math.min(50, Number(cgst_percent ?? 0)));
    const sgst = Math.max(0, Math.min(50, Number(sgst_percent ?? 0)));
    if (isNaN(cgst) || isNaN(sgst)) {
      throw new Error('CGST and SGST must be valid numbers.');
    }
    const totalGst = Number((cgst + sgst).toFixed(2));

    const cleanBrand = this.normalizeBrand(brand_name);
    const cleanModel = String(model).trim();
    const cleanVariant = String(variant || '').trim();
    const cleanFuel = String(fuel_type || '').trim();
    const cleanState = String(state || 'Karnataka').trim() || 'Karnataka';

    if (id) {
      const updRes = await pool.query(
        `UPDATE vehicle_gst_rates
         SET brand_name = $1,
             model = $2,
             variant = $3,
             fuel_type = $4,
             state = $5,
             cgst_percent = $6,
             sgst_percent = $7,
             total_gst_percent = $8,
             is_active = $9,
             notes = COALESCE(NULLIF($10, ''), notes),
             updated_by = $11,
             updated_at = NOW()
         WHERE id = $12 AND tenant_id = $13
         RETURNING *;`,
        [
          cleanBrand,
          cleanModel,
          cleanVariant,
          cleanFuel,
          cleanState,
          cgst,
          sgst,
          totalGst,
          is_active !== false,
          notes || '',
          updated_by,
          id,
          tenant_id,
        ]
      );
      if (updRes.rowCount === 0) {
        throw new Error(`GST rate row with ID ${id} not found.`);
      }
      return updRes.rows[0];
    }

    const insRes = await pool.query(
      `INSERT INTO vehicle_gst_rates (
         tenant_id, brand_name, model, variant, fuel_type, state,
         cgst_percent, sgst_percent, total_gst_percent, is_active, source, notes, created_by, updated_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'manual', $11, $12, $12)
       ON CONFLICT (
         tenant_id,
         UPPER(TRIM(brand_name)),
         UPPER(TRIM(model)),
         UPPER(TRIM(variant)),
         UPPER(TRIM(fuel_type)),
         UPPER(TRIM(state))
       ) DO UPDATE SET
         cgst_percent = EXCLUDED.cgst_percent,
         sgst_percent = EXCLUDED.sgst_percent,
         total_gst_percent = EXCLUDED.total_gst_percent,
         is_active = EXCLUDED.is_active,
         notes = COALESCE(NULLIF(EXCLUDED.notes, ''), vehicle_gst_rates.notes),
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()
       RETURNING *;`,
      [
        tenant_id,
        cleanBrand,
        cleanModel,
        cleanVariant,
        cleanFuel,
        cleanState,
        cgst,
        sgst,
        totalGst,
        is_active !== false,
        notes || `${cleanBrand} ${cleanModel} (${totalGst}% GST)`,
        updated_by,
      ]
    );

    return insRes.rows[0];
  }

  static async deleteRate(id, tenant_id = 'bellad_and_company') {
    const res = await pool.query(
      `DELETE FROM vehicle_gst_rates WHERE id = $1 AND tenant_id = $2 RETURNING *;`,
      [id, tenant_id]
    );
    if (res.rowCount === 0) {
      throw new Error(`GST rate row with ID ${id} not found.`);
    }
    return res.rows[0];
  }

  /**
   * Pure matching helper over a pre-loaded list of `vehicle_gst_rates` rows.
   * Priority:
   *   1. Exact (brand, model, variant, fuel_type, state)
   *   2. Matching (brand, model, variant, fuel_type) + Karnataka/ALL state
   *   3. Matching (brand, model, variant in ''/ALL, fuel_type)
   *   4. Matching (brand, model, variant in ''/ALL, fuel_type in ''/ALL)
   *   5. Brand wildcard (model = 'ALL')
   *   6. Model+Fuel match ignoring empty/variant brand differences
   *   7. Classifier default (classifyDefaultGst)
   */
  static matchGstFromRows(veh = {}, gstRows = []) {
    const b = this.normalizeBrand(veh.brand_name || veh.brand);
    const m = String(veh.model || '').trim().toUpperCase();
    const v = String(veh.variant || veh.varient || '').trim().toUpperCase();
    const f = String(veh.fuel_type || '').trim().toUpperCase();
    const st = this.inferState(veh).toUpperCase();

    let bestRow = null;
    let bestRank = 99;

    for (const r of gstRows) {
      const rb = String(r.brand_name || '').trim().toUpperCase();
      const rm = String(r.model || '').trim().toUpperCase();
      const rv = String(r.variant || '').trim().toUpperCase();
      const rf = String(r.fuel_type || '').trim().toUpperCase();
      const rst = String(r.state || 'Karnataka').trim().toUpperCase();

      const brandMatches = rb === b || (!b && rb === '');
      const modelMatches = rm === m;

      let rank = 99;
      if (brandMatches && modelMatches && rv === v && rf === f && rst === st) rank = 1;
      else if (brandMatches && modelMatches && rv === v && rf === f && (rst === 'KARNATAKA' || rst === 'ALL')) rank = 2;
      else if (brandMatches && modelMatches && (rv === '' || rv === 'ALL') && rf === f) rank = 3;
      else if (brandMatches && modelMatches && (rv === '' || rv === 'ALL') && (rf === '' || rf === 'ALL')) rank = 4;
      else if (brandMatches && rm === 'ALL' && (rf === f || rf === 'ALL' || rf === '')) rank = 5;
      else if (modelMatches && rf === f && (rv === v || rv === '' || rv === 'ALL')) rank = 6;

      if (rank < bestRank) {
        bestRank = rank;
        bestRow = r;
        if (rank === 1) break;
      }
    }

    if (bestRow) {
      return {
        cgst_percent: Number(bestRow.cgst_percent),
        sgst_percent: Number(bestRow.sgst_percent),
        total_gst_percent: Number(bestRow.total_gst_percent),
        matched_row: bestRow,
        source: bestRank <= 2 ? 'db_exact' : 'db_wildcard',
      };
    }

    const def = this.classifyDefaultGst({ brand_name: b, model: m, variant: v, fuel_type: f });
    return {
      ...def,
      matched_row: null,
      source: 'classifier_default',
    };
  }

  /**
   * Batch resolves GST rates from `vehicle_gst_rates` for an array of vehicle objects in a single SQL query.
   * Returns an array aligned by index with `{ cgst_percent, sgst_percent, total_gst_percent, source }`.
   */
  static async resolveGstRatesForVehicles(vehicles = [], tenant_id = 'bellad_and_company', client = pool) {
    if (!Array.isArray(vehicles) || vehicles.length === 0) return [];

    const modelSet = new Set(['ALL']);
    for (const veh of vehicles) {
      const m = String(veh?.model || '').trim().toUpperCase();
      if (m) modelSet.add(m);
    }

    let rows = [];
    try {
      const res = await client.query(
        `SELECT id, brand_name, model, variant, fuel_type, state, cgst_percent, sgst_percent, total_gst_percent
         FROM vehicle_gst_rates
         WHERE tenant_id = $1
           AND is_active = true
           AND UPPER(TRIM(model)) = ANY($2::text[])
         ORDER BY updated_at DESC;`,
        [tenant_id, Array.from(modelSet)]
      );
      rows = res.rows;
    } catch (err) {
      console.warn('[VehicleGstService.resolveGstRatesForVehicles Warning]:', err.message);
    }

    return vehicles.map((veh) => this.matchGstFromRows(veh, rows));
  }
}

module.exports = VehicleGstService;
