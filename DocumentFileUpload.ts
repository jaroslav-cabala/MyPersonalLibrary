import {
  FileUploadRoot,
  FileUploadTrigger,
  Flex,
  Button,
  Image,
  FileUploadItem,
  FileUploadItemDeleteTrigger,
  FileUploadItemGroup,
  Box,
} from "cardif-ui-library";

import { useState, type ComponentProps } from "react";
import { useTranslation } from "src/i18n";
import { formatBytes } from "src/utils";

import type { FileUploadErrorCode } from "src/errors/FileUploadError";
import type { UploadedFile } from "./PostDeclarationUpload";

import {
  useDocumentFiles,
  type LocalFile,
  type ServerFile,
} from "./useDocumentFiles";


// TYPES

type DocumentFileUploadProps = {
  title: string;
  uploadedFiles: UploadedFile[];
  onUpload: (file: File) => Promise<string>;
  onDelete: (fileId: string) => Promise<void>;
  disabled?: boolean;
  onSelectionChange?: (
    hasUnresolvedFiles: boolean,
  ) => void;
};

type FileSelectionErrorCode =
  | FileUploadErrorCode
  | "tooManyFiles"
  | "duplicateFile";

type FileRejectDetails = Parameters<
  NonNullable<
    ComponentProps<typeof FileUploadRoot>["onFileReject"]
  >
>[0];

type RejectedFile = FileRejectDetails["files"][number];


// CONSTANTS

const MAX_FILE_SIZE = 25242880;

const MAX_FILES = 10;


// HELPERS

const mapValidationError = (
  error: string,
): FileSelectionErrorCode => {
  switch (error) {
    case "FILE_INVALID_TYPE":
      return "unsupportedFileType";

    case "FILE_TOO_LARGE":
      return "fileSizeExceeded";

    case "TOO_MANY_FILES":
      return "tooManyFiles";

    case "FILE_EXISTS":
      return "duplicateFile";

    default:
      return "unknownError";
  }
};


// COMPONENT

export const DocumentFileUpload = ({
  title,
  uploadedFiles,
  onUpload,
  onDelete,
  disabled = false,
  onSelectionChange,
}: DocumentFileUploadProps) => {
  const files = useDocumentFiles({
    initialServerFiles: uploadedFiles,
    onUpload,
    onDelete,
    onSelectionChange,
  });

  const [rejectedFiles, setRejectedFiles] = useState<
    RejectedFile[]
  >([]);

  return (
    <FileUploadRoot
      maxFileSize={MAX_FILE_SIZE}
      maxFiles={MAX_FILES}
      accept={[
        "image/jpeg",
        "image/png",
        "application/pdf",
      ]}
      acceptedFiles={files.acceptedFiles}
      onFileChange={({ acceptedFiles }) =>
        files.handleFileChange(acceptedFiles)
      }
      onFileReject={({ files }) =>
        setRejectedFiles(files)
      }
      disabled={disabled}
      className="w-full border border-[#E6E6E6] rounded-2xl"
    >
      <Content
        title={title}
        disabled={disabled}
        onRetry={files.retry}
        onDeleteServerFile={files.deleteServerFile}
        {...files}
      />

      <RejectedFiles
        files={rejectedFiles}
        disabled={disabled}
      />
    </FileUploadRoot>
  );
};
