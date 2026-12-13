import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const getJwtSecret = () =>
  process.env.JWT_SECRET || 'agriconnect_dev_jwt_secret_change_in_production_2026';

export function verifyJwtToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      type: user.type,
      email: user.email,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

function extractToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

export async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const payload = jwt.verify(token, getJwtSecret());
    const user = await User.findById(payload.sub).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'User account not found.' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const payload = jwt.verify(token, getJwtSecret());
      const user = await User.findById(payload.sub).select('-passwordHash');
      if (user) req.user = user;
    }
  } catch {
    // Ignore optional auth failures on public reads.
  }
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.type)) {
      return res.status(403).json({ error: 'Forbidden: insufficient permissions.' });
    }
    return next();
  };
}
