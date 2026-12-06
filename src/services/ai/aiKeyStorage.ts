/**
 * Client-side BYOK (Bring Your Own Key) API key and preference storage.
 * Keys remain 100% in the browser (sessionStorage by default, or localStorage if opted-in).
 * Never persisted in environment variables or server bundles.
 */

export type AiProviderId = 'gemini' | 'openai';

export interface AiProviderMetadata {
  id: AiProviderId;
  label: string;
  defaultModel: string;
  keyHint: string;
  consoleUrl: string;
  consoleLabel: string;
}

export const AI_PROVIDER_CONFIG: Record<AiProviderId, AiProviderMetadata> = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    keyHint: 'AIza...',
    consoleUrl: 'https://aistudio.google.com/apikey',
    consoleLabel: 'Ücretsiz anahtar al (AI Studio)',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4.1-mini',
    keyHint: 'sk-...',
    consoleUrl: 'https://platform.openai.com/api-keys',
    consoleLabel: 'API anahtarı al (OpenAI)',
  },
};

export const AI_SESSION_STORAGE_KEY = 'formatiq_ai_session_v1';
export const AI_PERSISTED_STORAGE_KEY = 'formatiq_ai_prefs_v1';

export interface StoredAiPrefs {
  provider: AiProviderId;
  rememberOnDevice: boolean;
}

interface SessionKeyPayload {
  keys?: Partial<Record<AiProviderId, string>>;
}

interface PersistedPrefsPayload {
  provider?: AiProviderId;
  rememberOnDevice?: boolean;
  keys?: Partial<Record<AiProviderId, string>>;
}

function getSafeStorage(kind: 'session' | 'local'): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return kind === 'session' ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

function readJson<T>(storage: Storage | null, key: string): T | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as T) : null;
  } catch {
    return null;
  }
}

function writeJson(storage: Storage | null, key: string, value: unknown): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private-mode storage failures silently
  }
}

function removeStorageItem(storage: Storage | null, key: string): void {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}

function isValidProvider(val: unknown): val is AiProviderId {
  return val === 'gemini' || val === 'openai';
}

/**
 * Cleans pasted API keys by trimming whitespace, accidental quotes,
 * and leading "Bearer " prefixes.
 */
export function sanitizeApiKey(raw: string): string {
  if (typeof raw !== 'string') return '';
  let cleaned = raw.trim();
  const stripOuterQuotes = (s: string) =>
    (s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))
      ? s.slice(1, -1).trim()
      : s;

  cleaned = stripOuterQuotes(cleaned);
  // Strip accidental leading "Bearer " prefix (case-insensitive)
  cleaned = cleaned.replace(/^bearer\s+/i, '').trim();
  cleaned = stripOuterQuotes(cleaned);
  return cleaned;
}

/**
 * Redacts the explicit apiKey as well as common Gemini (AIza...) and OpenAI (sk-...)
 * key patterns from error messages before surfacing them to the UI.
 */
export function redactSecrets(message: string, apiKey?: string): string {
  if (!message) return '';
  let result = message;

  const candidates = new Set<string>();
  if (apiKey) {
    const trimmed = apiKey.trim();
    const sanitized = sanitizeApiKey(apiKey);
    if (trimmed.length >= 6) candidates.add(trimmed);
    if (sanitized.length >= 6) candidates.add(sanitized);
  }

  for (const secret of candidates) {
    result = result.split(secret).join('[REDACTED_KEY]');
  }

  // Mask generic Google AI Studio keys (AIza...) and OpenAI keys (sk-...)
  result = result.replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, '[REDACTED_KEY]');
  result = result.replace(/\bsk-(?:proj-|svcacct-|admin-)?[0-9A-Za-z_-]{10,}\b/g, '[REDACTED_KEY]');

  return result;
}

export function getStoredAiPrefs(): StoredAiPrefs {
  const local = getSafeStorage('local');
  const data = readJson<PersistedPrefsPayload>(local, AI_PERSISTED_STORAGE_KEY);
  return {
    provider: isValidProvider(data?.provider) ? data.provider : 'gemini',
    rememberOnDevice: Boolean(data?.rememberOnDevice),
  };
}

export function setStoredAiProvider(provider: AiProviderId): void {
  const local = getSafeStorage('local');
  const existing = readJson<PersistedPrefsPayload>(local, AI_PERSISTED_STORAGE_KEY) || {};
  writeJson(local, AI_PERSISTED_STORAGE_KEY, {
    ...existing,
    provider,
  });
}

