# TomayakenFront

避難所DX の運営者向け管理画面。

## ローカルで動かす

Node.js 24 を使う（CI と同じ版）。[mise](https://mise.jdx.dev) を使っているなら、`mise install` で入る。

```sh
mise install   # mise を使う場合だけ
npm ci
npm run dev
```

コマンドは `package.json` の `scripts` にまとめている。`mise.toml` には Node.js の版だけを書く。

## staging 環境

`main` ブランチの最新が、Cloudflare Workers の staging 環境で動いている。

- URL: <https://tomayaken-front-staging.fuyu28.workers.dev>
- つなぐ API: バックエンドの staging（<https://tomayaken-backend-staging.fuyu28.workers.dev>、TomayakenBackend の `dev` ブランチの最新）
- 運営者の Cognito のアカウントでログインする。アカウントが必要な人はメンテナーに聞く（[ログイン](#ログイン)）。

`main` に push される（PR がマージされる）と、GitHub Actions（`.github/workflows/deploy-staging.yml`）がビルドしてデプロイする。Markdown だけの変更ではデプロイしない。

## API の接続先

接続先は `VITE_API_BASE_URL` で決まる。何もしなければ、`npm run dev` はバックエンドの staging につながる。

| ファイル | コミット | 使われるとき |
| --- | --- | --- |
| `.env.development` | する | `npm run dev`。既定は staging のバックエンド |
| `.env.staging` | する | `npm run build:staging`（staging へのデプロイ） |
| `.env.development.local` | しない | 自分の環境だけ接続先を変えるとき |

ローカルで起動したバックエンドにつなぐときは、`.env.example` を `.env.development.local` にコピーする。

```sh
cp .env.example .env.development.local   # 既定で http://localhost:3000 につなぐ
```

- `VITE_API_BASE_URL` を空にすると、API を使わずモックのデータで動く。
- `.env` や `.env.local` に書いても、`.env.development` の値は上書きできない（Vite の優先順位による）。必ず `.env.development.local` に書く。
- ファイルを変えたら、`npm run dev` を起動し直す。

## ログイン

管理者API を使うので、画面を開くとログインを求める（API の接続先がない、モックのときは求めない）。

- 運営者は、バックエンドの Cognito のユーザープール（TomayakenBackend の `TomayakenAuth` スタック）のアカウントでログインする。アカウントはメンテナーが作り、自分では登録できない。作り方は TomayakenBackend の `docs/infrastructure.md`「管理者の認証（Cognito）」にある。
- ログインは `src/services/auth.ts` が Cognito の API を直接呼んで行う。受け取ったアクセストークンを管理者API に付け、期限（1 時間）が近づいたらリフレッシュトークン（7 日）で取り直す。管理者API が 401 を返したら、ログイン画面に戻る。
- staging と本番は同じユーザープールを使う。別のものにつなぐときは、`VITE_COGNITO_CLIENT_ID`（と `VITE_COGNITO_REGION`）で上書きする。
- ローカルのバックエンドにつなぐときは、次のどちらかにする。
  - バックエンドの `.env` に Cognito の設定（`ADMIN_JWT_ISSUER`・`ADMIN_JWT_CLIENT_ID`・`ADMIN_JWKS_URL`）を書き、staging と同じくユーザー名とパスワードでログインする。
  - TomayakenBackend の `npm run admin:token` で作ったトークンを、`npm run dev` のときだけ出る「開発用: トークンでログイン」に貼り付ける。このコマンドが表示する `.env` の 3 行は、**バックエンドの** `.env` に書く（フロントには書かない）。

## CI

PR ごとに、GitHub Actions（`.github/workflows/ci.yml`）で lint とビルド（型チェックを含む）を流す。

## API の型を最新にする

`src/types/api.d.ts` は、バックエンドの OpenAPI（`openapi/openapi.json`）から生成している。バックエンドの API が変わったら、次で取り直す。

```sh
npm run openapi:sync
```

- 既定では、バックエンドの staging から仕様を取る。ローカルのバックエンドから取るときは `OPENAPI_URL=http://localhost:3000/api/v1/openapi.json npm run openapi:sync` とする。
- `openapi/openapi.json` を手で直したときは、`npm run openapi:types` で型だけを作り直せる。
- 生成した2つのファイルはコミットする。

---

以下は Vite のテンプレートの説明。

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

## ファイル構成
src/
│
├── components/
│   ├── Sidebar.tsx
│   ├── Header.tsx
│   ├── StatCard.tsx
│   └── ShelterTable.tsx
│
├── pages/
│   ├── Login.tsx
│   ├── Dashboard.tsx
│   ├── Shelters.tsx
│   ├── ShelterDetail.tsx
│   ├── Evacuees.tsx
│   └── Supplies.tsx
│
├── layouts/
│   └── MainLayout.tsx
│
├── services/
│   └── api.ts
│
├── types/
│   ├── shelter.ts
│   ├── user.ts
│   └── supply.ts
│
├── data/
│   └── mockData.ts
│
├── App.tsx
├── main.tsx
└── router.tsx
