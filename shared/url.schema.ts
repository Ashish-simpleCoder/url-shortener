import { z } from 'zod'

const SHORT_CODE_REGEX = /^[a-zA-Z0-9_-]{3,30}$/

export const urlSchemas = {
   createUrl: z.object({
      originalUrl: z
         .url({ error: 'Invalid originalUrl' })
         .refine((value) => /^https?:\/\/([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/\S*)?$/.test(value), {
            error: 'Invalid originalUrl format',
         })
         .trim(),
      customAlias: z
         .string()
         // Allow alphanumeric, hyphens, and underscores
         .refine((value) => SHORT_CODE_REGEX.test(value), {
            error: 'Custom alias must be 3-30 characters, alphanumeric with hyphens and underscores',
         })
         .refine(
            (value) => {
               return !/^[-_]|[-_]$/.test(value)
            },
            {
               error: 'Custom alias cannot start or end with a hyphen or underscore',
            }
         )
         .optional(),
   }),
   getUrl: z.object({
      short_code: z.string({ error: 'short_code is required' }).refine((value) => SHORT_CODE_REGEX.test(value), {
         error: 'Invalid short_code',
      }),
   }),
   getUrlClicksParams: z.object({
      short_code: z.string({ error: 'short_code is required' }).refine((value) => SHORT_CODE_REGEX.test(value), {
         error: 'Invalid short_code',
      }),
   }),
   getUrlClicksQuery: z.object({
      startDate: z.date({ error: 'Invalid start date' }).optional(),
      endDate: z.date({ error: 'Invalid start date' }).optional(),
      limit: z.coerce.number().optional(),
      page: z.coerce.number().optional(),
   }),
}

export interface UrlSchemaTypes {
   GetUrlClicksParams: z.infer<(typeof urlSchemas)['getUrlClicksParams']>
   GetUrlClicksQuery: z.infer<(typeof urlSchemas)['getUrlClicksQuery']>
}
