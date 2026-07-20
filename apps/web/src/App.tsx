import { Navigate, Route, Routes } from "react-router-dom";

import { DashboardPage, LoginPage, RegisterPage, VerifyEmailPage, ForgotPasswordPage } from "./modules/auth";
import "./auth.css";

export default function App() {
  return <Routes>
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/verify-email" element={<VerifyEmailPage />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="*" element={<Navigate to="/login" replace />} />
  </Routes>;
}
