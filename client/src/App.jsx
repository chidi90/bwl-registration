// Top-level application routes sharing the blue glassmorphism shell
import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Background } from "./components/Background.jsx";
import { Header } from "./components/Header.jsx";
import { FlierSpace } from "./components/FlierSpace.jsx";
import { Footer } from "./components/Footer.jsx";
import { Register } from "./pages/Register.jsx";
import { AdminLogin } from "./pages/AdminLogin.jsx";
import { AdminDashboard } from "./pages/AdminDashboard.jsx";
import { AdminRegister } from "./pages/AdminRegister.jsx";
import { AdminFlier } from "./pages/AdminFlier.jsx";
import { RegistrantDetail } from "./pages/RegistrantDetail.jsx";
import { ProtectedRoute } from "./components/ProtectedRoute.jsx";
import { fetchPublicSettings } from "./lib/api.js";

// Public registration layout that silently fetches the public flier URL on load
function PublicRegistrationPage() {
  const [flierUrl, setFlierUrl] = useState("");

  useEffect(function loadPublicFlier() {
    let isCurrent = true;

    async function getFlier() {
      const result = await fetchPublicSettings();
      if (!isCurrent) return;

      if (result.ok && result.flier_url) {
        setFlierUrl(result.flier_url);
      }
    }

    getFlier();

    return function cleanup() {
      isCurrent = false;
    };
  }, []);

  return (
    <>
      <FlierSpace imageUrl={flierUrl} />
      <main className="glass form-card">
        <Register />
      </main>
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <>
      <Background />

      <div className="page-shell">
        <Header />

        <Routes>
          <Route path="/" element={<PublicRegistrationPage />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/register"
            element={
              <ProtectedRoute>
                <AdminRegister />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/flier"
            element={
              <ProtectedRoute>
                <AdminFlier />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/registrants/:id"
            element={
              <ProtectedRoute>
                <RegistrantDetail />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </>
  );
}