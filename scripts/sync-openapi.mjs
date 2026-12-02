// バックエンドの OpenAPI を取ってきて openapi/openapi.json に保存する。
// 既定では staging（バックエンドの dev ブランチの最新）から取る。
// ローカルのバックエンドから取るときは OPENAPI_URL で指定する。
//   例: OPENAPI_URL=http://localhost:3000/api/v1/openapi.json npm run openapi:sync
import { writeFile } from "node:fs/promises";

const url =
  process.env.OPENAPI_URL ??
  "https://tomayaken-backend-staging.fuyu28.workers.dev/api/v1/openapi.json";
const out = new URL("../openapi/openapi.json", import.meta.url);

const res = await fetch(url);
if (!res.ok) {
  console.error(`OpenAPI を取得できませんでした: ${res.status} ${url}`);
  process.exit(1);
}
const spec = await res.json();
await writeFile(out, `${JSON.stringify(spec, null, 2)}\n`);
console.log(`${url} を openapi/openapi.json に保存しました`);
