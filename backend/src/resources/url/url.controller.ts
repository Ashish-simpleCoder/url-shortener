import { Request, Response } from 'express'
import { urlService } from './url.service'
import { AppError } from '../../middlewares/error-handler'

const urlShortenerController = {
   async createShortCode(req: Request, res: Response) {
      const { longUrl } = req.body

      const createUrl = await urlService.createUrl(longUrl)

      res.status(201).json(createUrl)
   },
   async getUrl(req: Request, res: Response) {
      const { short_code } = req.params as { short_code: string }

      const url: { long_url: string; access_count: number; expire_at: Date } = await urlService.getUrl(short_code)

      if (!url) {
         return res.status(404).json({ error: 'url not found' })
      }
      // Check expire date
      // If expired, return error and trigger db deletion
      // Giving 410 status - Expired -  Tells browsers and search engines that the URL existed but is no longer available — different from "never existed.
      if (url.expire_at < new Date()) {
         urlService.deleteUrl(short_code)
         throw new AppError('Link expired.', 410)
      }

      await urlService.updateUrl(url.access_count + 1, short_code)
      res.status(308).redirect(url.long_url)
   },
}

export default urlShortenerController
