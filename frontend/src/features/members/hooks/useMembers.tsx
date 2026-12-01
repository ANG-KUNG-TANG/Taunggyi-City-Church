import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { memberService } from "@/features/members/services/memberService";

import type {
  CreateMemberPayload,
  MemberListParams,
  TransferMemberPayload,
  UpdateMemberPayload,
} from "@/features/members/types/member.types";

export const memberKeys = {
  all: ["members"] as const,
  lists: () => [...memberKeys.all, "list"] as const,
  list: (params: MemberListParams) => [...memberKeys.lists(), params] as const,
  details: () => [...memberKeys.all, "detail"] as const,
  detail: (id: string) => [...memberKeys.details(), id] as const,
};

export function useMembers(params: MemberListParams = {}) {
  return useQuery({
    queryKey: memberKeys.list(params),
    queryFn: () => memberService.getMembers(params),
  });
}

export function useMember(id: string) {
  return useQuery({
    queryKey: memberKeys.detail(id),
    queryFn: () => memberService.getMember(id),
    enabled: Boolean(id),
  });
}

export function useCreateMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateMemberPayload) =>
      memberService.createMember(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: memberKeys.lists(),
      });
    },
  });
}

export function useUpdateMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateMemberPayload;
    }) => memberService.updateMember(id, payload),
    onSuccess: (member) => {
      queryClient.setQueryData(memberKeys.detail(member.id), member);

      queryClient.invalidateQueries({
        queryKey: memberKeys.lists(),
      });
    },
  });
}

export function useTransferMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: TransferMemberPayload;
    }) => memberService.transferMember(id, payload),
    onSuccess: (member) => {
      queryClient.setQueryData(memberKeys.detail(member.id), member);

      queryClient.invalidateQueries({
        queryKey: memberKeys.lists(),
      });
    },
  });
}
