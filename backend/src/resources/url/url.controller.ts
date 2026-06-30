import { Request, Response } from 'express'
import { urlService } from './url.service'

const urlShortenerController = {
   async createShortCode(req: Request, res: Response) {
      const { longUrl } = req.body

      const createUrl = await urlService.createUrl(longUrl)

      res.status(201).json(createUrl)
   },
   async getUrl(req: Request, res: Response) {
      const { short_code } = req.params as { short_code: string }

      const url: { long_url: string; access_count: number } = await urlService.getUrl(short_code)

      if (!url) {
         return res.status(404).json({ error: 'url not found' })
      }

      await urlService.updateUrl(url.access_count + 1, short_code)
      res.status(308).redirect(url.long_url)
   },
}

export default urlShortenerController
