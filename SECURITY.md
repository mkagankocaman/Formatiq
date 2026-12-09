# Security Policy

## Security & Privacy Architecture

Formatiq is designed from the ground up as a **100% client-side, zero-server** web application:

- **Local-Only Document Processing:** All Microsoft Word (`.docx`) parsing, OpenXML auditing, lossless auto-fixing, and WASM document preview rendering run exclusively inside your browser (via Web Workers and WebAssembly). Your documents are never uploaded to any Formatiq server.
- **Zero Embedded Secrets:** This repository and its compiled production bundles (`dist/`) contain **no** embedded API keys, server credentials, or `VITE_*` secret environment variables.
- **Optional BYOK (Bring Your Own Key) AI Importer:**
  - The AI Writing Guide Importer is completely optional and disabled unless a user explicitly supplies their own **Google Gemini** or **OpenAI** API key.
  - Requests are sent directly from the user's browser to the selected AI provider's official API endpoint—never through a Formatiq proxy.
  - API keys are stored only in ephemeral tab-scoped `sessionStorage` by default. Persistent `localStorage` storage is strictly opt-in and can be cleared in one click at any time.
  - Error handling actively redacts API keys and bearer tokens before surfacing messages to the UI.

---

## Supported Versions

Security fixes are applied to the latest state of the `main` branch.

| Version / Branch | Supported |
| --- | --- |
| `main` (latest) | :white_check_mark: |

---

## Reporting a Vulnerability

If you discover a security vulnerability in Formatiq (such as an XSS vector, XML/ZIP parser vulnerability, secret leak, or unsafe handling of user-supplied files), please report it responsibly and privately:

1. **Use GitHub Security Advisories:** Submit a private report at
   [`https://github.com/mkagankocaman/Formatiq/security/advisories`](https://github.com/mkagankocaman/Formatiq/security/advisories).
2. **Do not open a public GitHub issue** for undisclosed security vulnerabilities.
3. **Include helpful details** so we can reproduce and fix the issue quickly:
   - Affected file(s), component, or browser environment
   - Minimal reproduction steps or sanitized sample input
   - Potential security impact and any suggested remediation

We will acknowledge receipt of your report, investigate promptly, and coordinate disclosure once a fix is verified and released.
