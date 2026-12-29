import { num } from '@/lib/format';

/** Validated as distinct for colour-blind readers and on white. */
const FILL = ['bg-cyan-ink', 'bg-magenta-ink'];

/** Stacked columns over time, one or two series. Hover or focus a column for its numbers; the table stays the full record. */
export function Columns({ series, data, title }: {
  series: string[]; data: { label: string; values: number[] }[]; title: string;
}) {
  const top = Math.max(1, ...data.map((d) => d.values.reduce((a, b) => a + b, 0)));
  // The axis ends on a round number: 1, 2 or 5 times a power of ten.
  const unit = 10 ** Math.floor(Math.log10(top));
  const max = [1, 2, 5, 10].map((n) => n * unit).find((n) => n >= top)!;
  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap justify-between gap-x-6">
        <h3>{title}</h3>
        {series.length > 1 ? (
          <span className="flex gap-4 text-sm">
            {series.map((name, i) => (
              <span key={name} className="flex items-center gap-1.5"><span aria-hidden className={`size-2.5 rounded-xs ${FILL[i]}`} />{name}</span>
            ))}
          </span>
        ) : null}
      </figcaption>
      <div className="flex gap-2">
        <div aria-hidden className="note flex h-44 w-12 flex-col justify-between text-right text-xs tabular-nums">
          <span>{num(max)}</span><span>{max > 1 ? num(max / 2) : ''}</span><span>0</span>
        </div>
        <ul className="relative flex h-44 flex-1 items-end border-b bg-[linear-gradient(var(--color-line)_1px,transparent_1px)] bg-[length:100%_50%]">
          {data.map((d, column) => (
            <li key={column} tabIndex={0} className="group relative flex h-full flex-1 flex-col-reverse items-center gap-0.5">
              {d.values.map((value, i) => value > 0 ? (
                <span
                  key={series[i]} style={{ height: `${(value / max) * 100}%` }}
                  className={`w-3/5 max-w-6 group-hover:opacity-80 last-of-type:rounded-t-sm ${FILL[i]}`}
                />
              ) : null)}
              <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white group-hover:block group-focus:block">
                <b>{d.label}</b>
                {d.values.map((value, i) => <p key={series[i]} className="tabular-nums">{series[i]} {num(value)}</p>)}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div aria-hidden className="note ml-14 flex text-xs">
        {data.map((d, column) => <span key={column} className="flex-1 truncate pt-1 text-center">{d.label}</span>)}
      </div>
    </figure>
  );
}
