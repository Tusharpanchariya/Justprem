import { TEAM_EMAIL } from "@/lib/teamEmail";
import nodemailer from "nodemailer";
import { Resend } from "resend";

export type MailAttachment = {
  filename: string;
  content: Buffer;
  contentType: string;
  cid?: string;
};

export type TransactionalMessage = {
  fromName: string;
  fromEmail?: string;
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  attachments?: MailAttachment[];
};

export type MailDeliveryResult = {
  delivered: boolean;
  provider: "smtp" | "resend" | null;
  messageId?: string;
  errors: string[];
};

export type BatchMailSummary = {
  ok: boolean;
  provider: "smtp" | "resend" | null;
  results: MailDeliveryResult[];
  errors: string[];
};

function getSmtpConfig():
  | { ok: true; host: string; port: number; secure: boolean; user: string; pass: string }
  | { ok: false; invalidError: string }
  | null {
  const host = process.env.SMTP_HOST?.trim() || "";
  const user = process.env.SMTP_USER?.trim() || "";
  const pass = process.env.SMTP_PASSWORD?.trim() || "";
  const port = Number(process.env.SMTP_PORT || 587);

  if (!host && !user && !pass) return null;
  if (!host || !user || !pass || !Number.isInteger(port) || port < 1 || port > 65535) {
    return {
      ok: false,
      invalidError:
        "SMTP is partially configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASSWORD together.",
    };
  }

  return { ok: true, host, port, secure: port === 465, user, pass };
}

export function resolveAdminEmail(): string {
  return (
    process.env.SMTP_ADMIN_EMAIL?.trim() ||
    process.env.RESEND_ADMIN_EMAIL?.trim() ||
    process.env.SMTP_USER?.trim() ||
    TEAM_EMAIL
  );
}

export function resolveSmtpFromEmail(): string {
  // Office365 / most SMTP relays reject sending from an address different than SMTP_USER without explicit SendAs rights
  return (
    process.env.SMTP_FROM_EMAIL?.trim() ||
    process.env.SMTP_USER?.trim() ||
    TEAM_EMAIL
  );
}

export function resolveResendFromEmail(): string {
  return (
    process.env.RESEND_FROM_EMAIL?.trim() ||
    process.env.SMTP_FROM_EMAIL?.trim() ||
    "orders@justpremstore.shop"
  );
}

async function sendViaSmtp(
  cfg: { host: string; port: number; secure: boolean; user: string; pass: string },
  messages: TransactionalMessage[],
): Promise<MailDeliveryResult[]> {
  const transport = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  try {
    await transport.verify();
    const out: MailDeliveryResult[] = [];

    for (const msg of messages) {
      const primaryFrom = msg.fromEmail || resolveSmtpFromEmail();
      try {
        const info = await transport.sendMail({
          from: `${msg.fromName} <${primaryFrom}>`,
          to: msg.to,
          replyTo: msg.replyTo,
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
          attachments: msg.attachments,
        });
        out.push({ delivered: true, provider: "smtp", messageId: info.messageId, errors: [] });
      } catch (err) {
        const errText = err instanceof Error ? err.message : "SMTP send failed";
        // Retry once using exact SMTP_USER as From if SendAsDenied occurred
        if (primaryFrom.toLowerCase() !== cfg.user.toLowerCase() && /SendAsDenied|550|554/i.test(errText)) {
          try {
            const retryInfo = await transport.sendMail({
              from: `${msg.fromName} <${cfg.user}>`,
              to: msg.to,
              replyTo: msg.replyTo,
              subject: msg.subject,
              html: msg.html,
              text: msg.text,
              attachments: msg.attachments,
            });
            out.push({ delivered: true, provider: "smtp", messageId: retryInfo.messageId, errors: [] });
          } catch (retryErr) {
            const retryText = retryErr instanceof Error ? retryErr.message : "SMTP retry failed";
            out.push({ delivered: false, provider: "smtp", errors: [`SMTP: ${retryText}`] });
          }
        } else {
          out.push({ delivered: false, provider: "smtp", errors: [`SMTP: ${errText}`] });
        }
      }
    }

    return out;
  } finally {
    transport.close();
  }
}

