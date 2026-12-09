import { z } from 'zod'

export const emailSchema = z.string().email('Invalid email address')

export const urlSchema = z
  .string()
  .url('Must be a valid URL')
  .startsWith('http', 'URL must start with http:// or https://')

export const pixelCreateSchema = z.object({
  clientId: z.string().min(1, 'Please select a client'),
  name: z.string().min(1, 'Pixel name is required').max(100),
  targetUrl: urlSchema,
})

export const clientCreateSchema = z.object({
  name: z.string().min(1, 'Client name is required').max(100),
  websiteUrl: urlSchema,
  industry: z
    .string()
    .max(100)
    .optional()
    .transform((v) => (!v || v.trim() === '' ? null : v)),
})

export const crmIntegrationCreateSchema = z.object({
  clientId: z.string().min(1, 'Select a client'),
  provider: z.enum(['hubspot', 'klaviyo', 'ghl', 'mailchimp', 'beehiiv', 'pipedrive']),
  apiKey: z.string().optional(),
  webhookUrl: z.union([z.string().url('Must be a valid URL'), z.literal('')]).optional(),
})

export const exportCreateSchema = z.object({
  pixelId: z.string().optional(),
  clientId: z.string().optional(),
  type: z.enum(['b2c', 'b2b']),
  delivery: z.enum(['download', 'email']),
  dateFrom: z.string().min(1, 'Start date is required'),
  dateTo: z.string().min(1, 'End date is required'),
  emailTo: z.string().email('Invalid email').optional().or(z.literal('')),
}).superRefine((val, ctx) => {
  if (val.delivery === 'email') {
    const email = (val.emailTo ?? '').trim()
    if (!email) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['emailTo'],
        message: 'Email is required for email delivery',
      })
    }
  }

  // If the inputs are date-like (YYYY-MM-DD), validate ordering.
  const from = (val.dateFrom ?? '').trim()
  const to = (val.dateTo ?? '').trim()
  if (from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    if (from > to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateTo'],
        message: 'End date must be on or after start date',
      })
    }
  }
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(6, 'Password is required'),
})

export const agencyUpdateSchema = z.object({
  name: z.string().min(1, 'Agency name is required').max(100),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid hex color').nullable().optional(),
})

export const profileUpdateSchema = z.object({
  fullName: z.string().min(1, 'Full name is required').max(100),
})
