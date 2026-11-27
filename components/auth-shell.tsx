import { Calendar, ChefHat, ShoppingCart, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type AuthShellProps = {
  children: React.ReactNode;
  badgeText?: string;
  headline?: string;
  accentText?: string;
  subtitle?: string;
};

const HIGHLIGHTS = [
  {
    icon: Calendar,
    title: "7-Day Visual Planner",
    description: "Schedule meals by slot, scale servings, and track daily USDA nutrition.",
  },
  {
    icon: ShoppingCart,
    title: "Smart Grocery & Pantry",
    description: "Auto-consolidate ingredients and subtract what you already own.",
  },
  {
    icon: ChefHat,
    title: "Curated & Custom Recipes",
    description: "Search thousands of dishes or save your own personal creations.",
  },
];

/**
 * Shared modern split layout for auth pages, aligned with the landing page aesthetic.
 */
export function AuthShell({
  children,
  badgeText = "Culinary & Nutrition Workspace",
  headline = "Cook smarter. Eat healthier.",
  accentText = "Plan every week with ease.",
  subtitle = "Discover balanced recipes, track calories and macros, and turn your weekly plan into a clean grocery checklist.",
}: AuthShellProps) {
  return (
    <main className="relative overflow-hidden min-h-[calc(100vh-4rem)] bg-gradient-to-b from-primary/8 via-background to-background flex items-center py-10 px-4 sm:px-6">
      {/* Ambient Decorative Glows matching Landing Page */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/3 -translate-x-1/2 h-72 w-[36rem] rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-0 h-60 w-60 rounded-full bg-orange-500/10 blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center animate-fade-in-up">
        {/* Left Feature Showcase (Desktop) */}
        <div className="hidden lg:flex lg:col-span-5 flex-col space-y-6">
          <div className="space-y-3">
            <Badge
              variant="outline"
              className="gap-1.5 px-3 py-1 text-xs font-medium bg-background/80 backdrop-blur-xs border-primary/25 shadow-2xs"
            >
              <Sparkles className="size-3.5 text-primary" />
              <span>{badgeText}</span>
            </Badge>

            <h1 className="text-3xl xl:text-4xl font-extrabold tracking-tight text-foreground leading-tight">
              {headline}{" "}
              <span className="bg-gradient-to-r from-primary via-orange-500 to-amber-500 bg-clip-text text-transparent">
                {accentText}
              </span>
            </h1>

            <p className="text-sm text-muted-foreground leading-relaxed">{subtitle}</p>
          </div>

          <div className="space-y-2.5 pt-1">
            {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="group flex items-start gap-3 rounded-xl border border-border/80 bg-card/80 backdrop-blur-xs p-3 shadow-2xs transition-all duration-200 hover:border-primary/40 hover:translate-x-1"
              >
                <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-200 group-hover:scale-110">
                  <Icon className="size-4" />
                </div>
                <div>
                  <h2 className="text-xs font-bold text-foreground">{title}</h2>
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-7 flex justify-center">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
    </main>
  );
}
