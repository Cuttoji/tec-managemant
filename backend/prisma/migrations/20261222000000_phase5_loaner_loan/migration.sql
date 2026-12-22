-- 20261222000000_phase5_loaner_loan
-- LoanerLoan: ติดตามการยืม-คืนครุภัณฑ์สำรอง (เครื่องยืม) ให้ช่าง

CREATE TABLE `LoanerLoan` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `assetId` INTEGER NOT NULL,
  `technicianId` INTEGER NOT NULL,
  `loanedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `dueDate` DATETIME(3),
  `returnedAt` DATETIME(3),
  `status` VARCHAR(191) NOT NULL DEFAULT 'LOANED',
  `notes` LONGTEXT,
  `createdBy` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE INDEX `LoanerLoan_assetId_idx` ON `LoanerLoan`(`assetId`);
CREATE INDEX `LoanerLoan_technicianId_idx` ON `LoanerLoan`(`technicianId`);
CREATE INDEX `LoanerLoan_status_idx` ON `LoanerLoan`(`status`);

ALTER TABLE `LoanerLoan` ADD CONSTRAINT `LoanerLoan_assetId_fkey`
  FOREIGN KEY (`assetId`) REFERENCES `Asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `LoanerLoan` ADD CONSTRAINT `LoanerLoan_technicianId_fkey`
  FOREIGN KEY (`technicianId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `LoanerLoan` ADD CONSTRAINT `LoanerLoan_createdBy_fkey`
  FOREIGN KEY (`createdBy`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
