import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from './context/AppContext';
import { AppLayout } from './components/layout/AppLayout';
import { ToastContainer } from './components/ui/ToastContainer';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { RequestsPage } from './pages/RequestsPage';
import { RequestDetailPage } from './pages/RequestDetailPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { WorkflowsPage } from './pages/WorkflowsPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { SettingsPage } from './pages/SettingsPage';

function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { currentUser } = useApp();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
}

export function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedShell>
              <DashboardPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/requests"
          element={
            <ProtectedShell>
              <RequestsPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/requests/:id"
          element={
            <ProtectedShell>
              <RequestDetailPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/approvals"
          element={
            <ProtectedShell>
              <ApprovalsPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/workflows"
          element={
            <ProtectedShell>
              <WorkflowsPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/integrations"
          element={
            <ProtectedShell>
              <IntegrationsPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/audit"
          element={
            <ProtectedShell>
              <AuditLogPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedShell>
              <SettingsPage />
            </ProtectedShell>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer />
    </>
  );
}

export default App;
