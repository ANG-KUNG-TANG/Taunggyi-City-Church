import type { ImgHTMLAttributes } from "react";

interface AvatarProps extends ImgHTMLAttributes<HTMLImageElement> {
  name: string;
  size?: "sm" | "md" | "lg";
}

const sizes = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
};

function isSafeImageSource(src: string): boolean {
  const containsUnsafeCharacter = Array.from(src).some((character) => {
    const code = character.charCodeAt(0);
    return code <= 32 || code === 127 || "<>\"'`\\".includes(character);
  });

  if (containsUnsafeCharacter) {
    return false;
  }

  if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src)) {
    return true;
  }

  if (src.startsWith("blob:")) {
    try {
      return new URL(src).origin === window.location.origin;
    } catch {
      return false;
    }
  }

  return src.startsWith("/") && !src.startsWith("//");
}

export function Avatar({
  name,
  size = "md",
  src,
  className = "",
  ...props
}: AvatarProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  if (src && isSafeImageSource(src)) {
    return (
      <img
        src={src}
        alt={name}
        className={`${sizes[size]} rounded-full object-cover ${className}`}
        {...props}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary-light font-semibold text-primary-dark ${sizes[size]} ${className}`}
    >
      {initials || "?"}
    </div>
  );
}
