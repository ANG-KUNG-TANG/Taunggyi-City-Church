import { useState } from "react";
import { usePublicAnnouncements } from "@/features/announcements/hooks/useAnnouncements";
import { PublicEditorialDirectory } from "@/features/publicSite/PublicEditorialDirectory";

export function PublicAnnouncementsPage() {
  const [page, setPage] = useState(1);
  const query = usePublicAnnouncements(page);
  return (
    <PublicEditorialDirectory
      kind="announcements"
      items={query.data?.results ?? []}
      loading={query.isLoading}
      failed={query.isError}
      error={query.error}
      retry={() => {
        void query.refetch();
      }}
      paging={{
        total: query.data?.count ?? 0,
        hasPrevious: Boolean(query.data?.previous),
        hasNext: Boolean(query.data?.next),
        fetching: query.isFetching,
        previous: () => setPage((current) => Math.max(1, current - 1)),
        next: () => setPage((current) => current + 1),
      }}
    />
  );
}
