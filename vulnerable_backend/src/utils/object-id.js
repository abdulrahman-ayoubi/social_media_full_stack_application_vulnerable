const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

function isObjectId(value) {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value);
}

// Express middleware: rejects the request if the given route params are not
// valid ObjectIds, so controllers never hand garbage to Mongoose.
function validateObjectIds(...paramNames) {
  return function checkParams(req, res, next) {
    for (const name of paramNames) {
      if (!isObjectId(req.params[name])) {
        return res.status(400).json({ message: `Invalid ${name}.` });
      }
    }
    next();
  };
}

module.exports = { isObjectId, validateObjectIds };
