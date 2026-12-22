import express, { Router } from 'express'
import urlShortenerController from './url.controller'
import { urlSchemas } from './url.schema'
import { validate } from '../../middlewares/validate'

const router: Router = express.Router()

router.post('/urls/shorten', validate(urlSchemas.createUrl, 'body'), urlShortenerController.createShortCode)
router.get('/:short_code', validate(urlSchemas.getUrl, 'params'), urlShortenerController.resolveAndTrack)

export default router
