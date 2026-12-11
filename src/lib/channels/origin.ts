import type { CanonicalStatus } from "@/components/ui/StatusBadge";
import type { ChannelLink, ProjectOrigin } from "@/lib/types/domain";

export function getOriginBadgeProps(origin: ProjectOrigin): {
  status: CanonicalStatus;
  label: string;
} {
  switch (origin) {
    case "accepted_application":
      return { status: "accepted", label: "Accepted Application" };
    case "exceptional_enrolment":
      return { status: "exceptional", label: "Exceptional Enrolment" };
    case "accepted_proposal":
      return { status: "accepted", label: "Accepted Proposal" };
    case "ongoing_research":
      return { status: "ongoing", label: "Ongoing Research" };
  }
}

export function formatLinkCategoryLabel(
  category: ChannelLink["category"]
): string {
  switch (category) {
    case "code":
      return "Code";
    case "dataset":
      return "Dataset";
    case "document":
      return "Document";
    case "design":
      return "Design";
    case "other":
      return "Other";
  }
}
