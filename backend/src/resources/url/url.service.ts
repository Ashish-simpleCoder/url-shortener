import { CreateUrlResponse, UrlStatsResponse } from '../../types/urls.type'
import { generateRandomCode } from '../../utils'
import { AppError } from '../../middlewares/error-handler'
import { Prisma } from '../../generated/prisma/client'
import { prisma } from '../../lib/prisma'
import { RESERVED_WORDS_CUSTOM_ALIAS } from '../../config/reservedWords'

export class UrlService {
   async createUrl(originalUrl: string, customAlias?: string): Promise<CreateUrlResponse> {
      // If custom alias provided, try it directly
      if (customAlias) {
         return this.createWithCustomAlias(originalUrl, customAlias)
      }

      const MAX_RETRIES = 5
      // Random generation with retry on collision
      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
         try {
            const shortCode = generateRandomCode(7)

            const url = await prisma.url.create({
               data: {
                  id: crypto.randomUUID(),
                  shortCode,
                  originalUrl,
                  createdAt: new Date(),
                  clickCount: 0,
               },
               select: {
                  id: true,
                  shortCode: true,
                  originalUrl: true,
                  createdAt: true,
                  clickCount: true,
               },
            })

            return {
               shortCode,
               originalUrl,
               createdAt: url.createdAt,
               shortUrl: `${process.env.BASE_URL}/api/${shortCode}`,
            }
         } catch (err: unknown) {
            // P2002 = Unique constraint violation in Prisma
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
               if (attempt === MAX_RETRIES) {
                  throw new Error(`Failed to generate unique short code. Please try again.`)
               }
               // Retry with a new random code
               continue
            }

            // Re-throw non-collision errors
            throw err
         }
      }

      // TypeScript needs this (unreachable in practice)
      throw new AppError('Failed to generate short code', 503)
   }

   async resolveUrl(shortCode: string): Promise<{ originalUrl: string; id: string }> {
      const record = await prisma.url.findUnique({
         where: { shortCode },
         select: {
            id: true,
            shortCode: true,
            originalUrl: true,
            redirectType: true,
            isActive: true,
            expiresAt: true,
         },
      })
      if (!record) {
         throw new AppError('Short URL not found', 404)
      }

      // check if url is deactivated
      if (!record.isActive) {
         throw new AppError('This short url has been deactivated', 410)
      }

      // check if URL has expired
      if (record.expiresAt && record.expiresAt < new Date()) {
         throw new AppError('This short URL has expired', 410)
      }

      return { originalUrl: record.originalUrl, id: record.id }
   }

   async getUrlIdByShortCode(shortCode: string): Promise<string> {
      const record = await prisma.url.findUnique({
         where: { shortCode },
         select: { id: true },
      })

      if (!record) {
         throw new AppError('Short URL not found', 404)
      }

      return record.id
   }

   async getUrlStats(shortCode: string): Promise<UrlStatsResponse> {
      const record = await prisma.url.findUnique({
         where: { shortCode },
         select: {
            id: true,
            shortCode: true,
            originalUrl: true,
            redirectType: true,
            isActive: true,
            expiresAt: true,
            createdAt: true,
            clickCount: true,
         },
      })

      if (!record) {
         throw new AppError('Short URL not found', 404)
      }

      return {
         shortCode: record.shortCode,
         shortUrl: `${process.env.BASE_URL}/api/${shortCode}`,
         originalUrl: record.originalUrl,
         createdAt: record.createdAt,
         clickCount: record.clickCount,
         id: record.id,
      }
   }

   /**
    * Deactivate a URL (soft delete).
    * The URL still exists in the database but won't redirect.
    */
   async deactivateUrl(shortCode: string) {
      return this.#setUrlActiveState(shortCode, false)
   }

   /**
    * Reactivate a previously deactivated URL.
    */
   async reactivateUrl(shortCode: string) {
      return this.#setUrlActiveState(shortCode, true)
   }

   async #setUrlActiveState(shortCode: string, isActive: boolean) {
      try {
         return await prisma.url.update({
            where: { shortCode },
            data: { isActive },
            select: {
               id: true,
               shortCode: true,
               originalUrl: true,
               isActive: true,
               updatedAt: true,
            },
         })
      } catch (err: unknown) {
         if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
            throw new AppError('Short URL not found', 404)
         }
         throw err
      }
   }

   private async createWithCustomAlias(originalUrl: string, alias: string) {
      // Reserved word check (case-insensitive)
      if (RESERVED_WORDS_CUSTOM_ALIAS.has(alias.toLowerCase())) {
         throw new AppError(`"${alias}" is a reserved word and cannot be used`, 400)
      }
      try {
         const url = await prisma.url.create({
            data: {
               shortCode: alias,
               originalUrl,
               isCustomAlias: true,
            },
         })

         return {
            shortCode: alias,
            originalUrl: originalUrl,
            createdAt: url.createdAt,
            shortUrl: `${process.env.BASE_URL}/api/${url.shortCode}`,
         }
      } catch (error) {
         if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            throw new AppError(`Custom alias "${alias}" is already taken`, 409)
         }
         throw error
      }
   }
}
