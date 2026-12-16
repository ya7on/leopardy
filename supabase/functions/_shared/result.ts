export type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E }

export function Ok<T>(value: T) {
  return { ok: true, value } as const
}

export function Err<E>(error: E) {
  return { ok: false, error } as const
}
