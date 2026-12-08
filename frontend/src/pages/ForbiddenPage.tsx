import { useSharedLabels } from "@/i18n/sharedLabels";
import { Link } from "react-router-dom";

export function ForbiddenPage() {
  const { labels: l } = useSharedLabels();
  return (
    <main>
      <h1>{l.forbidden}</h1>
      <p>{l.forbiddenDescription}</p>
      <Link to="/dashboard">{l.returnDashboard}</Link>
    </main>
  );
}
