// Route guard that checks for an active Supabase session before showing admin pages
import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../lib/supabase.js";

export function ProtectedRoute({ children }) {
  const [isChecking, setIsChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);

  useEffect(function verifySessionOnMount() {
    let isMounted = true;

    async function checkInitialSession() {
      const { data } = await supabase.auth.getSession();
      if (isMounted) {
        setHasSession(Boolean(data && data.session));
        setIsChecking(false);
      }
    }

    checkInitialSession();

    // Keep route state in sync if the user logs out or their session ends
    function handleAuthStateChange(_event, session) {
      if (isMounted) {
        setHasSession(Boolean(session));
        setIsChecking(false);
      }
    }

    const { data: authListener } = supabase.auth.onAuthStateChange(
      handleAuthStateChange
    );

    return function cleanupSubscription() {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Wait for getSession() to finish so refreshing /admin does not wrongly bounce to login
  if (isChecking) {
    return (
      <div className="glass admin-card">
        <p className="admin-subtitle">Loading...</p>
      </div>
    );
  }

  // Redirect unauthenticated visitors to the login page
  if (!hasSession) {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}