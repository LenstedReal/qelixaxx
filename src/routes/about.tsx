import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/qelixa/chrome";
import { AboutScreen } from "@/components/qelixa/screens";

export const Route = createFileRoute("/about")({
  component: AboutPage,
});

function AboutPage() {
  return (
    <AppShell title="about">
      <AboutScreen />
    </AppShell>
  );
}
