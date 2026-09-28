import { Request, Response, NextFunction } from 'express'

// Custom error class with HTTP status code
export class AppError extends Error {
   constructor(message: string, public statusCode: number) {
      super(message)
      this.name = 'AppError'
   }
}

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction): void {
   // Handle known application errors
   if (err instanceof AppError) {
      res.status(err.statusCode).json({
         error: err.message,
      })
      return
   }

   // Handle JSON parse errors
   if ((err as any).type === 'entity.parse.failed') {
      res.status(400).json({
         error: 'Invalid JSON in request body',
      })
      return
   }

   // Log unexpected errors
   console.error('Unexpected error:', err)

   res.status(500).json({
      error: 'Internal server error',
   })
}
