// Protected admin dashboard shell verifying access with GET /api/admin/me
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase.js";
import { adminFetch } from "../lib/api.js";

export function AdminDashboard() {
  const navigate = useNavigate();
  const [adminEmail, setAdminEmail] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(function loadAdminProfile() {
    let isMounted = true;

    async function fetchAdminMe() {
      const result = await adminFetch("/api/admin/me");

      if (!isMounted) {
        return;
      }

      setIsLoading(false);

      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }

      setAdminEmail(result.data.email);
    }

    fetchAdminMe();

    return function cleanup() {
      isMounted = false;
    };
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate("/admin/login", { replace: true });
  }

  return (
    <div className="glass admin-card-wide">
      <div className="admin-header-row">
        <div>
          <h2 className="admin-title">Registrar Portal</h2>
          <p className="admin-subtitle">BWL 2027 Administration</p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={handleLogout}
        >
          Log out
        </button>
      </div>

      {isLoading && <p className="admin-subtitle">Verifying admin access...</p>}

      {!isLoading && errorMessage && (
        <div className="server-error-box" role="alert">
          {errorMessage}
        </div>
      )}

      {!isLoading && adminEmail && (
        <div className="status-pill" role="status">
          Logged in as {adminEmail}
        </div>
      )}
    </div>
  );
}