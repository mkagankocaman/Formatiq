import React, { createContext, useContext, useMemo } from 'react';
import { DocxodusProvider } from 'react-docxodus-viewer/viewer';

/**
 * Resolves the static public base URL where Docxodus WASM runtime assets live.
 */
export function resolveDocxodusWasmBasePath(): string {
  if (typeof window !== 'undefined') {
    return new URL('/docxodus/wasm/', window.location.origin).href;
  }
  return '/docxodus/wasm/';
}

/**
 * Indicates whether a shared ancestor <DocxodusProvider> is already active,
 * preventing nested viewers from spawning duplicate WASM Web Workers.
 */
export const HasSharedDocxodusProviderContext = createContext<boolean>(false);

let runtimeWarmupPromise: Promise<void> | null = null;

/**
 * Pre-warms browser cache for Docxodus WASM bootstrap files without spawning
 * an extra standalone worker outside the shared provider.
 */
export function warmDocxodusRuntime(
  wasmBasePath: string = resolveDocxodusWasmBasePath()
): Promise<void> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve();
  }

  if (!runtimeWarmupPromise) {
    const normalizedBase = wasmBasePath.endsWith('/') ? wasmBasePath : `${wasmBasePath}/`;
    runtimeWarmupPromise = Promise.allSettled([
      fetch(`${normalizedBase}_framework/dotnet.boot.js`, { credentials: 'same-origin' }),
      fetch(`${normalizedBase}_framework/dotnet.js`, { credentials: 'same-origin' }),
    ])
      .then(() => undefined)
      .catch(() => {
        runtimeWarmupPromise = null;
      });
  }

  return runtimeWarmupPromise;
}

export interface DocxPreviewProviderProps {
  children?: React.ReactNode;
  warmup?: boolean;
}

/**
 * Shares a single Docxodus WASM Web Worker across all nested DocxDocumentViewer
 * instances (e.g. Original and Fixed viewers in split comparison mode).
 */
export const DocxPreviewProvider: React.FC<DocxPreviewProviderProps> = ({
  children,
  warmup = false,
}) => {
  const hasParentProvider = useContext(HasSharedDocxodusProviderContext);
  const wasmBasePath = useMemo(() => resolveDocxodusWasmBasePath(), []);

  if (hasParentProvider) {
    return <>{children}</>;
  }

  return (
    <DocxodusProvider wasmBasePath={wasmBasePath} useWorker warmup={warmup}>
      <HasSharedDocxodusProviderContext.Provider value={true}>
        {children}
      </HasSharedDocxodusProviderContext.Provider>
    </DocxodusProvider>
  );
};

export default DocxPreviewProvider;
