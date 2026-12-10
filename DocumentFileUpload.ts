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

const Content = ({
  title,
  disabled,
  serverFiles,
  localFiles,
  rejectedFiles,
  error,
  onRetry,
  onDeleteServerFile,
}: ContentProps) => {
  const { t } = useTranslation();

  const displayFiles = getDisplayFiles(
    localFiles,
    rejectedFiles,
    onRetry,
  );

  const totalCount =
    serverFiles.length + displayFiles.length;

  if (totalCount === 0) {
    return (
      <FileUploadTrigger asChild>
        <Button
          variant="unstyled"
          disabled={disabled}
          className="w-full p-4 h-auto rounded-2xl hover:bg-[#e7f8f1] focus:border-[#00D750]"
        >
          <FileUploadTriggerContent title={title} />
        </Button>
      </FileUploadTrigger>
    );
  }

  // Only show a total size when every server file
  // has a known size.
  const sizesKnown = serverFiles.every(
    (file) => file.size !== undefined,
  );

  const totalSize = sizesKnown
    ? serverFiles.reduce(
        (total, file) => total + (file.size ?? 0),
        0,
      ) +
      displayFiles.reduce(
        (total, entry) => total + entry.file.size,
        0,
      )
    : undefined;

  const summary = [
    t("postDeclarationUpload.filesUploaded", {
      count: serverFiles.length,
    }),

    displayFiles.length > 0
      ? t("postDeclarationUpload.filesSelected", {
          count: displayFiles.length,
        })
      : null,

    totalSize !== undefined
      ? formatBytes(totalSize)
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Flex
      direction="column"
      gap="4"
      className="w-full p-4"
    >
      <UploadedFilesDetailTitle
        title={title}
        summary={summary}
      />

      <FileUploadItemGroup className="px-6 gap-4">
        <Box className="h-px bg-[#E6E6E6]" />

        {/* Successfully uploaded files */}

        {serverFiles.map((file) => (
          <Flex
            key={file.fileId}
            gap="4"
            className="w-full items-center"
          >
            <Flex className="h-6 w-6 shrink-0 justify-center items-center">
              <Image src="/document.svg" />
            </Flex>

            <Flex
              direction="column"
              gap="1"
              className="min-w-0 flex-1"
            >
              <span className="wrap-break-word font-medium">
                {file.label}
              </span>

              {file.size !== undefined && (
                <span className="font-semibold text-xs text-[#666666]">
                  {formatBytes(file.size)}
                </span>
              )}
            </Flex>

            <Button
              variant="unstyled"
              disabled={disabled}
              className="shrink-0 p-0 border-none ml-auto min-w-auto"
              aria-label={`Delete ${file.label}`}
              onClick={() =>
                void onDeleteServerFile(file)
              }
            >
              <Image src="/cancel.svg" />
            </Button>
          </Flex>
        ))}

        {/* Uploading files and ALL failed files */}

        {displayFiles.map((entry) => (
          <FileUploadItem
            key={entry.key}
            file={entry.file}
            type={entry.type}
            className="gap-4 text-[16px] items-center border-none p-0"
          >
            <Flex className="h-6 w-6 shrink-0 justify-center items-center">
              <Image
                src={
                  entry.isError
                    ? "/document-error.svg"
                    : "/document.svg"
                }
              />
            </Flex>

            <Flex
              direction="column"
              gap="1"
              className="min-w-0 flex-1"
            >
              <span className="wrap-break-word font-medium">
                {entry.file.name}
              </span>

              {/* File size and uploading status */}

              {entry.isUploading && (
                <Flex className="text-xs text-[#666666]">
                  <span className="font-semibold text-xs">
                    {formatBytes(entry.file.size)}
                  </span>

                  <span className="font-semibold text-xs">
                    Uploading...
                  </span>
                </Flex>
              )}

              {/* Client-side AND server-side errors */}

              {entry.isError && (
                <Flex direction="column" gap="1">
                  {entry.errors.map((errorCode) => (
                    <span
                      key={errorCode}
                      role="alert"
                      className="font-semibold text-xs text-[#C91812]"
                    >
                      {t(
                        `fileUpload.errors.${errorCode}`,
                      )}
                    </span>
                  ))}
                </Flex>
              )}
            </Flex>

            {/* Retry, when available */}

            {entry.isError && entry.onRetry && (
              <Button
                type="button"
                variant="unstyled"
                disabled={disabled}
                onClick={entry.onRetry}
                aria-label={`Retry ${entry.file.name}`}
                className="shrink-0 p-0 border-none ml-auto min-w-auto"
              >
                <Image src="/reload.svg" />
              </Button>
            )}

            {/* Delete button for every file */}

            <FileUploadItemDeleteTrigger
              disabled={disabled}
              aria-label={`Remove ${entry.file.name}`}
              className="shrink-0 p-0 border-none ml-auto min-w-auto w-auto self-center"
            >
              <Image
                src={
                  entry.isError
                    ? "/cancel-error.svg"
                    : "/cancel.svg"
                }
              />
            </FileUploadItemDeleteTrigger>
          </FileUploadItem>
        ))}

        {/* Upload another file */}

        <FileUploadTrigger asChild>
          <Button
            variant="unstyled"
            disabled={disabled}
            className="w-full border-none p-0 h-auto"
          >
            <FileUploadTriggerContent />
          </Button>
        </FileUploadTrigger>
      </FileUploadItemGroup>

      {error && (
        <span
          role="alert"
          className="text-sm text-red-600"
        >
          {error}
        </span>
      )}
    </Flex>
  );
};

                    type DisplayFile = {
  key: string;
  file: File;
  type: "accepted" | "rejected";
} & (
  | {
      isUploading: true;
      isError: false;
    }
  | {
      isUploading: false;
      isError: true;
      errors: FileSelectionErrorCode[];
      onRetry?: () => void;
    }
);


                  const getDisplayFiles = (
  localFiles: LocalFile[],
  rejectedFiles: RejectedFile[],
  onRetry: (entry: LocalFile) => void,
) => {
  const accepted: DisplayFile[] = localFiles.map(
    (entry): DisplayFile => ({
      key: `accepted-${entry.id}`,
      file: entry.file,

      status:
        entry.status.type === "error"
          ? {
              type: "error",
              error: [entry.status.error],
            }
          : entry.status,

      ...(entry.status.type === "error" && {
        onRetry: () => onRetry(entry),
      }),
    }),
  );

  const rejected: DisplayFile[] = rejectedFiles.map(
    ({ file, errors }, index): DisplayFile => ({
      key: `rejected-${file.name}-${file.size}-${file.lastModified}-${index}`,
      file,
      status: {
        type: "error",
        error: errors.length
          ? [...new Set(errors.map(mapValidationError))]
          : ["unknownError"],
      },
    }),
  );

  return {
    accepted,
    rejected,
  };
};

                    type DisplayFileItemProps = {
  entry: DisplayFile;
  disabled: boolean;
};

