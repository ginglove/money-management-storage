import { z } from "zod";
import { DATE_REGEX, MONTH_REGEX, isValidDateString } from "./dates";
import { DEFAULT_REMIND_DAYS, MAX_REMIND_DAYS } from "./loans";
import { SUPPORTED_CURRENCIES } from "./money";

const MAX_MINOR = 1_000_000_000_000_000; // 1e15, safely below Number.MAX_SAFE_INTEGER

const uuid = z.uuid({ message: "Invalid id" });
const minorAmount = z
  .number({ message: "Amount must be a number" })
  .int("Amount must be a whole number")
  .min(-MAX_MINOR)
  .max(MAX_MINOR);
const positiveMinor = minorAmount.positive("Amount must be greater than 0");
const dateString = z
  .string()
  .regex(DATE_REGEX, "Date must be YYYY-MM-DD")
  .refine(isValidDateString, "Date is not a real calendar date");
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #0f766e");
const iconName = z.string().regex(/^[a-z0-9-]{1,40}$/, "Invalid icon");
const note = z.string().trim().max(500, "Note is too long");

export const emailSchema = z.email({ message: "Enter a valid email address" }).max(254);
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long");
export const currencySchema = z.enum(SUPPORTED_CURRENCIES, { message: "Unsupported currency" });

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  email: z.string().trim().toLowerCase().pipe(emailSchema),
  password: passwordSchema,
  currency: currencySchema.default("VND"),
  // Must be literally true: the server refuses to create an account without consent.
  acceptPrivacy: z.literal(true, { message: "Read and accept the privacy policy to create an account" }),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Email is required").max(254),
  password: z.string().min(1, "Password is required").max(128),
  remember: z.boolean().default(false),
});

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    currency: currencySchema.optional(),
  })
  .refine((v) => v.name !== undefined || v.currency !== undefined, "Nothing to update");

export const accountInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  type: z.enum(["cash", "bank", "credit", "savings", "ewallet", "stock"]).default("cash"),
  initialBalance: minorAmount.default(0),
  color: hexColor.default("#0f766e"),
  icon: iconName.default("wallet"),
  archived: z.boolean().optional(),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(40),
  kind: z.enum(["income", "expense"]),
  color: hexColor.default("#64748b"),
  icon: iconName.default("tag"),
});

const transactionBase = {
  amount: positiveMinor,
  note,
  occurredOn: dateString,
};

export const transactionInputSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("income"),
    ...transactionBase,
    accountId: uuid,
    categoryId: uuid.nullable().optional(),
  }),
  z.object({
    type: z.literal("expense"),
    ...transactionBase,
    accountId: uuid,
    categoryId: uuid.nullable().optional(),
  }),
  z
    .object({
      type: z.literal("transfer"),
      ...transactionBase,
      accountId: uuid,
      toAccountId: uuid,
    })
    .refine((v) => v.accountId !== v.toAccountId, {
      message: "Source and destination accounts must differ",
      path: ["toAccountId"],
    }),
]);

export const transactionUpdateSchema = z.object({
  amount: positiveMinor.optional(),
  note: note.optional(),
  occurredOn: dateString.optional(),
  accountId: uuid.optional(),
  toAccountId: uuid.nullable().optional(),
  categoryId: uuid.nullable().optional(),
});

export const budgetInputSchema = z.object({
  categoryId: uuid,
  amount: positiveMinor,
});

export const goalInputSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(60),
    targetAmount: positiveMinor,
    savedAmount: minorAmount.min(0).default(0),
    targetDate: dateString.nullable().optional(),
    color: hexColor.default("#f59e0b"),
  })
  .refine((v) => v.savedAmount <= v.targetAmount, {
    message: "Saved amount cannot exceed the target",
    path: ["savedAmount"],
  });

export const goalUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  targetAmount: positiveMinor.optional(),
  savedAmount: minorAmount.min(0).optional(),
  targetDate: dateString.nullable().optional(),
  color: hexColor.optional(),
});

const loanFields = {
  borrower: z.string().trim().min(1, "Enter who borrowed the money").max(60, "Name is too long"),
  contact: z.string().trim().max(60, "Contact is too long"),
  amount: positiveMinor,
  lentOn: dateString,
  dueOn: dateString.nullable(),
  remindDaysBefore: z
    .number({ message: "Reminder days must be a number" })
    .int("Reminder days must be a whole number")
    .min(0, "Reminder days cannot be negative")
    .max(MAX_REMIND_DAYS, `Remind at most ${MAX_REMIND_DAYS} days ahead`),
  note,
  accountId: uuid.nullable(),
};

/** Rules that span fields: checked on create, and again on update against the stored row. */
export function loanProblem(v: { amount: number; repaidAmount: number; lentOn: string; dueOn: string | null }): { path: string; message: string } | null {
  if (v.repaidAmount > v.amount) return { path: "repaidAmount", message: "The loan cannot be smaller than what has already been paid back" };
  if (v.dueOn && v.dueOn < v.lentOn) return { path: "dueOn", message: "The due date cannot be before the day you lent it" };
  return null;
}

export const loanInputSchema = z
  .object({
    ...loanFields,
    contact: loanFields.contact.default(""),
    dueOn: loanFields.dueOn.optional().transform((v) => v ?? null),
    remindDaysBefore: loanFields.remindDaysBefore.default(DEFAULT_REMIND_DAYS),
    note: loanFields.note.default(""),
    // The wallet the money comes out of; a "Loan" expense is recorded in it. Null: not from a wallet.
    accountId: loanFields.accountId.optional().transform((v) => v ?? null),
  })
  .superRefine((v, ctx) => {
    const problem = loanProblem({ ...v, repaidAmount: 0 });
    if (problem) ctx.addIssue({ code: "custom", message: problem.message, path: [problem.path] });
  });

export const loanUpdateSchema = z.object({
  borrower: loanFields.borrower.optional(),
  contact: loanFields.contact.optional(),
  amount: loanFields.amount.optional(),
  lentOn: loanFields.lentOn.optional(),
  dueOn: loanFields.dueOn.optional(),
  remindDaysBefore: loanFields.remindDaysBefore.optional(),
  note: loanFields.note.optional(),
  accountId: loanFields.accountId.optional(),
});

/** A repayment received. `accountId` is the wallet it was paid into; null when it is not recorded in a wallet. */
export const loanPaymentInputSchema = z.object({
  amount: positiveMinor,
  paidOn: dateString,
  accountId: uuid.nullable().optional().transform((v) => v ?? null),
});

/** A listed Vietnamese equity ticker: 3–4 letters. Anything else never leaves the server. */
export const tickerSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3,4}$/, "Enter a 3 or 4 letter ticker, like VNM");

export const holdingInputSchema = z.object({
  symbol: tickerSchema,
  quantity: z.number({ message: "Quantity must be a number" }).int("Quantity must be a whole number").min(1).max(1_000_000_000),
  avgCost: z.number({ message: "Average cost must be a number" }).int("Average cost must be a whole number of dong").min(1).max(1_000_000_000),
});

export const holdingUpdateSchema = z
  .object({
    quantity: holdingInputSchema.shape.quantity.optional(),
    avgCost: holdingInputSchema.shape.avgCost.optional(),
  })
  .refine((v) => v.quantity !== undefined || v.avgCost !== undefined, "Nothing to update");

export const monthSchema = z.string().regex(MONTH_REGEX, "Month must be YYYY-MM");
export const idSchema = uuid;

export type RegisterInput = z.infer<typeof registerSchema>;
export type TransactionInput = z.infer<typeof transactionInputSchema>;
