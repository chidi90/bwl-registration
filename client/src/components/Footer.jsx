// Quiet page footer with church name and client-side link to Registrar Access
import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="site-footer">
      <span>&copy; 2027 Jesus Our Possession Intl</span>
      <Link to="/admin/login" className="registrar-link">
        Registrar Access
      </Link>
    </footer>
  );
}