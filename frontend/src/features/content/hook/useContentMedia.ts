import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  contentMediaService,
  type ContentParentType,
} from "../services/contentMediaService";

export const contentMediaKeys = {
  all: ["content-media"] as const,
  parent: (type: ContentParentType, id: string) =>
    [...contentMediaKeys.all, type, id] as const,
};

export function useContentMedia(
  parentType: ContentParentType,
  parentId: string,
) {
  return useQuery({
    queryKey: contentMediaKeys.parent(parentType, parentId),
    queryFn: () => contentMediaService.getMedia(parentType, parentId),
    enabled: Boolean(parentId),
  });
}

export function useUploadContentMedia(
  parentType: ContentParentType,
  parentId: string,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (file: File) =>
      contentMediaService.uploadMedia(parentType, parentId, file),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: contentMediaKeys.parent(parentType, parentId),
      });
    },
  });
}

export function useDeleteContentMedia(
  parentType: ContentParentType,
  parentId: string,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (mediaId: string) => contentMediaService.deleteMedia(mediaId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: contentMediaKeys.parent(parentType, parentId),
      });
    },
  });
}
