import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { postAuthPath } from '../../utils/workspace';

export interface RequireGuestProps {
  children?: React.ReactNode;
  loadingFallback?: React.ReactNode;
}

export const RequireGuest: React.FC<RequireGuestProps> = ({
  children,
  loadingFallback = (
    <div className="loading-screen" data-testid="auth-loading">
      <div className="loading-spinner-dark" />
      <p>Đang kiểm tra phiên làm việc...</p>
    </div>
  ),
}) => {
  const { status, isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <>{loadingFallback}</>;
  }

  if (isAuthenticated && user) {
    return <Navigate to={postAuthPath(user, location.state)} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};
