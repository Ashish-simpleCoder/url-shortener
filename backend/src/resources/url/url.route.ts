import express, { Router } from 'express'
import urlShortenerController from './url.controller'
import { urlSchemas } from './url.schema'
import { validate } from '../../middlewares/validate'

const router: Router = express.Router()

router.post('/url/shorten', validate(urlSchemas.createUrl, 'body'), urlShortenerController.createShortCode)
router.get('/url/shorten/:short_code', validate(urlSchemas.getUrl, 'params'), urlShortenerController.getUrl)

export default router
