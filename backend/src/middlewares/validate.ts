import { Request, Response, NextFunction, RequestHandler } from 'express'
import { z } from 'zod'

export type ValidationTarget = 'body' | 'params' | 'query'

export interface ValidationMeta {
   target: ValidationTarget
   schema: z.ZodObject<z.ZodRawShape>
}

const validationMetaMap = new WeakMap<RequestHandler, ValidationMeta>()

export const getValidationMeta = (handler: RequestHandler): ValidationMeta | undefined => {
   return validationMetaMap.get(handler)
}

export const validate = (schema: z.ZodObject<z.ZodRawShape>, target: ValidationTarget = 'body'): RequestHandler => {
   const middleware: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
      const data = target === 'body' ? req.body : target === 'params' ? req.params : req.query
      const result = schema.safeParse(data)

      if (!result.success) {
         return res.status(400).json({ error: result.error.issues[0]?.message })
      }

      next()
   }

   validationMetaMap.set(middleware, { target, schema })
   return middleware
}
