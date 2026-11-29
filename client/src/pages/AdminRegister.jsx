// Portal registration page allowing authorized admins to register attendees without IP rate limits
import { useState } from "react";
import { Link } from "react-router-dom";
import { createRegistrantAsAdmin } from "../lib/api.js";
import { INITIAL_FORM_DATA } from "../lib/formDefaults.js";
import { RegistrationForm } from "../components/RegistrationForm.jsx";
import { SuccessCard } from "../components/SuccessCard.jsx";

export function AdminRegister() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState("");
  const [formKey, setFormKey] = useState(0);

  async function handlePortalRegister(cleanData) {
    setIsSubmitting(true);
    const result = await createRegistrantAsAdmin(cleanData);
    setIsSubmitting(false);

    if (result.ok) {
      setSubmittedCode(result.meeting_code);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    return result;
  }

  function handleReset() {
    setSubmittedCode("");
    setFormKey(formKey + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="glass form-card">
      <div className="admin-header-row">
        <div>
          <h2 className="admin-title">Register Attendee</h2>
          <p className="admin-subtitle" style={{ marginBottom: 0 }}>
            Registrar Desk Entry
          </p>
        </div>

        <Link
          to="/admin"
          className="btn-secondary btn-small"
          style={{
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center"
          }}
        >
          &larr; Back to list
        </Link>
      </div>

      {submittedCode ? (
        <SuccessCard
          meetingCode={submittedCode}
          onRegisterAnother={handleReset}
        />
      ) : (
        <RegistrationForm
          key={formKey}
          initialValues={INITIAL_FORM_DATA}
          onSubmit={handlePortalRegister}
          submitLabel="Register"
          submittingLabel="Registering..."
          isSubmitting={isSubmitting}
        />
      )}
    </div>
  );
}