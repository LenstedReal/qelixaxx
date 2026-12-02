import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/qelixa/chrome";
import { TranslateScreen } from "@/components/qelixa/translate-screen";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <AppShell>
      <TranslateScreen />
    </AppShell>
  );
}
