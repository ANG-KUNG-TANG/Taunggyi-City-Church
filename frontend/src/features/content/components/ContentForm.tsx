import { useContentLabels } from "@/features/content/i18n/contentLabels";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { CreateContentPayload } from "@/features/activities/types/content.types";
import { ContentMediaManager } from "./ContentMediaManager";
import type { ContentParentType } from "../services/contentMediaService";

const contentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required.")
    .max(200, "Title cannot exceed 200 characters."),
  body: z.string().trim().min(1, "Content is required."),
});

type ContentFormValues = z.infer<typeof contentSchema>;

interface ContentFormProps {
  initialValues?: ContentFormValues;
  submitLabel: string;
  isSubmitting: boolean;
  errorMessage?: string;
  onSubmit: (values: CreateContentPayload) => Promise<void>;
  onCancel: () => void;
  mediaParent?: {
    type: ContentParentType;
    id: string;
    isDraft: boolean;
  };
}

export function ContentForm({
  initialValues,
  submitLabel,
  isSubmitting,
  errorMessage,
  onSubmit,
  onCancel,
  mediaParent,
}: ContentFormProps) {
  const { l, validationMessage } = useContentLabels();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ContentFormValues>({
    resolver: zodResolver(contentSchema),
    defaultValues: {
      title: initialValues?.title ?? "",
      body: initialValues?.body ?? "",
    },
  });

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5 rounded-xl border border-border bg-sage/20 p-5"
    >
      <div>
        <h3 className="text-lg font-semibold text-text-primary">
          {l.contentInfo}
        </h3>
        <p className="mt-1 text-sm text-text-secondary">
          {l.contentDescription}
        </p>
      </div>

      <Input
        label={l.title}
        placeholder={l.enterTitle}
        required
        {...register("title")}
        error={validationMessage(errors.title?.message)}
      />

      <div className="space-y-1.5">
        <label
          htmlFor="content-body"
          className="block text-sm font-medium text-text-primary"
        >
          {l.body} <span className="text-danger">*</span>
        </label>

        <textarea
          id="content-body"
          rows={8}
          {...register("body")}
          aria-invalid={Boolean(errors.body)}
          className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          placeholder={l.enterBody}
        />

        {errors.body && (
          <p className="text-xs text-danger" role="alert">
            {validationMessage(errors.body.message)}
          </p>
        )}
      </div>

      {mediaParent && (
        <ContentMediaManager
          parentType={mediaParent.type}
          parentId={mediaParent.id}
          isDraft={mediaParent.isDraft}
        />
      )}

      {errorMessage && (
        <p className="text-sm text-danger" role="alert">
          {errorMessage}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
          {l.cancel}
        </Button>

        <Button type="submit" isLoading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
