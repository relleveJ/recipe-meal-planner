// Run: npm run check-env
// Checks that .env.local has every value the app needs.
const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "USDA_API_KEY",
  "GMAIL_USER",
  "GMAIL_APP_PASSWORD",
  "NEXT_PUBLIC_SITE_URL",
];
const optional = ["THEMEALDB_API_KEY", "THECOCKTAILDB_API_KEY", "OFF_USER_AGENT", "EMAIL_FROM_NAME"];

let missing = 0;
for (const name of required) {
  const ok = Boolean(process.env[name]);
  console.log(`${ok ? "OK     " : "MISSING"} ${name}`);
  if (!ok) missing++;
}
for (const name of optional) {
  console.log(`${process.env[name] ? "OK     " : "default"} ${name}`);
}
if (missing > 0) {
  console.error(`\n${missing} required value(s) missing. Fill them in .env.local.`);
  process.exit(1);
}
console.log("\nAll required values are set.");