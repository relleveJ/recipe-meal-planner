function esc(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function wrapAuthEmailShell(options: {
  preheader: string;
  badgeText: string;
  headline: string;
  subheadline: string;
  bodyHtml: string;
  footerNote: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(options.headline)}</title>
</head>
<body style="margin:0; padding:0; background-color:#f3f4f6; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#111827;">
  <div style="display:none; max-height:0; overflow:hidden; opacity:0; color:transparent;">
    ${esc(options.preheader)}
  </div>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f3f4f6; padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:580px; background-color:#ffffff; border-radius:16px; overflow:hidden; border:1px solid #e5e7eb; box-shadow:0 4px 14px rgba(0,0,0,0.04);">
          <tr>
            <td style="background-color:#111827; padding:28px 28px 24px; text-align:left;">
              <p style="margin:0 0 8px; font-size:11px; font-weight:700; letter-spacing:1.2px; text-transform:uppercase; color:#34d399;">
                ${esc(options.badgeText)}
              </p>
              <h1 style="margin:0; font-size:22px; line-height:1.3; font-weight:800; color:#ffffff;">
                ${esc(options.headline)}
              </h1>
              <p style="margin:8px 0 0; font-size:14px; line-height:1.5; color:#d1d5db;">
                ${esc(options.subheadline)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px;">
              ${options.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f9fafb; border-top:1px solid #e5e7eb; padding:18px 28px; text-align:center;">
              <p style="margin:0; font-size:12px; color:#6b7280; line-height:1.5;">
                ${esc(options.footerNote)}
              </p>
              <p style="margin:6px 0 0; font-size:11px; color:#9ca3af;">
                Recipe &amp; Meal Planner &middot; Weekly Planning, Pantry &amp; Nutrition
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildConfirmSignupEmail(input: {
  fullName?: string;
  confirmUrl: string;
}): { subject: string; html: string } {
  const greetingName = input.fullName?.trim() || "there";
  const safeUrl = esc(input.confirmUrl);

  const bodyHtml = `
    <p style="margin:0 0 14px; font-size:15px; line-height:1.6; color:#1f2937;">
      Hi <strong>${esc(greetingName)}</strong>,
    </p>
    <p style="margin:0 0 20px; font-size:14px; line-height:1.6; color:#4b5563;">
      Thanks for creating your Recipe &amp; Meal Planner account. Please confirm your email address below to activate your planner, pantry inventory, and saved recipes.
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 22px;">
      <tr>
        <td align="center">
          <a href="${safeUrl}" style="display:inline-block; background-color:#059669; color:#ffffff; text-decoration:none; font-size:14px; font-weight:700; padding:13px 28px; border-radius:10px; box-shadow:0 2px 6px rgba(5,150,105,0.25);">
            Confirm Email Address
          </a>
        </td>
      </tr>
    </table>

    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f9fafb; border:1px solid #e5e7eb; border-radius:12px; margin-bottom:18px;">
      <tr>
        <td style="padding:14px 16px;">
          <p style="margin:0 0 6px; font-size:12px; font-weight:700; color:#111827;">
            Button not working? Copy and paste this link:
          </p>
          <p style="margin:0; font-size:12px; line-height:1.5; word-break:break-all; color:#059669;">
            <a href="${safeUrl}" style="color:#059669; text-decoration:underline;">${safeUrl}</a>
          </p>
        </td>
      </tr>
    </table>

    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#ecfdf5; border:1px solid #a7f3d0; border-radius:10px;">
      <tr>
        <td style="padding:12px 14px; font-size:12px; line-height:1.5; color:#065f46;">
          <strong>Privacy Notice (RA 10173):</strong> Your email is used strictly for account authentication and meal plan summaries you opt into. You can manage your settings anytime in Profile.
        </td>
      </tr>
    </table>
  `;

  return {
    subject: "Confirm your Recipe & Meal Planner email",
    html: wrapAuthEmailShell({
      preheader: "Confirm your email address to activate your Recipe & Meal Planner account.",
      badgeText: "Recipe & Meal Planner · Welcome",
      headline: "Verify Your Email Address",
      subheadline: "One quick click to activate your culinary & nutrition workspace.",
      bodyHtml,
      footerNote: "If you did not sign up for Recipe & Meal Planner, you can safely ignore this email.",
    }),
  };
}

export function buildResetPasswordEmail(input: {
  resetUrl: string;
}): { subject: string; html: string } {
  const safeUrl = esc(input.resetUrl);

  const bodyHtml = `
    <p style="margin:0 0 14px; font-size:15px; line-height:1.6; color:#1f2937;">
      Hello,
    </p>
    <p style="margin:0 0 20px; font-size:14px; line-height:1.6; color:#4b5563;">
      We received a request to reset the password for your Recipe &amp; Meal Planner account. Click the button below to choose a new password.
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 22px;">
      <tr>
        <td align="center">
          <a href="${safeUrl}" style="display:inline-block; background-color:#111827; color:#ffffff; text-decoration:none; font-size:14px; font-weight:700; padding:13px 28px; border-radius:10px;">
            Reset My Password
          </a>
        </td>
      </tr>
    </table>

    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#fffbeb; border:1px solid #fde68a; border-radius:10px; margin-bottom:18px;">
      <tr>
        <td style="padding:12px 14px; font-size:12px; line-height:1.5; color:#92400e;">
          <strong>Single-use security link:</strong> For your protection, this reset link works once and expires in 1 hour.
        </td>
      </tr>
    </table>

    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f9fafb; border:1px solid #e5e7eb; border-radius:12px;">
      <tr>
        <td style="padding:14px 16px;">
          <p style="margin:0 0 6px; font-size:12px; font-weight:700; color:#111827;">
            Button not working? Copy and paste this link:
          </p>
          <p style="margin:0; font-size:12px; line-height:1.5; word-break:break-all; color:#059669;">
            <a href="${safeUrl}" style="color:#059669; text-decoration:underline;">${safeUrl}</a>
          </p>
        </td>
      </tr>
    </table>
  `;

  return {
    subject: "Reset your Recipe & Meal Planner password",
    html: wrapAuthEmailShell({
      preheader: "Use this single-use link to reset your Recipe & Meal Planner password.",
      badgeText: "Recipe & Meal Planner · Account Security",
      headline: "Password Reset Request",
      subheadline: "Follow the secure link below to set a new password for your account.",
      bodyHtml,
      footerNote: "Didn't request this? You can safely ignore this email—your password has not been changed.",
    }),
  };
}
