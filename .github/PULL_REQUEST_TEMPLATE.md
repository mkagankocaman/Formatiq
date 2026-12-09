## Summary

<!-- Describe what this pull request changes and why. Link any related issue (e.g., Closes #12). -->

## Type of Change

- [ ] Bug fix (non-breaking change fixing an issue)
- [ ] New feature (non-breaking change adding functionality)
- [ ] Performance / OpenXML / WASM viewer improvement
- [ ] Documentation / i18n / CI update

## Verification Checklist

Please confirm all checks pass locally before requesting review:

- [ ] `npm run lint` passes with **0 TypeScript errors**.
- [ ] `npm test` passes all unit and regression tests (new behavior or fixes include tests in `src/test/`).
- [ ] `npm run build` succeeds with **0 errors**, **0 Vite chunk warnings**, and every generated JS chunk is **`< 500 kB`**.
- [ ] **TR / EN i18n parity check:** Any new or modified user-facing copy is localized in both English and Turkish (`src/i18n/`, `src/core/`, `src/features/`, `src/services/`).
- [ ] **Zero secrets or API keys:** No hardcoded credentials, tokens, or `VITE_*` secret environment variables appear in source files or `dist/`.

## Additional Notes

<!-- Optional: browser verification notes, OpenXML edge cases, or screenshots (never attach confidential .docx files). -->
