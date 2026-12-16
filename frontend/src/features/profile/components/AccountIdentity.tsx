import { useState } from "react";
import { getAuthSessionVersion } from "@/auth/tokenStore";
import { useDisplayName, usePersonalPhoto } from "../hooks/usePersonalPhoto";
import { photoSrc } from "../services/photoService";

export function AccountIdentity({
  accountId,
  email,
  roles,
}: {
  accountId: string;
  email: string;
  roles: string;
}) {
  const [session] = useState(getAuthSessionVersion);
  const name = useDisplayName(accountId, session, email);
  const photo = usePersonalPhoto(accountId, session);
  const src = photoSrc(photo.data);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]?.toUpperCase())
    .join("");
  return (
    <>
      {src ? (
        <img
          src={src}
          alt=""
          className="h-8 w-8 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-light text-xs font-semibold text-primary"
        >
          {initials || "?"}
        </span>
      )}
      <span className="tcc-account-text min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-text-primary">
          {name}
        </span>
        <span className="block truncate text-xs text-text-secondary">
          {roles}
        </span>
      </span>
    </>
  );
}
