import Image from 'next/image';

import logo from './company-logo.png';

export const COMPANY = { name: 'บริษัท ระยอง โอเอ แอนด์ เซอร์วิส จำกัด', phone: '038-860278-9', tel: 'tel:038860278' };

export const Logo = ({ className }: { className?: string }) => (
  // eager: a lazy picture can be missing when the page is printed
  <Image src={logo} alt="ระยอง โอเอ" unoptimized loading="eager" className={className} />
);

/** The head of every printed document. */
export function CompanyHeader() {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="text-xs">
        <p className="text-lg font-bold">{COMPANY.name}</p>
        <p>31,33,35 ซ.ศูนย์การค้าสาย 4 ถ.สุขุมวิท ต.ท่าประดู่ อ.เมือง จ.ระยอง 21000</p>
        <p><b>โทรศัพท์</b> {COMPANY.phone} <b>แฟ็กซ์</b> 038-610773 <b>อีเมล</b> all@rayong-oa.com</p>
        <p><b>เว็บไซต์</b> www.rayong-oa.com <b>LINE@</b> @rayongoa <b>เลขประจำตัวผู้เสียภาษี</b> 0105537094885</p>
        <p><b>เวลาเปิดทำการ</b> สำนักงานใหญ่ เปิดบริการ จันทร์-เสาร์ เวลา 8:30 - 17:30 น.</p>
      </div>
      <Logo className="shrink-0" />
    </div>
  );
}
