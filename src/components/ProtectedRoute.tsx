import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import axios from "axios";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await axios.get("/api/auth/me", { withCredentials: true });
        if (mounted) {
          setAuthorized(true);
        }
      } catch {
        if (mounted) setAuthorized(false);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return null;
  if (!authorized) return <Navigate to="/" replace />;
  return <>{children}</>;
};

export default ProtectedRoute;
