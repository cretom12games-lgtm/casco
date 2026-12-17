import { createFileRoute } from "@tanstack/react-router";
import { CascoApp } from "@/game/CascoApp";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <CascoApp />;
}
