import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DocumentViewer, DocxodusProvider, type ToolbarAction } from 'react-docxodus-viewer/viewer';
import 'react-docxodus-viewer/styles.css';
import { Download } from 'lucide-react';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function resolveWasmBasePath(): string {
  if (typeof window !== 'undefined') {
    return new URL('/docxodus/wasm/', window.location.origin).href;
  }
  return '/docxodus/wasm/';
}

export interface DocxDocumentViewerProps {
  fileOrUrlOrBuffer: File | Blob | string | ArrayBuffer;
  fileName?: string;
  className?: string;
  onDownloadDocx?: () => void;
  isActive?: boolean;
}

export const DocxDocumentViewer: React.FC<DocxDocumentViewerProps> = ({
  fileOrUrlOrBuffer,
  fileName = 'Belge.docx',
  className = '',
  onDownloadDocx,
  isActive = true,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const savedScrollTopRef = useRef(0);
  const [resolvedFile, setResolvedFile] = useState<File | null>(() => {
    if (fileOrUrlOrBuffer instanceof File) return fileOrUrlOrBuffer;
    if (fileOrUrlOrBuffer instanceof ArrayBuffer) {
      return new File([fileOrUrlOrBuffer], fileName, { type: DOCX_MIME });
    }
    return null;
  });
  const [loadError, setLoadError] = useState<string | null>(null);

  const wasmBasePath = useMemo(() => resolveWasmBasePath(), []);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);

    if (fileOrUrlOrBuffer instanceof File) {
      setResolvedFile(fileOrUrlOrBuffer);
      return;
    }

    if (fileOrUrlOrBuffer instanceof ArrayBuffer) {
      setResolvedFile(new File([fileOrUrlOrBuffer], fileName, { type: DOCX_MIME }));
      return;
    }

    if (fileOrUrlOrBuffer instanceof Blob) {
      setResolvedFile(
        new File([fileOrUrlOrBuffer], fileName, {
          type: fileOrUrlOrBuffer.type || DOCX_MIME,
        })
      );
      return;
    }

    if (typeof fileOrUrlOrBuffer === 'string') {
      fetch(fileOrUrlOrBuffer)
        .then((res) => {
          if (!res.ok) throw new Error(`Belge yüklenemedi (${res.status})`);
          return res.blob();
        })
        .then((blob) => {
          if (!cancelled) {
            setResolvedFile(
              new File([blob], fileName, { type: blob.type || DOCX_MIME })
            );
          }
        })
        .catch((err: Error) => {
          if (!cancelled) {
            setLoadError(err.message || 'Belge okunamadı.');
          }
        });
      return () => {
        cancelled = true;
      };
    }

    setLoadError('Geçersiz belge biçimi.');
  }, [fileOrUrlOrBuffer, fileName]);

  // Sekmeler arası keep-alive geçişlerinde sayfa kaydırma konumunu koru
  useEffect(() => {
    const root = wrapperRef.current;
    if (!root) return;

    const handleScroll = (e: Event) => {
      if (!isActive) return;
      const target = e.target as HTMLElement | null;
      if (target && target.classList?.contains('rdv-pages')) {
        savedScrollTopRef.current = target.scrollTop;
      }
    };

    root.addEventListener('scroll', handleScroll, true);
    return () => root.removeEventListener('scroll', handleScroll, true);
  }, [isActive]);

  useEffect(() => {
    if (!isActive || savedScrollTopRef.current <= 0) return;
    const pagesEl = wrapperRef.current?.querySelector('.rdv-pages') as HTMLElement | null;
    if (pagesEl) {
      requestAnimationFrame(() => {
        pagesEl.scrollTop = savedScrollTopRef.current;
      });
    }
  }, [isActive]);

  const toolbarActions: ToolbarAction[] | undefined = useMemo(() => {
    if (!onDownloadDocx) return undefined;
    return [
      {
        key: 'download-docx',
        icon: <Download className="w-4 h-4" />,
        label: 'Word Belgesini İndir (.docx)',
        onClick: onDownloadDocx,
        variant: 'primary',
      },
    ];
  }, [onDownloadDocx]);

  if (loadError) {
    return (
      <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-5 text-center text-sm text-rose-700 dark:text-rose-300">
        {loadError}
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className={`formatiq-docxodus-host w-full ${className}`}>
      <DocxodusProvider wasmBasePath={wasmBasePath} useWorker>
        <DocumentViewer
          file={resolvedFile}
          wasmBasePath={wasmBasePath}
          fitMode="page-width"
          toolbar="top"
          showUploadButton={false}
          showRevisionsTab={false}
          showSettingsButton={true}
          toolbarActions={toolbarActions}
          placeholder="Belge önizlemeye hazırlanıyor..."
          onError={(err) => setLoadError(err.message)}
          style={{ height: '72dvh', minHeight: 420, maxHeight: '82dvh' }}
        />
      </DocxodusProvider>
    </div>
  );
};

export default DocxDocumentViewer;
