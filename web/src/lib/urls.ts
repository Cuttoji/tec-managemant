export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** One text value from the address, trimmed and cut to a sane length. */
export const param = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 200) ?? '';

/** The value when it is one of the allowed keys. */
export const oneOf = <T extends string>(value: string | string[] | undefined, allowed: Record<T, unknown>) =>
  Object.hasOwn(allowed, param(value)) ? (param(value) as T) : undefined;

/** An id from the address, or 0, which matches nothing. */
export const idFrom = (value: string | string[] | undefined) => (/^\d{1,9}$/.test(param(value)) ? Number(param(value)) : 0);

export const pageFrom = (value: string | string[] | undefined) => Math.max(1, idFrom(value));

/** The address customers open, without a slash at the end. Empty when it is not set. */
export const appUrl = () => process.env.APP_URL?.replace(/\/$/, '') ?? '';

export const withParams = (path: string, params: Record<string, string | number | undefined>) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]),
  ).toString();
  return query ? `${path}?${query}` : path;
};
