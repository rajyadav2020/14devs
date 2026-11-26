import { Routes, Route, Navigate, useLocation } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { useEffect, lazy, Suspense } from "react";
import { checkAuth } from "./authSlice";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Homepage from "./pages/Homepage";
const ProblemPage = lazy(() => import("./pages/ProblemPage"));
const Profile = lazy(() => import("./pages/Profile"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminPanel = lazy(() => import("./components/AdminPanel"));
const AdminUpdate = lazy(() => import("./components/AdminUpdate"));
const AdminDelete = lazy(() => import("./components/AdminDelete"));
const AdminVideo = lazy(() => import("./components/AdminVideo"));
const AdminUpload = lazy(() => import("./components/AdminUpload"));
import { FullPageSpinner } from "./components/ui";

function RequireAuth({ children }) {
  const { isAuthenticated } = useSelector((s) => s.auth);
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function RequireAdmin({ children }) {
  const { isAuthenticated, user } = useSelector((s) => s.auth);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

function GuestOnly({ children }) {
  const { isAuthenticated } = useSelector((s) => s.auth);
  const location = useLocation();
  if (isAuthenticated) return <Navigate to={location.state?.from || "/"} replace />;
  return children;
}

function App() {
  const dispatch = useDispatch();
  const { initialized } = useSelector((s) => s.auth);

  useEffect(() => {
    dispatch(checkAuth());
  }, [dispatch]);

  if (!initialized) return <FullPageSpinner />;

  return (
    <Suspense fallback={<FullPageSpinner />}>
    <Routes>
      <Route path="/" element={<RequireAuth><Homepage /></RequireAuth>} />
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/signup" element={<GuestOnly><Signup /></GuestOnly>} />
      <Route path="/problem/:problemId" element={<RequireAuth><ProblemPage /></RequireAuth>} />

      <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />

      <Route path="/admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
      <Route path="/admin/create" element={<RequireAdmin><AdminPanel /></RequireAdmin>} />
      <Route path="/admin/update" element={<RequireAdmin><AdminUpdate /></RequireAdmin>} />
      <Route path="/admin/update/:problemId" element={<RequireAdmin><AdminPanel /></RequireAdmin>} />
      <Route path="/admin/delete" element={<RequireAdmin><AdminDelete /></RequireAdmin>} />
      <Route path="/admin/video" element={<RequireAdmin><AdminVideo /></RequireAdmin>} />
      <Route path="/admin/upload/:problemId" element={<RequireAdmin><AdminUpload /></RequireAdmin>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}

export default App;
