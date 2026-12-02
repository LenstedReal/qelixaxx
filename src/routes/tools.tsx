import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/qelixa/chrome";
import { ToolsScreen } from "@/components/qelixa/screens";

export const Route = createFileRoute("/tools")({
  component: ToolsPage,
});

function ToolsPage() {
  return (
    <AppShell title="tools">
      <ToolsScreen />
    </AppShell>
  );
}
