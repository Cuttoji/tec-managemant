-- Add customer and service-contract ownership to assets and locations.
CREATE TABLE `Customer` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `contactName` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Customer_name_idx`(`name`),
    INDEX `Customer_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Contract` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `customerId` INTEGER NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NULL,
    `description` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Contract_customerId_idx`(`customerId`),
    INDEX `Contract_startDate_endDate_idx`(`startDate`, `endDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Asset`
    ADD COLUMN `customerId` INTEGER NULL,
    ADD COLUMN `contractId` INTEGER NULL,
    ADD INDEX `Asset_customerId_idx`(`customerId`),
    ADD INDEX `Asset_contractId_idx`(`contractId`);

ALTER TABLE `Location`
    ADD COLUMN `customerId` INTEGER NULL,
    ADD INDEX `Location_customerId_idx`(`customerId`);

ALTER TABLE `Contract`
    ADD CONSTRAINT `Contract_customerId_fkey`
    FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `Asset`
    ADD CONSTRAINT `Asset_customerId_fkey`
    FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `Asset_contractId_fkey`
    FOREIGN KEY (`contractId`) REFERENCES `Contract`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `Location`
    ADD CONSTRAINT `Location_customerId_fkey`
    FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;
