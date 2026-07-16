import { Navigate, Route, Routes } from 'react-router-dom';
import {
  ForgotOtpPage,
  ForgotPasswordPage,
  ForgotResetPage,
  LandingPage,
  SignInPage,
  SignUpPage,
} from './pages/AuthPages';
import { AppShell, RequireAuth } from './pages/AppShell';
import { HomePage } from './pages/HomePage';
import { HistoryPage } from './pages/HistoryPage';
import { StatisticsPage } from './pages/StatisticsPage';
import { GoalsPage } from './pages/GoalsPage';
import { AccountPage, SettingsPage } from './pages/SettingsAccountPages';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/sign-in" element={<SignInPage />} />
      <Route path="/sign-up" element={<SignUpPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/forgot-password/otp" element={<ForgotOtpPage />} />
      <Route path="/forgot-password/reset" element={<ForgotResetPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/app" element={<AppShell />}>
          <Route index element={<Navigate to="home" replace />} />
          <Route path="home" element={<HomePage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="statistics" element={<StatisticsPage />} />
          <Route path="goals" element={<GoalsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="account" element={<AccountPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
