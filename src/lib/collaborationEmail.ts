import { firstNameOf } from "@/lib/academyMail";
import type { OrderDetails } from "@/lib/email";
import { mockHarmoniums } from "@/lib/data/mockProducts";
import { escapeHtml } from "@/lib/escapeHtml";
import { productRowId } from "@/lib/livePrices";
import type { TransactionalMessage } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";

const HARMONIUMS = "justprem.harmoniums";
const COMMUNITY = "justprem_community";

const euro = (amount: number) => `€${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

/**
 * Replaces the order email for an order with a collaboration code.
 * First a thank you, then one page with what we give, what is left to pay and what we ask in return.
 */
export function collaborationEmail(details: OrderDetails): Omit<TransactionalMessage, "replyTo"> {
  const firstName = firstNameOf(details.name);
  const prithvi = details.items.some((item) => productRowId(mockHarmoniums.find(({ id }) => id === item.id)?.slug ?? "") === "prithvi");
  const later = details.paymentMethod === "wise";
  const total = euro(details.cartTotal);
  const gift = euro(details.discount ?? 0);

  const thanks = [
    "Your order has arrived with us, and we are so happy.",
    "Thank you for trusting us, and thank you for supporting this project. Just Prem is a small family that lives with kirtan, and people like you carry it into the world.",
    "We are preparing your harmonium now. We will write to you when it is on its way.",
  ];
  const paying = later
    ? `There is nothing to pay today. When the harmonium is in your hands, or whenever you have the money, you send us ${total}.`
    : `Your ${total} has arrived. Thank you.`;
  const asks: [string, string][] = [
    ["One unboxing reel", `The moment you open the box and play your first notes. Please share it as a collaboration with @${HARMONIUMS}.`],
    ["Three stories", "You singing with your harmonium, and a few words about how it feels to play it."],
  ];
  const wish = "When it has arrived and you feel ready, we would love it if you share a little of your joy on Instagram.";
  const free = "Nothing has to be perfect. Just be yourself, and sing what you love.";
  const label = "Because the harmonium is partly a gift, Instagram asks you to switch on the “paid partnership” label for these posts.";
  const sums: [string, string][] = [
    ...details.items.map((item): [string, string] => [item.name + (item.quantity > 1 ? ` × ${item.quantity}` : ""), euro(item.priceEUR * item.quantity)]),
    ...(details.deliveryFee ? [["Delivery to your door", euro(details.deliveryFee)] as [string, string]] : []),
    ["Our gift to you", `−${gift}`],
  ];
  const bank: [string, string][] = [
    ["Name", "vitthal prem travels llp"],
    ["IBAN", "BE75 9059 5938 2951"],
    ["Swift/BIC", "TRWIBEB1XXX"],
    ["Amount", total],
    ["Reference", details.transferCode ?? details.paymentId],
  ];
  const address = [details.name, details.address, [details.postalCode, details.city, details.region].filter(Boolean).join(", "), details.country, details.phone].filter(Boolean);
  const bye = "If you have a question, just reply to this email. We read every message.";
  const signature = "Shoorasena Das, Vanamali Dasi and the Just Prem family";
  const terms = `${siteUrl()}/harmonium-purchase-terms`;

  const SERIF = "font-family:Georgia,'Times New Roman',serif;color:#2f3432;font-size:17px;line-height:1.65";
  const SANS = "font-family:Arial,Helvetica,sans-serif";
  const pictures = `${escapeHtml(siteUrl())}/email`;
  const banner = (file: string, alt: string) => `<tr><td><img src="${pictures}/${file}.jpg" width="560" alt="${alt}" style="display:block;width:100%;height:auto;border:0"></td></tr>`;
  const handle = (name: string) => `<a href="https://www.instagram.com/${name}" style="color:#8e5239">@${name}</a>`;
  const words = (texts: string[]) => texts.map((text) => `<p style="margin:0 0 16px">${escapeHtml(text)}</p>`).join("");
  const table = (rows: [string, string][], line: string, soft: string) =>
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="${SANS};font-size:15px;line-height:1.5">${rows
      .map(([key, value]) => `<tr><td style="padding:10px 14px 10px 0;border-top:1px solid ${line};color:${soft};vertical-align:top">${escapeHtml(key)}</td><td align="right" style="padding:10px 0;border-top:1px solid ${line};vertical-align:top;${value.length < 30 ? "white-space:nowrap" : "overflow-wrap:anywhere"}">${escapeHtml(value)}</td></tr>`)
      .join("")}</table>`;

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:#efece4">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#efece4"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fdfcf9">
<tr><td align="center" style="padding:28px 20px 20px"><img src="${pictures}/academy/logo.png" width="54" alt="JustPrem" style="display:block;border:0"></td></tr>
${banner("collaboration/together", "The founders of Just Prem")}
<tr><td style="padding:34px 32px 18px;${SERIF}"><h1 style="margin:0 0 18px;font-weight:normal;font-size:31px;line-height:1.25">Thank you, ${escapeHtml(firstName)}</h1>${words(thanks)}</td></tr>
${banner("academy/5-mountains", "Morning light over the Himalayas near Rishikesh")}
<tr><td style="background:#2f4238;padding:34px 32px;${SERIF};color:#f7f3e8">
<h2 style="margin:0 0 14px;font-weight:normal;font-size:27px;line-height:1.3">Our collaboration</h2>
<p style="margin:0 0 20px">This harmonium is a collaboration between you and Just Prem. ${gift} of it is our gift, and you pay ${total}.</p>
${table(sums, "#51645a", "#d8ddd2")}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="border-top:1px solid #e7c98f;padding:14px 0 0;font-size:19px">You pay</td><td align="right" style="border-top:1px solid #e7c98f;padding:14px 0 0;font-size:27px;color:#e7c98f">${total}</td></tr></table>
<p style="margin:20px 0 0">${escapeHtml(paying)}</p></td></tr>
${prithvi ? banner("collaboration/prithvi", "The Prithvi harmonium") : ""}
<tr><td style="padding:34px 32px 10px;${SERIF}"><h2 style="margin:0 0 6px;font-weight:normal;font-size:25px">Sharing the music</h2>
<p style="margin:0 0 18px">${wish}</p>
${asks.map(([title, text]) => `<p style="margin:0 0 16px;padding-left:16px;border-left:3px solid #b98559"><strong>${title}</strong><br>${text.replace(`@${HARMONIUMS}`, handle(HARMONIUMS))}</p>`).join("")}
<p style="margin:0 0 14px">${free} In the reel and the stories, please tag ${handle(HARMONIUMS)} and ${handle(COMMUNITY)}, so we can sing along.</p>
<p style="margin:0 0 18px;font-size:14px;color:#5b645e;${SANS}">${label}</p></td></tr>
${later ? `<tr><td style="padding:14px 32px 24px;${SERIF}"><h2 style="margin:0 0 6px;font-weight:normal;font-size:23px">For later, when you pay</h2><p style="margin:0 0 14px">You can send it with Wise or from your bank.</p>${table(bank, "#e6e2d8", "#5b645e")}</td></tr>` : ""}
<tr><td style="padding:14px 32px 10px;${SERIF}"><h2 style="margin:0 0 8px;font-weight:normal;font-size:23px">We send it to</h2><p style="margin:0 0 16px;font-size:16px">${address.map((line) => escapeHtml(line)).join("<br>")}</p></td></tr>
<tr><td style="padding:10px 32px 34px;${SERIF}">${words([bye])}<p style="margin:0 0 22px">With love,<br>${signature}</p>
<p style="margin:0;font-size:13px;color:#5b645e;${SANS}">Your invoice is attached. <a href="${escapeHtml(terms)}" style="color:#5b645e">Purchase terms, returns and warranty</a></p></td></tr>
</table></td></tr></table></body></html>`;

  const list = (rows: [string, string][]) => rows.map((row) => row.join(": ")).join("\n");
  const text = [
    `Thank you, ${firstName}`,
    ...thanks,
    `Our collaboration\n${gift} is our gift, and you pay ${total}.\n${list(sums)}\nYou pay: ${total}`,
    paying,
    `Sharing the music\n${wish}\n${list(asks)}`,
    `${free} In the reel and the stories, please tag @${HARMONIUMS} and @${COMMUNITY}, so we can sing along.`,
    label,
    ...(later ? [`For later, when you pay\n${list(bank)}`] : []),
    `We send it to\n${address.join("\n")}`,
    bye,
    `With love,\n${signature}`,
    `Purchase terms, returns and warranty: ${terms}`,
  ].join("\n\n");

  return { fromName: "Just Prem", to: details.email, subject: `Thank you, ${firstName}. Your harmonium and our collaboration`, html, text };
}
