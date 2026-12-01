import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { useAuth } from "@/auth/hooks/useAuth";
import { ROLE_CODES } from "@/auth/auth.types";
import { hasRole } from "@/permissions/roleAccess";
import { Button } from "@/components/ui/Button";
import {
  Badge,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Spinner,
} from "@/components/ui";
import { EditMemberForm } from "@/features/members/components/EditMemberForm";
import { MemberTransferForm } from "@/features/members/components/MemberTransferForm";
import { useMember } from "@/features/members/hooks/useMembers";

function formatDate(value: string | null | undefined): string {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

interface DetailItemProps {
  label: string;
  value: string | null | undefined;
}

function DetailItem({ label, value }: DetailItemProps) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="text-sm font-medium text-text-secondary">{label}</p>
      <p className="break-words text-sm text-text-primary">
        {value?.trim() || "Not provided"}
      </p>
    </div>
  );
}

export function MemberDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);

  const canTransfer = hasRole(user, [ROLE_CODES.PASTOR]);

  const memberQuery = useMember(id ?? "");
  const { data: member, isLoading, isError, refetch } = memberQuery;

  async function handleReloadLatest() {
    const result = await refetch();

    if (result.isSuccess && result.data) {
      setIsEditing(false);
      setIsTransferring(false);
    }
  }

  if (!id) {
    return (
      <div className="space-y-4">
        <Link
          to="/members"
          className="text-sm font-medium text-primary hover:underline"
        >
          ← Back to members
        </Link>

        <Card>
          <div className="p-6">
            <h1 className="text-lg font-semibold text-text-primary">
              Invalid member
            </h1>
            <p className="mt-2 text-sm text-text-secondary">
              A valid member ID was not provided.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError || !member) {
    return (
      <div className="space-y-4">
        <Link
          to="/members"
          className="text-sm font-medium text-primary hover:underline"
        >
          ← Back to members
        </Link>

        <Card>
          <div className="p-6">
            <h1 className="text-lg font-semibold text-text-primary">
              Unable to load member
            </h1>

            <p className="mt-2 text-sm text-text-secondary">
              {isError
                ? "The member record could not be retrieved. It may have been removed, or you may not have permission to access it."
                : "The requested member record is unavailable."}
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                type="button"
                onClick={() => void refetch()}
                variant="outline"
              >
                Try again
              </Button>

              <Link
                to="/members"
                className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
              >
                Return to members
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <Link
          to="/members"
          className="text-sm font-medium text-primary hover:underline"
        >
          ← Back to members
        </Link>
      </div>

      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-secondary">
            Member directory
          </p>

          <h1 className="mt-1 break-words text-2xl font-bold text-text-primary">
            {member.full_name}
          </h1>

          <p className="mt-1 text-sm text-text-secondary">
            Member details and registration information
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={member.is_active ? "success" : "default"}>
            {member.is_active ? "Active member" : "Inactive member"}
          </Badge>

          {!isEditing && !isTransferring && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => setIsEditing(true)}
              >
                Edit details
              </Button>

              {canTransfer && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsTransferring(true)}
                >
                  Transfer zone
                </Button>
              )}
            </>
          )}
        </div>
      </section>

      {isEditing && (
        <EditMemberForm
          member={member}
          onCancel={() => setIsEditing(false)}
          onUpdated={() => setIsEditing(false)}
          onReload={handleReloadLatest}
        />
      )}

      {isTransferring && canTransfer && (
        <MemberTransferForm
          member={member}
          onCancel={() => setIsTransferring(false)}
          onTransferred={() => setIsTransferring(false)}
          onReload={handleReloadLatest}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Personal information</CardTitle>
            <CardDescription>
              Basic information recorded for this member.
            </CardDescription>
          </CardHeader>

          <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2">
            <DetailItem label="Full name" value={member.full_name} />

            <DetailItem label="Phone number" value={member.phone} />

            <DetailItem label="Zone" value={member.zone_name} />

            <DetailItem
              label="Membership status"
              value={member.is_active ? "Active" : "Inactive"}
            />

            <div className="sm:col-span-2">
              <DetailItem label="Address" value={member.address} />
            </div>

            <div className="sm:col-span-2">
              <DetailItem label="Additional notes" value={member.notes} />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Registration information</CardTitle>
            <CardDescription>
              Record creation and modification history.
            </CardDescription>
          </CardHeader>

          <div className="space-y-5 p-5">
            <DetailItem label="Member ID" value={member.id} />

            <DetailItem
              label="Created by"
              value={member.created_by_email ?? member.created_by}
            />

            <DetailItem
              label="Registration date"
              value={formatDate(member.created_at)}
            />

            <DetailItem
              label="Last updated by"
              value={member.updated_by_email ?? member.updated_by}
            />

            <DetailItem
              label="Last updated"
              value={formatDate(member.updated_at)}
            />

            <DetailItem label="Record version" value={String(member.version)} />
          </div>
        </Card>
      </div>
    </div>
  );
}
