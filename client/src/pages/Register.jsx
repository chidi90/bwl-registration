// Public BWL 2027 registration page powered by the shared RegistrationForm component
import { useState } from "react";
import { registerPerson } from "../lib/api.js";
import { INITIAL_FORM_DATA } from "../lib/formDefaults.js";
import { RegistrationForm } from "../components/RegistrationForm.jsx";
import { SuccessCard } from "../components/SuccessCard.jsx";

export function Register() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState("");
  const [formKey, setFormKey] = useState(0);

  async function handlePublicSubmit(cleanData) {
    setIsSubmitting(true);
    const result = await registerPerson(cleanData);
    setIsSubmitting(false);

    if (result.ok) {
      setSubmittedCode(result.meeting_code);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    return result;
  }

  // Increment formKey to mount a fresh blank RegistrationForm for the next person
  function handleReset() {
    setSubmittedCode("");
    setFormKey(formKey + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (submittedCode) {
    return (
      <SuccessCard
        meetingCode={submittedCode}
        onRegisterAnother={handleReset}
      />
    );
  }

  return (
    <RegistrationForm
      key={formKey}
      initialValues={INITIAL_FORM_DATA}
      onSubmit={handlePublicSubmit}
      submitLabel="Register"
      submittingLabel="Registering..."
      isSubmitting={isSubmitting}
    />
  );
}