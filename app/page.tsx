"use client";

import { useState, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import {
  UtensilsCrossed,
  Calendar,
  ShoppingCart,
  Package,
  ChefHat,
  Sparkles,
  ArrowRight,
  Flame,
  Clock,
  Play,
  Pause,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Quote,
  Salad,
  CloudSun,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/reveal";
import { SpotlightCard } from "@/components/spotlight-card";

// Sample Featured Recipes for Carousel
const FEATURED_RECIPES = [
  {
    id: "52772",
    title: "Teriyaki Chicken Casserole",
    category: "Chicken",
    cuisine: "Japanese",
    calories: "520 kcal",
    prepTime: "35 mins",
    image: "https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg",
    tags: ["High Protein", "Family Favorite"],
    description: "Tender glazed chicken with crisp stir-fry vegetables over steaming jasmine rice.",
  },
  {
    id: "52959",
    title: "Baked Salmon with Fennel & Tomatoes",
    category: "Seafood",
    cuisine: "Mediterranean",
    calories: "460 kcal",
    prepTime: "25 mins",
    image: "https://www.themealdb.com/images/media/meals/1548772327.jpg",
    tags: ["Omega-3 Rich", "Pescatarian"],
    description: "Flaky wild-caught salmon baked with shaved fennel, vine tomatoes, and lemon.",
  },
  {
    id: "52812",
    title: "Beef Lo Mein with Garden Veggies",
    category: "Beef",
    cuisine: "Chinese",
    calories: "590 kcal",
    prepTime: "30 mins",
    image: "https://www.themealdb.com/images/media/meals/1529444830.jpg",
    tags: ["Savory Classic", "Quick Dinner"],
    description: "Seared flank steak tossed with egg noodles, snap peas, and sesame ginger sauce.",
  },
  {
    id: "52771",
    title: "Spicy Arrabiata Penne Pasta",
    category: "Vegetarian",
    cuisine: "Italian",
    calories: "410 kcal",
    prepTime: "20 mins",
    image: "https://www.themealdb.com/images/media/meals/ustsqw1468250014.jpg",
    tags: ["Plant Powered", "Fiery Flavor"],
    description: "Al dente penne in a rich garlic tomato sauce infused with crushed red pepper and fresh basil.",
  },
  {
    id: "52944",
    title: "Escovitch Fish with Pickled Vegetables",
    category: "Seafood",
    cuisine: "Jamaican",
    calories: "480 kcal",
    prepTime: "40 mins",
    image: "https://www.themealdb.com/images/media/meals/1520084413.jpg",
    tags: ["Island Spices", "Gluten Free"],
    description: "Crispy whole red snapper dressed in tangy vinegar, scotch bonnet peppers, and julienned carrots.",
  },
];

// Cooking Quotes
const COOKING_QUOTES = [
  {
    quote: "Cooking is at once child's play and adult joy. And cooking done with care is an act of love.",
    author: "Craig Claiborne",
    role: "Culinary Author & Critic",
  },
  {
    quote: "Food is our common ground, a universal experience that connects us all.",
    author: "James Beard",
    role: "Father of American Gastronomy",
  },
  {
    quote: "To eat is a necessity, but to eat intelligently is an art.",
    author: "François de La Rochefoucauld",
    role: "Philosopher & Writer",
  },
  {
    quote: "Good food is the foundation of genuine happiness and vibrant wellness.",
    author: "Auguste Escoffier",
    role: "Pioneer of Modern Culinary Arts",
  },
];

// Available Functions & Features
const CORE_FEATURES = [
  {
    icon: UtensilsCrossed,
    title: "Recipe Discovery & Custom Creations",
    description: "Explore 10,000+ recipes with real-time dietary filters (Vegan, Vegetarian, Pescatarian) or publish your own custom recipes with photo uploads.",
    badge: "Recipes & Custom",
    href: "/recipes",
  },
  {
    icon: Calendar,
    title: "7-Day Interactive Visual Planner",
    description: "Organize breakfast, lunch, dinner, and snacks across a 7-day grid. Scale servings dynamically from 1x to 20x and monitor daily USDA calories.",
    badge: "Smart Schedule",
    href: "/planner",
  },
  {
    icon: ShoppingCart,
    title: "Automated Smart Grocery List",
    description: "Deduplicates all recipe ingredients for the week, normalizes units, and automatically subtracts items already stocked in your pantry.",
    badge: "Zero Waste",
    href: "/grocery",
  },
  {
    icon: Package,
    title: "Barcode Pantry Inventory",
    description: "Keep tabs on your kitchen stock with instant Open Food Facts barcode scanning or manual entry so you never double-buy ingredients.",
    badge: "Barcode Lookup",
    href: "/pantry",
  },
  {
    icon: CloudSun,
    title: "Weather & Pantry Recipe Suggestions",
    description: "Get real-time recipe ideas tailored to your local weather forecast or matched directly to ingredients already in your pantry.",
    badge: "Smart Suggestions",
    href: "/suggestions",
  },
  {
    icon: Mail,
    title: "Automated Sunday 8:00 AM PHT Email",
    description: "Receive your upcoming 7-day meal plan and ready-to-shop grocery checklist directly in your inbox via reliable Gmail SMTP delivery.",
    badge: "Weekly Digest",
    href: "/profile",
  },
];

export default function Home() {
  // Featured Recipe Carousel State
  const [activeSlide, setActiveSlide] = useState(0);
  const [isRecipePaused, setIsRecipePaused] = useState(false);

  // Quote Carousel State
  const [activeQuote, setActiveQuote] = useState(0);
  const [isQuotePaused, setIsQuotePaused] = useState(false);

  // Video Player State
  const [isVideoPlaying, setIsVideoPlaying] = useState(true);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Mouse-following ambient cursor & subtle parallax tracking (zero React re-renders)
  const pageRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return;
    const x = e.clientX;
    const y = e.clientY;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const el = pageRef.current;
      if (!el) return;
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const normX = (x / vw - 0.5) * 2;
      const normY = (y / vh - 0.5) * 2;
      el.style.setProperty("--cursor-x", `${x}px`);
      el.style.setProperty("--cursor-y", `${y}px`);
      el.style.setProperty("--cursor-opacity", "1");
      el.style.setProperty("--parallax-x", `${(normX * 18).toFixed(1)}px`);
      el.style.setProperty("--parallax-y", `${(normY * 14).toFixed(1)}px`);
    });
  }

  function handlePointerLeave() {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    pageRef.current?.style.setProperty("--cursor-opacity", "0");
    pageRef.current?.style.setProperty("--parallax-x", "0px");
    pageRef.current?.style.setProperty("--parallax-y", "0px");
  }

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = true;
      videoRef.current.play().then(() => {
        setIsVideoPlaying(true);
      }).catch(() => {
        setIsVideoPlaying(false);
      });
    }
  }, []);

  // Auto-advance Recipe Carousel every 5 seconds unless paused
  useEffect(() => {
    if (isRecipePaused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % FEATURED_RECIPES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isRecipePaused]);

  // Auto-advance Quote Carousel every 7 seconds unless paused
  useEffect(() => {
    if (isQuotePaused) return;
    const timer = setInterval(() => {
      setActiveQuote((prev) => (prev + 1) % COOKING_QUOTES.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [isQuotePaused]);

  return (
    <div
      ref={pageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative flex flex-col min-h-screen overflow-x-clip bg-background"
    >
      {/* Smooth Mouse-Following Ambient Cursor Aura across the entire landing canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500 motion-reduce:hidden"
        style={{
          opacity: "var(--cursor-opacity, 0)",
          background:
            "radial-gradient(560px circle at var(--cursor-x, 50%) var(--cursor-y, 240px), color-mix(in oklab, var(--primary) 11%, transparent), color-mix(in oklab, #f97316 5%, transparent) 38%, transparent 72%)",
        }}
      />

      {/* Seamless Floating Background Orbs (no section edges or horizontal seams) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-32 left-1/2 -translate-x-1/2 h-96 w-[46rem] rounded-full bg-primary/10 blur-3xl transition-transform duration-500 ease-out motion-reduce:transform-none"
          style={{
            transform: "translate3d(calc(-50% + var(--parallax-x, 0px)), var(--parallax-y, 0px), 0)",
          }}
        />
        <div
          className="animate-float-slow absolute top-[26rem] -right-24 h-80 w-80 rounded-full bg-orange-500/8 blur-3xl"
        />
        <div
          className="animate-float-slow absolute top-[72rem] -left-24 h-80 w-80 rounded-full bg-primary/8 blur-3xl"
          style={{ animationDelay: "2.5s" }}
        />
        <div
          className="animate-float-slow absolute bottom-24 right-1/4 h-72 w-72 rounded-full bg-amber-500/8 blur-3xl"
          style={{ animationDelay: "4s" }}
        />
      </div>

      {/* 1. HERO SECTION */}
      <section className="relative z-10 pt-16 pb-14 sm:pt-24 sm:pb-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-center text-center space-y-6 max-w-3xl mx-auto animate-fade-in-up">
            <Badge
              variant="outline"
              className="gap-1.5 px-3.5 py-1 text-xs font-medium bg-background/70 backdrop-blur-md border-primary/25 shadow-2xs transition-transform duration-300 hover:scale-105"
            >
              <Sparkles className="size-3.5 text-primary animate-pulse" />
              <span>All-in-One Culinary &amp; Nutrition Workspace</span>
            </Badge>

            {/* Main Headline */}
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl text-foreground leading-[1.1]">
              Cook smarter. Eat healthier.{" "}
              <span className="bg-gradient-to-r from-primary via-orange-500 to-amber-500 animate-shimmer-flow bg-clip-text text-transparent">
                Save time every week.
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
              Plan 7 days of balanced meals in minutes. Discover chef-tested recipes, track daily nutrition goals, and auto-generate clean, consolidated grocery lists.
            </p>

            {/* Hero Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link href="/recipes">
                <Button size="lg" className="group gap-2 shadow-sm font-semibold h-11 px-6 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200">
                  <UtensilsCrossed className="size-4 transition-transform duration-200 group-hover:rotate-6" />
                  <span>Explore Recipes</span>
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Button>
              </Link>
              <Link href="/planner">
                <Button
                  size="lg"
                  variant="outline"
                  className="group gap-2 font-semibold h-11 px-6 bg-background/60 backdrop-blur-sm hover:border-primary/40 hover:bg-primary/5 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <Calendar className="size-4 text-primary transition-transform duration-200 group-hover:scale-110" />
                  <span>Weekly Planner</span>
                </Button>
              </Link>
            </div>

            {/* Quick Workflow Highlights */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-3 text-xs text-muted-foreground">
              {[
                { icon: UtensilsCrossed, label: "Recipe Discovery" },
                { icon: Calendar, label: "7-Day Grid" },
                { icon: Package, label: "Barcode Pantry" },
                { icon: ShoppingCart, label: "Smart Grocery List" },
              ].map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/70 backdrop-blur-sm px-3.5 py-1 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:text-foreground hover:shadow-xs"
                >
                  <Icon className="size-3 text-primary" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE FEATURED RECIPES CAROUSEL */}
      <section className="relative z-10 py-14 sm:py-20">
        <Reveal>
          <div
            className="mx-auto max-w-6xl px-4 sm:px-6 space-y-6"
            onMouseEnter={() => setIsRecipePaused(true)}
            onMouseLeave={() => setIsRecipePaused(false)}
          >
          {/* Section Header + Carousel Controls */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
                <Flame className="size-4" />
                <span>Chef Curated Showcase</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-foreground">
                Featured Culinary Inspirations
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Browse our rotating gallery of balanced meals ready to add to your plan in one click.
              </p>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-xs font-mono text-muted-foreground mr-1 tabular-nums">
                {String(activeSlide + 1).padStart(2, "0")} / {String(FEATURED_RECIPES.length).padStart(2, "0")}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setIsRecipePaused((p) => !p)}
                aria-label={isRecipePaused ? "Resume auto-slide" : "Pause auto-slide"}
                title={isRecipePaused ? "Resume auto-slide" : "Pause auto-slide"}
                className="hover:border-primary/40"
              >
                {isRecipePaused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() =>
                  setActiveSlide(
                    (prev) => (prev - 1 + FEATURED_RECIPES.length) % FEATURED_RECIPES.length
                  )
                }
                aria-label="Previous recipe"
                className="group hover:border-primary/40"
              >
                <ChevronLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setActiveSlide((prev) => (prev + 1) % FEATURED_RECIPES.length)}
                aria-label="Next recipe"
                className="group hover:border-primary/40"
              >
                <ChevronRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Button>
            </div>
          </div>

          {/* Sliding Carousel Viewport */}
          <div className="relative overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow duration-300 hover:shadow-md">
            <div
              className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(-${activeSlide * 100}%)` }}
            >
              {FEATURED_RECIPES.map((recipe, idx) => (
                <div key={recipe.id} className="w-full shrink-0">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-0 md:min-h-[380px]">
                    {/* Recipe Image */}
                    <div className="relative md:col-span-7 h-64 sm:h-80 md:h-auto overflow-hidden bg-muted group">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={recipe.image}
                        alt={recipe.title}
                        className={`size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
                          idx === activeSlide ? "scale-100" : "scale-105"
                        }`}
                        loading={idx === 0 ? "eager" : "lazy"}
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />
                      <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                        <Badge className="bg-background/95 text-foreground backdrop-blur-xs font-semibold shadow-2xs border">
                          {recipe.category}
                        </Badge>
                        <Badge variant="secondary" className="font-medium bg-background/85 backdrop-blur-xs">
                          {recipe.cuisine}
                        </Badge>
                      </div>
                    </div>

                    {/* Recipe Details */}
                    <div className="md:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-6 bg-card">
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
                          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5">
                            <Clock className="size-3.5 text-primary" />
                            {recipe.prepTime}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-2.5 py-0.5 font-semibold text-foreground">
                            <Flame className="size-3.5 text-orange-500" />
                            {recipe.calories}
                          </span>
                        </div>

                        <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                          {recipe.title}
                        </h3>

                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {recipe.description}
                        </p>

                        <div className="flex flex-wrap gap-2 pt-1">
                          {recipe.tags.map((tag) => (
                            <Badge key={tag} variant="outline" className="text-xs font-normal">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 pt-4 border-t">
                        <Link href={`/recipes/${recipe.id}`} className="flex-1">
                          <Button className="group/cta w-full gap-2 shadow-2xs hover:shadow-sm">
                            <span>View Full Recipe &amp; Prep</span>
                            <ArrowRight className="size-4 transition-transform duration-200 group-hover/cta:translate-x-1" />
                          </Button>
                        </Link>
                        <Link href="/planner">
                          <Button variant="outline" className="gap-1.5 hover:border-primary/40 hover:bg-primary/5">
                            <Calendar className="size-4 text-primary" />
                            <span>Plan</span>
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Subtle Auto-Advance Progress Bar */}
            {!isRecipePaused && (
              <div className="absolute bottom-0 inset-x-0 h-0.5 bg-muted/60 overflow-hidden">
                <div
                  key={activeSlide}
                  className="h-full w-full bg-primary animate-slide-progress"
                />
              </div>
            )}
          </div>

          {/* Interactive Slide Thumbnails Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {FEATURED_RECIPES.map((recipe, idx) => {
              const isActive = idx === activeSlide;
              return (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Show ${recipe.title}`}
                  className={`group flex items-center gap-2.5 rounded-xl border p-2 text-left cursor-pointer transition-all duration-200 ${
                    isActive
                      ? "border-primary bg-card/90 shadow-sm ring-1 ring-primary/20 -translate-y-0.5"
                      : "border-border/60 bg-card/45 backdrop-blur-xs hover:bg-card/90 hover:border-primary/40 hover:-translate-y-0.5"
                  }`}
                >
                  <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={recipe.image}
                      alt={recipe.title}
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-110"
                      loading="lazy"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-xs font-semibold transition-colors ${
                        isActive ? "text-primary" : "text-foreground group-hover:text-primary"
                      }`}
                    >
                      {recipe.title}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {recipe.cuisine} • {recipe.prepTime}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        </Reveal>
      </section>

      {/* 3. COOKING INSPIRATION VIDEO & CULINARY MASTERY */}
      <section className="relative z-10 py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Video Player Card */}
            <Reveal className="lg:col-span-7">
              <div className="relative rounded-2xl overflow-hidden border bg-black shadow-md aspect-video group transition-shadow duration-300 hover:shadow-xl">
                <video
                  ref={videoRef}
                  poster="https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=80"
                  className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                  autoPlay
                  loop
                  muted={isVideoMuted}
                  playsInline
                  id="culinary-showcase-video"
                  onPlay={() => setIsVideoPlaying(true)}
                  onPause={() => setIsVideoPlaying(false)}
                >
                  <source
                    src="https://upload.wikimedia.org/wikipedia/commons/transcoded/f/f0/Rice_Cooking_on_a_gas_stove.webm/Rice_Cooking_on_a_gas_stove.webm.480p.vp9.webm"
                    type="video/webm"
                  />
                  <source
                    src="https://upload.wikimedia.org/wikipedia/commons/f/f0/Rice_Cooking_on_a_gas_stove.webm"
                    type="video/webm"
                  />
                  <source
                    src="https://www.w3schools.com/html/mov_bbb.mp4"
                    type="video/mp4"
                  />
                  Your browser does not support HTML5 video.
                </video>

                {/* Big Center Play Button if Paused */}
                {!isVideoPlaying && (
                  <div
                    onClick={() => {
                      if (videoRef.current) {
                        videoRef.current.play().then(() => setIsVideoPlaying(true)).catch(() => {});
                      }
                    }}
                    className="absolute inset-0 flex items-center justify-center bg-black/40 cursor-pointer z-20 animate-in fade-in duration-200"
                  >
                    <div className="size-16 rounded-full bg-primary/90 text-primary-foreground flex items-center justify-center shadow-lg hover:scale-110 transition-transform duration-200">
                      <Play className="size-8 ml-1" />
                    </div>
                  </div>
                )}

                {/* Video Controls Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35 flex flex-col justify-between p-4 sm:p-6 opacity-95 pointer-events-none z-10">
                  <div className="flex items-center justify-between pointer-events-auto">
                    <Badge className="bg-primary/90 text-primary-foreground font-semibold text-xs gap-1.5 shadow-2xs">
                      <Sparkles className="size-3" />
                      <span>Culinary Technique &amp; Kitchen Artistry</span>
                    </Badge>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.muted = !videoRef.current.muted;
                          setIsVideoMuted(videoRef.current.muted);
                        }
                      }}
                      className="size-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer hover:bg-black/90 hover:scale-105 transition-all duration-200"
                      aria-label={isVideoMuted ? "Unmute video" : "Mute video"}
                    >
                      {isVideoMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                    </button>
                  </div>

                  <div className="flex items-end justify-between pointer-events-auto">
                    <div>
                      <p className="text-white font-bold text-base sm:text-lg">
                        Master the Heat: Searing, Glazing, &amp; Layering
                      </p>
                      <p className="text-white/80 text-xs mt-0.5">
                        High-heat caramelization locks in deep culinary flavor for balanced dinners.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) {
                          if (videoRef.current.paused) {
                            videoRef.current.play().then(() => setIsVideoPlaying(true)).catch(() => {});
                          } else {
                            videoRef.current.pause();
                            setIsVideoPlaying(false);
                          }
                        }
                      }}
                      className="size-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center cursor-pointer hover:scale-110 hover:bg-primary/90 transition-all duration-200 shadow-md"
                      aria-label={isVideoPlaying ? "Pause video" : "Play video"}
                    >
                      {isVideoPlaying ? <Pause className="size-5" /> : <Play className="size-5 ml-0.5" />}
                    </button>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Culinary Wisdom Card */}
            <Reveal delayMs={120} className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <Badge variant="outline" className="text-xs font-semibold text-primary uppercase tracking-wide">
                  Kitchen Mastery
                </Badge>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                  Transform Simple Ingredients into Memorable Meals
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Great cooking isn&apos;t complicated—it starts with fresh pantry essentials, measured seasonings, and a stress-free weekly plan.
                </p>
              </div>

              <div className="space-y-3">
                <div className="group flex items-start gap-3 p-3.5 rounded-xl border border-border/70 bg-card/75 backdrop-blur-xs transition-all duration-200 hover:border-primary/40 hover:bg-card hover:translate-x-1 hover:shadow-xs">
                  <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-200 group-hover:scale-110">
                    <ChefHat className="size-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">1. Mise en Place (Prep Before Heat)</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Chop aromatics and measure spices before turning on the burner for effortless flow.
                    </p>
                  </div>
                </div>

                <div className="group flex items-start gap-3 p-3.5 rounded-xl border border-border/70 bg-card/75 backdrop-blur-xs transition-all duration-200 hover:border-orange-500/40 hover:bg-card hover:translate-x-1 hover:shadow-xs">
                  <div className="size-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-200 group-hover:scale-110">
                    <Flame className="size-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">2. Layer Flavors Gradually</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Season at every stage: start with aromatics, caramelize proteins, finish with fresh herbs or acid.
                    </p>
                  </div>
                </div>

                <div className="group flex items-start gap-3 p-3.5 rounded-xl border border-border/70 bg-card/75 backdrop-blur-xs transition-all duration-200 hover:border-green-500/40 hover:bg-card hover:translate-x-1 hover:shadow-xs">
                  <div className="size-8 rounded-lg bg-green-500/10 text-green-600 dark:text-green-400 flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-200 group-hover:scale-110">
                    <Salad className="size-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">3. Balance Your Plate</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Track proteins, complex carbs, and healthy fats seamlessly on your Weekly Planner.
                    </p>
                  </div>
                </div>
              </div>

              <Link href="/recipes" className="inline-block">
                <Button variant="outline" className="group gap-2 text-xs hover:border-primary/40 hover:bg-primary/5">
                  <span>Browse Recipe Techniques</span>
                  <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </Button>
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 4. INSPIRATIONAL COOKING QUOTES CAROUSEL (Floating Seamless Card) */}
      <section
        className="relative z-10 py-10 sm:py-14 px-4 sm:px-6"
        onMouseEnter={() => setIsQuotePaused(true)}
        onMouseLeave={() => setIsQuotePaused(false)}
      >
        <Reveal>
          <div className="mx-auto max-w-4xl rounded-3xl border border-border/60 bg-card/55 backdrop-blur-md px-5 py-10 sm:px-10 text-center space-y-5 shadow-xs transition-colors duration-300 hover:border-primary/25">
            <Quote className="size-8 mx-auto text-primary/70" />

            <div className="relative flex items-center">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() =>
                  setActiveQuote((prev) => (prev - 1 + COOKING_QUOTES.length) % COOKING_QUOTES.length)
                }
                aria-label="Previous quote"
                className="hidden sm:inline-flex shrink-0 text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="size-4" />
              </Button>

              <div className="overflow-hidden flex-1">
                <div
                  className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ transform: `translateX(-${activeQuote * 100}%)` }}
                >
                  {COOKING_QUOTES.map((item) => (
                    <div
                      key={item.author}
                      className="w-full shrink-0 min-h-[96px] flex flex-col items-center justify-center space-y-2 px-4"
                    >
                      <blockquote className="text-lg sm:text-xl font-medium italic text-foreground max-w-2xl leading-relaxed">
                        &ldquo;{item.quote}&rdquo;
                      </blockquote>
                      <p className="text-xs font-semibold text-primary">
                        — {item.author},{" "}
                        <span className="font-normal text-muted-foreground">{item.role}</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setActiveQuote((prev) => (prev + 1) % COOKING_QUOTES.length)}
                aria-label="Next quote"
                className="hidden sm:inline-flex shrink-0 text-muted-foreground hover:text-foreground"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>

            <div className="flex items-center justify-center gap-1.5">
              {COOKING_QUOTES.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveQuote(idx)}
                  className={`h-2 rounded-full cursor-pointer transition-all duration-300 ${
                    idx === activeQuote
                      ? "w-6 bg-primary"
                      : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/70"
                  }`}
                  aria-label={`Show quote ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* 5. AVAILABLE FUNCTIONS & CORE MODULES */}
      <section className="relative z-10 py-14 sm:py-22">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
          <Reveal className="text-center space-y-2 max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
              Built for Real Home Kitchens
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Every tool works together: your meal plan generates your grocery list, your pantry subtracts what you own, and nutrition calculates in real time.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CORE_FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <Reveal key={feat.title} delayMs={idx * 70}>
                  <Link href={feat.href} className="group block h-full">
                    <SpotlightCard className="h-full border-border/70 bg-card/70 backdrop-blur-xs transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lg hover:border-primary/40">
                      <CardHeader className="p-5 pb-3 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground group-hover:scale-110 group-hover:rotate-3 shadow-2xs">
                            <Icon className="size-5" />
                          </div>
                          <Badge
                            variant="secondary"
                            className="text-[11px] font-medium transition-colors group-hover:bg-primary/10 group-hover:text-primary"
                          >
                            {feat.badge}
                          </Badge>
                        </div>
                        <CardTitle className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                          {feat.title}
                        </CardTitle>
                        <CardDescription className="text-xs leading-relaxed text-muted-foreground">
                          {feat.description}
                        </CardDescription>
                      </CardHeader>
                      <div className="p-5 pt-0">
                        <div className="flex items-center text-xs font-medium text-primary gap-1">
                          <span>Explore</span>
                          <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1.5" />
                        </div>
                      </div>
                    </SpotlightCard>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. CALL TO ACTION BANNER (Floating Seamless Card) */}
      <section className="relative z-10 pt-4 pb-16 sm:pt-8 sm:pb-24 px-4 sm:px-6">
        <Reveal>
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/12 via-card/85 to-orange-500/10 backdrop-blur-md px-6 py-12 sm:py-16 text-center shadow-sm transition-all duration-300 hover:border-primary/35 hover:shadow-md">
            <div
              aria-hidden="true"
              className="animate-float-slow pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="animate-float-slow pointer-events-none absolute -left-16 -bottom-16 h-52 w-52 rounded-full bg-orange-500/15 blur-3xl"
              style={{ animationDelay: "3s" }}
            />
            <div className="relative space-y-5 max-w-2xl mx-auto">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
                Ready to plan this week&apos;s culinary journey?
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
                Organize recipes, balance your nutrition goals, and never double-buy ingredients again.
              </p>
              <div className="pt-2">
                <Link href="/planner">
                  <Button size="lg" className="group gap-2 font-semibold shadow-sm px-7 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200">
                    <Calendar className="size-4 transition-transform duration-200 group-hover:scale-110" />
                    <span>Get Started with Weekly Planner</span>
                    <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
