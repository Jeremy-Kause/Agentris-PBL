import Joi from 'joi'

export const dateOnlySchema = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .custom((value, helpers) => {
    const parsed = new Date(`${value}T00:00:00.000Z`)
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      return helpers.error('date.invalid')
    }
    return value
  })
  .messages({
    'string.pattern.base': '{{#label}} harus berformat YYYY-MM-DD',
    'date.invalid': '{{#label}} bukan tanggal kalender yang valid',
  })
