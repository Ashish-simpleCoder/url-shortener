import express, { Router } from 'express'
import analyticController from './analytic.controller'
import { urlSchemas } from '../url/url.schema'
import { validate } from '../../middlewares/validate'

const router: Router = express.Router()

router.get('/urls/:short_code/stats', validate(urlSchemas.getUrl, 'params'), analyticController.getUrlStats)
router.get(
   '/urls/:short_code/clicks',
   validate(urlSchemas.getUrlClicksParams, 'params'),
   validate(urlSchemas.getUrlClicksQuery, 'query'),
   analyticController.getUrlClicks
)

export default router
