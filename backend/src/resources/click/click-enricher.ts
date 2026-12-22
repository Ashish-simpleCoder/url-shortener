import crypto from 'crypto'
import { UAParser } from 'ua-parser-js'
import geoip from 'geoip-lite'

export interface ParsedUserAgent {
   browser: string | null
   browserVersion: string | null
   os: string | null
   osVersion: string | null
   deviceType: string
}

export interface ParsedGeoLocation {
   country: string | null
   city: string | null
}

const PRIVATE_IP_RANGES = [
   /^127\./, // Loopback
   /^10\./, // Class A private
   /^172\.(1[6-9]|2[0-9]|3[01])\./, // Class B private
   /^192\.168\./, // Class C private
   /^::1$/, // IPv6 loopback
   /^fc00:/, // IPv6 ULA
   /^fe80:/, // IPv6 link-local
]

function normalizeDeviceType(type: string | undefined): string {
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

function isPrivateIp(ip: string): boolean {
   return PRIVATE_IP_RANGES.some((range) => range.test(ip))
}

export function parseUserAgent(userAgent?: string): ParsedUserAgent {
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
      deviceType: normalizeDeviceType(device.type),
   }
}

export function parseGeoLocation(ipAddress?: string): ParsedGeoLocation {
   if (!ipAddress || isPrivateIp(ipAddress)) {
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

export function generateVisitorId(ipAddress?: string, userAgent?: string): string {
   // Hash IP + user-agent to create a pseudonymous visitor ID
   // This lets us count unique visitors without storing raw IPs
   const input = `${ipAddress || 'unknown'}:${userAgent || 'unknown'}`
   return crypto.createHash('sha256').update(input).digest('hex').slice(0, 16)
}

export function sanitizeReferrer(referrer?: string): string | null {
   if (!referrer) return null

   try {
      const url = new URL(referrer)
      // Strip query params and fragments for privacy
      return `${url.protocol}//${url.host}${url.pathname}`
   } catch {
      return null
   }
}
