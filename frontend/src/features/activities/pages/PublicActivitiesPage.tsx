import { usePublicActivities } from "@/features/activities/hooks/useActivities";
import { PublicEditorialDirectory } from "@/features/publicSite/PublicEditorialDirectory";

export function PublicActivitiesPage() {
  const query = usePublicActivities();
  return (
    <PublicEditorialDirectory
      kind="activities"
      items={query.data ?? []}
      loading={query.isLoading}
      failed={query.isError}
      error={query.error}
      retry={() => {
        void query.refetch();
      }}
    />
  );
}
