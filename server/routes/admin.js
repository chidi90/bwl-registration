// Admin API routes protected by checkAdmin authentication and authorization
import express from "express";
import { checkAdmin } from "../middleware/checkAdmin.js";
import { supabase } from "../lib/supabase.js";
import { sendError } from "../lib/errors.js";

const router = express.Router();

// Protect every route in this router with checkAdmin
router.use(checkAdmin);

// Whitelisted sort keys and allowed gender filters
const ALLOWED_SORTS = ["surname_asc", "surname_desc", "code_asc", "newest"];
const ALLOWED_GENDERS = ["Male", "Female"];
const FIXED_PAGE_SIZE = 20;

// Pattern to verify standard UUID v4/v1-v5 strings before querying Postgres
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Remove characters that act as PostgREST filter delimiters or SQL LIKE wildcards
function sanitizeSearchTerm(rawSearch) {
  if (typeof rawSearch !== "string") {
    return "";
  }

  return rawSearch
    .trim()
    .slice(0, 60)
    .replace(/[,()%_\\*]/g, "")
    .trim();
}

// Return the verified admin's email address to confirm active admin access
function handleGetAdminMe(req, res) {
  return res.json({
    ok: true,
    email: req.adminEmail
  });
}

// List registrants with server-side pagination, sorting, gender filter, and search
async function handleListRegistrants(req, res) {
  try {
    // Parse page number safely (always an integer >= 1; ignore client pageSize)
    const parsedPage = Number.parseInt(req.query.page, 10);
    const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const pageSize = FIXED_PAGE_SIZE;

    // Whitelist sort parameter, falling back to surname_asc
    const rawSort = typeof req.query.sort === "string" ? req.query.sort.trim() : "";
    const sort = ALLOWED_SORTS.includes(rawSort) ? rawSort : "surname_asc";

    // Whitelist gender filter (ignore anything other than Male or Female)
    const rawGender =
      typeof req.query.gender === "string" ? req.query.gender.trim() : "";
    const gender = ALLOWED_GENDERS.includes(rawGender) ? rawGender : "";

    // Clean search term to prevent filter syntax injection and wildcard abuse
    const cleanSearch = sanitizeSearchTerm(req.query.search);

    // Start query selecting ONLY list columns and requesting exact total count
    let query = supabase
      .from("registrants")
      .select(
        "id, meeting_code, title, surname, first_name, other_names, gender, age_range, mobile_number",
        { count: "exact" }
      );

    // Apply optional gender filter
    if (gender) {
      query = query.eq("gender", gender);
    }

    // Apply case-insensitive search across name fields and meeting code
    if (cleanSearch) {
      const pattern = `%${cleanSearch}%`;
      query = query.or(
        `surname.ilike.${pattern},first_name.ilike.${pattern},other_names.ilike.${pattern},meeting_code.ilike.${pattern}`
      );
    }

    // Apply whitelisted sort ordering
    if (sort === "surname_desc") {
      query = query
        .order("surname", { ascending: false })
        .order("first_name", { ascending: false });
    } else if (sort === "code_asc") {
      query = query.order("meeting_code", { ascending: true });
    } else if (sort === "newest") {
      query = query.order("created_at", { ascending: false });
    } else {
      query = query
        .order("surname", { ascending: true })
        .order("first_name", { ascending: true });
    }

    // Slice the exact 20-row window for the requested page
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const { data, count, error } = await query;

    if (error) {
      console.error("Failed to list registrants:", error.message);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    return res.json({
      ok: true,
      registrants: data || [],
      total: count || 0,
      page,
      pageSize
    });
  } catch (err) {
    console.error("Unexpected error in GET /api/admin/registrants:", err);
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

// Fetch all columns for a single registrant by UUID
async function handleGetRegistrantById(req, res) {
  try {
    const { id } = req.params;

    // Validate UUID format BEFORE hitting Postgres so malformed IDs fail cleanly with 400
    if (!id || !UUID_PATTERN.test(id)) {
      return sendError(res, 400, "That registrant link is not valid.");
    }

    const { data, error } = await supabase
      .from("registrants")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("Failed to fetch registrant detail:", error.message);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    if (!data) {
      return sendError(
        res,
        404,
        "We could not find that registrant. They may have been removed."
      );
    }

    return res.json({
      ok: true,
      registrant: data
    });
  } catch (err) {
    console.error("Unexpected error in GET /api/admin/registrants/:id:", err);
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

router.get("/me", handleGetAdminMe);
router.get("/registrants", handleListRegistrants);
router.get("/registrants/:id", handleGetRegistrantById);

export default router;