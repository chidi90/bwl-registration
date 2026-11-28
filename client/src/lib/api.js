// Frontend API helpers for public registration and authenticated admin requests
import { supabase } from "./supabase.js";

// Read the backend base URL from Vite's environment variables and strip any trailing slash
const rawApiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API_BASE_URL = rawApiUrl.replace(/\/+$/, "");

// Maximum time (in milliseconds) to wait before cancelling a slow network request
const REQUEST_TIMEOUT_MS = 15000;

// Session storage key used to pass a friendly expiry notice to the login page
export const LOGIN_NOTICE_KEY = "bwl_login_notice";

// Sign out and redirect to /admin/login with a friendly session-expired message
async function handleExpiredSession() {
  try {
    sessionStorage.setItem(
      LOGIN_NOTICE_KEY,
      "Your session has expired. Please log in again."
    );
    await supabase.auth.signOut();
  } catch {
    // Ignore storage or signOut errors during forced logout
  }

  if (window.location.pathname !== "/admin/login") {
    window.location.assign("/admin/login");
  }
}

// Reusable JSON fetch helper with a 15-second timeout and friendly error translation
export async function requestJson(path, options = {}) {
  const controller = new AbortController();

  // Trigger abort if the server does not respond within 15 seconds
  function handleTimeout() {
    controller.abort();
  }

  const timeoutId = setTimeout(handleTimeout, REQUEST_TIMEOUT_MS);

  try {
    const fetchOptions = {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      signal: controller.signal
    };

    // Attach JSON-encoded body only when provided
    if (options.body !== undefined) {
      fetchOptions.body = JSON.stringify(options.body);
    }

    const response = await fetch(`${API_BASE_URL}${path}`, fetchOptions);

    // If an admin request receives 401 from the server, force sign-out and redirect to login
    if (options.isAdmin && response.status === 401) {
      await handleExpiredSession();
      return {
        ok: false,
        message: "Your session has expired. Please log in again."
      };
    }

    // Safely parse JSON response; fall back if the server returned non-JSON text
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      return {
        ok: false,
        message: "Something went wrong. Please try again."
      };
    }

    // Handle HTTP error replies (400, 403, 409, 429, 500) using the server's friendly message
    if (!response.ok || !payload || payload.ok === false) {
      const errorResult = {
        ok: false,
        message:
          payload && typeof payload.message === "string"
            ? payload.message
            : "Something went wrong. Please try again."
      };

      // Pass along the specific form field name if the server identified one
      if (payload && typeof payload.field === "string") {
        errorResult.field = payload.field;
      }

      return errorResult;
    }

    // Return successful parsed response data
    return {
      ok: true,
      data: payload
    };
  } catch (err) {
    // Distinguish a 15-second timeout from an unreachable server or offline device
    if (err && err.name === "AbortError") {
      return {
        ok: false,
        message:
          "The request is taking too long. Please check your connection and try again."
      };
    }

    return {
      ok: false,
      message:
        "We could not reach the server. Please check your internet connection and try again."
    };
  } finally {
    // Always clear the timer once the request finishes or fails
    clearTimeout(timeoutId);
  }
}

// Submit a new registrant to POST /api/register and return a guaranteed safe result shape
export async function registerPerson(formData) {
  const result = await requestJson("/api/register", {
    method: "POST",
    body: formData
  });

  if (!result.ok) {
    const failure = {
      ok: false,
      message: result.message
    };

    if (result.field) {
      failure.field = result.field;
    }

    return failure;
  }

  return {
    ok: true,
    meeting_code: result.data.meeting_code
  };
}

// Send an authenticated admin request with the current Supabase Bearer JWT token
export async function adminFetch(path, options = {}) {
  const { data, error } = await supabase.auth.getSession();
  const accessToken = data && data.session ? data.session.access_token : null;

  // If no valid local session exists, sign out cleanly and redirect to login
  if (error || !accessToken) {
    await handleExpiredSession();
    return {
      ok: false,
      message: "Your session has expired. Please log in again."
    };
  }

  return requestJson(path, {
    ...options,
    isAdmin: true,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${accessToken}`
    }
  });
}