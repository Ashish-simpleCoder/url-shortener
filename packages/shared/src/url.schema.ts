import { z } from 'zod'

export const urlSchemas = {
   createUrl: z.object({
      longUrl: z
         .string()
         .url({ message: 'Invalid longUrl' })
         .refine((value) => /^https?:\/\/([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/\S*)?$/.test(value), {
            message: 'Invalid longUrl format',
         }),
   }),
   getUrl: z.object({
      short_code: z.string({ message: 'short_code is required' }).refine((value) => value.length === 7, {
         message: 'Invalid short_code',
      }),
   }),
}
