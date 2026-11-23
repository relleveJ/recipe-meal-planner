import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-3xl font-bold">Recipe and Meal Planner</h1>
      <p className="mt-2 text-muted-foreground">
        Search recipes, plan your week, see the nutrition and email yourself the grocery list.
      </p>
      <nav className="mt-6 flex flex-wrap gap-4 underline">
        <Link href="/recipes">Recipes</Link>
        <Link href="/planner">Planner</Link>
        <Link href="/login">Sign in</Link>
        <Link href="/register">Register</Link>
      </nav>
    </main>
  );
}