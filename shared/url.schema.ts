import { z } from 'zod'

const SHORT_CODE_REGEX = /^[a-zA-Z0-9_-]{3,30}$/

export const urlSchemas = {
   createUrl: z.object({
      originalUrl: z
         .string()
         .url({ message: 'Invalid originalUrl' })
         .refine((value) => /^https?:\/\/([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/\S*)?$/.test(value), {
            message: 'Invalid originalUrl format',
         })
         .trim(),
      customAlias: z
         .string()
         // Allow alphanumeric, hyphens, and underscores
         .refine((value) => SHORT_CODE_REGEX.test(value), {
            message: 'Custom alias must be 3-30 characters, alphanumeric with hyphens and underscores',
         })
         .optional(),
   }),
   getUrl: z.object({
      short_code: z.string({ message: 'short_code is required' }).refine((value) => SHORT_CODE_REGEX.test(value), {
         message: 'Invalid short_code',
      }),
   }),
}
