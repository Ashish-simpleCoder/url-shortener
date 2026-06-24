import { Request, Response, NextFunction } from 'express'
import { z } from 'zod'

export const validate = (schema: z.ZodObject, target: 'body' | 'params' | 'query' = 'body') => {
   return (req: Request, res: Response, next: NextFunction) => {
      const data = target === 'body' ? req.body : target === 'params' ? req.params : req.query
      const result = schema.safeParse(data)

      if (!result.success) {
         return res.status(400).json({ error: result.error.issues[0]?.message })
      }

      next()
   }
}
