const crypto = require('crypto');

module.exports = (req, res, next) => {
    req.requestId = crypto.randomUUID();
    res.locals.requestId = req.requestId;
    res.setHeader('X-Request-Id', req.requestId);
    next();
};
