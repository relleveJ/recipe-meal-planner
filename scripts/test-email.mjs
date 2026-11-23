// Run: npm run test-email            (sends to GMAIL_USER)
//      npm run test-email -- someone@example.com
// Checks the Gmail app password and sends a test message.
import nodemailer from "nodemailer";

const user = process.env.GMAIL_USER;
const pass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "");
const to = process.argv[2] || user;

if (!user || !pass) {
  console.error("Set GMAIL_USER and GMAIL_APP_PASSWORD in .env.local first.");
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: { user, pass },
});

try {
  await transporter.verify();
  console.log("Login to Gmail SMTP works.");
  const info = await transporter.sendMail({
    from: `"${process.env.EMAIL_FROM_NAME || "Recipe Planner"}" <${user}>`,
    to,
    subject: "Recipe Planner test email",
    text: "If you can read this, Gmail SMTP works.",
  });
  console.log(`Test email sent to ${to} (id ${info.messageId}).`);
} catch (e) {
  console.error("Could not send:", e.message);
  console.error("535 = wrong app password or 2-Step Verification is off. 534 = an app password is required.");
  process.exit(1);
}