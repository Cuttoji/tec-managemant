'use client';

import * as React from 'react';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { importBradminFile, type ImportResult } from '@/hooks/useImport';
import { ApiError } from '@/lib/api';

/** อัปโหลดไฟล์ BRAdmin (CSV/XML) — ส่งเนื้อหาไฟล์เป็น raw text ไป backend */
export function ImportUploader({ onImported }: { onImported?: () => void }) {
  const [file, setFile] = React.useState<File | null>(null);
  const [isUploading, setIsUploading] = React.useState(false);
  const [result, setResult] = React.useState<ImportResult | null>(null);

  async function handleUpload() {
    if (!file) return;
    setIsUploading(true);
    try {
      const content = await file.text();
      const res = await importBradminFile(file.name, content);
      setResult(res);
      toast.success('นำเข้าข้อมูลสำเร็จ');
      onImported?.();
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        toast.error('ไฟล์ว่างหรือรูปแบบไม่ถูกต้อง');
      } else {
        toast.error(err instanceof Error ? err.message : 'นำเข้าข้อมูลไม่สำเร็จ');
      }
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <Card data-testid="import-uploader">
      <CardHeader>
        <CardTitle>นำเข้าไฟล์ BRAdmin</CardTitle>
        <CardDescription>รองรับไฟล์ CSV (.csv) และ XML (.xml)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".csv,.xml,text/csv,application/xml,text/xml"
            data-testid="import-file-input"
            aria-label="เลือกไฟล์ BRAdmin"
            className="block w-full max-w-sm text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:font-medium file:text-secondary-foreground hover:file:bg-secondary/80"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setResult(null);
            }}
          />
          <Button
            type="button"
            data-testid="import-submit-button"
            disabled={!file || isUploading}
            onClick={() => void handleUpload()}
          >
            <Upload />
            {isUploading ? 'กำลังนำเข้า...' : 'นำเข้าข้อมูล'}
          </Button>
        </div>

        {result ? (
          <div
            data-testid="import-result"
            className="space-y-1 rounded-md border border-border bg-muted/40 p-3 text-sm"
          >
            <p>
              ไฟล์: <span className="font-medium">{result.file}</span>
            </p>
            <p>
              อุปกรณ์ที่พบ:{' '}
              <span className="font-medium">{result.parsed?.devices?.length ?? 0}</span>
            </p>
            <p>
              จับคู่ไม่ได้: <span className="font-medium">{result.unmatchedCount}</span>
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