const DisplayFileItem = ({
  entry,
  disabled,
}: DisplayFileItemProps) => {
  const { t } = useTranslation();

  const { file, status, onRetry } = entry;

  const canRetry =
    status.type === "error" &&
    onRetry !== undefined &&
    status.error.length > 0 &&
    status.error.every(
      (error) => uploadErrorConfig[error].retryable,
    );

  return (
    <FileUploadItem
      file={file}
      className="gap-4 text-[16px] items-center border-none p-0"
    >
      <Flex className="h-6 w-6 shrink-0 justify-center items-center">
        <Image
          src={
            status.type === "error"
              ? "/document-error.svg"
              : "/document.svg"
          }
        />
      </Flex>

      <Flex
        direction="column"
        gap="1"
        className="min-w-0 flex-1"
      >
        <span className="wrap-break-word font-medium">
          {file.name}
        </span>

        {status.type === "uploading" && (
          <Flex gap="2" className="text-xs text-[#666666]">
            <span className="font-semibold">
              {formatBytes(file.size)}
            </span>

            <span className="font-semibold">
              {t("fileUpload.uploading")}
            </span>
          </Flex>
        )}

        {status.type === "error" && (
          <Flex direction="column" gap="1">
            {status.error.map((error) => (
              <span
                key={error}
                role="alert"
                className="font-semibold text-xs text-[#C91812]"
              >
                {t(uploadErrorConfig[error].translationKey)}
              </span>
            ))}
          </Flex>
        )}
      </Flex>

      {canRetry && (
        <Button
          type="button"
          variant="unstyled"
          disabled={disabled}
          onClick={onRetry}
          aria-label={`Retry ${file.name}`}
          className="shrink-0 p-0 border-none ml-auto min-w-auto"
        >
          <Image src="/reload.svg" />
        </Button>
      )}

      <FileUploadItemDeleteTrigger
        disabled={disabled}
        aria-label={`Remove ${file.name}`}
        className="shrink-0 p-0 border-none ml-auto min-w-auto w-auto self-center"
      >
        <Image
          src={
            status.type === "error"
              ? "/cancel-error.svg"
              : "/cancel.svg"
          }
        />
      </FileUploadItemDeleteTrigger>
    </FileUploadItem>
  );
};

                    const sizesKnown = serverFiles.every(
  (file) => file.size !== undefined,
);

const totalSize = sizesKnown
  ? serverFiles.reduce(
      (total, file) => total + (file.size ?? 0),
      0,
    ) +
    localFiles.reduce(
      (total, entry) => total + entry.file.size,
      0,
    ) +
    rejectedFiles.reduce(
      (total, entry) => total + entry.file.size,
      0,
    )
  : undefined;

                    const summary = [
  t("postDeclarationUpload.filesUploaded", {
    count: serverFiles.length,
  }),

  selectedCount > 0
    ? t("postDeclarationUpload.filesSelected", {
        count: selectedCount,
      })
    : null,

  totalSize !== undefined
    ? formatBytes(totalSize)
    : null,
]
  .filter(Boolean)
  .join(" · ");



                    {(["accepted", "rejected"] as const).map((type) => {
  const entries = displayFiles[type];

  if (entries.length === 0) {
    return null;
  }

  return (
    <FileUploadItemGroup
      key={type}
      type={type}
      className="gap-4 p-0"
    >
      {entries.map((entry) => (
        <DisplayFileItem
          key={entry.key}
          entry={entry}
          disabled={disabled}
        />
      ))}
    </FileUploadItemGroup>
  );
})}

                    const deleteServerFile = async (
  file: ServerFile,
): Promise<void> => {
  if (deletingFilesRef.current.has(file.fileId)) return;

  deletingFilesRef.current.add(file.fileId);

  // Optimistically hide the file.
  setDeletingFileIds((previous) =>
    new Set(previous).add(file.fileId),
  );

  try {
    await onDelete(file.fileId);
  } catch {
    setError(`Could not delete ${file.label}`);
  } finally {
    deletingFilesRef.current.delete(file.fileId);

    setDeletingFileIds((previous) => {
      const next = new Set(previous);
      next.delete(file.fileId);

      return next;
    });
  }
};
