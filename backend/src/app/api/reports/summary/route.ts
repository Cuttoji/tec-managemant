import { db } from '@/lib/db';
import { handle, ok, err } from '@/lib/apiResponse';
import { requireApiAuth } from '@/lib/apiAuth';

// GET /api/reports/summary — ข้อมูลสรุปรายงานทุกโมดูล (สิทธิ์: auth)
export const GET = handle(async (req: Request) => {
  await requireApiAuth(req);

  const [
    totalAssets,
    needsReviewAssets,
    activeAssets,
    retiredAssets,
    openMaintenance,
    inProgressMaintenance,
    completedMaintenance,
    reviewedMaintenance,
    totalParts,
    loanBalances,
    totalLoans,
    loanedLoans,
    returnedLoans,
    overdueLoans,
  ] = await Promise.all([
    db.asset.count(),
    db.asset.count({ where: { needsReview: true } }),
    db.asset.count({ where: { isActive: true, retiredAt: null } }),
    db.asset.count({ where: { retiredAt: { not: null } } }),
    db.maintenanceLog.count({ where: { status: 'OPEN' } }),
    db.maintenanceLog.count({ where: { status: 'IN_PROGRESS' } }),
    db.maintenanceLog.count({ where: { status: 'COMPLETED' } }),
    db.maintenanceLog.count({ where: { status: 'REVIEWED' } }),
    db.part.count({ where: { isActive: true } }),
    db.stockBalance.findMany({
      where: { part: { minQty: { not: null } } },
      include: { part: { select: { minQty: true } } },
    }),
    db.loanerLoan.count(),
    db.loanerLoan.count({ where: { status: 'LOANED' } }),
    db.loanerLoan.count({ where: { status: 'RETURNED' } }),
    db.loanerLoan.count({ where: { status: 'OVERDUE' } }),
  ]);

  const lowStockCount = loanBalances.filter(
    (b) => b.part.minQty != null && b.qty <= b.part.minQty,
  ).length;

  return ok({
    assets: { total: totalAssets, needsReview: needsReviewAssets, active: activeAssets, retired: retiredAssets },
    maintenance: { open: openMaintenance, inProgress: inProgressMaintenance, completed: completedMaintenance, reviewed: reviewedMaintenance },
    stock: { totalParts: totalParts, lowStockCount: lowStockCount },
    loaner: { total: totalLoans, loaned: loanedLoans, returned: returnedLoans, overdue: overdueLoans },
    generatedAt: new Date().toISOString(),
  });
});
