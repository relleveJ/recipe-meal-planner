import nodemailer from "nodemailer";
import { logApiCall } from "@/lib/api-log";

// Gmail SMTP through Nodemailer: "Email me this plan" (FR-12). Free, no domain needed.
// Needs a Gmail account with 2-Step Verification and an app password (see README).
// Use only in server code that runs on the Node.js runtime (export const runtime = "nodejs").
export type SendResult = { ok: true; id: string } | { ok: false; error: string };

export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
}): Promise<SendResult> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) {
    return { ok: false, error: "GMAIL_USER or GMAIL_APP_PASSWORD is not set" };
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
  });

  try {
    const info = await transporter.sendMail({
      from: `"${process.env.EMAIL_FROM_NAME ?? "Recipe Planner"}" <${user}>`,
      to: input.to,
      subject: input.subject,
      html: input.html,
    });
    void logApiCall("gmail-smtp");
    return { ok: true, id: info.messageId };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not send the email" };
  }
}