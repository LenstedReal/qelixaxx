import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/qelixa/chrome";
import { PrivacyScreen } from "@/components/qelixa/screens";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <AppShell title="privacy">
      <PrivacyScreen />
    </AppShell>
  );
}
