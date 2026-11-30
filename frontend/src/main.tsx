import React from "react";
import ReactDOM from "react-dom/client";

import "@/api/interceptors";
import App from "@/app/App";
import { AuthProvider } from "@/auth/AuthProvider";
import "@/styles/global.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>,
);
