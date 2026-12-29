import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { saveLastWorkRoute } from "../hooks/useAutoDraft";

const AUTH_PATHS = [
  "/login",
  "/qr-approve",
  "/forgot-password",
  "/reset-password",
  "/recover-username",
];

function isAuthPath(pathname) {
  return AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export default function AuthPageGuard() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const lastWorkRef = useRef(null);

  useEffect(() => {
    const path = location.pathname;

    if (!isAuthPath(path)) {
      // Continuously track the user's last active work route while logged in
      if (user) {
        lastWorkRef.current = `${path}${location.search}`;
        saveLastWorkRoute(path, location.search, user.loginId);
      }
      return;
    }

    // User entered an auth-related page (/login, /qr-approve, /forgot-password, etc.)
    if (lastWorkRef.current && user) {
      saveLastWorkRoute(lastWorkRef.current, "", user.loginId);
    }

    // Trap browser Back button on auth pages so pressing Back goes to /login
    if (path !== "/login") {
      window.history.pushState({ authGuard: true }, "", window.location.href);
      const onPopState = () => {
        navigate("/login", { replace: true });
      };
      window.addEventListener("popstate", onPopState);
      return () => window.removeEventListener("popstate", onPopState);
    }
  }, [location.pathname, location.search, user, navigate]);

  return null;
}