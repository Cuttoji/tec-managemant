-- Phase 3: stock core — parts catalogue, central + technician locations,
-- balances, FIFO lots, immutable movement ledger and supplier claims.

-- CreateTable
CREATE TABLE `Part` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(191) NOT NULL,
    `unit` VARCHAR(191) NOT NULL DEFAULT 'ชิ้น',
    `minQty` INTEGER NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Part_code_key`(`code`),
    INDEX `Part_kind_isActive_idx`(`kind`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StockLocation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `userId` INTEGER NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `StockLocation_userId_key`(`userId`),
    INDEX `StockLocation_type_isActive_idx`(`type`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StockBalance` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `partId` INTEGER NOT NULL,
    `locationId` INTEGER NOT NULL,
    `qty` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `StockBalance_partId_locationId_key`(`partId`, `locationId`),
    INDEX `StockBalance_locationId_idx`(`locationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StockLot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `partId` INTEGER NOT NULL,
    `locationId` INTEGER NOT NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `qtyRemaining` INTEGER NOT NULL,
    `unitCost` DECIMAL(12, 2) NOT NULL,
    `sourceLotId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `StockLot_partId_locationId_receivedAt_idx`(`partId`, `locationId`, `receivedAt`),
    INDEX `StockLot_sourceLotId_idx`(`sourceLotId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StockMovement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `type` VARCHAR(191) NOT NULL,
    `partId` INTEGER NOT NULL,
    `locationId` INTEGER NOT NULL,
    `qty` INTEGER NOT NULL,
    `balanceAfter` INTEGER NOT NULL,
    `unitCost` DECIMAL(12, 2) NULL,
    `lotId` INTEGER NULL,
    `maintenanceId` INTEGER NULL,
    `transferGroupId` VARCHAR(191) NULL,
    `reason` TEXT NULL,
    `createdBy` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `StockMovement_partId_createdAt_idx`(`partId`, `createdAt`),
    INDEX `StockMovement_locationId_createdAt_idx`(`locationId`, `createdAt`),
    INDEX `StockMovement_transferGroupId_idx`(`transferGroupId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ClaimRecord` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `claimNo` VARCHAR(191) NOT NULL,
    `supplierName` VARCHAR(191) NOT NULL,
    `partId` INTEGER NOT NULL,
    `qty` INTEGER NOT NULL,
    `sentAt` DATETIME(3) NOT NULL,
    `receivedAt` DATETIME(3) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `note` TEXT NULL,
    `createdBy` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ClaimRecord_status_idx`(`status`),
    INDEX `ClaimRecord_partId_idx`(`partId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `StockLocation`
    ADD CONSTRAINT `StockLocation_userId_fkey`
    FOREIGN KEY (`userId`) REFERENCES `User`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockBalance`
    ADD CONSTRAINT `StockBalance_partId_fkey`
    FOREIGN KEY (`partId`) REFERENCES `Part`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `StockBalance_locationId_fkey`
    FOREIGN KEY (`locationId`) REFERENCES `StockLocation`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockLot`
    ADD CONSTRAINT `StockLot_partId_fkey`
    FOREIGN KEY (`partId`) REFERENCES `Part`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `StockLot_locationId_fkey`
    FOREIGN KEY (`locationId`) REFERENCES `StockLocation`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `StockLot_sourceLotId_fkey`
    FOREIGN KEY (`sourceLotId`) REFERENCES `StockLot`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockMovement`
    ADD CONSTRAINT `StockMovement_partId_fkey`
    FOREIGN KEY (`partId`) REFERENCES `Part`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `StockMovement_locationId_fkey`
    FOREIGN KEY (`locationId`) REFERENCES `StockLocation`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `StockMovement_lotId_fkey`
    FOREIGN KEY (`lotId`) REFERENCES `StockLot`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT `StockMovement_maintenanceId_fkey`
    FOREIGN KEY (`maintenanceId`) REFERENCES `MaintenanceLog`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT `StockMovement_createdBy_fkey`
    FOREIGN KEY (`createdBy`) REFERENCES `User`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ClaimRecord`
    ADD CONSTRAINT `ClaimRecord_partId_fkey`
    FOREIGN KEY (`partId`) REFERENCES `Part`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `ClaimRecord_createdBy_fkey`
    FOREIGN KEY (`createdBy`) REFERENCES `User`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;
