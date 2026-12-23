import { z } from "zod";

export const expenseSchema = z.object({
  category: z.string(),
  amount: z
    .number()
    .positive({ message: "Amount must be greater than 0" })
    .max(1000000, { message: "Amount exceeds the maximum limit" }),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Pick a date" }),
  description: z.string().optional(),
});
