import type { ZodType } from "zod";

export function parseBody<T>(schema: ZodType<T>, value: unknown): T {
  return schema.parse(value);
}

export function parseQuery<T>(schema: ZodType<T>, value: unknown): T {
  return schema.parse(value);
}
