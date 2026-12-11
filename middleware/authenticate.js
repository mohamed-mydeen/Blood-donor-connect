const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  const authorization = req.get('authorization') || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  const secret = process.env.JWT_SECRET;
  if (typeof secret !== 'string' || secret.length < 32) {
    console.error('JWT authentication is not configured with a valid secret.');
    return res.status(500).json({ message: 'Authentication is unavailable.' });
  }

  try {
    const payload = jwt.verify(token, secret);
    if (!payload || typeof payload.sub !== 'string') {
      return res.status(401).json({ message: 'Invalid or expired token.' });
    }

    req.user = { id: payload.sub };
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

module.exports = authenticate;
