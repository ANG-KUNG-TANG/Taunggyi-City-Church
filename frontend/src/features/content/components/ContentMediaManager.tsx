import { useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import {
  contentMediaService,
  type ContentParentType,
} from "../services/contentMediaService";
import {
  useContentMedia,
  useDeleteContentMedia,
  useUploadContentMedia,
} from "../hook/useContentMedia";

interface ContentMediaManagerProps {
  parentType: ContentParentType;
  parentId: string;
  isDraft: boolean;
}

const MAX_FILE_SIZES: Record<string, number> = {
  IMAGE: 10 * 1024 * 1024,
  VIDEO: 100 * 1024 * 1024,
  DOCUMENT: 20 * 1024 * 1024,
};

const ACCEPTED_FILES = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".mp4",
  ".webm",
  ".pdf",
].join(",");

function getFileCategory(file: File): string | null {
  const mimeTypes: Record<string, string> = {
    "image/jpeg": "IMAGE",
    "image/png": "IMAGE",
    "image/webp": "IMAGE",
    "video/mp4": "VIDEO",
    "video/webm": "VIDEO",
    "application/pdf": "DOCUMENT",
  };

  const extensions: Record<string, string> = {
    jpg: "IMAGE",
    jpeg: "IMAGE",
    png: "IMAGE",
    webp: "IMAGE",
    mp4: "VIDEO",
    webm: "VIDEO",
    pdf: "DOCUMENT",
  };

  return (
    mimeTypes[file.type] ??
    extensions[file.name.split(".").pop()?.toLowerCase() ?? ""] ??
    null
  );
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ContentMediaManager({
  parentType,
  parentId,
  isDraft,
}: ContentMediaManagerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaQuery = useContentMedia(parentType, parentId);
  const uploadMutation = useUploadContentMedia(parentType, parentId);
  const deleteMutation = useDeleteContentMedia(parentType, parentId);

  function validateFile(file: File): string | null {
    const category = getFileCategory(file);

    if (!category) {
      return "Unsupported file. Select an image, MP4/WebM video or PDF.";
    }

    if (file.size <= 0) {
      return "The selected file is empty.";
    }

    if (file.size > MAX_FILE_SIZES[category]) {
      return `This ${category.toLowerCase()} file exceeds the permitted size limit.`;
    }

    return null;
  }

  async function handleFileSelection(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    setError(null);

    const validationError = validateFile(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      await uploadMutation.mutateAsync(file);
    } catch {
      setError("The file could not be uploaded. Please try again.");
    }
  }

  async function handleDelete(mediaId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this attachment?",
    );

    if (!confirmed) return;

    setError(null);

    try {
      await deleteMutation.mutateAsync(mediaId);
    } catch {
      setError("The attachment could not be deleted. Please try again.");
    }
  }

  async function handleOpenMedia(id: string) {
    setError(null);

    try {
      const blob = await contentMediaService.downloadMedia(id);
      const objectUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = objectUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
      }, 60_000);
    } catch {
      setError("The attachment could not be opened. Please try again.");
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-border bg-white p-5">
      <div>
        <h3 className="text-lg font-semibold text-text-primary">
          Content attachments
        </h3>
        <p className="mt-1 text-sm text-text-secondary">
          Add images, videos or PDF documents to this content.
        </p>
      </div>

      {isDraft && (
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_FILES}
            onChange={handleFileSelection}
            disabled={uploadMutation.isPending}
            className="block w-full text-sm text-text-secondary file:mr-3 file:rounded-lg file:border-0 file:bg-sage/30 file:px-4 file:py-2 file:font-medium file:text-text-primary hover:file:bg-sage/50 disabled:opacity-50"
          />

          <p className="text-xs text-text-secondary">
            Images: 10 MB maximum. Videos: 100 MB maximum. PDFs: 20 MB maximum.
          </p>

          {mediaQuery.isLoading && (
            <output className="text-sm text-text-secondary">
              Loading attachments...
            </output>
          )}
        </div>
      )}

      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      {mediaQuery.isLoading && (
        <output className="text-sm text-text-secondary">
          Loading attachments...
        </output>
      )}
      {mediaQuery.isError && (
        <div className="space-y-2">
          <p className="text-sm text-danger" role="alert">
            Attachments could not be loaded.
          </p>
          <Button variant="outline" onClick={() => mediaQuery.refetch()}>
            Retry
          </Button>
        </div>
      )}

      {mediaQuery.isSuccess && mediaQuery.data.length === 0 && (
        <p className="text-sm text-text-secondary">
          No attachments have been added.
        </p>
      )}

      {mediaQuery.data && mediaQuery.data.length > 0 && (
        <ul className="divide-y divide-border">
          {mediaQuery.data.map((media) => (
            <li
              key={media.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="mt-1 text-xs text-text-secondary">
                  {media.category} · {formatFileSize(media.file_size)}
                </p>
              </div>

              {isDraft && (
                <Button
                  variant="outline"
                  disabled={deleteMutation.isPending}
                  onClick={() => handleDelete(media.id)}
                >
                  Delete
                </Button>
              )}

              <button
                type="button"
                onClick={() => void handleOpenMedia(media.id)}
                className="break-all text-left text-sm font-medium text-primary hover:underline"
              >
                {media.original_filename}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
