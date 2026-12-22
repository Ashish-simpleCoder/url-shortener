import { Request, Response } from 'express'
import { UrlSchemaTypes } from 'shared'
import { UrlService } from '../url/url.service'
import { AnalyticsService } from './analytic.service'

const urlService = new UrlService()
const analyticsService = new AnalyticsService()

const analyticController = {
   async getUrlStats(req: Request, res: Response) {
      const { short_code } = req.params as UrlSchemaTypes['GetUrlClicksParams']

      const url = await urlService.getUrlStats(short_code)
      const analytics = await analyticsService.getUrlAnalytics(url.id)

      res.status(200).json({ ...url, analytics })
   },

   async getUrlClicks(req: Request, res: Response) {
      const { short_code } = req.params as UrlSchemaTypes['GetUrlClicksParams']
      const { limit = 10, page = 1, startDate, endDate } = req.query as UrlSchemaTypes['GetUrlClicksQuery']

      const numericLimit = Number(limit)
      const numericPage = Number(page)

      const urlId = await urlService.getUrlIdByShortCode(short_code)
      const [clicks, total] = await analyticsService.getUrlClicks(urlId, {
         limit: numericLimit,
         page: numericPage,
         startDate,
         endDate,
      })

      res.status(200).json({
         clicks,
         pagination: {
            page: numericPage,
            limit: numericLimit,
            total,
            totalPages: Math.ceil(total / numericLimit),
            hasMore: (numericPage - 1) * numericLimit + numericLimit < total,
         },
      })
   },
}

export default analyticController
