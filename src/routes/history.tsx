import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/qelixa/chrome";
import { HistoryScreen } from "@/components/qelixa/screens";

export const Route = createFileRoute("/history")({
  component: HistoryPage,
});

function HistoryPage() {
  return (
    <AppShell title="history">
      <HistoryScreen />
    </AppShell>
  );
}
