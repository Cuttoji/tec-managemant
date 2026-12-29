'use client';

import type { FormAction } from '@/lib/action';

import { ActionForm } from './form';

/** Gathers the ticked boxes named "id" into one JSON field, because a plain form keeps only the last one. */
export const TickForm = ({ action, children }: { action: FormAction; children: React.ReactNode }) => (
  <ActionForm action={async (form) => {
    form.set('ids', JSON.stringify(form.getAll('id').map(Number)));
    form.delete('id');
    return action(form);
  }}>{children}</ActionForm>
);
