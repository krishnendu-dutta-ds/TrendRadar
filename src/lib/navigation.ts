import {
  Bell,
  Bookmark,
  Brain,
  FileText,
  Flame,
  Globe,
  History,
  LayoutDashboard,
  Search,
  Settings,
  Sparkles,
  Tags,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: "Intelligence",
    items: [
      {
        label: "Overview",
        href: "/dashboard",
        icon: LayoutDashboard,
        description: "Daily search intelligence at a glance",
      },
      {
        label: "Today's Trends",
        href: "/trends",
        icon: Flame,
        description: "The current ranked trending list",
      },
      {
        label: "Explore Keywords",
        href: "/explore",
        icon: Search,
        description: "Search, filter and analyse keywords",
      },
      {
        label: "AI Title Generator",
        href: "/ai-titles",
        icon: Sparkles,
        description: "Turn a keyword into 10 titles",
      },
    ],
  },
  {
    label: "Research",
    items: [
      {
        label: "Categories",
        href: "/categories",
        icon: Tags,
        description: "Category coverage and filters",
      },
      {
        label: "Countries",
        href: "/countries",
        icon: Globe,
        description: "Market-by-market trend coverage",
      },
      {
        label: "Saved Trends",
        href: "/saved",
        icon: Bookmark,
        description: "Your bookmarked keywords",
      },
      {
        label: "Trend History",
        href: "/history",
        icon: History,
        description: "Stored snapshots over time",
      },
    ],
  },
  {
    label: "AI & automation",
    items: [
      {
        label: "AI Insights",
        href: "/insights",
        icon: Brain,
        description: "Why keywords are trending",
      },
      {
        label: "Trend Alerts",
        href: "/alerts",
        icon: Bell,
        description: "Get notified about new opportunities",
      },
      {
        label: "Reports",
        href: "/reports",
        icon: FileText,
        description: "Exportable trend summaries",
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        description: "Profile, defaults and AI usage",
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((section) => section.items);

export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}
