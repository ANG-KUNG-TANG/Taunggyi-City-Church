import { useSharedLabels } from "@/i18n/sharedLabels";
import { Link } from "react-router-dom";

export function NotFoundPage() {
  const { labels: l } = useSharedLabels();
  return (
    <main>
      <h1>{l.notFound}</h1>
      <p>{l.notFoundDescription}</p>
      <Link to="/dashboard">{l.returnDashboard}</Link>
    </main>
  );
}
