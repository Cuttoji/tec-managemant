/**
 * loaner.ts — Loaner loan engine (Phase 5)
 *
 * Helpers take a Prisma transaction client so the caller can run the
 * whole operation inside a single `db.$transaction(...)`.
 */
import type { Prisma } from '@prisma/client';
import { ApiError } from './apiAuth';

export type LoanerTx = Prisma.TransactionClient;

export type LoanerStatus = 'LOANED' | 'RETURNED' | 'OVERDUE';

export interface CreateLoanerLoanInput {
  assetId: number;
  technicianId: number;
  dueDate?: string | null;
  notes?: string | null;
  createdBy: number;
}

/** Create a new loaner loan. Asset must exist and be active; technician
 *  must exist, be active, and have role TECHNICIAN. */
export async function createLoanerLoan(tx: LoanerTx, input: CreateLoanerLoanInput) {
  const { assetId, technicianId, dueDate, notes, createdBy } = input;

  const asset = await tx.asset.findUnique({
    where: { id: assetId },
    select: { id: true, isActive: true },
  });
  if (!asset) throw new ApiError(404, 'Asset not found');
  if (!asset.isActive) throw new ApiError(409, 'Asset is not active');

  const technician = await tx.user.findUnique({
    where: { id: technicianId },
    select: { id: true, role: true, isActive: true },
  });
  if (!technician) throw new ApiError(404, 'Technician not found');
  if (!technician.isActive) throw new ApiError(409, 'Technician is not active');
  if (technician.role !== 'TECHNICIAN') {
    throw new ApiError(400, 'Only a TECHNICIAN can borrow a loaner asset');
  }

  const loan = await tx.loanerLoan.create({
    data: {
      assetId,
      technicianId,
      dueDate: dueDate ? new Date(dueDate) : null,
      notes: notes ?? null,
      status: 'LOANED',
      createdBy,
    },
    include: {
      asset: { select: { id: true, assetTag: true, serialNumber: true, model: true, type: true } },
      technician: { select: { id: true, name: true, email: true } },
    },
  });

  return { loan };
}

export interface ReturnLoanerLoanInput {
  notes?: string | null;
}

/** Mark a loaner loan as RETURNED. Only LOANED loans can be returned. */
export async function returnLoanerLoan(
  tx: LoanerTx,
  loanId: number,
  input: ReturnLoanerLoanInput,
) {
  const existing = await tx.loanerLoan.findUnique({
    where: { id: loanId },
    select: { id: true, status: true },
  });
  if (!existing) throw new ApiError(404, 'Loaner loan not found');
  if (existing.status !== 'LOANED') {
    throw new ApiError(409, 'Only a loaned asset can be returned');
  }

  const loan = await tx.loanerLoan.update({
    where: { id: loanId },
    data: {
      status: 'RETURNED',
      returnedAt: new Date(),
      notes: input.notes ?? null,
    },
    include: {
      asset: { select: { id: true, assetTag: true, serialNumber: true, model: true, type: true } },
      technician: { select: { id: true, name: true, email: true } },
    },
  });

  return { loan };
}

/** Get all loaner loans with optional status filter. */
export async function listLoanerLoans(tx: LoanerTx, status?: LoanerStatus) {
  const where = status ? { status } : {};
  return tx.loanerLoan.findMany({
    where,
    include: {
      asset: { select: { id: true, assetTag: true, serialNumber: true, model: true, type: true } },
      technician: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
}
