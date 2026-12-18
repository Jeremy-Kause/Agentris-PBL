const VALIDATION_OPTIONS = {
  abortEarly: false,
  allowUnknown: false,
  stripUnknown: true,
}

const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body ?? {}, VALIDATION_OPTIONS)

  if (error) return next(error)

  req.validate = value
  req.body = value
  return next()
}

const validateQuery = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.query, VALIDATION_OPTIONS)

  if (error) return next(error)

  req.validate = value
  return next()
}

export default validate
export { validateQuery }
