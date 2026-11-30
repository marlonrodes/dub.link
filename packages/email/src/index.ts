import { render } from "@react-email/render";
import { resend } from "./resend";
import { ResendBulkEmailOptions, ResendEmailOptions } from "./resend/types";
import { sendViaNodeMailer } from "./send-via-nodemailer";
import { sendBatchEmailViaResend, sendEmailViaResend } from "./send-via-resend";

export const sendVerificationEmail = async (
  options: Pick<ResendEmailOptions, "to" | "subject" | "react">,
) => {
  const { USESEND_API_KEY, USESEND_API_URL, USESEND_FROM } = process.env;
  if (!USESEND_API_KEY && !USESEND_API_URL && !USESEND_FROM) {
    return sendEmail(options);
  }
  if (!USESEND_API_KEY || !USESEND_API_URL || !USESEND_FROM || !options.react) {
    throw new Error("Incomplete useSend verification email configuration");
  }

  const endpoint = new URL("/api/v1/emails", USESEND_API_URL);
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) {
    throw new Error("useSend requires an HTTPS origin");
  }

  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: `Bearer ${USESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: USESEND_FROM,
      to: options.to,
      subject: options.subject,
      html: await render(options.react),
    }),
  });

  if (!response.ok) {
    throw new Error(
      `useSend rejected the verification email (HTTP ${response.status})`,
    );
  }
};

export const sendEmail = async (opts: ResendEmailOptions) => {
  if (resend) {
    return await sendEmailViaResend(opts);
  }

  // Fallback to SMTP if Resend is not configured
  const smtpConfigured = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_PORT,
  );

  if (smtpConfigured) {
    const { to, subject, text, react } = opts;
    return await sendViaNodeMailer({
      to,
      subject,
      text,
      react,
    });
  }

  console.info(
    "Email sending failed: Neither SMTP nor Resend is configured. Please set up at least one email service to send emails.",
  );
};

export const sendBatchEmail = async (
  emails: ResendBulkEmailOptions,
  options?: { idempotencyKey?: string },
) => {
  if (resend) {
    return await sendBatchEmailViaResend(emails, options);
  }

  // Fallback to SMTP if Resend is not configured
  const smtpConfigured = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_PORT,
  );

  if (smtpConfigured) {
    await Promise.all(
      emails.map((p) =>
        sendViaNodeMailer({
          to: p.to,
          subject: p.subject,
          text: p.text,
          react: p.react,
        }),
      ),
    );

    return {
      data: {
        data: emails.map(() => ({ id: crypto.randomUUID() })),
      },
      error: null,
    };
  }

  console.info(
    "Email sending failed: Neither SMTP nor Resend is configured. Please set up at least one email service to send emails.",
  );

  return {
    data: null,
    error: null,
  };
};
