import { AppRouter } from "@/app/router";
import { QueryProvider } from "@/app/providers";

function App() {
  return (
    <QueryProvider>
      <AppRouter />
    </QueryProvider>
  );
}

export default App;
