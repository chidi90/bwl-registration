// Verify the caller's Supabase JWT token and ensure their email is on ADMIN_EMAILS
import { supabase } from "../lib/supabase.js";
import { sendError } from "../lib/errors.js";

// Parse comma-separated ADMIN_EMAILS once at startup into a lowercase array
const rawAdminEmails = process.env.ADMIN_EMAILS || "";
const allowedAdminEmails = rawAdminEmails
  .split(",")
  .map((email) => email.trim().toLowerCase())
  .filter((email) => email.length > 0);

// Fail fast if no admin emails are configured so the admin portal is never accidentally locked
if (allowedAdminEmails.length === 0) {
  throw new Error("Missing ADMIN_EMAILS in server/.env");
}

// Express middleware protecting all /api/admin routes
export async function checkAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    // Ensure the Authorization header exists and starts with "Bearer "
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return sendError(res, 401, "Please log in to continue.");
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return sendError(res, 401, "Please log in to continue.");
    }

    // Ask Supabase to verify the cryptographic signature and expiry of the JWT
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data || !data.user || !data.user.email) {
      if (error) {
        console.error("Admin token verification failed:", error.message);
      }
      return sendError(res, 401, "Your session has expired. Please log in again.");
    }

    // Check whether this authenticated user's email is authorized as an admin
    const userEmail = data.user.email.trim().toLowerCase();
    if (!allowedAdminEmails.includes(userEmail)) {
      console.warn(`Unauthorized admin access attempt by: ${userEmail}`);
      return sendError(res, 403, "You do not have permission to do this.");
    }

    // Attach the verified admin email onto req so downstream routes know who is acting
    req.adminEmail = data.user.email;
    return next();
  } catch (err) {
    console.error("Unexpected error in checkAdmin middleware:", err);
    return sendError(res, 500, "Something went wrong on our side. Please try again.");
  }
}