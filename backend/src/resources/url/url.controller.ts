import { Request, Response } from 'express'
import { UrlService } from './url.service'
import { getClientIp } from '../../utils'
import { ClickService } from '../click/click.service'

const urlService = new UrlService()
const clickService = new ClickService()

const urlShortenerController = {
   async createShortCode(req: Request, res: Response) {
      const { originalUrl, customAlias } = req.body

      const createUrl = await urlService.createUrl(originalUrl, customAlias)

      res.status(201).json(createUrl)
   },

   async resolveAndTrack(req: Request, res: Response) {
      const { short_code } = req.params as { short_code: string }

      const url = await urlService.resolveUrl(short_code)

      // Send redirect FIRST — this is the critical path
      res.status(308).redirect(url.originalUrl)

      const clientIp = getClientIp(req)
      clickService
         .recordClick({
            urlId: url.id,
            ipAddress: clientIp,
            userAgent: req.headers['user-agent'],
            referrer: req.headers['referer'], // Note: HTTP header is "referer" (misspelling)
         })
         .catch((err) => {
            console.error('Failed to record click:', err)
         })
   },

   async deactivateUrl(req: Request, res: Response) {
      const { short_code } = req.params as { short_code: string }
      const url = await urlService.deactivateUrl(short_code)

      res.status(200).json(url)
   },

   async reactivateUrl(req: Request, res: Response) {
      const { short_code } = req.params as { short_code: string }
      const url = await urlService.reactivateUrl(short_code)

      res.status(200).json(url)
   },
}

export default urlShortenerController
