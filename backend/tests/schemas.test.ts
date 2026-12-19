import { describe, it, expect } from 'vitest';
import {
  registerSchema,
  createAssetSchema,
  completeMaintenanceSchema,
  addComponentSchema,
  createMaintenanceSchema,
  updateRepairDetailsSchema,
} from '@/lib/schemas';

describe('registerSchema', () => {
  it('accepts a valid payload', () => {
    const r = registerSchema.safeParse({ email: 'a@b.com', password: 'secret1' });
    expect(r.success).toBe(true);
  });

  it('strips a supplied role so a public caller cannot self-escalate to ADMIN', () => {
    const r = registerSchema.parse({ email: 'a@b.com', password: 'secret1', role: 'ADMIN' });
    expect(r).not.toHaveProperty('role');
  });

  it('rejects a short password', () => {
    expect(registerSchema.safeParse({ email: 'a@b.com', password: '123' }).success).toBe(false);
  });

  it('rejects an invalid email', () => {
    expect(registerSchema.safeParse({ email: 'nope', password: 'secret1' }).success).toBe(false);
  });
});

describe('createAssetSchema', () => {
  it('accepts a known asset type', () => {
    expect(createAssetSchema.safeParse({ type: 'PRINTER' }).success).toBe(true);
  });

  it('rejects an unknown asset type', () => {
    expect(createAssetSchema.safeParse({ type: 'PHONE' }).success).toBe(false);
  });
});

describe('completeMaintenanceSchema', () => {
  it('requires repairDetails', () => {
    expect(completeMaintenanceSchema.safeParse({}).success).toBe(false);
    expect(completeMaintenanceSchema.safeParse({ repairDetails: 'fixed the fuser' }).success).toBe(true);
  });
});

describe('addComponentSchema', () => {
  it('rejects quantity below 1', () => {
    expect(addComponentSchema.safeParse({ part: 'fuser unit', quantity: 0 }).success).toBe(false);
  });

  it('accepts a valid component', () => {
    expect(addComponentSchema.safeParse({ part: 'fuser unit', quantity: 1 }).success).toBe(true);
  });
});

describe('maintenance requester and cost validation', () => {
  it('accepts requester details and a valid maintenance creation payload', () => {
    expect(createMaintenanceSchema.safeParse({
      assetId: 1,
      issueDetails: 'Printer is jammed',
      requesterName: 'Requester',
      requesterContact: '555-0100',
    }).success).toBe(true);
  });

  it('accepts a cost with two decimal places and rejects invalid precision or negatives', () => {
    expect(updateRepairDetailsSchema.safeParse({ cost: 0.29 }).success).toBe(true);
    expect(updateRepairDetailsSchema.safeParse({ cost: 12.345 }).success).toBe(false);
    expect(updateRepairDetailsSchema.safeParse({ cost: -1 }).success).toBe(false);
  });
});