export function setRememberAiKey(remember: boolean): void {
  const local = getSafeStorage('local');
  const session = getSafeStorage('session');
  const persisted = readJson<PersistedPrefsPayload>(local, AI_PERSISTED_STORAGE_KEY) || {};
  const sessionData = readJson<SessionKeyPayload>(session, AI_SESSION_STORAGE_KEY) || {};

  if (remember) {
    // Migrate any session keys into localStorage when user opts in
    const mergedKeys: Partial<Record<AiProviderId, string>> = {
      ...(persisted.keys || {}),
      ...(sessionData.keys || {}),
    };
    writeJson(local, AI_PERSISTED_STORAGE_KEY, {
      provider: isValidProvider(persisted.provider) ? persisted.provider : 'gemini',
      rememberOnDevice: true,
      ...(Object.keys(mergedKeys).length > 0 ? { keys: mergedKeys } : {}),
    });
    removeStorageItem(session, AI_SESSION_STORAGE_KEY);
  } else {
    // Migrate any persisted keys back to sessionStorage and wipe keys from localStorage
    const persistedKeys = persisted.keys || {};
    const mergedSessionKeys: Partial<Record<AiProviderId, string>> = {
      ...persistedKeys,
      ...(sessionData.keys || {}),
    };
    if (Object.keys(mergedSessionKeys).length > 0) {
      writeJson(session, AI_SESSION_STORAGE_KEY, { keys: mergedSessionKeys });
    }
    writeJson(local, AI_PERSISTED_STORAGE_KEY, {
      provider: isValidProvider(persisted.provider) ? persisted.provider : 'gemini',
      rememberOnDevice: false,
    });
  }
}

export function getStoredAiKey(provider: AiProviderId): string {
  const session = getSafeStorage('session');
  const local = getSafeStorage('local');

  const sessionData = readJson<SessionKeyPayload>(session, AI_SESSION_STORAGE_KEY);
  const sessionKey = sanitizeApiKey(sessionData?.keys?.[provider] || '');
  if (sessionKey) return sessionKey;

  const persisted = readJson<PersistedPrefsPayload>(local, AI_PERSISTED_STORAGE_KEY);
  if (persisted?.rememberOnDevice) {
    const localKey = sanitizeApiKey(persisted.keys?.[provider] || '');
    if (localKey) return localKey;
  }

  return '';
}

export function setStoredAiKey(
  provider: AiProviderId,
  rawKey: string,
  remember: boolean
): void {
  const cleanKey = sanitizeApiKey(rawKey);
  if (!cleanKey) {
    clearStoredAiKey(provider);
    return;
  }

  const session = getSafeStorage('session');
  const local = getSafeStorage('local');
  const persisted = readJson<PersistedPrefsPayload>(local, AI_PERSISTED_STORAGE_KEY) || {};

  if (remember) {
    // Store in localStorage, clear from sessionStorage
    const nextKeys: Partial<Record<AiProviderId, string>> = {
      ...(persisted.keys || {}),
      [provider]: cleanKey,
    };
    writeJson(local, AI_PERSISTED_STORAGE_KEY, {
      provider: isValidProvider(persisted.provider) ? persisted.provider : provider,
      rememberOnDevice: true,
      keys: nextKeys,
    });

    const sessionData = readJson<SessionKeyPayload>(session, AI_SESSION_STORAGE_KEY);
    if (sessionData?.keys?.[provider]) {
      const rest = { ...sessionData.keys };
      delete rest[provider];
      if (Object.keys(rest).length > 0) {
        writeJson(session, AI_SESSION_STORAGE_KEY, { keys: rest });
      } else {
        removeStorageItem(session, AI_SESSION_STORAGE_KEY);
      }
    }
  } else {
    // Store only in sessionStorage, remove key from localStorage
    const sessionData = readJson<SessionKeyPayload>(session, AI_SESSION_STORAGE_KEY) || {};
    writeJson(session, AI_SESSION_STORAGE_KEY, {
      keys: {
        ...(sessionData.keys || {}),
        [provider]: cleanKey,
      },
    });

    if (persisted.keys?.[provider]) {
      const rest = { ...persisted.keys };
      delete rest[provider];
      writeJson(local, AI_PERSISTED_STORAGE_KEY, {
        provider: isValidProvider(persisted.provider) ? persisted.provider : provider,
        rememberOnDevice: false,
        ...(Object.keys(rest).length > 0 ? { keys: rest } : {}),
      });
    }
  }
}

export function clearStoredAiKey(provider?: AiProviderId): void {
  const session = getSafeStorage('session');
  const local = getSafeStorage('local');

  if (!provider) {
    removeStorageItem(session, AI_SESSION_STORAGE_KEY);
    const persisted = readJson<PersistedPrefsPayload>(local, AI_PERSISTED_STORAGE_KEY);
    if (persisted) {
      writeJson(local, AI_PERSISTED_STORAGE_KEY, {
        provider: isValidProvider(persisted.provider) ? persisted.provider : 'gemini',
        rememberOnDevice: Boolean(persisted.rememberOnDevice),
      });
    }
    return;
  }

  const sessionData = readJson<SessionKeyPayload>(session, AI_SESSION_STORAGE_KEY);
  if (sessionData?.keys?.[provider]) {
    const rest = { ...sessionData.keys };
    delete rest[provider];
    if (Object.keys(rest).length > 0) {
      writeJson(session, AI_SESSION_STORAGE_KEY, { keys: rest });
    } else {
      removeStorageItem(session, AI_SESSION_STORAGE_KEY);
    }
  }

  const persisted = readJson<PersistedPrefsPayload>(local, AI_PERSISTED_STORAGE_KEY);
  if (persisted?.keys?.[provider]) {
    const rest = { ...persisted.keys };
    delete rest[provider];
    writeJson(local, AI_PERSISTED_STORAGE_KEY, {
      provider: isValidProvider(persisted.provider) ? persisted.provider : 'gemini',
      rememberOnDevice: Boolean(persisted.rememberOnDevice),
      ...(Object.keys(rest).length > 0 ? { keys: rest } : {}),
    });
  }
}
