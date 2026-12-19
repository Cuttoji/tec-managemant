-- Add maintenance requester/contact and completion cost details.
ALTER TABLE `MaintenanceLog`
    ADD COLUMN `requesterName` VARCHAR(191) NULL,
    ADD COLUMN `requesterContact` VARCHAR(191) NULL,
    ADD COLUMN `cost` DECIMAL(12, 2) NULL;

-- Store maintenance images as validated data URLs until object storage is introduced.
CREATE TABLE `MaintenanceImage` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `maintenanceId` INTEGER NOT NULL,
    `url` LONGTEXT NOT NULL,
    `caption` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MaintenanceImage_maintenanceId_idx`(`maintenanceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `MaintenanceImage`
    ADD CONSTRAINT `MaintenanceImage_maintenanceId_fkey`
    FOREIGN KEY (`maintenanceId`) REFERENCES `MaintenanceLog`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;