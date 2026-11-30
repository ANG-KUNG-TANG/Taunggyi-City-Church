import { Link } from "react-router-dom";

export function ForbiddenPage() {
  return (
    <main>
      <h1>Access denied</h1>
      <p>You do not have permission to access this section.</p>
      <Link to="/dashboard">Return to dashboard</Link>
    </main>
  );
}
