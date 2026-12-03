import {
  Briefcase,
  Car,
  CreditCard,
  Film,
  Gift,
  GraduationCap,
  Heart,
  House,
  Landmark,
  Laptop,
  PiggyBank,
  Plane,
  Receipt,
  ShoppingBag,
  Smartphone,
  Banknote,
  Tag,
  Target,
  TrendingUp,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** Maps the icon keys stored in the database to Lucide components. */
const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  car: Car,
  "shopping-bag": ShoppingBag,
  receipt: Receipt,
  film: Film,
  "heart-pulse": Heart,
  "graduation-cap": GraduationCap,
  home: House,
  plane: Plane,
  tag: Tag,
  briefcase: Briefcase,
  gift: Gift,
  "trending-up": TrendingUp,
  laptop: Laptop,
  wallet: Wallet,
  landmark: Landmark,
  "credit-card": CreditCard,
  "piggy-bank": PiggyBank,
  smartphone: Smartphone,
  banknote: Banknote,
  target: Target,
};

export const ICON_CHOICES = Object.keys(ICONS);

/** Icons offered for accounts: money-related, so a wallet never shows a dining icon. */
export const ACCOUNT_ICON_CHOICES = [
  "wallet",
  "banknote",
  "landmark",
  "credit-card",
  "piggy-bank",
  "smartphone",
  "briefcase",
  "trending-up",
  "target",
  "home",
] as const;

export function CategoryIcon({
  name,
  color,
  className = "",
}: {
  name: string;
  color: string;
  className?: string;
}) {
  const Icon = ICONS[name] ?? Tag;
  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${className}`}
      style={{ backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)`, color }}
      aria-hidden="true"
    >
      <Icon className="h-5 w-5" strokeWidth={2.1} />
    </span>
  );
}

export function getIcon(name: string): LucideIcon {
  return ICONS[name] ?? Tag;
}
