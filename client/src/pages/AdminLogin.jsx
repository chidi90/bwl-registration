// Registrar login screen inside a glassmorphism card
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase.js";
import { LOGIN_NOTICE_KEY } from "../lib/api.js";
import { FormField } from "../components/FormField.jsx";

// Translate Supabase auth errors into safe, human-friendly messages
function mapLoginError(error) {
  if (!error) {
    return "Something went wrong while logging in. Please try again.";
  }

  const rawMessage = (error.message || "").toLowerCase();

  // Detect network or connection failures
  if (
    error.status === 0 ||
    rawMessage.includes("failed to fetch") ||
    rawMessage.includes("network") ||
    rawMessage.includes("fetch")
  ) {
    return "We could not reach the server. Please check your internet connection and try again.";
  }

  // Never reveal whether the email or password was the wrong part
  if (
    error.status === 400 ||
    rawMessage.includes("invalid login credentials") ||
    rawMessage.includes("invalid")
  ) {
    return "Incorrect email or password.";
  }

  return "Something went wrong while logging in. Please try again.";
}

// Read any session-expired message once on initial render without triggering a second render
function getInitialLoginNotice() {
  try {
    return sessionStorage.getItem(LOGIN_NOTICE_KEY) || "";
  } catch {
    return "";
  }
}

export function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState(getInitialLoginNotice);

  useEffect(function checkExistingSessionAndCleanNotice() {
    // Remove the one-time notice from sessionStorage now that state has read it
    try {
      sessionStorage.removeItem(LOGIN_NOTICE_KEY);
    } catch {
      // Ignore storage access errors
    }

    // Redirect straight to /admin if the user is already logged in
    async function redirectIfLoggedIn() {
      const { data } = await supabase.auth.getSession();
      if (data && data.session) {
        navigate("/admin", { replace: true });
      }
    }

    redirectIfLoggedIn();
  }, [navigate]);

  function handleEmailChange(event) {
    setEmail(event.target.value);
    if (errorMessage) setErrorMessage("");
  }

  function handlePasswordChange(event) {
    setPassword(event.target.value);
    if (errorMessage) setErrorMessage("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isLoggingIn) {
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage("Please enter both your email and password.");
      return;
    }

    setErrorMessage("");
    setIsLoggingIn(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password
      });

      setIsLoggingIn(false);

      if (error) {
        setErrorMessage(mapLoginError(error));
        return;
      }

      navigate("/admin", { replace: true });
    } catch (err) {
      setIsLoggingIn(false);
      setErrorMessage(mapLoginError(err));
    }
  }

  return (
    <div className="glass admin-card">
      <h2 className="admin-title">Registrar Access</h2>
      <p className="admin-subtitle">
        Sign in with your authorized registrar account.
      </p>

      <form className="admin-stack" onSubmit={handleSubmit} noValidate>
        <FormField label="Email Address" htmlFor="admin-email" required>
          <input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="email"
            className="text-input"
            value={email}
            onChange={handleEmailChange}
          />
        </FormField>

        <FormField label="Password" htmlFor="admin-password" required>
          <input
            id="admin-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="text-input"
            value={password}
            onChange={handlePasswordChange}
          />
        </FormField>

        {errorMessage && (
          <div className="server-error-box" role="alert">
            {errorMessage}
          </div>
        )}

        <button type="submit" className="btn-primary" disabled={isLoggingIn}>
          {isLoggingIn ? "Logging in..." : "Log in"}
        </button>
      </form>

      <div className="back-link-row">
        <Link to="/" className="back-link">
          &larr; Back to registration
        </Link>
      </div>
    </div>
  );
}