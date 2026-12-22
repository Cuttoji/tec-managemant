'use client';

import { useState } from 'react';
import QRCode from 'qrcode.react';

/**
 * ฟอร์มสร้าง QR code สำหรับเชื่อมต่อเครื่องพิมพ์/เครื่องยืม
 * รับข้อมูล: assetTag/serial, tenantId, หมดอายุวัน
 */
export function QrCodeGenerator({
  value,
  width = 200,
  height = 200,
  altText = 'QR Code',
}: {
  value: string;
  width?: number;
  height?: number;
  altText?: string;
}) {
  const [isLoading, setIsLoading] = useState(true);

  return (
    <div className="relative flex items-center justify-center rounded-md border border-border bg-background px-4 py-3 text-sm">
      <QRCode
        value={value}
        size={Math.max(width, height)}
        className="text-[var(--primary)]"
        onError={(error) => {
          console.error('QR Code generation error:', error);
        }}
      />
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-muted-foreground">กำลังสร้าง QR Code...</span>
        </div>
      )}
    </div>
  );
}

export default QrCodeGenerator;
