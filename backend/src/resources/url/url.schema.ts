import { z } from 'zod'

export const urlSchemas = {
   createUrl: z.object({
      longUrl: z
         .url({ error: 'Invalid longUrl' })
         .refine((value) => /^https?:\/\/([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/\S*)?$/.test(value), {
            error: 'Invalid longUrl',
         }),
   }),
   getUrl: z.object({
      short_code: z.string({ error: 'short_code is required' }).refine((value) => value.length === 7, {
         error: 'Invalid short_code',
      }),
   }),
}
