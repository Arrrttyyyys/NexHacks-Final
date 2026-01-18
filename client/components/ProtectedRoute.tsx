import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { fetchMe } from "@/lib/auth";

type ProtectedRouteProps = {
  children: ReactNode;
};

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let active = true;

    fetchMe().then((user) => {
      if (!active) {
        return;
      }

      if (!user) {
        navigate("/login", {
          replace: true,
          state: { from: location.pathname },
        });
        return;
      }

      setIsReady(true);
    });

    return () => {
      active = false;
    };
  }, [location.pathname, navigate]);

  if (!isReady) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Checking session…
      </div>
    );
  }

  return <>{children}</>;
}