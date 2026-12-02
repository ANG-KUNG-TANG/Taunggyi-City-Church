import { useState } from "react";

import { getApiErrorMessage } from "@/api/errorHandler";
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

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function ZoneListPage() {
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
      `Are you sure you want to deactivate "${zone.name}"? This will preserve its records but make the zone inactive.`,
    );

    if (confirmed) {
      deactivateMutation.mutate(zone.id);
    }
  }

  function toggleLeaderAssignments(zoneId: string) {
    setSelectedZoneId((current) => (current === zoneId ? null : zoneId));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Zones</h1>

          <p className="mt-1 text-sm text-text-secondary">
            View and manage church zones and their current status.
          </p>
        </div>

        <Button onClick={openCreateForm}>Create zone</Button>
      </div>

      {isFormOpen && (
        <Card>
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
            {getApiErrorMessage(
              deactivateMutation.error,
              "Unable to deactivate this zone.",
            )}
          </p>
        </div>
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Zone directory</CardTitle>

            <CardDescription>
              {zonesQuery.data
                ? `${zones.length} zones found`
                : "Browse registered church zones"}
            </CardDescription>
          </div>
        </CardHeader>

        {zonesQuery.isLoading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" label="Loading zones" />
          </div>
        ) : zonesQuery.isError ? (
          <div
            className="rounded-lg border border-red-200 bg-red-50 p-5 text-center"
            role="alert"
          >
            <p className="text-sm text-danger">
              {getApiErrorMessage(zonesQuery.error, "Unable to load zones.")}
            </p>

            <Button
              className="mt-4"
              variant="outline"
              size="sm"
              onClick={() => zonesQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : zones.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <p className="font-medium text-text-primary">No zones found</p>

            <p className="mt-1 text-sm text-text-secondary">
              There are currently no registered church zones.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-sage/40 text-text-secondary">
                  <th className="px-4 py-3 font-medium">Zone name</th>
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Last updated</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {zones.map((zone) => (
                  <tr
                    key={zone.id}
                    className="transition-colors hover:bg-sage/20"
                  >
                    <td className="px-4 py-4 font-medium text-text-primary">
                      {zone.name}
                    </td>

                    <td className="px-4 py-4 text-text-secondary">
                      {zone.description || "—"}
                    </td>

                    <td className="px-4 py-4">
                      <Badge variant={zone.is_active ? "success" : "default"}>
                        {zone.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>

                    <td className="px-4 py-4 text-text-secondary">
                      {formatDate(zone.updated_at)}
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditForm(zone)}
                        >
                          Edit
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleLeaderAssignments(zone.id)}
                        >
                          {selectedZoneId === zone.id
                            ? "Hide leaders"
                            : "Leaders"}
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
                            Deactivate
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
