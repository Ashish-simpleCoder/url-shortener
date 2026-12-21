import express, { Router } from 'express'
import urlShortenerController from './url.controller'
import { urlSchemas } from './url.schema'
import { validate } from '../../middlewares/validate'

const router: Router = express.Router()

router.post('/urls/shorten', validate(urlSchemas.createUrl, 'body'), urlShortenerController.createShortCode)
router.get('/:short_code', validate(urlSchemas.getUrl, 'params'), urlShortenerController.resolveAndTrack)
router.get('/urls/:short_code/stats', validate(urlSchemas.getUrl, 'params'), urlShortenerController.getUrlStats)
router.get(
   '/urls/:short_code/clicks',
   validate(urlSchemas.getUrlClicksParams, 'params'),
   validate(urlSchemas.getUrlClicksQuery, 'query'),
   urlShortenerController.getUrlClicks
)

export default router
