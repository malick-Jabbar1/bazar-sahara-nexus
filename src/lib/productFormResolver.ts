import type { FieldErrors, FieldValues, Resolver } from 'react-hook-form';
import type { z } from 'zod';
/** Product fields are flat. Read Zod 4 issues directly instead of the older adapter's removed errors property. */
export function productFormResolver<T extends FieldValues>(schema: z.ZodType<T>): Resolver<T> {
  return async values => {
    const result = schema.safeParse(values);
    if (result.success) return { values: result.data, errors: {} };
    const errors: FieldErrors<T> = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? 'root');
      if (!(key in errors)) (errors as Record<string, unknown>)[key] = { type: issue.code, message: issue.message };
    }
    return { values: {}, errors };
  };
}
