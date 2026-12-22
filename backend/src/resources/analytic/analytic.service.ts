import { prisma } from '../../lib/prisma'

const DEFAULT_ANALYTICS_WINDOW_DAYS = 30

type AnalyticsDateRange = {
   startDate?: Date | undefined
   endDate?: Date | undefined
}

interface UrlClicksQuery extends AnalyticsDateRange {
   limit: number
   page: number
}

export class AnalyticsService {
   async getUrlAnalytics(urlId: string, query?: AnalyticsDateRange) {
      const endDate = query?.endDate ?? new Date()
      const startDate =
         query?.startDate ?? new Date(endDate.getTime() - DEFAULT_ANALYTICS_WINDOW_DAYS * 24 * 60 * 60 * 1000)

      const [totalClicks, uniqueVisitors, browserBreakdown, referrer, country, devices, clicksOverTime] =
         await Promise.all([
            this.#getTotalClicks(urlId, startDate, endDate),
            this.#getUniqueVisitors(urlId, startDate, endDate),
            this.#getBrowserBreakdown(urlId, startDate, endDate),
            this.#getReferrerBreakdown(urlId, startDate, endDate),
            this.#getCountryBreakdown(urlId, startDate, endDate),
            this.#getDeviceBreakdown(urlId, startDate, endDate),
            this.#getClicksOverTime(urlId, startDate, endDate, 'day'),
         ])

      return { totalClicks, uniqueVisitors, browserBreakdown, referrer, country, devices, clicksOverTime }
   }

   async getUrlClicks(urlId: string, query: UrlClicksQuery) {
      const offset = (query.page - 1) * query.limit
      const endDate = query?.endDate ?? new Date()
      const startDate =
         query?.startDate ?? new Date(endDate.getTime() - DEFAULT_ANALYTICS_WINDOW_DAYS * 24 * 60 * 60 * 1000)

      const where = {
         urlId,
         timestamp: {
            gte: startDate,
            lte: endDate,
         },
      }

      return Promise.all([
         prisma.click.findMany({
            where,
            orderBy: { timestamp: 'desc' },
            take: query.limit,
            skip: offset,
            select: {
               id: true,
               timestamp: true,
               referrer: true,
               browser: true,
               browserVersion: true,
               os: true,
               osVersion: true,
               deviceType: true,
               country: true,
               city: true,
            },
         }),
         prisma.click.count({ where }),
      ])
   }

   #getTotalClicks(urlId: string, startDate: Date, endDate: Date) {
      return prisma.click.count({
         where: {
            urlId: urlId,
            timestamp: { gte: startDate, lte: endDate },
         },
      })
   }

   async #getUniqueVisitors(urlId: string, startDate: Date, endDate: Date) {
      const res = await prisma.click.groupBy({
         by: ['visitorId'],
         where: {
            urlId: urlId,
            visitorId: { not: null },
            timestamp: { gte: startDate, lte: endDate },
         },
      })

      // raw query
      //  res: [
      /* [
          { visitor_id: 'af3fc8567a256b7c', count: 3n },
          { visitor_id: 'ca038aa7e9e5b0f0', count: 1n }
        ]
     */
      // const res = await prisma.$queryRaw`
      //  Select visitor_id, Count(visitor_id) from clicks where url_id=${urlId} And visitor_id is not null And timestamp > ${startDate} And timestamp < ${endDate} Group by visitor_id
      //  `

      return res.length
   }

   async #getBrowserBreakdown(urlId: string, startDate: Date, endDate: Date) {
      const res = await prisma.click.groupBy({
         by: ['browser'],
         _count: true,
         orderBy: { _count: { browser: 'desc' } },
         where: {
            urlId: urlId,
            timestamp: { gte: startDate, lte: endDate },
         },
      })
      const total = res.reduce((sum, r) => sum + r._count, 0)

      return res.map((row) => ({
         browser: row.browser || 'Unknown',
         clicks: row._count,
         percentage: total > 0 ? Math.round((row._count / total) * 10000) / 100 : 0,
      }))
   }

   async #getReferrerBreakdown(urlId: string, startDate: Date, endDate: Date) {
      const res = await prisma.click.groupBy({
         by: ['referrer'],
         _count: true,
         orderBy: { _count: { referrer: 'desc' } },
         where: {
            urlId: urlId,
            timestamp: { gte: startDate, lte: endDate },
         },
      })
      const total = res.reduce((sum, r) => sum + r._count, 0)

      return res.map((row) => ({
         referrer: row.referrer || 'Direct',
         percentage: total > 0 ? Math.round((row._count / total) * 10000) / 100 : 0,
      }))
   }

   async #getCountryBreakdown(urlId: string, startDate: Date, endDate: Date) {
      const res = await prisma.click.groupBy({
         by: ['country'],
         _count: true,
         orderBy: { _count: { country: 'desc' } },
         where: {
            urlId: urlId,
            timestamp: { gte: startDate, lte: endDate },
         },
      })
      const total = res.reduce((sum, r) => sum + r._count, 0)

      return res.map((row) => ({
         country: row.country || 'Unknown',
         percentage: total > 0 ? Math.round((row._count / total) * 10000) / 100 : 0,
      }))
   }

   async #getDeviceBreakdown(urlId: string, startDate: Date, endDate: Date) {
      const res = await prisma.click.groupBy({
         by: ['deviceType'],
         _count: true,
         orderBy: { _count: { deviceType: 'desc' } },
         where: {
            urlId: urlId,
            timestamp: { gte: startDate, lte: endDate },
         },
      })
      const total = res.reduce((sum, r) => sum + r._count, 0)

      return res.map((row) => ({
         deviceType: row.deviceType || 'Unknown',
         percentage: total > 0 ? Math.round((row._count / total) * 10000) / 100 : 0,
      }))
   }

   async #getClicksOverTime(urlId: string, startDate: Date, endDate: Date, groupBy: string) {
      const result: Array<{ period: Date; clicks: number; unique_visitors: number }> = await prisma.$queryRaw`
        Select
          date_trunc(${groupBy}, timestamp) as period,
          Count(*)::int as clicks,
          Count(Distinct visitor_id)::int as unique_visitors
        From clicks
        Where
          url_id=${urlId}
            And timestamp >= ${startDate}
            And timestamp <= ${endDate}
        Group By period
        Order by period Asc
      `

      return result.map((row) => ({
         period: row.period.toISOString(),
         clicks: row.clicks,
         uniqueVisitors: row.unique_visitors,
      }))
   }
}
