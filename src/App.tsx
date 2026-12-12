import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLoader from './components/AppLoader';
import Layout from './components/Layout/Layout';
import LoginPage from './pages/LoginPage';
import { navItems, adminItems, type NavItem } from './config/navItems';
import type { UserRole } from './types';
import StudentFormPage from './pages/StudentFormPage';
import SizeChangeFormPage from './pages/SizeChangeFormPage';
import FeedbackFormPage from './pages/FeedbackFormPage';
import PortfolioPage from './pages/PortfolioPage';
import WorldPage from './pages/WorldPage';
import ProfilePage from './pages/ProfilePage';
import { Slide, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { usePageTitle } from './hooks/usePageTitle';
import { TooltipProvider } from '@/components/ui';

function PageTitleManager() {
  usePageTitle();
  return null;
}

function wrapProtected(element: JSX.Element, allowedRoles?: UserRole[]) {
  return allowedRoles ? (
    <ProtectedRoute allowedRoles={allowedRoles}>{element}</ProtectedRoute>
  ) : (
    element
  );
}

function renderRouteItem(item: NavItem) {
  if (item.children) {
    return (
      <Route
        key={item.to}
        path={item.to.slice(1)}
        element={wrapProtected(<Outlet />, item.allowedRoles)}
      >
        {item.children.map((child) => {
          if (!child.component) return null;
          const Element = child.component;
          const element = wrapProtected(<Element />, child.allowedRoles);
          const childPath = child.to.startsWith('/') ? child.to.slice(1) : child.to;
          return childPath === '' ? (
            <Route key="index" index element={element} />
          ) : (
            <Route key={child.to} path={childPath} element={element} />
          );
        })}
      </Route>
    );
  }

  if (!item.component) return null;
  const Element = item.component;
  const element = wrapProtected(<Element />, item.allowedRoles);

  return item.index ? (
    <Route key={item.to} index element={element} />
  ) : (
    <Route key={item.to} path={item.to.slice(1)} element={element} />
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TooltipProvider delayDuration={150}>
          <AppLoader />
          <BrowserRouter>
            <PageTitleManager />
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/portfolio" element={<PortfolioPage />} />
              <Route path="/world" element={<WorldPage />} />
              <Route path="/form/:customer" element={<StudentFormPage />} />
              <Route path="/doi-size/:customer" element={<SizeChangeFormPage />} />
              <Route path="/feedback" element={<FeedbackFormPage />} />
              <Route path="/feedback/:customer" element={<FeedbackFormPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                {[...navItems, ...adminItems].map(renderRouteItem)}
                <Route
                  path="settings/costume-types"
                  element={<Navigate to="/settings/costumes" replace />}
                />
                <Route path="profile" element={<ProfilePage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <ToastContainer
              position="bottom-right"
              autoClose={3000}
              hideProgressBar={false}
              transition={Slide}
              className="max-md:!bottom-[calc(68px+env(safe-area-inset-bottom))]"
            />
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
