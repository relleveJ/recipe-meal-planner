"use client";

import { useState, useEffect, useRef } from "react";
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
  CheckCircle2,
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
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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
    badge: "TheMealDB & Custom",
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
    badge: "Barcode Scanner",
    href: "/pantry",
  },
  {
    icon: CloudSun,
    title: "Weather & Pantry Recipe Suggestions",
    description: "Get real-time recipe ideas tailored to your local weather forecast (via Open-Meteo) or matched to ingredients in your pantry.",
    badge: "Contextual AI",
    href: "/suggestions",
  },
  {
    icon: Mail,
    title: "Automated Sunday 8:00 AM PHT Email",
    description: "Receive your upcoming 7-day meal plan and ready-to-shop grocery checklist directly in your inbox via reliable Gmail SMTP delivery.",
    badge: "Weekly Cron",
    href: "/profile",
  },
];

export default function Home() {
  // Carousel State
  const [activeSlide, setActiveSlide] = useState(0);

  // Quote Carousel State
  const [activeQuote, setActiveQuote] = useState(0);

  // Video Player State
  const [isVideoPlaying, setIsVideoPlaying] = useState(true);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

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

  // Auto-advance Recipe Carousel every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % FEATURED_RECIPES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  // Auto-advance Quote Carousel every 7 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveQuote((prev) => (prev + 1) % COOKING_QUOTES.length);
    }, 7000);
    return () => clearInterval(timer);
  }, []);

  const currentRecipe = FEATURED_RECIPES[activeSlide];
  const currentQuoteItem = COOKING_QUOTES[activeQuote];

  return (
    <div className="flex flex-col min-h-screen">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary/5 via-background to-background py-16 sm:py-24 border-b">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-center text-center space-y-6 max-w-3xl mx-auto">
            {/* Announcement Pill */}
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary shadow-2xs">
              <Sparkles className="size-3.5" />
              <span>All 26 Functional Requirements Live & Fully Active</span>
            </div>

            {/* Main Headline */}
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl text-foreground">
              Cook smarter. Eat healthier.{" "}
              <span className="bg-gradient-to-r from-primary to-orange-600 bg-clip-text text-transparent">
                Save time every week.
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
              Plan 7 days of balanced nutrition in minutes. Discover thousands of chef-tested recipes,
              track macronutrients against your calorie goals, and automatically generate clean, deduplicated grocery lists.
            </p>

            {/* Hero Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link href="/recipes">
                <Button size="lg" className="gap-2 shadow-sm font-semibold h-11 px-6">
                  <UtensilsCrossed className="size-4" />
                  <span>Explore Recipes</span>
                </Button>
              </Link>
              <Link href="/planner">
                <Button size="lg" variant="outline" className="gap-2 font-semibold h-11 px-6">
                  <Calendar className="size-4 text-primary" />
                  <span>Open Weekly Planner</span>
                </Button>
              </Link>
              <Link href="/pantry">
                <Button size="lg" variant="ghost" className="gap-2 font-medium h-11 px-5">
                  <Package className="size-4 text-muted-foreground" />
                  <span>Pantry & Barcodes</span>
                </Button>
              </Link>
            </div>

            {/* Trust Badges */}
            <div className="pt-6 flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground font-medium border-t border-border/40 w-full">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="size-4 text-green-600 dark:text-green-400" />
                <span>10,000+ TheMealDB Catalog</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="size-4 text-green-600 dark:text-green-400" />
                <span>USDA Macro Tracking</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="size-4 text-green-600 dark:text-green-400" />
                <span>Smart Grocery Deduplication</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="size-4 text-green-600 dark:text-green-400" />
                <span>Sunday 8:00 AM PHT Cron Email</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. INTERACTIVE FEATURED RECIPES CAROUSEL */}
      <section className="py-14 sm:py-20 bg-muted/20 border-b">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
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

            {/* Carousel Controls */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() =>
                  setActiveSlide(
                    (prev) => (prev - 1 + FEATURED_RECIPES.length) % FEATURED_RECIPES.length
                  )
                }
                aria-label="Previous recipe"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <div className="flex items-center gap-1 px-1">
                {FEATURED_RECIPES.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    className={`size-2 rounded-full transition-all ${
                      idx === activeSlide ? "w-6 bg-primary" : "bg-muted-foreground/30 hover:bg-muted-foreground"
                    }`}
                    aria-label={`Go to slide ${idx + 1}`}
                  />
                ))}
              </div>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setActiveSlide((prev) => (prev + 1) % FEATURED_RECIPES.length)}
                aria-label="Next recipe"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>

          {/* Active Carousel Card */}
          <div className="overflow-hidden rounded-2xl border bg-card shadow-sm transition-all">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-0">
              {/* Recipe Image */}
              <div className="relative md:col-span-7 h-64 sm:h-80 md:h-auto min-h-[300px] overflow-hidden bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentRecipe.image}
                  alt={currentRecipe.title}
                  className="size-full object-cover transition-transform duration-700 hover:scale-105"
                  loading="eager"
                />
                <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                  <Badge className="bg-background/90 text-foreground backdrop-blur-xs font-semibold shadow-2xs border">
                    {currentRecipe.category}
                  </Badge>
                  <Badge variant="secondary" className="font-medium">
                    {currentRecipe.cuisine}
                  </Badge>
                </div>
              </div>

              {/* Recipe Details */}
              <div className="md:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
                    <span className="flex items-center gap-1">
                      <Clock className="size-3.5 text-primary" />
                      {currentRecipe.prepTime}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1 font-semibold text-foreground">
                      <Flame className="size-3.5 text-orange-500" />
                      {currentRecipe.calories}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                    {currentRecipe.title}
                  </h3>

                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {currentRecipe.description}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {currentRecipe.tags.map((tag) => (
                      <Badge key={tag} variant="outline" className="text-xs font-normal">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t">
                  <Link href={`/recipes/${currentRecipe.id}`} className="flex-1">
                    <Button className="w-full gap-2 shadow-2xs">
                      <span>View Full Recipe & Prep</span>
                      <ArrowRight className="size-4" />
                    </Button>
                  </Link>
                  <Link href="/planner">
                    <Button variant="outline" className="gap-1.5">
                      <Calendar className="size-4 text-primary" />
                      <span>Plan</span>
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. COOKING INSPIRATION VIDEO & CULINARY MASTERY */}
      <section className="py-14 sm:py-20 border-b">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Video Player Card */}
            <div className="lg:col-span-7">
              <div className="relative rounded-2xl overflow-hidden border bg-black shadow-md aspect-video group">
                <video
                  ref={videoRef}
                  poster="https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=80"
                  className="size-full object-cover"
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
                    className="absolute inset-0 flex items-center justify-center bg-black/40 cursor-pointer z-20"
                  >
                    <div className="size-16 rounded-full bg-primary/90 text-primary-foreground flex items-center justify-center shadow-lg hover:scale-110 transition-transform">
                      <Play className="size-8 ml-1" />
                    </div>
                  </div>
                )}

                {/* Video Controls Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35 flex flex-col justify-between p-4 sm:p-6 opacity-95 pointer-events-none z-10">
                  <div className="flex items-center justify-between pointer-events-auto">
                    <Badge className="bg-primary/90 text-primary-foreground font-semibold text-xs gap-1.5 shadow-2xs">
                      <Sparkles className="size-3" />
                      <span>Culinary Technique & Kitchen Artistry</span>
                    </Badge>
                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.muted = !videoRef.current.muted;
                          setIsVideoMuted(videoRef.current.muted);
                        }
                      }}
                      className="size-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/90 transition-colors"
                      aria-label={isVideoMuted ? "Unmute video" : "Mute video"}
                    >
                      {isVideoMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                    </button>
                  </div>

                  <div className="flex items-end justify-between pointer-events-auto">
                    <div>
                      <p className="text-white font-bold text-base sm:text-lg">
                        Master the Heat: Searing, Glazing, & Layering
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
                      className="size-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:scale-105 transition-transform shadow-md"
                      aria-label={isVideoPlaying ? "Pause video" : "Play video"}
                    >
                      {isVideoPlaying ? <Pause className="size-5" /> : <Play className="size-5 ml-0.5" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Culinary Wisdom Card */}
            <div className="lg:col-span-5 space-y-6">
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

              <div className="space-y-3.5">
                <div className="flex items-start gap-3 p-3 rounded-lg border bg-card">
                  <div className="size-8 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <ChefHat className="size-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">1. Mise en Place (Prep Before Heat)</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Chop aromatics and measure spices before turning on the burner for effortless flow.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg border bg-card">
                  <div className="size-8 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Flame className="size-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">2. Layer Flavors Gradually</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Season at every stage: start with aromatics, caramelize proteins, finish with fresh herbs or acid.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg border bg-card">
                  <div className="size-8 rounded-md bg-green-500/10 text-green-600 dark:text-green-400 flex items-center justify-center shrink-0 mt-0.5">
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
                <Button variant="outline" className="gap-2 text-xs">
                  <span>Browse Recipe Techniques</span>
                  <ArrowRight className="size-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. INSPIRATIONAL COOKING QUOTES CAROUSEL */}
      <section className="py-12 bg-muted/40 border-b">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center space-y-4">
          <Quote className="size-8 mx-auto text-primary opacity-60" />

          <div className="min-h-[100px] flex flex-col items-center justify-center space-y-2">
            <blockquote className="text-lg sm:text-xl font-medium italic text-foreground max-w-2xl">
              &ldquo;{currentQuoteItem.quote}&rdquo;
            </blockquote>
            <p className="text-xs font-semibold text-primary">
              — {currentQuoteItem.author},{" "}
              <span className="font-normal text-muted-foreground">{currentQuoteItem.role}</span>
            </p>
          </div>

          <div className="flex items-center justify-center gap-1.5 pt-2">
            {COOKING_QUOTES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveQuote(idx)}
                className={`size-2 rounded-full transition-all ${
                  idx === activeQuote ? "w-5 bg-primary" : "bg-muted-foreground/30 hover:bg-muted-foreground"
                }`}
                aria-label={`Show quote ${idx + 1}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 5. AVAILABLE FUNCTIONS & CORE MODULES */}
      <section className="py-16 sm:py-24 border-b">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <Badge variant="outline" className="text-xs font-semibold text-primary uppercase tracking-wide">
              All Modules Active
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
              Built for Real Home Kitchens
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Every tool works together: your meal plan generates your grocery list, your pantry subtracts what you own, and nutrition calculates in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CORE_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <Card
                  key={feat.title}
                  className="flex flex-col justify-between hover:shadow-md transition-all border-border/80 group"
                >
                  <CardHeader className="p-5 pb-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors shadow-2xs">
                        <Icon className="size-5" />
                      </div>
                      <Badge variant="secondary" className="text-[11px] font-medium">
                        {feat.badge}
                      </Badge>
                    </div>
                    <CardTitle className="text-base font-bold text-foreground">
                      {feat.title}
                    </CardTitle>
                    <CardDescription className="text-xs leading-relaxed text-muted-foreground">
                      {feat.description}
                    </CardDescription>
                  </CardHeader>
                  <div className="p-5 pt-0">
                    <Link href={feat.href}>
                      <Button variant="ghost" size="sm" className="w-full justify-between text-xs px-2 group-hover:text-primary">
                        <span>Open {feat.title.split("&")[0].split(" ")[0]}</span>
                        <ArrowRight className="size-3.5 group-hover:translate-x-1 transition-transform" />
                      </Button>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. CALL TO ACTION BANNER */}
      <section className="py-16 sm:py-20 bg-gradient-to-r from-primary/10 via-primary/5 to-background">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Ready to plan this week&apos;s culinary journey?
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
            Sign in or explore recipes right now. Free, private, and fully customizable to your dietary preferences and health goals.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/recipes">
              <Button size="lg" className="gap-2 font-semibold shadow-sm px-6">
                <UtensilsCrossed className="size-4" />
                <span>Search Recipes</span>
              </Button>
            </Link>
            <Link href="/planner">
              <Button size="lg" variant="outline" className="gap-2 font-semibold px-6">
                <Calendar className="size-4 text-primary" />
                <span>View Weekly Planner</span>
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
