import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/qelixa/chrome";
import { OfflineScreen } from "@/components/qelixa/screens";

export const Route = createFileRoute("/offline")({
  component: OfflinePage,
});

function OfflinePage() {
  return (
    <AppShell title="offline">
      <OfflineScreen />
    </AppShell>
  );
}
