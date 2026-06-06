import { getAuth } from '@clerk/express';

// Pulls the Clerk userId onto req. clerkMiddleware() runs app-wide; this just
// enforces presence and scopes every downstream query to one user.
export function requireUser(req, res, next) {
  const { userId } = getAuth(req);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  req.userId = userId;
  next();
}
