import type { CanonicalStatus } from "@/components/ui/StatusBadge";
import type {
  ChannelLink,
  ProjectOrigin,
  ResearchChannel,
} from "@/lib/types/domain";

export function getChannelUnreadCount(
  channel: ResearchChannel,
  userId: string
): number {
  if (channel.unreadByUserId && userId in channel.unreadByUserId) {
    return channel.unreadByUserId[userId] ?? 0;
  }
  const latest = channel.messages[channel.messages.length - 1];
  if (latest && latest.senderId === userId) {
    return 0;
  }
  return channel.unreadCount;
}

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
