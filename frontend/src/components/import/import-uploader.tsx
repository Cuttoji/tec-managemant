'use client';

import * as React from 'react';
import { CheckCircle2, Upload } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  commitBradminFile,
  previewBradminFile,
  type ImportPreview,
  type ImportResult,
} from '@/hooks/useImport';
import { ApiError } from '@/lib/api';

/** แสดงไม่เกิน N รายการแรก แล้วสรุปจำนวนที่เหลือ */
const MAX_LIST = 30;

function formatCount(value: number | null): string {
  return value == null ? '—' : value.toLocaleString('th-TH');
}

/**
 * นำเข้าไฟล์ BRAdmin (CSV/XML) แบบ 2 จังหวะ:
 *   1) ตรวจสอบไฟล์ → จับคู่เครื่องด้วย Serial และแสดงตัวอย่าง (ไม่บันทึก)
 *   2) ยืนยันนำเข้า → บันทึกเป็น PageCounterLog source BRADMIN_IMPORT
 */
export function ImportUploader({ onImported }: { onImported?: () => void }) {
  const [file, setFile] = React.useState<File | null>(null);
  const [recordedAt, setRecordedAt] = React.useState('');
  const [preview, setPreview] = React.useState<ImportPreview | null>(null);
  const [result, setResult] = React.useState<ImportResult | null>(null);
  const [isPreviewing, setIsPreviewing] = React.useState(false);
  const [isCommitting, setIsCommitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const busy = isPreviewing || isCommitting;

  function resetOutputs() {
    setPreview(null);
    setResult(null);
    setError(null);
  }

  function describeError(err: unknown, fallback: string): string {
    if (err instanceof ApiError && err.status === 400) return 'ไฟล์ว่างหรือรูปแบบไม่ถูกต้อง';
    return err instanceof Error ? err.message : fallback;
  }

  async function handlePreview() {
    if (!file) return;
    setIsPreviewing(true);
    setError(null);
    setResult(null);
    try {
      const content = await file.text();
      setPreview(await previewBradminFile(file.name, content));
    } catch (err) {
      setPreview(null);
      const message = describeError(err, 'ตรวจสอบไฟล์ไม่สำเร็จ');
      setError(message);
      toast.error(message);
    } finally {
      setIsPreviewing(false);
    }
  }

  async function handleCommit() {
    if (!file) return;
    setIsCommitting(true);
    setError(null);
    try {
      const content = await file.text();
      const res = await commitBradminFile(file.name, content, {
        recordedAt: recordedAt || undefined,
      });
      setResult(res);
      setPreview(null);
      toast.success('นำเข้าข้อมูลสำเร็จ');
      onImported?.();
    } catch (err) {
      const message = describeError(err, 'นำเข้าข้อมูลไม่สำเร็จ');
      setError(message);
      toast.error(message);
    } finally {
      setIsCommitting(false);
    }
  }

  return (
    <Card data-testid="import-uploader">
      <CardHeader>
        <CardTitle>นำเข้าไฟล์ BRAdmin</CardTitle>
        <CardDescription>
          รองรับไฟล์ CSV (.csv) และ XML (.xml) — ระบบจะจับคู่เครื่องด้วย Serial Number
          และแสดงตัวอย่างให้ตรวจสอบก่อนยืนยัน
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="import-file">ไฟล์ BRAdmin</Label>
            <Input
              id="import-file"
              type="file"
              accept=".csv,.xml,text/csv,application/xml,text/xml"
              data-testid="import-file-input"
              className="max-w-sm"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                resetOutputs();
              }}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="import-recorded-at">วันที่บันทึกเลขหน้า (ไม่บังคับ)</Label>
            <Input
              id="import-recorded-at"
              type="date"
              data-testid="import-recorded-at"
              className="w-44"
              value={recordedAt}
              onChange={(event) => setRecordedAt(event.target.value)}
            />
          </div>

          <Button
            type="button"
            data-testid="import-submit-button"
            disabled={!file || busy}
            onClick={() => void handlePreview()}
          >
            <Upload />
            {isPreviewing ? 'กำลังตรวจสอบ...' : 'ตรวจสอบไฟล์'}
          </Button>
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        {preview ? (
          <div
            data-testid="import-preview"
            className="space-y-3 rounded-md border border-border bg-muted/40 p-3 text-sm"
          >
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <span>
                อุปกรณ์ที่มี Serial: <span className="font-medium">{preview.total}</span>
              </span>
              <span>
                จับคู่ได้: <span className="font-medium">{preview.matched.length}</span>
              </span>
              <span>
                ไม่พบในระบบ: <span className="font-medium">{preview.unmatched.length}</span>
              </span>
              <span>
                ไม่มี Serial: <span className="font-medium">{preview.noSerial}</span>
              </span>
            </div>

            {preview.decreases.length > 0 ? (
              <div data-testid="import-decrease-list" className="text-destructive">
                <p className="font-medium">
                  พบเลขหน้าลดลงจากครั้งก่อน {preview.decreases.length} รายการ
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {preview.decreases.slice(0, MAX_LIST).map((d) => (
                    <li key={d.serial}>
                      {d.assetTag ?? d.serial} ({d.serial}): {formatCount(d.previousTotal)} →{' '}
                      {formatCount(d.pages)}
                    </li>
                  ))}
                </ul>
                {preview.decreases.length > MAX_LIST ? (
                  <p className="mt-1">และอีก {preview.decreases.length - MAX_LIST} รายการ</p>
                ) : null}
              </div>
            ) : null}

            {preview.mismatches.length > 0 ? (
              <div data-testid="import-mismatch-list" className="text-destructive">
                <p className="font-medium">
                  ขาวดำ + สี ไม่เท่ากับยอดรวม {preview.mismatches.length} รายการ
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {preview.mismatches.slice(0, MAX_LIST).map((d) => (
                    <li key={d.serial}>
                      {d.serial}: ขาวดำ {formatCount(d.pagesBw)} + สี {formatCount(d.pagesColor)} ≠{' '}
                      {formatCount(d.pages)}
                    </li>
                  ))}
                </ul>
                {preview.mismatches.length > MAX_LIST ? (
                  <p className="mt-1">และอีก {preview.mismatches.length - MAX_LIST} รายการ</p>
                ) : null}
              </div>
            ) : null}

            {preview.unmatched.length > 0 ? (
              <div data-testid="import-unmatched-list">
                <p className="font-medium">
                  ไม่พบเครื่องในระบบ {preview.unmatched.length} รายการ
                  (จะถูกเพิ่มเป็นครุภัณฑ์ใหม่ สถานะรอตรวจสอบ)
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                  {preview.unmatched.slice(0, MAX_LIST).map((d) => (
                    <li key={d.serial}>
                      {d.serial}
                      {d.model ? ` — ${d.model}` : ''}
                      {d.location ? ` @ ${d.location}` : ''}
                    </li>
                  ))}
                </ul>
                {preview.unmatched.length > MAX_LIST ? (
                  <p className="mt-1">และอีก {preview.unmatched.length - MAX_LIST} รายการ</p>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                data-testid="import-confirm-button"
                disabled={busy}
                onClick={() => void handleCommit()}
              >
                <CheckCircle2 />
                {isCommitting ? 'กำลังนำเข้า...' : 'ยืนยันนำเข้า'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setPreview(null)}
              >
                ยกเลิก
              </Button>
            </div>
          </div>
        ) : null}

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
