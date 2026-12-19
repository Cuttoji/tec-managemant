-- Phase 0.3 (follow-up): brand now lives on Asset (Asset.brand).
-- The legacy MaintenanceLog.brand column is no longer written or read by the app,
-- so drop it. Data was already migrated in 20261219000000_phase0_schema_fixes.

ALTER TABLE `MaintenanceLog` DROP COLUMN `brand`;
