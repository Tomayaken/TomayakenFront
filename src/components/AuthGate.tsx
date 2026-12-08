import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Login from "../pages/Login";
import { hasApi } from "../services/apiClient";
import { currentUsername, isLoggedIn, logout } from "../services/auth";
import "./AuthGate.css";

/**
 * ログインしていなければログイン画面を出し、ログインしていれば画面を出す。
 * 管理者API が 401 を返したとき（apiClient が admin-unauthorized を投げる）もログイン画面に戻す。
 * API の接続先がない（モックのデータで動く）ときは、ログインしない。
 */
function AuthGate({ children }: { children: ReactNode }) {
  const [loggedIn, setLoggedIn] = useState(() => !hasApi || isLoggedIn());

  useEffect(() => {
    const handleUnauthorized = () => setLoggedIn(false);
    window.addEventListener("admin-unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("admin-unauthorized", handleUnauthorized);
  }, []);

  if (!loggedIn) {
    return <Login onLoggedIn={() => setLoggedIn(true)} />;
  }

  return (
    <>
      {hasApi && (
        <div className="auth-user">
          <span>{currentUsername()}</span>
          <button
            type="button"
            onClick={() => {
              logout();
              setLoggedIn(false);
            }}
          >
            ログアウト
          </button>
        </div>
      )}
      {children}
    </>
  );
}

export default AuthGate;
