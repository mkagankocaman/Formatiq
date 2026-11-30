import React from 'react';
import { DocxViewer } from '../../components/extend/docx-viewer';

export interface DocxDocumentViewerProps {
  fileOrUrlOrBuffer: File | Blob | string | ArrayBuffer;
  fileName?: string;
  className?: string;
  onDownloadDocx?: () => void;
  onClose?: () => void;
  isActive?: boolean;
  autoStart?: boolean;
  toolbarActions?: React.ReactNode;
}

export const DocxDocumentViewer: React.FC<DocxDocumentViewerProps> = ({
  fileOrUrlOrBuffer,
  fileName = 'Belge.docx',
  className = '',
  onDownloadDocx,
  isActive = true,
  toolbarActions,
}) => {
  return (
    <DocxViewer
      source={fileOrUrlOrBuffer}
      fileName={fileName}
      className={className}
      isActive={isActive}
      onDownload={onDownloadDocx}
      toolbarActions={toolbarActions}
    />
  );
};
