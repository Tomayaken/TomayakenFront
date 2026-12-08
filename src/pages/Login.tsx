import { useState } from "react";
import type { FormEvent } from "react";
import { LoginError, login, loginWithToken } from "../services/auth";
import "./Login.css";

type LoginProps = {
  onLoggedIn: () => void;
};

function Login({ onLoggedIn }: LoginProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [devToken, setDevToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      onLoggedIn();
    } catch (e) {
      setError(
        e instanceof LoginError ? e.message : "ログインに失敗しました。",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDevToken = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      loginWithToken(devToken);
      onLoggedIn();
    } catch {
      setError("トークンの形式が正しくありません。");
    }
  };

  return (
    <div className="login">
      <form className="login-card" onSubmit={handleSubmit}>
        <h1>避難所運営ダッシュボード</h1>
        <p className="login-lead">運営者のアカウントでログインしてください。</p>

        <label>
          ユーザー名
          <input
            name="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </label>

        <label>
          パスワード
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        {error && (
          <p className="login-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? "ログイン中…" : "ログイン"}
        </button>

        <p className="login-note">
          アカウントがない・パスワードを忘れたときは、管理者に連絡してください。
        </p>
      </form>

      {import.meta.env.DEV && (
        <details className="login-card login-dev">
          <summary>開発用: トークンでログイン</summary>
          <form className="login-dev-body" onSubmit={handleDevToken}>
            <p className="login-note">
              ローカルのバックエンドにつなぐときは、TomayakenBackend の{" "}
              <code>npm run admin:token</code> で作ったトークンを貼り付けます。
            </p>
            <textarea
              value={devToken}
              onChange={(e) => setDevToken(e.target.value)}
              rows={3}
              placeholder="eyJ..."
              required
            />
            <button type="submit">トークンでログイン</button>
          </form>
        </details>
      )}
    </div>
  );
}

export default Login;
