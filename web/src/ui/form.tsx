'use client';

import { unstable_rethrow } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';

import type { FormAction, Result } from '@/lib/action';

const FormState = React.createContext<{ fields?: Record<string, string>; pending: boolean }>({ pending: false });
const CloseModal = React.createContext<(() => void) | null>(null);

/** Sends a form to a server action, shows its errors next to the fields and keeps what was typed. */
export function ActionForm({
  action, className = 'space-y-4', reset, children,
}: { action: FormAction; className?: string; reset?: boolean; children: React.ReactNode }) {
  const [result, setResult] = React.useState<Result>({});
  const [pending, start] = React.useTransition();
  const close = React.useContext(CloseModal);
  const ref = React.useRef<HTMLFormElement>(null);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form, (event.nativeEvent as SubmitEvent).submitter);
    start(async () => {
      let next: Result;
      try {
        next = await action(data);
      } catch (error) {
        unstable_rethrow(error);
        next = { error: 'ติดต่อระบบไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่' };
      }
      setResult(next);
      if (next.error) return;
      if (next.message) toast.success(next.message);
      if (reset) form.reset();
      close?.();
    });
  }

  React.useEffect(() => {
    if (result.error) ref.current?.querySelector<HTMLElement>('[aria-invalid=true], [role=alert]')?.focus();
  }, [result]);

  return (
    <FormState value={{ fields: result.fields, pending }}>
      <form ref={ref} onSubmit={onSubmit} className={className}>
        {result.error ? (
          <p role="alert" tabIndex={-1} className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger">
            {result.error}
          </p>
        ) : null}
        {children}
      </form>
    </FormState>
  );
}

export function Submit({ className = 'btn btn-main', children, ...props }: React.ComponentProps<'button'>) {
  const { pending } = React.use(FormState);
  return (
    <button type="submit" className={className} disabled={pending} {...props}>
      {pending ? 'กำลังบันทึก…' : children}
    </button>
  );
}

interface LabelProps { label: string; name: string; hint?: React.ReactNode; wide?: boolean }

function Labelled({ label, name, hint, wide, required, children }: LabelProps & {
  required?: boolean;
  children: (props: { id: string; name: string; required?: boolean; 'aria-invalid'?: true; 'aria-describedby'?: string }) => React.ReactNode;
}) {
  const id = React.useId();
  const error = React.use(FormState).fields?.[name];
  const help = error ?? hint;
  return (
    <div className={wide ? 'sm:col-span-full' : undefined}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}{required ? <span className="text-danger" aria-hidden> *</span> : null}
      </label>
      {children({ id, name, required, 'aria-invalid': error ? true : undefined, 'aria-describedby': help ? `${id}-help` : undefined })}
      {help ? <p id={`${id}-help`} className={`mt-1 text-sm ${error ? 'text-danger' : 'text-faint'}`}>{help}</p> : null}
    </div>
  );
}

/** The error of one field that is not drawn by Field, Select or TextArea. */
export function FieldError({ name }: { name: string }) {
  const error = React.use(FormState).fields?.[name];
  return error ? <p role="alert" className="text-sm text-danger">{error}</p> : null;
}

export function Field({ label, name, hint, wide, required, ...input }: LabelProps & React.ComponentProps<'input'>) {
  return (
    <Labelled {...{ label, name, hint, wide, required }}>
      {(props) => <input className="input" {...input} {...props} />}
    </Labelled>
  );
}

export function TextArea({ label, name, hint, wide = true, required, ...input }: LabelProps & React.ComponentProps<'textarea'>) {
  return (
    <Labelled {...{ label, name, hint, wide, required }}>
      {(props) => <textarea className="input" rows={3} maxLength={2000} {...input} {...props} />}
    </Labelled>
  );
}

/** `options` is a list of [value, label], or an object of labels by value. */
export function Select({ label, name, hint, wide, required, options, empty, ...select }: LabelProps & React.ComponentProps<'select'> & {
  options: Record<string, string> | (readonly [string | number, string])[]; empty?: string;
}) {
  return (
    <Labelled {...{ label, name, hint, wide, required }}>
      {(props) => (
        <select className="input" {...select} {...props}>
          {empty !== undefined ? <option value="">{empty}</option> : null}
          {(Array.isArray(options) ? options : Object.entries(options)).map(([value, text]) => (
            <option key={value} value={value}>{text}</option>
          ))}
        </select>
      )}
    </Labelled>
  );
}

export function Check({ label, name, hint, ...input }: LabelProps & React.ComponentProps<'input'>) {
  return (
    <label className="flex items-start gap-2 py-1">
      <input type="checkbox" name={name} className="mt-1 size-4 accent-brand" {...input} />
      <span>{label}{hint ? <span className="block text-sm text-faint">{hint}</span> : null}</span>
    </label>
  );
}

/** A button that opens its content in a dialog. A form inside closes it after saving. */
export function Modal({ button, title, className = 'btn', children }: {
  button: React.ReactNode; title: string; className?: string; children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  const close = React.useCallback(() => ref.current?.close(), []);
  React.useEffect(() => { if (open) ref.current?.showModal(); }, [open]);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{button}</button>
      {open ? (
        <dialog
          ref={ref} aria-labelledby={titleId} onClose={() => setOpen(false)}
          className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-xl rounded-lg bg-paper p-5 text-left text-ink"
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="btn btn-small" onClick={close}>ปิด</button>
          </div>
          <CloseModal value={close}>{children}</CloseModal>
        </dialog>
      ) : null}
    </>
  );
}

export const PrintButton = ({ children = 'พิมพ์' }: { children?: React.ReactNode }) => (
  <button type="button" className="btn btn-main" onClick={() => window.print()}>{children}</button>
);
