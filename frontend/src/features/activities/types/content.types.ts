export type ContentStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface ContentMedia {
  id: string;
  category: "IMAGE" | "VIDEO" | "DOCUMENT";
  original_filename: string;
  mime_type: string;
  file_size: number;
  file_url?: string;
  created_at: string;
  updated_at: string;
}

export interface ContentItem {
  id: string;
  title: string;
  body: string;
  status: ContentStatus;
  published_by: string | null;
  published_at: string | null;
  media: ContentMedia[];
  created_at: string;
  updated_at: string;
}

export interface CreateContentPayload {
  title: string;
  body: string;
}

export interface UpdateContentPayload {
  title?: string;
  body?: string;
}
