import crypto from 'crypto'
import { UAParser } from 'ua-parser-js'
import geoip from 'geoip-lite'
import { prisma } from '../../lib/prisma'

export class ClickService {
   async recordClick(data: any): Promise<void> {
      const ua = this.parseUserAgent(data.userAgent)
      const geo = this.parseGeoLocation(data.ipAddress)
      const visitorId = this.generateVisitorId(data.ipAddress, data.userAgent)

      // optional: skip if same visitor clicked within last 5 minutes
      if (visitorId) {
         const recentClick = await prisma.click.findFirst({
            where: {
               urlId: data.urlId,
               visitorId,
               timestamp: {
                  gte: new Date(Date.now() - 5 * 60 * 1000), // 5 minutes
               },
            },
         })

         if (recentClick) {
            return // skip duplicate click
         }
      }

      await prisma.click.create({
         data: {
            urlId: data.urlId,
            ipAddress: data.ipAddress,
            userAgent: data.userAgent,
            referrer: this.sanitizeReferrer(data.referrer),
            browser: ua.browser,
            browserVersion: ua.browserVersion,
            os: ua.os,
            osVersion: ua.osVersion,
            deviceType: ua.deviceType,
            country: geo.country,
            city: geo.city,
            visitorId,
         },
      })

      // increment the denormalized click count on the URL
      await prisma.url.update({
         where: { id: data.urlId },
         data: { clickCount: { increment: 1 } },
      })
   }

   private parseUserAgent(userAgent: string | undefined) {
      if (!userAgent) {
         return {
            browser: null,
            browserVersion: null,
            os: null,
            osVersion: null,
            deviceType: 'unknown',
         }
      }
      const parser = new UAParser(userAgent)
      const browser = parser.getBrowser()
      const os = parser.getOS()
      const device = parser.getDevice()

      return {
         browser: browser.name || null,
         browserVersion: browser.version || null,
         os: os.name || null,
         osVersion: os.version || null,
         deviceType: this.normalizeDeviceType(device.type),
      }
   }

   private normalizeDeviceType(type: string | undefined): string {
      // ua-parser-js returns: console, mobile, tablet, smarttv, wearable, embedded
      // We normalize to: mobile, tablet, desktop, other
      switch (type) {
         case 'mobile':
            return 'mobile'
         case 'tablet':
            return 'tablet'
         case 'smarttv':
         case 'console':
         case 'wearable':
         case 'embedded':
            return 'other'
         default:
            // undefined means desktop (ua-parser-js doesn't set type for desktop)
            return 'desktop'
      }
   }
   private parseGeoLocation(ipAddress: string | undefined) {
      if (!ipAddress) {
         return { country: null, city: null }
      }

      // Skip localhost/private IPs
      if (this.isPrivateIp(ipAddress)) {
         return { country: null, city: null }
      }

      const geo = geoip.lookup(ipAddress)
      if (!geo) {
         return { country: null, city: null }
      }

      return {
         country: geo.country || null, // ISO 3166-1 alpha-2 (e.g., "US", "VN")
         city: geo.city || null,
      }
   }
   private isPrivateIp(ip: string): boolean {
      // IPv4 private ranges
      const privateRanges = [
         /^127\./, // Loopback
         /^10\./, // Class A private
         /^172\.(1[6-9]|2[0-9]|3[01])\./, // Class B private
         /^192\.168\./, // Class C private
         /^::1$/, // IPv6 loopback
         /^fc00:/, // IPv6 ULA
         /^fe80:/, // IPv6 link-local
      ]

      return privateRanges.some((range) => range.test(ip))
   }

   private generateVisitorId(ipAddress: string, userAgent: 'unknown' | string) {
      // Hash IP + user-agent to create a pseudonymous visitor ID
      // This lets us count unique visitors without storing raw IPs
      const input = `${ipAddress}:${userAgent || 'unknown'}`
      return crypto.createHash('sha256').update(input).digest('hex').slice(0, 16)
   }

   private sanitizeReferrer(referrer: string | undefined): string | null {
      if (!referrer) return null

      try {
         const url = new URL(referrer)
         // Strip query params and fragments for privacy
         return `${url.protocol}//${url.host}${url.pathname}`
      } catch {
         return null
      }
   }
}
