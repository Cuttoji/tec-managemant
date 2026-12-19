-- Phase 0 schema fixes
-- 0.2: widen column types that may exceed VARCHAR limits
-- 0.3: add Asset.brand, migrate data from MaintenanceLog.brand

-- 0.2 ─────────────────────────────────────────────────────────────────────────

-- AssetImage.url: may hold full URLs or base64 data URIs — use LONGTEXT
ALTER TABLE `AssetImage`
    MODIFY COLUMN `url` LONGTEXT NOT NULL;

-- ImportLog.parsed: JSON snapshot of full import — use LONGTEXT
ALTER TABLE `ImportLog`
    MODIFY COLUMN `parsed` LONGTEXT NULL;

-- Location.mapImageUrl: filesystem path or URL, rarely large but can be a path.
-- TEXT (64 KB) is more than enough; keep existing data intact.
ALTER TABLE `Location`
    MODIFY COLUMN `mapImageUrl` TEXT NULL;

-- 0.3 ─────────────────────────────────────────────────────────────────────────

-- Add Asset.brand — nullable, max 200 chars (same as model)
ALTER TABLE `Asset`
    ADD COLUMN `brand` VARCHAR(200) NULL AFTER `model`;

-- Migrate existing brand data from maintenance logs to the asset.
-- Use the most recent non-null brand value per asset.
UPDATE `Asset` a
JOIN (
    SELECT
        m.assetId,
        m.brand
    FROM `MaintenanceLog` m
    INNER JOIN (
        SELECT assetId, MAX(id) AS maxId
        FROM   `MaintenanceLog`
        WHERE  brand IS NOT NULL AND brand <> ''
        GROUP  BY assetId
    ) latest ON m.id = latest.maxId
) src ON a.id = src.assetId
SET a.brand = src.brand
WHERE a.brand IS NULL;

-- Note: MaintenanceLog.brand is kept for now (Phase 0.3 only adds Asset.brand).
-- The column will be removed in a follow-up migration once the UI stops writing it.
