import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { AuthProvider } from "./auth/AuthContext";
import { BootScreen, RequireAuth } from "./auth/RequireAuth";
import { AppShell } from "./components/layout/AppShell";
import { BoardSettingsPage } from "./pages/BoardSettingsPage";
import { BoardsPage } from "./pages/BoardsPage";
import { ChangePasswordPage } from "./pages/ChangePasswordPage";
import { CreateBoardPage } from "./pages/CreateBoardPage";
import { JoinPage } from "./pages/JoinPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ProfilePage } from "./pages/ProfilePage";

// the whiteboard (canvas, KaTeX, draw.io bridge) loads only when a board is opened
const BoardRoomPage = lazy(() => import("./pages/BoardRoomPage").then((m) => ({ default: m.BoardRoomPage })));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/join" element={<JoinPage />} />
          {/* members or board guests; no app shell (design.md §10) */}
          <Route path="/b/:boardId" element={<Suspense fallback={<BootScreen />}><BoardRoomPage /></Suspense>} />
          <Route
            path="/change-password"
            element={
              <RequireAuth allowPasswordChange>
                <ChangePasswordPage />
              </RequireAuth>
            }
          />
          {/* signed-in users, inside the app shell */}
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route index element={<BoardsPage />} />
            <Route path="boards/new" element={<CreateBoardPage />} />
            <Route path="boards/:boardId/settings" element={<BoardSettingsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
