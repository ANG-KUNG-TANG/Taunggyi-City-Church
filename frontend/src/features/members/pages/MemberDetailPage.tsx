import { useOperationalLabels } from "@/i18n/operationalLabels";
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

function formatDate(
  value: string | null | undefined,
  locale: string,
  missing: string,
): string {
  if (!value) {
    return missing;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return missing;
  }

  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    timeZoneName: "short",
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
  const { l } = useOperationalLabels();
  return (
    <dl className="tcc-member-field min-w-0">
      <dt className="text-xs font-medium text-text-secondary">{label}</dt>
      <dd className="break-words text-sm text-text-primary">
        {value?.trim() || l.notProvided}
      </dd>
    </dl>
  );
}

export function MemberDetailPage() {
  const { l, locale, formatNumber } = useOperationalLabels();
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
          {l.backMembers}
        </Link>

        <Card>
          <div className="p-6">
            <h1 className="text-lg font-semibold text-text-primary">
              {l.invalidMember}
            </h1>
            <p className="mt-2 text-sm text-text-secondary">
              {l.invalidMemberId}
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Spinner size="lg" label={l.loading} />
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
          {l.backMembers}
        </Link>

        <Card>
          <div className="p-6">
            <h1 className="text-lg font-semibold text-text-primary">
              {l.loadMemberError}
            </h1>

            <p className="mt-2 text-sm text-text-secondary">
              {isError ? l.memberUnavailableDetail : l.memberUnavailable}
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                type="button"
                onClick={() => void refetch()}
                variant="outline"
              >
                {l.retry}
              </Button>

              <Link
                to="/members"
                className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
              >
                {l.returnMembers}
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="tcc-member-module space-y-4">
      <div>
        <Link
          to="/members"
          className="text-sm font-medium text-primary hover:underline"
        >
          {l.backMembers}
        </Link>
      </div>

      <section className="tcc-member-heading flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-secondary">
            {l.memberDirectory}
          </p>

          <h1 className="mt-1 break-words text-2xl font-bold text-text-primary">
            {member.full_name}
          </h1>

          <p className="mt-1 text-sm text-text-secondary">{l.memberDetails}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Badge variant={member.is_active ? "success" : "default"}>
            {member.is_active ? l.activeMember : l.inactiveMember}
          </Badge>

          {!isEditing && !isTransferring && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => setIsEditing(true)}
              >
                {l.editDetails}
              </Button>

              {canTransfer && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsTransferring(true)}
                >
                  {l.transferZone}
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{l.personalInfo}</CardTitle>
            <CardDescription>{l.basicMemberInfo}</CardDescription>
          </CardHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DetailItem label={l.fullName} value={member.full_name} />

            <DetailItem label={l.phoneNumber} value={member.phone} />

            <DetailItem label={l.zone} value={member.zone_name} />

            <DetailItem
              label={l.membershipStatus}
              value={member.is_active ? l.active : l.inactive}
            />

            <div className="sm:col-span-2">
              <DetailItem label={l.address} value={member.address} />
            </div>

            <div className="sm:col-span-2">
              <DetailItem label={l.notes} value={member.notes} />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{l.registrationInfo}</CardTitle>
            <CardDescription>{l.recordHistory}</CardDescription>
          </CardHeader>

          <div className="grid grid-cols-1 gap-3">
            <DetailItem label={l.memberId} value={member.id} />

            <DetailItem
              label={l.createdBy}
              value={member.created_by_email ?? member.created_by}
            />

            <DetailItem
              label={l.registrationDate}
              value={formatDate(member.created_at, locale, l.notAvailable)}
            />

            <DetailItem
              label={l.updatedBy}
              value={member.updated_by_email ?? member.updated_by}
            />

            <DetailItem
              label={l.updated}
              value={formatDate(member.updated_at, locale, l.notAvailable)}
            />

            <DetailItem
              label={l.version}
              value={formatNumber(member.version)}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
