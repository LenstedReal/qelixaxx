import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/qelixa/chrome";
import { SettingsScreen } from "@/components/qelixa/screens";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  return (
    <AppShell title="settings">
      <SettingsScreen />
    </AppShell>
  );
}
