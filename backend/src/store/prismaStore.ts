import { prisma } from '../lib/prisma'
import { UrlRecord } from '../types/urls.type'

export const prismaStore = {
   async save(record: UrlRecord): Promise<UrlRecord> {
      const url = await prisma.url.create({
         data: {
            id: record.id,
            shortCode: record.shortCode,
            originalUrl: record.originalUrl,
            createdAt: record.createdAt,
            clickCount: record.clickCount,
         },
      })

      return this.toUrlRecord(url)
   },

   async findByShortCode(shortCode: string): Promise<UrlRecord | null> {
      const url = await prisma.url.findUnique({
         where: { shortCode },
      })

      return url ? this.toUrlRecord(url) : null
   },

   async findByOriginalUrl(originalUrl: string): Promise<UrlRecord | null> {
      const url = await prisma.url.findFirst({
         where: {
            originalUrl,
            isActive: true,
         },
      })

      return url ? this.toUrlRecord(url) : null
   },

   async incrementClickCount(shortCode: string): Promise<void> {
      await prisma.url.update({
         where: { shortCode },
         data: {
            clickCount: { increment: 1 },
         },
      })
   },

   async exists(shortCode: string): Promise<boolean> {
      const count = await prisma.url.count({
         where: { shortCode },
      })

      return count > 0
   },

   // Pass whole url object and return new filtered object with only needed fields
   toUrlRecord(url: {
      id: string
      shortCode: string
      originalUrl: string
      createdAt: Date
      clickCount: number
   }): UrlRecord {
      return {
         id: url.id,
         shortCode: url.shortCode,
         originalUrl: url.originalUrl,
         createdAt: url.createdAt,
         clickCount: url.clickCount,
      }
   },
}
