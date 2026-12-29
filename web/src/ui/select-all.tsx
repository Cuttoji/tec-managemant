'use client';

/** Ticks or clears every checkbox of the form it sits in. */
export const SelectAll = ({ children }: { children: React.ReactNode }) => (
  <button
    type="button" className="btn"
    onClick={(event) => {
      const boxes = [...(event.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[type=checkbox]') ?? [])];
      const on = boxes.some((box) => !box.checked);
      for (const box of boxes) box.checked = on;
    }}
  >{children}</button>
);
