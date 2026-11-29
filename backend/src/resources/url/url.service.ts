import { prismaStore } from '../../store/prismaStore'
import { CreateUrlResponse, UrlStatsResponse } from '../../types/urls.type'
import { generateRandomCode } from '../../utils'
import { AppError } from '../../middlewares/error-handler'

export class UrlService {
   async createShortenUrl(originalUrl: string, customAlias?: string): Promise<CreateUrlResponse> {
      // check if url was already shortened
      const existing = await prismaStore.findByOriginalUrl(originalUrl)

      if (existing && !customAlias) {
         return this.toCreateResponse(existing.shortCode, existing.originalUrl, existing.createdAt)
      }

      // use custom alias or generate short code
      let shortCode: string
      if (customAlias) {
         if (await prismaStore.exists(customAlias)) {
            throw new AppError('Custom alias is already taken', 409)
         }
         shortCode = customAlias
      } else {
         shortCode = await this.generateUniqueCode()
      }

      // Save the record
      const record = await prismaStore.save({
         id: crypto.randomUUID(),
         shortCode,
         originalUrl,
         createdAt: new Date(),
         clickCount: 0,
      })

      return this.toCreateResponse(record.shortCode, record.originalUrl, record.createdAt)
   }

   async resolveAndTrack(shortCode: string): Promise<string> {
      const record = await prismaStore.findByShortCode(shortCode)

      if (!record) {
         throw new AppError('Short URL not found', 404)
      }

      // Increment click count (fire and forget — don't slow down the redirect)
      prismaStore.incrementClickCount(shortCode).catch((err) => {
         console.error('Failed to increment click count:', err)
      })

      return record.originalUrl
   }

   async getUrlStats(shortCode: string): Promise<UrlStatsResponse> {
      const record = await prismaStore.findByShortCode(shortCode)

      if (!record) {
         throw new AppError('Short URL not found', 404)
      }

      return {
         shortCode: record.shortCode,
         shortUrl: `${process.env.BASE_URL}/${shortCode}`,
         originalUrl: record.originalUrl,
         createdAt: record.createdAt,
         clickCount: record.clickCount,
      }
   }

   private async generateUniqueCode(): Promise<string> {
      const MAX_RETRIES = 5

      for (let i = 0; i < MAX_RETRIES; i++) {
         const code = generateRandomCode(7)
         if (!(await prismaStore.exists(code))) {
            return code
         }
      }

      throw new AppError('Failed to generate unique short code. Please try again.', 500)
   }

   private toCreateResponse(shortCode: string, originalUrl: string, createdAt: Date): CreateUrlResponse {
      return {
         shortCode,
         shortUrl: `${process.env.BASE_URL}/api/${shortCode}`,
         originalUrl,
         createdAt,
      }
   }
}
