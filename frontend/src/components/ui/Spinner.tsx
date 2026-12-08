import { useSharedLabels } from "@/i18n/sharedLabels";
interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
}

const sizes = {
  sm: "h-4 w-4 border-2",
  md: "h-6 w-6 border-2",
  lg: "h-10 w-10 border-[3px]",
};

export function Spinner({ size = "md", label }: SpinnerProps) {
  const { labels: l } = useSharedLabels();
  const loadingLabel = label ?? l.loading;
  return (
    <output
      aria-label={loadingLabel}
      className="inline-flex items-center justify-center"
    >
      <span
        className={`animate-spin rounded-full border-primary/20 border-t-primary ${sizes[size]}`}
      />
      <span className="sr-only">{loadingLabel}</span>
    </output>
  );
}
