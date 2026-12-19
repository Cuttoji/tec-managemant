-- Phase 2: split page counters into black/white and colour, and link a counter
-- to the maintenance job that recorded it (Phase 2.1).

-- AlterTable
ALTER TABLE `PageCounterLog`
    ADD COLUMN `totalBw` INTEGER NULL,
    ADD COLUMN `totalColor` INTEGER NULL,
    ADD COLUMN `maintenanceId` INTEGER NULL;

-- Backfill existing rows: no colour data was recorded for legacy rows, so the
-- whole total is treated as black/white (rule 2.1: totalBw = total, totalColor = 0).
UPDATE `PageCounterLog` SET `totalBw` = `total`, `totalColor` = 0 WHERE `totalBw` IS NULL;

-- AddForeignKey
ALTER TABLE `PageCounterLog`
    ADD CONSTRAINT `PageCounterLog_maintenanceId_fkey`
    FOREIGN KEY (`maintenanceId`) REFERENCES `MaintenanceLog`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
