import { prisma } from '../../lib/prisma'
import { generateVisitorId, parseGeoLocation, parseUserAgent, sanitizeReferrer } from './click-enricher'

const CLICK_DEDUP_WINDOW_MS = 5 * 60 * 1000 // 5 minutes

interface RecordClickInput {
   urlId: string
   ipAddress?: string | undefined
   userAgent?: string | undefined
   referrer?: string | undefined
}

export class ClickService {
   async recordClick(data: RecordClickInput): Promise<void> {
      const ua = parseUserAgent(data.userAgent)
      const geo = parseGeoLocation(data.ipAddress)
      const visitorId = generateVisitorId(data.ipAddress, data.userAgent)

      // Skip if the same visitor clicked within the deduplication window
      const recentClick = await prisma.click.findFirst({
         where: {
            urlId: data.urlId,
            visitorId,
            timestamp: {
               gte: new Date(Date.now() - CLICK_DEDUP_WINDOW_MS),
            },
         },
      })

      if (recentClick) {
         return
      }

      await prisma.$transaction([
         prisma.click.create({
            data: {
               urlId: data.urlId,
               ipAddress: data.ipAddress ?? null,
               userAgent: data.userAgent ?? null,
               referrer: sanitizeReferrer(data.referrer),
               browser: ua.browser,
               browserVersion: ua.browserVersion,
               os: ua.os,
               osVersion: ua.osVersion,
               deviceType: ua.deviceType,
               country: geo.country,
               city: geo.city,
               visitorId,
            },
         }),
         // Increment the denormalized click count on the URL atomically
         prisma.url.update({
            where: { id: data.urlId },
            data: { clickCount: { increment: 1 } },
         }),
      ])
   }
}
