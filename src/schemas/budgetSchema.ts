import { z } from "zod";


export const budgetSchema = z.object({
    name: z
        .string()
        // Drop invisible characters (zero-width spaces, BOM) so a name can't look empty.
        .transform((s) => s.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').trim())
        .pipe(z.string()
        .min(2, { message: 'Name must be at least 2 characters.' })
        .max(20, { message: 'Name must not be longer than 20 characters.' })),
    limit: z
        .number({ invalid_type_error: 'Limit must be a number.' })
        .positive({ message: 'Limit must be a positive number.' })
        .max(100000000, { message: 'Limit is too large.' })
});