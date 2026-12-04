import { Compass } from "lucide-react";
import { Link } from "react-router";
import { PageHeader } from "../components/layout/PageHeader";
import { EmptyState, HudButton } from "../components/hud";

export function NotFoundPage() {
  return (
    <>
      <PageHeader label="Error 404" title="Not found" />
      <EmptyState
        icon={<Compass size={24} strokeWidth={1.5} />}
        label="Signal lost"
        text="This page doesn't exist or has moved."
        action={
          <Link to="/">
            <HudButton variant="primary">Back to boards</HudButton>
          </Link>
        }
      />
    </>
  );
}
