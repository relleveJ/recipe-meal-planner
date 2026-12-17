import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Protected routes: signed-out visitors are redirected to /login.
const PROTECTED = [
  "/dashboard",
  "/favorites",
  "/planner",
  "/grocery",
  "/pantry",
  "/suggestions",
  "/profile",
  "/admin",
  "/my-recipes",
];

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Forward Supabase auth redirects that land on "/" (?code=..., ?token_hash=..., ?error=...)
  if (
    pathname === "/" &&
    (searchParams.has("code") ||
      searchParams.has("token_hash") ||
      searchParams.has("error") ||
      searchParams.has("error_code"))
  ) {
    const callbackUrl = request.nextUrl.clone();
    callbackUrl.pathname = "/auth/callback";
    return NextResponse.redirect(callbackUrl);
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Refresh the session so that the auth token stays valid.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect signed-out visitors away from protected routes.
  if (!user && PROTECTED.some((p) => pathname.startsWith(p))) {
    const url = request.nextUrl.clone();
    const intendedPath = pathname + request.nextUrl.search;
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", intendedPath);
    const redirectRes = NextResponse.redirect(url);
    redirectRes.headers.set("Cache-Control", "no-store");
    supabaseResponse.cookies.getAll().forEach((c) => redirectRes.cookies.set(c));
    return redirectRes;
  }

  // Redirect already-signed-in users away from /login or /register to their destination.
  if (
    user &&
    (pathname === "/login" || pathname === "/register") &&
    !searchParams.has("auth_error")
  ) {
    const rawNext = searchParams.get("next");
    const safeNext =
      rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/login") && !rawNext.startsWith("/register")
        ? rawNext
        : "/dashboard";
    const redirectRes = NextResponse.redirect(new URL(safeNext, request.url));
    redirectRes.headers.set("Cache-Control", "no-store");
    supabaseResponse.cookies.getAll().forEach((c) => redirectRes.cookies.set(c));
    return redirectRes;
  }

  // Block non-admin or deactivated users from accessing /admin pages on the server.
  if (user && pathname.startsWith("/admin")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role !== "admin" || profile?.is_active === false) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      const redirectRes = NextResponse.redirect(url);
      redirectRes.headers.set("Cache-Control", "no-store");
      supabaseResponse.cookies.getAll().forEach((c) => redirectRes.cookies.set(c));
      return redirectRes;
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico, icon, apple-icon, sitemap.xml, robots.txt (metadata files)
     * - static image assets (.png, .jpg, .jpeg, .svg, .webp, .ico)
     */
    "/((?!api|_next/static|_next/image|favicon\\.ico|icon|apple-icon|sitemap\\.xml|robots\\.txt|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)",
  ],
};
