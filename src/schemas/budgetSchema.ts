import { z } from "zod";

// Built with RegExp() because the project compiles to ES5, which has no regex "u" flag syntax.
const INVISIBLE = new RegExp("[\\p{Cf}\\p{Default_Ignorable_Code_Point}]", "gu");
const HAS_LETTER_OR_NUMBER = new RegExp("[\\p{L}\\p{N}]", "u");


export const budgetSchema = z.object({
    name: z
        .string()
        // Drop invisible characters (zero-width, direction marks, soft hyphen...) so a name can't look empty.
        .transform((s) => s.replace(INVISIBLE, '').trim())
        .pipe(z.string()
        .min(2, { message: 'Name must be at least 2 characters.' })
        .max(20, { message: 'Name must not be longer than 20 characters.' })
        // Rules out names made only of blank-looking characters (e.g. U+2800, U+3164).
        .regex(HAS_LETTER_OR_NUMBER, { message: 'Name must contain a letter or number.' })),
    limit: z
        .number({ invalid_type_error: 'Limit must be a number.' })
        .positive({ message: 'Limit must be a positive number.' })
        .max(100000000, { message: 'Limit is too large.' })
});