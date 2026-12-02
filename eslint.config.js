import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', '.wrangler']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // 既存の画面に違反があるため、直すまでは警告にとどめて CI を止めない
      'react-hooks/set-state-in-effect': 'warn',
      // BOM と先頭の空行を防ぐ（エディタの保存設定で混入しやすい）
      'unicode-bom': ['error', 'never'],
      'no-multiple-empty-lines': ['error', { max: 2, maxBOF: 0 }],
    },
  },
])
