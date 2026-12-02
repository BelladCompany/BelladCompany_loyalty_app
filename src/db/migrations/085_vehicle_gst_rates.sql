-- Migration: 085_vehicle_gst_rates.sql
-- Purpose: Store per-(brand, model, variant, fuel_type, state) CGST/SGST rates for all AppSheet & manual vehicles
--          so vehicle sale loyalty points are computed strictly on Pre-GST Net Ex-Showroom price.

CREATE TABLE IF NOT EXISTS vehicle_gst_rates (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL DEFAULT 'bellad_and_company',
    brand_name VARCHAR(120) NOT NULL DEFAULT '',
    model VARCHAR(150) NOT NULL,
    variant VARCHAR(200) NOT NULL DEFAULT '',
    fuel_type VARCHAR(80) NOT NULL DEFAULT '',
    state VARCHAR(80) NOT NULL DEFAULT 'Karnataka',
    cgst_percent NUMERIC(5,2) NOT NULL DEFAULT 9.00 CHECK (cgst_percent >= 0 AND cgst_percent <= 50),
    sgst_percent NUMERIC(5,2) NOT NULL DEFAULT 9.00 CHECK (sgst_percent >= 0 AND sgst_percent <= 50),
    total_gst_percent NUMERIC(5,2) NOT NULL DEFAULT 18.00 CHECK (total_gst_percent >= 0 AND total_gst_percent <= 100),
    is_active BOOLEAN NOT NULL DEFAULT true,
    source VARCHAR(40) NOT NULL DEFAULT 'manual',
    notes TEXT,
    created_by VARCHAR(100) DEFAULT 'System',
    updated_by VARCHAR(100) DEFAULT 'System',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Unique normalized key so case/whitespace variations from AppSheet never create duplicate rows
CREATE UNIQUE INDEX IF NOT EXISTS uq_vehicle_gst_rates_combo
ON vehicle_gst_rates (
    tenant_id,
    UPPER(TRIM(brand_name)),
    UPPER(TRIM(model)),
    UPPER(TRIM(variant)),
    UPPER(TRIM(fuel_type)),
    UPPER(TRIM(state))
);

CREATE INDEX IF NOT EXISTS idx_vehicle_gst_rates_lookup
ON vehicle_gst_rates (tenant_id, is_active, UPPER(TRIM(brand_name)), UPPER(TRIM(model)));

-- Add optional audit snapshot columns to sale_transactions (strictly additive & nullable)
ALTER TABLE sale_transactions ADD COLUMN IF NOT EXISTS gst_percent NUMERIC(5,2);
ALTER TABLE sale_transactions ADD COLUMN IF NOT EXISTS cgst_percent NUMERIC(5,2);
ALTER TABLE sale_transactions ADD COLUMN IF NOT EXISTS sgst_percent NUMERIC(5,2);
ALTER TABLE sale_transactions ADD COLUMN IF NOT EXISTS post_gst_net_ex_showroom_paise BIGINT;
ALTER TABLE sale_transactions ADD COLUMN IF NOT EXISTS pre_gst_net_ex_showroom_paise BIGINT;
