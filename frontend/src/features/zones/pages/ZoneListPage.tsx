import { useOperationalLabels } from "@/i18n/operationalLabels";
import { useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { useZones } from "@/features/members/hooks/useZones";
import { ZoneForm } from "@/features/zones/components/ZoneForm";
import { useDeactivateZone } from "@/features/zones/hooks/useZoneMutations";

import type { Zone } from "@/features/members/services/zoneService";
import { ZoneLeaderAssignments } from "@/features/zones/components/ZoneLeaderAssignments";

function formatDate(value: string, locale: string): string {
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

export function ZoneListPage() {
  const { l, locale, errorMessage, formatNumber } = useOperationalLabels();
  const zonesQuery = useZones();
  const deactivateMutation = useDeactivateZone();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<Zone | undefined>();
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const zones = zonesQuery.data ?? [];

  const selectedZone = zones.find((zone) => zone.id === selectedZoneId);

  function openCreateForm() {
    setEditingZone(undefined);
    setIsFormOpen(true);
  }

  function openEditForm(zone: Zone) {
    setEditingZone(zone);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingZone(undefined);
  }

  function handleDeactivate(zone: Zone) {
    const confirmed = window.confirm(
      l.deactivateConfirm.replace("{zone}", () => zone.name),
    );

    if (confirmed) {
      deactivateMutation.mutate(zone.id);
    }
  }

  function toggleLeaderAssignments(zoneId: string) {
    setSelectedZoneId((current) => (current === zoneId ? null : zoneId));
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{l.zones}</h1>

          <p className="mt-1 text-sm text-text-secondary">
            {l.zonesDescription}
          </p>
        </div>

        <Button size="sm" onClick={openCreateForm}>
          {l.createZone}
        </Button>
      </div>

      {isFormOpen && (
        <Card padding="sm" className="max-w-3xl shadow-none">
          <ZoneForm
            key={editingZone?.id ?? "new-zone"}
            zone={editingZone}
            onCancel={closeForm}
            onSaved={closeForm}
          />
        </Card>
      )}

      {deactivateMutation.isError && (
        <div
          className="rounded-lg border border-red-200 bg-red-50 p-4"
          role="alert"
        >
          <p className="text-sm text-danger">
            {errorMessage(deactivateMutation.error, l.deactivateError)}
          </p>
        </div>
      )}

      <Card className="min-w-0 shadow-none">
        <CardHeader>
          <div>
            <CardTitle>{l.zoneDirectory}</CardTitle>

            <CardDescription>
              {zonesQuery.data
                ? l.zonesFound.replace("{count}", () =>
                    formatNumber(zones.length),
                  )
                : l.browseZones}
            </CardDescription>
          </div>
        </CardHeader>

        {zonesQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label={l.loadingZones} />
          </div>
        ) : zonesQuery.isError ? (
          <div
            className="rounded-lg border border-red-200 bg-red-50 p-5 text-center"
            role="alert"
          >
            <p className="text-sm text-danger">
              {errorMessage(zonesQuery.error, l.loadZonesError)}
            </p>

            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => zonesQuery.refetch()}
            >
              {l.retry}
            </Button>
          </div>
        ) : zones.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p className="font-medium text-text-primary">{l.noZones}</p>

            <p className="mt-1 text-sm text-text-secondary">
              {l.noRegisteredZones}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table
              aria-label={l.zoneDirectory}
              className="w-full min-w-[850px] text-left text-sm"
            >
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.zoneName}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.description}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.status}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.updated}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {l.actions}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {zones.map((zone) => (
                  <tr
                    key={zone.id}
                    className="transition-colors hover:bg-sage/20"
                  >
                    <td className="break-words px-4 py-4 font-medium text-text-primary">
                      {zone.name}
                    </td>

                    <td className="max-w-sm break-words px-4 py-4 text-text-secondary">
                      {zone.description || "—"}
                    </td>

                    <td className="px-4 py-4">
                      <Badge variant={zone.is_active ? "success" : "default"}>
                        {zone.is_active ? l.active : l.inactive}
                      </Badge>
                    </td>

                    <td className="px-4 py-4 text-text-secondary">
                      {formatDate(zone.updated_at, locale)}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditForm(zone)}
                        >
                          {l.edit}
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          aria-expanded={selectedZoneId === zone.id}
                          onClick={() => toggleLeaderAssignments(zone.id)}
                        >
                          {selectedZoneId === zone.id
                            ? l.hideLeaders
                            : l.leaders}
                        </Button>

                        {zone.is_active && (
                          <Button
                            size="sm"
                            variant="danger"
                            isLoading={
                              deactivateMutation.isPending &&
                              deactivateMutation.variables === zone.id
                            }
                            disabled={deactivateMutation.isPending}
                            onClick={() => handleDeactivate(zone)}
                          >
                            {l.deactivate}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selectedZone && (
        <ZoneLeaderAssignments
          zoneId={selectedZone.id}
          zoneName={selectedZone.name}
          isActive={selectedZone.is_active}
        />
      )}
    </div>
  );
}
