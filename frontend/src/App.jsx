import EnrollmentForm from "./pages/EnrollmentForm";
import ActiveSessions from './pages/ActiveSessions';
import AuthPageGuard from './components/AuthPageGuard';
import "./styles/glassmorphism.css";
import "./styles/glass-contrast.css";
import "./styles/login-glass.css";
import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import { GlassThemeProvider } from "./context/GlassThemeContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ErrorBoundary from "./components/ErrorBoundary";
import { FeedbackProvider } from "./components/FeedbackProvider";
import ASMLayout from "./components/ASMLayout";

// Auth Pages
const Login = lazy(() => import("./pages/Login"));
const OtpLogin = lazy(() => import("./pages/OtpLogin"));
const QrApprove = lazy(() => import("./pages/QrApprove"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const RecoverUsername = lazy(() => import("./pages/RecoverUsername"));
const ChangePassword = lazy(() => import("./pages/ChangePassword"));

// Core & Admin Pages
const Dashboard = lazy(() => import("./pages/Dashboard"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminSecuritySettings = lazy(() => import("./pages/admin/AdminSecuritySettings"));
const AdminApprovals = lazy(() => import("./pages/admin/AdminApprovals"));
const AdminAuditLogs = lazy(() => import("./pages/admin/AdminAuditLogs"));
const AcademicScopePromotionPage = lazy(() => import("./pages/admin/AcademicScopePromotionPage"));
const MyApprovals = lazy(() => import("./pages/MyApprovals"));
const StudentList = lazy(() => import("./pages/StudentList"));
const ManageStudent = lazy(() => import("./pages/ManageStudent"));
const ParentPortal = lazy(() => import("./pages/ParentPortal"));
const MyProfile = lazy(() => import("./pages/MyProfile"));

// Academic & Campus Modules
const AttendanceMark = lazy(() => import("./pages/AttendanceMark"));
const MyAttendance = lazy(() => import("./pages/MyAttendance"));
const Homework = lazy(() => import("./pages/Homework"));
const Leaves = lazy(() => import("./pages/Leaves"));
const Fees = lazy(() => import("./pages/Fees"));
const FinanceSuite = lazy(() => import("./pages/FinanceSuite"));
const Notices = lazy(() => import("./pages/Notices"));
const NoticesHub = lazy(() => import("./pages/NoticesHub"));
const Messages = lazy(() => import("./pages/Messages"));
const Calendar = lazy(() => import("./pages/Calendar"));
const ImageGallery = lazy(() => import("./pages/ImageGallery"));
const Performance = lazy(() => import("./pages/Performance"));const Syllabus = lazy(() => import("./pages/Syllabus"));
const Subjects = lazy(() => import("./pages/Subjects"));
const HodRoster = lazy(() => import("./pages/HodRoster"));
const Timetable = lazy(() => import("./pages/Timetable"));
const Complaints = lazy(() => import("./pages/Complaints"));
const Library = lazy(() => import("./pages/Library"));
const LibraryOperations = lazy(() => import("./pages/LibraryOperations"));

const Results = lazy(() => import("./pages/Results"));
function PageLoader() {
  return (
    <div
      style={{
        minHeight: "40vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        color: "var(--text-muted, #64748b)",
        fontSize: "13px",
        fontWeight: 500,
      }}
    >
      Loading...
    </div>
  );
}

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;

  if (allowedRoles && allowedRoles.length > 0) {
    const role = String(user.role || "").toLowerCase();
    if (!allowedRoles.includes(role)) {
      return <Navigate to="/dashboard" replace />;
    }
  }
  return children;
}

function PageBoundaryOutlet() {
  const location = useLocation();
  return (
    <ErrorBoundary scope="page" resetKey={location.pathname}>
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <GlassThemeProvider>
      <ErrorBoundary scope="app">
        <FeedbackProvider>
          <AuthProvider>
          <BrowserRouter
            future={{
              v7_startTransition: true,
              v7_relativeSplatPath: true,
            }}
          >
            <Suspense fallback={<PageLoader />}>
              <AuthPageGuard />
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/enroll/:token" element={<EnrollmentForm />} />
                <Route path="/otp-login" element={<OtpLogin />} />
                <Route path="/qr-approve" element={<QrApprove />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/recover-username" element={<RecoverUsername />} />

                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <ASMLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route element={<PageBoundaryOutlet />}>
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    <Route path="dashboard" element={<Dashboard />} />
                    <Route path="profile" element={<MyProfile />} />
                    <Route path="sessions" element={<ActiveSessions />} />
                    <Route path="approvals" element={<Navigate to="/notices?tab=requests" replace />} />
                    <Route path="change-password" element={<ChangePassword />} />

                    {/* Admin Only */}
                    <Route
                      path="admin/users"
                      element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                          <AdminUsers />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="admin/security"
                      element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                          <AdminSecuritySettings />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="admin/approvals"
                      element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                          <Navigate to="/notices?tab=requests" replace />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="admin/audit-logs"
                      element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                          <AdminAuditLogs />
                        </ProtectedRoute>
                      }
                    />

                    {/* Students Directory & Individual Management */}
                    <Route
                      path="students"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "director", "admissions", "img", "tp_cell", "faculty", "accounts", "library"]}>
                          <StudentList />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="students/:id"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "accounts", "library", "director"]}>
                          <ManageStudent />
                        </ProtectedRoute>
                      }
                    />

                    {/* Parent Portal */}
                    <Route
                      path="parent-portal"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "parent", "director"]}>
                          <ParentPortal />
                        </ProtectedRoute>
                      }
                    />

                    {/* Attendance */}
                    <Route
                      path="attendance"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "director"]}>
                          <AttendanceMark />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="my-attendance"
                      element={
                        <ProtectedRoute allowedRoles={["student", "parent"]}>
                          <MyAttendance />
                        </ProtectedRoute>
                      }
                    />

                    {/* Academics */}
                    <Route
                      path="homework"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "director", "admissions", "img", "tp_cell", "faculty", "student", "parent"]}>
                          <Homework />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="syllabus"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent", "director"]}>
                          <Syllabus />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="hod/roster"
            element={
              <ProtectedRoute allowedRoles={["admin", "faculty", "director"]}>
                <HodRoster />
              </ProtectedRoute>
            }
          />
          <Route
            path="subjects"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent", "director"]}>
                          <Subjects />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="timetable"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent", "director"]}>
                          <Timetable />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="performance"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent", "director"]}>
                          <Performance />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="results"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent", "director"]}>
                          <Results />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="library"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "library", "faculty", "student", "parent", "director"]}>
                          <Library />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="library-operations"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "library", "faculty", "student", "parent", "director"]}>
                          <LibraryOperations />
                        </ProtectedRoute>
                      }
                    />

                    {/* Administration */}
                    <Route
                      path="leaves"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent", "accounts", "library", "director"]}>
                          <Leaves />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="fees"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "accounts", "student", "parent", "director"]}>
                          <Fees />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="finance"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "accounts", "faculty", "director"]}>
                          <FinanceSuite />
                        </ProtectedRoute>
                      }
                    />

                    {/* Campus & Media */}
                    <Route
                      path="calendar"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent", "accounts", "library", "director"]}>
                          <Calendar />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="gallery"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent", "accounts", "library", "director"]}>
                          <ImageGallery />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="notices"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "student", "parent", "accounts", "library", "director"]}>
                          <NoticesHub />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="messages"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "faculty", "parent", "director"]}>
                          <Navigate to="/notices?tab=messages" replace />
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="complaints"
                      element={
                        <ProtectedRoute allowedRoles={["admin", "student", "parent", "director"]}>
                          <Navigate to="/notices?tab=complaints" replace />
                        </ProtectedRoute>
                      }
                    />

                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Route>
                    <Route
                      path="admin/academic-scope"
                      element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                          <AcademicScopePromotionPage />
                        </ProtectedRoute>
                      }
                    />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
          </AuthProvider>
        </FeedbackProvider>
      </ErrorBoundary>
          </GlassThemeProvider>
    </ThemeProvider>
  );
}