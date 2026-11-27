import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';

/**
 * Router state for a guard's redirect to /login.
 * A visitor who opens a protected page without a session gets `{ from }`, so
 * login returns them there. If this guard was already showing the page to a
 * signed-in user, the session ended in place (logout): no `from`, so the next
 * login - possibly another account - opens its own role workspace.
 */
export function useLoginRedirectState() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [wasAuthenticated, setWasAuthenticated] = useState(isAuthenticated);
  if (isAuthenticated && !wasAuthenticated) setWasAuthenticated(true);
  return wasAuthenticated ? undefined : { from: location };
}
