import { Request, Response } from 'express'
import { UrlService } from './url.service'

const urlService = new UrlService()

const urlShortenerController = {
   async createShortCode(req: Request, res: Response) {
      const { originalUrl, customAlias } = req.body

      const createUrl = await urlService.createShortenUrl(originalUrl, customAlias)

      res.status(201).json(createUrl)
   },
   async resolveAndTrack(req: Request, res: Response) {
      const { short_code } = req.params as { short_code: string }

      const url = await urlService.resolveAndTrack(short_code)

      res.status(308).redirect(url)
   },
   async getUrlStats(req: Request, res: Response) {
      const { short_code } = req.params as { short_code: string }

      const url = await urlService.getUrlStats(short_code)

      res.status(200).json(url)
   },
}

export default urlShortenerController
