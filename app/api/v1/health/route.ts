import { NextResponse } from "next/server";

// GET /api/v1/health - open this after deploying to Vercel.
// Shows only TRUE/FALSE for each setting, never the secret values.
export async function GET() {
  const has = (name: string) => Boolean(process.env[name]);
  return NextResponse.json({
    ok: true,
    time: new Date().toISOString(),
    env: {
      supabaseUrl: has("NEXT_PUBLIC_SUPABASE_URL"),
      supabaseAnonKey: has("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
      supabaseServiceRoleKey: has("SUPABASE_SERVICE_ROLE_KEY"),
      usdaApiKey: has("USDA_API_KEY"),
      gmailUser: has("GMAIL_USER"),
      gmailAppPassword: has("GMAIL_APP_PASSWORD"),
      siteUrl: has("NEXT_PUBLIC_SITE_URL"),
      cronSecret: has("CRON_SECRET"),
    },
  });
}