// Admin API routes protected by checkAdmin authentication and authorization
import express from "express";
import { checkAdmin } from "../middleware/checkAdmin.js";

const router = express.Router();

// Protect every route in this router with checkAdmin
router.use(checkAdmin);

// Return the verified admin's email address to confirm active admin access
function handleGetAdminMe(req, res) {
  return res.json({
    ok: true,
    email: req.adminEmail
  });
}

router.get("/me", handleGetAdminMe);

export default router;