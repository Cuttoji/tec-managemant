import { describe, it, expect } from 'vitest';

import {
  claimSchema,
  partSchema,
  stockAdjustSchema,
  stockReceiveSchema,
  stockTransferSchema,
} from '@/lib/validators';

describe('partSchema', () => {
  it('ผ่านเมื่อกรอกข้อมูลครบ', () => {
    const result = partSchema.safeParse({
      code: 'P-001',
      name: 'ลูกกลิ้ง',
      kind: 'PART',
      unit: 'ชิ้น',
      minQty: 2,
      isActive: true,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.minQty).toBe(2);
      expect(result.data.isActive).toBe(true);
    }
  });

  it('ปฏิเสธเมื่อไม่กรอกรหัสหรือชื่อ', () => {
    const result = partSchema.safeParse({ code: '', name: '', kind: 'PART' });

    expect(result.success).toBe(false);
  });

  it('แปลง minQty ว่างเป็น undefined และ isActive จาก select เป็น boolean', () => {
    const result = partSchema.safeParse({
      code: 'C-1',
      name: 'ผงหมึก',
      kind: 'CONSUMABLE',
      minQty: '',
      isActive: 'false',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.minQty).toBeUndefined();
      expect(result.data.isActive).toBe(false);
    }
  });
});

describe('stockReceiveSchema', () => {
  it('coerce ค่าจาก select (string) เป็นตัวเลข', () => {
    const result = stockReceiveSchema.safeParse({
      partId: '5',
      locationId: '1',
      qty: '10',
      unitCost: '25.50',
      reason: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.partId).toBe(5);
      expect(result.data.locationId).toBe(1);
      expect(result.data.qty).toBe(10);
      expect(result.data.unitCost).toBe(25.5);
      expect(result.data.reason).toBeUndefined();
    }
  });

  it('ปฏิเสธจำนวนที่น้อยกว่า 1', () => {
    const result = stockReceiveSchema.safeParse({ partId: '5', locationId: '1', qty: '0' });

    expect(result.success).toBe(false);
  });
});

describe('stockTransferSchema', () => {
  it('ปฏิเสธเมื่อต้นทางและปลายทางเป็นที่เดียวกัน', () => {
    const result = stockTransferSchema.safeParse({
      partId: '5',
      fromLocationId: '1',
      toLocationId: '1',
      qty: '3',
    });

    expect(result.success).toBe(false);
  });

  it('ผ่านเมื่อโอนระหว่างสองที่เก็บต่างกัน', () => {
    const result = stockTransferSchema.safeParse({
      partId: '5',
      fromLocationId: '1',
      toLocationId: '2',
      qty: '3',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.fromLocationId).toBe(1);
      expect(result.data.toLocationId).toBe(2);
    }
  });
});

describe('stockAdjustSchema', () => {
  it('ปฏิเสธเมื่อ delta = 0', () => {
    const result = stockAdjustSchema.safeParse({
      partId: '5',
      locationId: '1',
      delta: '0',
      reason: 'นับสต็อก',
    });

    expect(result.success).toBe(false);
  });

  it('ปฏิเสธเมื่อไม่ระบุเหตุผล', () => {
    const result = stockAdjustSchema.safeParse({
      partId: '5',
      locationId: '1',
      delta: '5',
      reason: '',
    });

    expect(result.success).toBe(false);
  });

  it('ผ่านเมื่อมี delta ที่ไม่ใช่ 0 และเหตุผล', () => {
    const result = stockAdjustSchema.safeParse({
      partId: '5',
      locationId: '1',
      delta: '-3',
      reason: 'ตัดจำหน่ายของชำรุด',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.delta).toBe(-3);
    }
  });
});

describe('claimSchema', () => {
  it('ผ่านเมื่อกรอกครบและวันที่ถูกต้อง', () => {
    const result = claimSchema.safeParse({
      claimNo: 'CLM-001',
      supplierName: 'บริษัท ก',
      partId: '5',
      qty: '2',
      sentAt: '2026-12-01',
      note: '',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.partId).toBe(5);
      expect(result.data.qty).toBe(2);
      expect(result.data.note).toBeUndefined();
    }
  });

  it('ปฏิเสธวันที่ผิดรูปแบบ', () => {
    const result = claimSchema.safeParse({
      claimNo: 'CLM-001',
      supplierName: 'บริษัท ก',
      partId: '5',
      qty: '2',
      sentAt: '01/12/2026',
    });

    expect(result.success).toBe(false);
  });
});
