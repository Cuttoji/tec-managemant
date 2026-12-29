import type { Metadata } from 'next';

import { requireUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { param, type SearchParams } from '@/lib/urls';
import { ActionForm, Submit } from '@/ui/form';
import { PageHead } from '@/ui/parts';

import { createAsset } from '../actions';
import { AssetFields } from '../fields';

export const metadata: Metadata = { title: 'เพิ่มเครื่อง' };

export default async function NewAssetPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const query = await searchParams;
  const toRepair = param(query.then) === 'repair';
  const trusted = can(user, 'assets');
  return (
    <>
      <PageHead title="เพิ่มเครื่อง" note={trusted ? undefined : 'เครื่องที่เพิ่มใช้เปิดงานซ่อมได้ทันที ผู้ดูแลจะตรวจข้อมูลภายหลัง'} />
      <ActionForm action={createAsset} className="panel space-y-5">
        {toRepair ? <input type="hidden" name="then" value="repair" /> : null}
        <AssetFields serial={param(query.serial)} withContract={trusted} />
        <Submit>{toRepair ? 'เพิ่มเครื่องและเปิดงานซ่อม' : 'เพิ่มเครื่อง'}</Submit>
      </ActionForm>
    </>
  );
}
