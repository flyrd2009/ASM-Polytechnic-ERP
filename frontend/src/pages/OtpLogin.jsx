import { Link } from "react-router-dom";
import AuthLayout, { AuthCard } from "../components/AuthLayout";
import OtpLoginPanel from "../components/OtpLoginPanel";

export default function OtpLogin() {
  return (
    <AuthLayout
      title="Log in with a Code"
      subtitle="Enter your email or WhatsApp number to receive a code on both"
      showBackLink={true}
    >
      <AuthCard>
        <OtpLoginPanel />
        <div className="mt-5 text-center text-sm" style={{ color: "var(--text-secondary)" }}>
          Prefer your password?{" "}
          <Link to="/login" className="font-medium" style={{ color: "var(--brand-primary)" }}>
            Sign in with Password
          </Link>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
