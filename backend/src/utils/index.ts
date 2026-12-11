import crypto from 'crypto'
import type { Request } from 'express'

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function generateRandomCode(length: number = 7): string {
   const bytes = crypto.randomBytes(length)
   let result = ''

   for (let i = 0; i < length; i++) {
      //@ts-ignore
      result += ALPHABET[bytes[i] % 62]
   }

   return result
}

/**
 * Extract client IP from request, handling proxies.
 * In production behind a reverse proxy (Nginx, CloudFlare),
 * the real IP is in X-Forwarded-For or X-Real-IP headers.
 */
export function getClientIp(req: Request): string | undefined {
   // X-Forwarded-For can contain multiple IPs: client, proxy1, proxy2
   const forwarded = req.headers['x-forwarded-for']
   if (forwarded) {
      const ips = (Array.isArray(forwarded) ? forwarded[0]! : forwarded).split(',')
      return ips[0]!.trim()
   }

   const realIp = req.headers['x-real-ip']
   if (realIp) {
      return Array.isArray(realIp) ? realIp[0] : realIp
   }

   return req.socket.remoteAddress
}
