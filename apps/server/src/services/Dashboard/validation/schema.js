import Joi from 'joi'
import { dateOnlySchema } from '../../../utils/validation.js'

export const DASHBOARD_PERIODS = ['hari', 'minggu', 'bulan', 'tahun', 'custom']

export const dashboardQuerySchema = Joi.object({
  period: Joi.string()
    .valid(...DASHBOARD_PERIODS)
    .default('minggu'),
  startDate: dateOnlySchema.when('period', {
    is: 'custom',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  endDate: dateOnlySchema.when('period', {
    is: 'custom',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
})
