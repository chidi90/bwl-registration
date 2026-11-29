// Top-level application routes sharing the blue glassmorphism shell
import { Routes, Route, Navigate } from "react-router-dom";
import { Background } from "./components/Background.jsx";
import { Header } from "./components/Header.jsx";
import { FlierSpace } from "./components/FlierSpace.jsx";
import { Footer } from "./components/Footer.jsx";
import { Register } from "./pages/Register.jsx";
import { AdminLogin } from "./pages/AdminLogin.jsx";
import { AdminDashboard } from "./pages/AdminDashboard.jsx";
import { AdminRegister } from "./pages/AdminRegister.jsx";
import { RegistrantDetail } from "./pages/RegistrantDetail.jsx";
import { ProtectedRoute } from "./components/ProtectedRoute.jsx";

// Public registration layout with flier space and footer link
function PublicRegistrationPage() {
  return (
    <>
      <FlierSpace />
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