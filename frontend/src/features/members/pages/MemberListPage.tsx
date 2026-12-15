import { useOperationalLabels } from "@/i18n/operationalLabels";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { CreateMemberForm } from "@/features/members/components/CreateMemberForm";
import { useMembers } from "@/features/members/hooks/useMembers";
import { useZones } from "@/features/members/hooks/useZones";
import { Link } from "react-router-dom";

const PAGE_SIZE = 20;

export function MemberListPage() {
  const { l, locale, errorMessage, formatNumber } = useOperationalLabels();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [page, setPage] = useState(1);
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const membersQuery = useMembers({
    search: search || undefined,
    zone_id: zoneId || undefined,
    page,
    page_size: PAGE_SIZE,
  });

  const zonesQuery = useZones();

  const members = membersQuery.data?.results ?? [];

  const totalPages = Math.max(
    1,
    Math.ceil((membersQuery.data?.count ?? 0) / PAGE_SIZE),
  );

  const activeZones = (zonesQuery.data ?? []).filter((zone) => zone.is_active);

  function handleZoneChange(value: string) {
    setZoneId(value);
    setPage(1);
  }

  function formatDate(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return new Intl.DateTimeFormat(locale, {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  }

  function handleMemberCreated() {
    setIsCreateFormOpen(false);
    setSearchInput("");
    setSearch("");
    setZoneId("");
    setPage(1);
  }

  return (
    <div className="tcc-member-module space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">{l.members}</h1>

        <p className="mt-1 text-sm text-text-secondary">
          {l.membersDescription}
        </p>
      </div>

      <Card className="tcc-member-directory">
        <CardHeader className="flex-wrap">
          <div>
            <CardTitle>{l.memberDirectory}</CardTitle>

            <CardDescription>
              {membersQuery.data
                ? l.membersFound.replace("{count}", () =>
                    formatNumber(membersQuery.data?.count ?? 0),
                  )
                : l.browseMembers}
            </CardDescription>
          </div>

          <Button
            size="sm"
            aria-expanded={isCreateFormOpen}
            onClick={() => setIsCreateFormOpen((open) => !open)}
          >
            {isCreateFormOpen ? l.closeForm : l.addMember}
          </Button>
        </CardHeader>

        {isCreateFormOpen && (
          <CreateMemberForm
            onCancel={() => setIsCreateFormOpen(false)}
            onCreated={handleMemberCreated}
          />
        )}

        <div className="tcc-member-filters mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label={l.searchMembers}
            placeholder={l.searchPlaceholder}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="member-zone-filter"
              className="block text-sm font-medium text-text-primary"
            >
              {l.filterZone}
            </label>

            <select
              id="member-zone-filter"
              value={zoneId}
              onChange={(event) => handleZoneChange(event.target.value)}
              disabled={zonesQuery.isLoading}
              className="w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-sage/50"
            >
              <option value="">{l.allZones}</option>

              {activeZones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </select>

            {zonesQuery.isError && (
              <p className="text-xs text-danger" role="alert">
                {l.zoneFilterError}
              </p>
            )}
          </div>
        </div>

        {membersQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label={l.loadingMembers} />
          </div>
        ) : membersQuery.isError ? (
          <div
            className="rounded-lg border border-red-200 bg-red-50 p-5 text-center"
            role="alert"
          >
            <p className="text-sm text-danger">
              {errorMessage(membersQuery.error, l.loadMembersError)}
            </p>

            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => membersQuery.refetch()}
            >
              {l.retry}
            </Button>
          </div>
        ) : members.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p className="font-medium text-text-primary">{l.noMembers}</p>

            <p className="mt-1 text-sm text-text-secondary">{l.changeSearch}</p>
          </div>
        ) : (
          <>
            <div className="tcc-member-sheet overflow-x-auto rounded-lg border border-border">
              <table
                aria-label={l.memberDirectory}
                className="w-full min-w-[720px] text-left text-sm"
              >
                <thead>
                  <tr className="border-b border-border bg-sage/40 text-text-secondary">
                    <th scope="col" className="px-4 py-3 font-medium">
                      {l.member}
                    </th>

                    <th scope="col" className="px-4 py-3 font-medium">
                      {l.phone}
                    </th>

                    <th scope="col" className="px-4 py-3 font-medium">
                      {l.zone}
                    </th>

                    <th scope="col" className="px-4 py-3 font-medium">
                      {l.status}
                    </th>

                    <th scope="col" className="px-4 py-3 font-medium">
                      {l.registered}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-border">
                  {members.map((member) => (
                    <tr
                      key={member.id}
                      className="transition-colors hover:bg-sage/20"
                    >
                      <td className="px-4 py-4 font-medium">
                        <Link
                          to={`/members/${member.id}`}
                          className="text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {member.full_name}
                        </Link>
                      </td>

                      <td className="px-4 py-4 text-text-secondary">
                        {member.phone || "—"}
                      </td>

                      <td className="px-4 py-4 text-text-secondary">
                        {member.zone_name}
                      </td>

                      <td className="px-4 py-4">
                        <Badge
                          variant={member.is_active ? "success" : "default"}
                        >
                          {member.is_active ? l.active : l.inactive}
                        </Badge>
                      </td>

                      <td className="px-4 py-4 text-text-secondary">
                        {formatDate(member.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-col items-center justify-between gap-2 pt-2 sm:flex-row">
              <p className="text-sm text-text-secondary">
                {l.pageOf
                  .replace("{page}", () => formatNumber(page))
                  .replace("{total}", () => formatNumber(totalPages))}
              </p>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || membersQuery.isFetching}
                  onClick={() => setPage((current) => current - 1)}
                >
                  {l.previous}
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || membersQuery.isFetching}
                  onClick={() => setPage((current) => current + 1)}
                >
                  {l.next}
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
