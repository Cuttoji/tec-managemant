import type { Metadata } from 'next';
import Link from 'next/link';

import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { num } from '@/lib/format';
import { customers as customerOptions } from '@/lib/options';
import { can, isAdmin } from '@/lib/permissions';
import { pageFrom, param, type SearchParams } from '@/lib/urls';
import { ActionForm, Modal, Submit } from '@/ui/form';
import { Empty, PAGE_SIZE, PageHead, Pager, Search, Tabs } from '@/ui/parts';

import { createCustomer } from './actions';
import { CustomerFields, LocationForm } from './fields';

export const metadata: Metadata = { title: 'ลูกค้า' };

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const query = await searchParams;
  const q = param(query.q);
  const page = pageFrom(query.page);
  const places = param(query.tab) === 'places';
  const slice = { take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE };
  const contains = { contains: q };

  const placeWhere = { OR: [{ name: contains }, { customer: { name: contains } }] };
  const customerWhere = { OR: [{ name: contains }, { contactName: contains }, { phone: contains }] };
  const [rows, spots, total, options] = await Promise.all([
    places ? [] : db.customer.findMany({
      where: customerWhere, orderBy: [{ isActive: 'desc' }, { name: 'asc' }], ...slice, include: { _count: { select: { assets: true, contracts: true } } },
    }),
    places ? db.location.findMany({
      where: placeWhere, orderBy: { name: 'asc' }, ...slice, include: { customer: true, _count: { select: { assets: true } } },
    }) : [],
    places ? db.location.count({ where: placeWhere }) : db.customer.count({ where: customerWhere }),
    places ? customerOptions() : [],
  ]);
  const editPlaces = can(user, 'locations');

  return (
    <>
      <PageHead title="ลูกค้า">
        {isAdmin(user) && !places ? (
          <Modal button="เพิ่มลูกค้า" title="เพิ่มลูกค้า" className="btn btn-main">
            <ActionForm action={createCustomer}><CustomerFields /><Submit>เพิ่มลูกค้า</Submit></ActionForm>
          </Modal>
        ) : null}
        {places && editPlaces ? <LocationForm customers={options} /> : null}
      </PageHead>
      <Tabs
        current={places ? 'places' : 'customers'}
        items={[{ key: 'customers', label: 'ลูกค้า', href: '/customers' }, { key: 'places', label: 'สถานที่ทั้งหมด', href: '/customers?tab=places' }]}
      />
      <Search q={q} placeholder={places ? 'ชื่อสถานที่หรือลูกค้า' : 'ชื่อ ผู้ติดต่อ หรือเบอร์โทร'} keep={{ tab: places ? 'places' : undefined }} />
      {total === 0 ? <Empty>{q ? 'ไม่พบรายการที่ตรงกับที่ค้นหา' : 'ยังไม่มีข้อมูล'}</Empty> : null}
      {rows.length > 0 ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>ลูกค้า</th><th>ผู้ติดต่อ</th><th>เบอร์โทร</th><th className="num">สัญญา</th><th className="num">เครื่อง</th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className={c.isActive ? '' : 'text-faint'}>
                  <td><Link className="link font-medium" href={`/customers/${c.id}`}>{c.name}</Link>{c.isActive ? '' : ' (เลิกเป็นลูกค้า)'}</td>
                  <td>{c.contactName ?? '-'}</td>
                  <td>{c.phone ? <a className="link" href={`tel:${c.phone}`}>{c.phone}</a> : '-'}</td>
                  <td className="num">{num(c._count.contracts)}</td>
                  <td className="num">{num(c._count.assets)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {spots.length > 0 ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>สถานที่</th><th>ลูกค้า</th><th className="num">เครื่อง</th><th><span className="sr-only">จัดการ</span></th></tr></thead>
            <tbody>
              {spots.map(({ customer, _count, ...location }) => (
                <tr key={location.id}>
                  <td className="font-medium">{location.name}</td>
                  <td>{customer?.name ?? 'ไม่ระบุ'}</td>
                  <td className="num">{num(_count.assets)}</td>
                  <td className="text-right">{editPlaces ? <LocationForm location={location} customers={options} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager path="/customers" params={{ q, tab: places ? 'places' : undefined }} page={page} total={total} />
    </>
  );
}