async function sendViaResend(
  apiKey: string,
  messages: TransactionalMessage[],
): Promise<MailDeliveryResult[]> {
  const resend = new Resend(apiKey);
  const out: MailDeliveryResult[] = [];

  for (const msg of messages) {
    const fromAddr = msg.fromEmail || resolveResendFromEmail();
    try {
      const res = await resend.emails.send({
        from: `${msg.fromName} <${fromAddr}>`,
        to: msg.to,
        replyTo: msg.replyTo,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        attachments: msg.attachments?.map((att) => ({
          filename: att.filename,
          content: att.content,
          contentType: att.contentType,
          contentId: att.cid,
        })),
      });

      if (res.error) {
        out.push({ delivered: false, provider: "resend", errors: [`Resend: ${res.error.message}`] });
      } else {
        out.push({ delivered: true, provider: "resend", messageId: res.data?.id, errors: [] });
      }
    } catch (err) {
      out.push({
        delivered: false,
        provider: "resend",
        errors: [`Resend: ${err instanceof Error ? err.message : "Unknown Resend error"}`],
      });
    }
  }

  return out;
}

/**
 * Unified transactional mailer with automatic SMTP <-> Resend failover.
 * Never leaks secrets in errors or logs.
 */
export async function sendTransactionalEmails(
  messages: TransactionalMessage[],
): Promise<BatchMailSummary> {
  const smtpCfg = getSmtpConfig();
  const resendKey = process.env.RESEND_API_KEY?.trim() || "";
  const preferResend = (process.env.EMAIL_PROVIDER_ORDER || "").trim().toLowerCase().startsWith("resend");

  const aggregatedErrors: string[] = [];

  const trySmtp = async (): Promise<MailDeliveryResult[] | null> => {
    if (!smtpCfg) return null;
    if (!smtpCfg.ok) {
      aggregatedErrors.push(smtpCfg.invalidError);
      return null;
    }
    try {
      return await sendViaSmtp(smtpCfg, messages);
    } catch (err) {
      aggregatedErrors.push(`SMTP: ${err instanceof Error ? err.message : "SMTP authentication/connection failed"}`);
      return null;
    }
  };

  const tryResend = async (): Promise<MailDeliveryResult[] | null> => {
    if (!resendKey) return null;
    return sendViaResend(resendKey, messages);
  };

  const order = preferResend ? [tryResend, trySmtp] : [trySmtp, tryResend];

  let finalResults: MailDeliveryResult[] | null = null;
  let activeProvider: "smtp" | "resend" | null = null;

  for (const runner of order) {
    const attempt = await runner();
    if (!attempt) continue;

    // Track per-message errors from this attempt
    const allFailed = attempt.every((r) => !r.delivered);
    if (allFailed) {
      for (const r of attempt) aggregatedErrors.push(...r.errors);
      continue;
    }

    // At least one email delivered cleanly
    finalResults = attempt;
    activeProvider = attempt.find((r) => r.delivered)?.provider ?? null;
    for (const r of attempt) {
      if (!r.delivered) aggregatedErrors.push(...r.errors);
    }
    break;
  }

  if (!finalResults) {
    if (!smtpCfg && !resendKey) {
      aggregatedErrors.push("No email provider configured. Set SMTP_* or RESEND_API_KEY in server environment variables.");
    }
    return {
      ok: false,
      provider: null,
      results: messages.map(() => ({ delivered: false, provider: null, errors: aggregatedErrors })),
      errors: Array.from(new Set(aggregatedErrors)),
    };
  }

  return {
    ok: finalResults.every((r) => r.delivered),
    provider: activeProvider,
    results: finalResults,
    errors: Array.from(new Set(aggregatedErrors)),
  };
}
