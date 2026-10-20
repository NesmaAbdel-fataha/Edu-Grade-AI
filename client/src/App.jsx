import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/authStore';
import { authApi } from './api/auth.api';

// Layouts & Route Guards
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/routes/ProtectedRoute';
import PublicRoute from './components/routes/PublicRoute';

// Feature Pages
import LoginPage from './features/auth/LoginPage';
import RegisterPage from './features/auth/RegisterPage';
import ProfilePage from './features/auth/ProfilePage';
import UnauthorizedPage from './features/auth/UnauthorizedPage';
import DashboardPage from './features/dashboard/DashboardPage';
import ClassesPage from './features/classes/ClassesPage';
import ClassDetailsPage from './features/classes/ClassDetailsPage';
import StudentsPage from './features/students/StudentsPage';
import StudentDetailsPage from './features/students/StudentDetailsPage';
import AssessmentsPage from './features/assessments/AssessmentsPage';
import AssessmentDetailsPage from './features/assessments/AssessmentDetailsPage';
import AssessmentQuestionsPage from './features/assessmentQuestions/AssessmentQuestionsPage';
import StudentPapersPage from './features/studentPapers/StudentPapersPage';
import StudentPaperDetailsPage from './features/studentPapers/StudentPaperDetailsPage';
import LearningOutcomesPage from './features/learningOutcomes/LearningOutcomesPage';
import Button from './components/ui/Button';
import { LocaleProvider } from './i18n/LocaleProvider';
import { ThemeProvider } from './theme/ThemeProvider';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => error.response?.status !== 429 && failureCount < 1,
      refetchOnWindowFocus: false,
    },
  },
});

function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
      <h2 className="text-4xl font-bold text-slate-900">404</h2>
      <p className="text-slate-500 mt-2">The page you are looking for does not exist.</p>
      <Link to="/dashboard" className="mt-6">
        <Button variant="primary" size="sm">
          Return to Dashboard
        </Button>
      </Link>
    </div>
  );
}

function AuthInitializer({ children }) {
  const { token, setAuth, setUser, clearAuth, setInitialized } = useAuthStore();

  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async () => {
      try {
        if (token) {
          // If we have an existing token in memory/storage, verify with /auth/me
          try {
            const meRes = await authApi.getMe();
            const user = meRes.data?.user || meRes.data || meRes.user;
            if (isMounted && user) {
              setUser(user);
            }
          } catch (meErr) {
            // If getMe fails (e.g., token expired), attempt refresh
            if (meErr.response?.status === 401) {
              const refreshRes = await authApi.refresh();
              const newToken = refreshRes.data?.accessToken || refreshRes.data?.data?.accessToken;
              if (newToken) {
                const meResAfterRefresh = await authApi.getMe();
                const user = meResAfterRefresh.data?.user || meResAfterRefresh.data || meResAfterRefresh.user;
                if (isMounted) {
                  setAuth(newToken, user);
                }
              } else {
                if (isMounted) clearAuth();
              }
            } else {
              if (isMounted) clearAuth();
            }
          }
        } else {
          // No token stored; attempt silent refresh via httpOnly cookie
          try {
            const refreshRes = await authApi.refresh();
            const newToken = refreshRes.data?.accessToken || refreshRes.data?.data?.accessToken;
            if (newToken) {
              const meRes = await authApi.getMe();
              const user = meRes.data?.user || meRes.data || meRes.user;
              if (isMounted) {
                setAuth(newToken, user);
              }
            } else {
              if (isMounted) clearAuth();
            }
          } catch {
            if (isMounted) clearAuth();
          }
        }
      } catch (err) {
        if (isMounted) clearAuth();
      } finally {
        if (isMounted) {
          setInitialized(true);
        }
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <QueryClientProvider client={queryClient}>
          <AuthInitializer>
            <BrowserRouter>
            <Routes>
            {/* Public Auth Routes */}
            <Route
              path="/login"
              element={
                <PublicRoute>
                  <LoginPage />
                </PublicRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicRoute>
                  <RegisterPage />
                </PublicRoute>
              }
            />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />

            {/* Protected Application Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="profile" element={<ProfilePage />} />

              {/* Classrooms */}
              <Route path="classes" element={<ClassesPage />} />
              <Route path="classes/:id" element={<ClassDetailsPage />} />

              {/* Students */}
              <Route path="students" element={<StudentsPage />} />
              <Route path="students/:id" element={<StudentDetailsPage />} />

              {/* Assessments */}
              <Route path="assessments" element={<AssessmentsPage />} />
              <Route path="assessments/:id" element={<AssessmentDetailsPage />} />
              <Route path="assessments/:id/questions" element={<AssessmentQuestionsPage />} />

              {/* Student Papers & OCR */}
              <Route path="papers" element={<StudentPapersPage />} />
              <Route path="papers/:id" element={<StudentPaperDetailsPage />} />

              {/* Learning Outcomes */}
              <Route path="learning-outcomes" element={<LearningOutcomesPage />} />

              <Route path="*" element={<NotFoundPage />} />
            </Route>
            </Routes>
            </BrowserRouter>
          </AuthInitializer>
        </QueryClientProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}
