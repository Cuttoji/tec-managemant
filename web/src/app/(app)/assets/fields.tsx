import type { Asset } from '@prisma/client';

import { ASSET_TYPES } from '@/lib/assets';
import { dayValue } from '@/lib/dates';
import { contracts, customers, locations } from '@/lib/options';
import { Field, Select, TextArea } from '@/ui/form';

export async function AssetFields({ asset, serial, withContract }: { asset?: Asset; serial?: string; withContract: boolean }) {
  const [customerList, locationList, contractList] = await Promise.all([customers(), locations(), withContract ? contracts() : []]);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Select label="ชนิด" name="type" options={ASSET_TYPES} defaultValue={asset?.type ?? 'PRINTER'} required />
      <Field label="Serial Number" name="serial" defaultValue={asset?.serial ?? serial} maxLength={191} required />
      <Field label="ยี่ห้อ" name="brand" defaultValue={asset?.brand ?? ''} maxLength={191} />
      <Field label="รุ่น" name="model" defaultValue={asset?.model ?? ''} maxLength={191} />
      <Field label="รหัสเครื่อง" name="tag" defaultValue={asset?.tag ?? ''} maxLength={191} hint="รหัสที่ร้านใช้เรียกเครื่องนี้ ถ้ามี" />
      <Field label="วันที่ซื้อ" name="purchaseDate" type="date" defaultValue={dayValue(asset?.purchaseDate)} />
      <Select label="ลูกค้า" name="customerId" options={customerList} empty="ยังไม่ระบุ" defaultValue={asset?.customerId ?? ''} />
      <Select label="สถานที่" name="locationId" options={locationList} empty="ยังไม่ระบุ" defaultValue={asset?.locationId ?? ''} />
      {withContract ? (
        <Select
          label="สัญญาเช่า" name="contractId" options={contractList} empty="ไม่อยู่ในสัญญา" defaultValue={asset?.contractId ?? ''}
          hint="เลือกสัญญาแล้ว ลูกค้าจะเป็นเจ้าของสัญญานั้นให้เอง" wide
        />
      ) : null}
      <TextArea label="สเปกและหมายเหตุ" name="spec" defaultValue={asset?.spec ?? ''} />
    </div>
  );
}
