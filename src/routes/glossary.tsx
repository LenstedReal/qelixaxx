import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/qelixa/chrome";
import { GlossaryScreen } from "@/components/qelixa/screens";

export const Route = createFileRoute("/glossary")({
  component: GlossaryPage,
});

function GlossaryPage() {
  return (
    <AppShell title="glossary">
      <GlossaryScreen />
    </AppShell>
  );
}
