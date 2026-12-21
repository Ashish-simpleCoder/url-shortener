import { Request, Response } from 'express'
import { UrlService } from './url.service'
import { getClientIp } from '../../utils'
import { ClickService } from '../click/click.service'
import { AnalyticsService } from '../analytic/analytic.service'
import { urlSchemas, UrlSchemaTypes } from 'shared'

const urlService = new UrlService()
const clickService = new ClickService()
const analyticsService = new AnalyticsService()

const urlShortenerController = {
   async createShortCode(req: Request, res: Response) {
      const { originalUrl, customAlias } = req.body

      const createUrl = await urlService.createUrl(originalUrl, customAlias)

      res.status(201).json(createUrl)
   },
   async resolveAndTrack(req: Request, res: Response) {
      const { short_code } = req.params as { short_code: string }

      const url = await urlService.resolveUrl(short_code)

      // send redirect FIRST — this is the critical path
      res.status(308).redirect(url.originalUrl)

      const clientIp = getClientIp(req)
      clickService.recordClick({
         urlId: url.id,
         ipAddress: clientIp,
         userAgent: req.headers['user-agent'],
         referrer: req.headers['referer'], // Note: HTTP header is "referer" (misspelling)
      })
   },
   async getUrlStats(req: Request, res: Response) {
      const { short_code } = req.params as { short_code: string }

      const url = await urlService.getUrlStats(short_code)

      const analytics = await analyticsService.getUrlAnalytics(url.id)

      res.status(200).json({ ...url, analytics })
   },
   async getUrlClicks(req: Request, res: Response) {
      const { short_code } = req.params as UrlSchemaTypes['GetUrlClicksParams']
      const { limit = 10, page = 1 } = req.query as UrlSchemaTypes['GetUrlClicksQuery']

      const url = await urlService.getUrlStats(short_code)

      const [clicks, total] = await analyticsService.getUrlClicks(url.id, { limit: Number(limit), page: Number(page) })
      res.status(200).json({
         clicks,
         pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasMore: (page - 1) * limit + limit < total,
         },
      })
   },
}

export default urlShortenerController
