import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/qelixa/chrome";
import { SavedScreen } from "@/components/qelixa/screens";

export const Route = createFileRoute("/saved")({
  component: SavedPage,
});

function SavedPage() {
  return (
    <AppShell title="saved">
      <SavedScreen />
    </AppShell>
  );
}
