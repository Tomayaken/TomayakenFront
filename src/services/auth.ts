// 運営者のログイン（Cognito）。
// ユーザー名とパスワードで Cognito にログインし、受け取ったアクセストークンを
// 管理者API に `Authorization: Bearer` で付ける。期限が近づいたらリフレッシュトークンで取り直す。
// Cognito の API（InitiateAuth）を fetch で直接呼び、SDK は使わない。
//
// 接続先のユーザープールのクライアントは、バックエンドの TomayakenAuth スタックのもの
// （TomayakenBackend の docs/infrastructure.md「管理者の認証（Cognito）」）。
// どちらも秘密情報ではないので既定値をここに置き、環境変数で上書きできるようにする。

const REGION = import.meta.env.VITE_COGNITO_REGION ?? "ap-northeast-1";
const CLIENT_ID =
  import.meta.env.VITE_COGNITO_CLIENT_ID ?? "1vpf1c5429f5fhk46913pfgmqg";
const ENDPOINT = `https://cognito-idp.${REGION}.amazonaws.com/`;

const STORAGE_KEY = "adminSession";
/** 期限のこれだけ前になったら取り直す */
const REFRESH_MARGIN_MS = 60_000;

type Session = {
  accessToken: string;
  /** 開発用にトークンを直接入れたときはない */
  refreshToken?: string;
  /** アクセストークンの期限（ミリ秒） */
  expiresAt: number;
  username: string;
};

export class LoginError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LoginError";
  }
}

function loadSession(): Session | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

function saveSession(session: Session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
}

/** ログインしているか（アクセストークンが切れていても、取り直せる見込みがあれば true） */
export function isLoggedIn() {
  return loadSession() !== null;
}

/** ログインしている運営者のユーザー名 */
export function currentUsername() {
  return loadSession()?.username ?? null;
}

/** 保存しているアクセストークン（期限は見ない） */
export function storedAccessToken() {
  return loadSession()?.accessToken ?? null;
}

/** JWT の本文（署名は検証しない。期限とユーザー名を読むだけ） */
function decodeJwt(token: string): Record<string, unknown> {
  const part = token.split(".")[1];
  if (!part) throw new LoginError("トークンの形式が正しくありません。");
  const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(json, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function sessionFromAccessToken(
  accessToken: string,
  refreshToken?: string,
): Session {
  const claims = decodeJwt(accessToken);
  return {
    accessToken,
    refreshToken,
    expiresAt: typeof claims.exp === "number" ? claims.exp * 1000 : 0,
    username: typeof claims.username === "string" ? claims.username : "",
  };
}

type CognitoAuthResult = {
  AuthenticationResult?: {
    AccessToken: string;
    RefreshToken?: string;
  };
  ChallengeName?: string;
};

async function initiateAuth(
  authFlow: "USER_PASSWORD_AUTH" | "REFRESH_TOKEN_AUTH",
  params: Record<string, string>,
): Promise<CognitoAuthResult> {
  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-amz-json-1.1",
        "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth",
      },
      body: JSON.stringify({
        AuthFlow: authFlow,
        ClientId: CLIENT_ID,
        AuthParameters: params,
      }),
    });
  } catch {
    throw new LoginError("ログインサーバーに接続できませんでした。");
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const type = String(body.__type ?? "");
    if (
      type.includes("NotAuthorizedException") ||
      type.includes("UserNotFoundException")
    ) {
      throw new LoginError("ユーザー名またはパスワードが違います。");
    }
    if (type.includes("PasswordResetRequiredException")) {
      throw new LoginError(
        "パスワードの再設定が必要です。管理者に連絡してください。",
      );
    }
    if (type.includes("TooManyRequestsException")) {
      throw new LoginError(
        "試行回数が多すぎます。しばらく待ってからやり直してください。",
      );
    }
    throw new LoginError("ログインに失敗しました。");
  }
  return body as CognitoAuthResult;
}

/** ユーザー名とパスワードでログインする */
export async function login(username: string, password: string) {
  const result = await initiateAuth("USER_PASSWORD_AUTH", {
    USERNAME: username,
    PASSWORD: password,
  });
  const tokens = result.AuthenticationResult;
  if (!tokens) {
    // 初回のパスワード変更などの追加の手順は、画面を用意していない
    throw new LoginError(
      "このアカウントは追加の手続きが必要です。管理者に連絡してください。",
    );
  }
  saveSession(sessionFromAccessToken(tokens.AccessToken, tokens.RefreshToken));
}

/**
 * 開発用: アクセストークンを直接入れてログインする。
 * ローカルのバックエンドでは、`npm run admin:token`（TomayakenBackend）で作ったトークンを使う。
 */
export function loginWithToken(accessToken: string) {
  saveSession(sessionFromAccessToken(accessToken.trim()));
}

export function logout() {
  clearSession();
}

let refreshing: Promise<string | null> | null = null;

async function refresh(session: Session): Promise<string | null> {
  if (!session.refreshToken) return null;
  try {
    const result = await initiateAuth("REFRESH_TOKEN_AUTH", {
      REFRESH_TOKEN: session.refreshToken,
    });
    const accessToken = result.AuthenticationResult?.AccessToken;
    if (!accessToken) return null;
    // リフレッシュでは新しいリフレッシュトークンは返らないので、前のものを使い続ける
    saveSession(sessionFromAccessToken(accessToken, session.refreshToken));
    return accessToken;
  } catch {
    return null;
  }
}

/**
 * 管理者API に付けるアクセストークン。期限が近ければ取り直す。
 * ログインしていない、または取り直せなければ null（ログインし直しが要る）
 */
export async function getValidAccessToken(): Promise<string | null> {
  const session = loadSession();
  if (!session) return null;
  if (session.expiresAt - REFRESH_MARGIN_MS > Date.now()) {
    return session.accessToken;
  }
  // 同時に複数のリクエストが来ても、取り直しは 1 回にする
  refreshing ??= refresh(session).finally(() => {
    refreshing = null;
  });
  const token = await refreshing;
  if (!token) clearSession();
  return token;
}
