import type { Contract, Customer, Location } from '@prisma/client';

import { dayValue, today } from '@/lib/dates';
import { ActionForm, Check, Field, Modal, Select, Submit, TextArea } from '@/ui/form';

import { deleteLocation, saveContract, saveLocation } from './actions';

export function CustomerFields({ customer }: { customer?: Customer }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="ชื่อลูกค้าหรือบริษัท" name="name" defaultValue={customer?.name} maxLength={191} required wide />
      <Field label="ผู้ติดต่อ" name="contactName" defaultValue={customer?.contactName ?? ''} maxLength={191} />
      <Field label="เบอร์โทร" name="phone" type="tel" defaultValue={customer?.phone ?? ''} maxLength={50} />
      <Field label="อีเมล" name="email" type="email" defaultValue={customer?.email ?? ''} maxLength={191} wide />
      <TextArea label="ที่อยู่" name="address" rows={2} maxLength={1000} defaultValue={customer?.address ?? ''} />
      <TextArea label="หมายเหตุ" name="notes" rows={2} defaultValue={customer?.notes ?? ''} />
      {customer ? <Check label="ยังเป็นลูกค้าอยู่" name="isActive" defaultChecked={customer.isActive} /> : null}
    </div>
  );
}

export function LocationForm({ location, customerId, customers }: {
  location?: Location; customerId?: number; customers?: (readonly [number, string])[];
}) {
  return (
    <Modal button={location ? 'แก้ไข' : 'เพิ่มสถานที่'} title={location ? 'แก้ไขสถานที่' : 'เพิ่มสถานที่'} className="btn btn-small">
      <ActionForm action={saveLocation}>
        {location ? <input type="hidden" name="id" value={location.id} /> : null}
        <Field label="ชื่อสถานที่" name="name" defaultValue={location?.name} hint="เช่น อาคาร A ชั้น 2 ห้องบัญชี" maxLength={191} required />
        {customers
          ? <Select label="ลูกค้า" name="customerId" options={customers} empty="ไม่ระบุ" defaultValue={location?.customerId ?? ''} />
          : <input type="hidden" name="customerId" value={customerId} />}
        <Submit>บันทึก</Submit>
      </ActionForm>
      {location ? (
        <ActionForm action={deleteLocation} className="mt-4 border-t pt-4">
          <input type="hidden" name="id" value={location.id} />
          <Submit className="btn btn-danger">ลบสถานที่นี้</Submit>
        </ActionForm>
      ) : null}
    </Modal>
  );
}

export function ContractForm({ contract, customerId }: { contract?: Contract; customerId: number }) {
  return (
    <ActionForm action={saveContract}>
      {contract ? <input type="hidden" name="id" value={contract.id} /> : null}
      <input type="hidden" name="customerId" value={customerId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ชื่อหรือเลขที่สัญญา" name="name" defaultValue={contract?.name} maxLength={191} required wide />
        <Field label="วันเริ่ม" name="startDate" type="date" defaultValue={dayValue(contract?.startDate ?? today())} required />
        <Field label="วันสิ้นสุด" name="endDate" type="date" defaultValue={dayValue(contract?.endDate)} hint="เว้นว่างถ้ายังไม่กำหนด" />
        <TextArea label="หมายเหตุ" name="notes" rows={2} defaultValue={contract?.notes ?? ''} />
      </div>
      <Submit>บันทึก</Submit>
    </ActionForm>
  );
}
