-- Phase 1: contract pricing history, billing periods, and contracted quantity.
ALTER TABLE `Contract` ADD COLUMN `contractedQty` INTEGER NULL;

CREATE TABLE `ContractRate` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contractId` INTEGER NOT NULL,
    `pricePerPageBw` DECIMAL(12, 4) NOT NULL,
    `pricePerPageColor` DECIMAL(12, 4) NOT NULL,
    `effectiveFrom` DATETIME(3) NOT NULL,
    `effectiveTo` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    INDEX `ContractRate_contractId_effectiveFrom_idx`(`contractId`, `effectiveFrom`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `BillingPeriod` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `contractId` INTEGER NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `startDate` DATETIME(3) NOT NULL,
    `endDate` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    INDEX `BillingPeriod_contractId_startDate_idx`(`contractId`, `startDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `ContractRate`
    ADD CONSTRAINT `ContractRate_contractId_fkey`
    FOREIGN KEY (`contractId`) REFERENCES `Contract`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `BillingPeriod`
    ADD CONSTRAINT `BillingPeriod_contractId_fkey`
    FOREIGN KEY (`contractId`) REFERENCES `Contract`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;
