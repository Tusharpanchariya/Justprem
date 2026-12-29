export const HARMONIUM_POLICY_VERSION = "2026-12-29-v2";
/** Orders accepted just before the change can still be paid. */
export const PREVIOUS_HARMONIUM_POLICY_VERSION = "2026-12-28-v1";

/** The text uses a little Markdown, shown by PolicyText: lists, tables, **bold** and [links](/page). */
export type PurchasePolicy = { id: string; title: string; text: string };

/** The EU, with Iceland, Liechtenstein and Norway. */
const EEA_COUNTRY_CODES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "IS", "LI", "NO",
]);

export const POLICY_INTRO = `If your harmonium arrives damaged, faulty or not as ordered, JustPrem puts it right and pays for it, including the return courier. If you change your mind, the rules depend on your country, and you pay to send it back.

These terms cover harmoniums bought on justpremstore.shop. The seller is VITTHAL PREM TRAVELS LLP, trading as JustPrem Harmoniums.`;

export const purchasePolicies: PurchasePolicy[] = [
  {
    id: "glance",
    title: "At a glance",
    text: `| Your question | Our answer |
| --- | --- |
| When does it ship? | In stock: 7 to 15 days after we receive your payment. On demand: 30 to 45 days |
| Are customs and VAT included? | No. You pay them to the courier or customs in your country |
| How long do I have to check it? | 48 hours for visible damage, 14 days for sound, tuning, reeds, keys and bellows |
| Can my teacher check it? | Yes, within the same 14 days |
| Who pays the return courier if it is faulty? | JustPrem |
| Who pays if I change my mind? | You do, where a return is possible |
| Is there a warranty? | 6 months from delivery, on top of your legal rights |`,
  },
  {
    id: "order",
    title: "Order and price",
    text: `- The product page shows whether a harmonium is in stock or made on demand.
- The checkout shows the price and the delivery cost before you pay.
- Your order is confirmed when we receive your full payment.
- Please give a complete address and a phone number that the courier can reach.`,
  },
  {
    id: "shipping",
    title: "Shipping time",
    text: `- In stock: we ship 7 to 15 days after we receive your payment.
- On demand: we build it for you and ship 30 to 45 days after we receive your payment.
- These are the times until the parcel leaves us. The courier’s journey and customs come after that.
- We email you when it is on its way.
- If we cannot ship in time, we tell you and offer a new date. If you do not want to wait, we refund everything you paid us, including delivery.`,
  },
  {
    id: "customs",
    title: "Customs, VAT and import charges",
    text: `- The harmonium price and the delivery cost do not include import duty, VAT, sales tax or the courier’s customs handling fee.
- Your country sets these charges, and you pay them. Your customs office or the courier can tell you the amount before you order.
- We declare the true contents and value on every parcel. We cannot write a lower value or call it a gift.
- If a parcel comes back because the import charges were not paid, the address was wrong or nobody accepted it, we contact you first. We can send it again at your cost. If you prefer a refund, we take off the actual courier and customs costs, where the law allows it.`,
  },
  {
    id: "before-shipping",
    title: "Before it leaves us",
    text: `- We inspect and tune every harmonium to A = 440 Hz.
- We film it being played, key by key, and photograph it and its packing. We keep this with your order.
- This protects both of us: it shows how the harmonium sounded and looked when it left.`,
  },
  {
    id: "arrival",
    title: "When it arrives",
    text: `1. Film the parcel from all sides, and then while you open it. The video is not required, but it makes a claim much faster.
2. If the box is badly damaged, tell the courier and take a photo before you accept it.
3. Report visible damage or missing parts within 48 hours.
4. Let the harmonium rest in the room for a day, then play every key and stop.
5. You or your teacher have 14 days from delivery to report any problem with sound, tuning, reeds, keys or bellows.
6. Keep the box and all packing for those 14 days.

The 48 hours help us claim from the courier. A real problem reported later is still looked at, and your legal rights do not end with these dates.`,
  },
  {
    id: "problems",
    title: "If something is wrong",
    text: `**How to tell us:** write to connect@justprem.in or WhatsApp +91 9289001698 with your order number, photos and a short video in which we can hear or see the problem. A note from your teacher is welcome.

**What happens next:**

1. We reply within 48 hours.
2. Our technician looks at your video and may ask for a short video call. This is free.
3. If the problem was there when it arrived, we agree the best solution with you:
   - **Repair or tuning near you.** We agree the price with the repairer first, and we pay it.
   - **Repair or replacement by us.** We book and pay the courier both ways.
   - **Refund.** If repair or replacement is not possible, fails or takes unreasonably long, we refund the harmonium and the original delivery cost.
   - **Keep it at a lower price.** If the problem is small and you agree, we refund part of the price.
4. If you must pay import charges again on a replacement, send us the receipt and we refund them.

Please do not repair it or send it back before we have agreed the solution. We cannot refund costs that we did not agree, unless the law says we must.`,
  },
  {
    id: "handcrafted",
    title: "What counts as a problem",
    text: `| We put it right | This is not a fault |
| --- | --- |
| Broken wood, handles or structure | Natural grain, small colour differences and small handmade marks |
| Keys that stick, stay silent or do not return | A colour that looks a little different on your screen |
| Reeds that buzz, choke or do not sound | A tone you like less than another harmonium, when it works as described |
| Clearly out of tune on arrival | Small tuning changes later, from use, travel, heat or humidity |
| Bellows that leak clearly | Normal air loss and wear from playing |
| Wrong model or missing parts | Damage from water, a fall, wrong storage or a repair we did not agree |

Harmonium reeds are tuned by hand, so tiny differences between notes are normal. If your teacher and our technician do not agree, we ask an independent harmonium repairer whom we both accept. We pay for that check if it finds a fault. If it finds none, we share the cost equally, unless the law says otherwise.`,
  },
  {
    id: "returns",
    title: "If you change your mind",
    text: `**European Union, Norway, Iceland, Liechtenstein and the United Kingdom**

- You can withdraw within 14 days after delivery, without giving a reason. Use the [withdrawal form](/withdraw-from-contract) or write to us.
- Send the harmonium within 14 days after you tell us.
- You pay the return courier. It can cost about as much as the delivery to you.
- We refund the harmonium and our standard delivery cost within 14 days after you tell us. We may wait until the harmonium is back or you show us proof that you sent it.
- A harmonium made to your own specifications or clearly personalised, such as one with your name on it, cannot be returned this way. A standard model that we build on demand can.

**India and all other countries**

- We do not take back a harmonium that is correct and works well only because you changed your mind, unless the law in your country gives you that right.
- Please ask for photos, a sound video or a video call before you order. We are happy to help you choose.`,
  },
  {
    id: "sending-back",
    title: "Sending it back safely",
    text: `- Write to us first. We send you the address and the customs papers for returned goods.
- Use the original box and packing, and include the bag and everything that came with it.
- Film the harmonium and the packing before the parcel leaves.
- Use a courier with tracking and insurance. If we book the courier, the risk on the way is ours. If you book it after changing your mind, the risk is yours.
- We check it within 5 working days after it arrives, and send you photos if we find anything.
- You may try it as you would in a shop. If it comes back with scratches, damage or more use than that, we may take off the value it has lost, and we show you why.`,
  },
  {
    id: "cancellation",
    title: "Cancelling before it ships",
    text: `- **In stock:** you can cancel until it ships, and we refund everything you paid us.
- **On demand:** you can cancel within 48 hours after payment, and we refund everything you paid us. After that, building may have started. We then refund your payment minus the costs already spent on your order, and we show you those costs.
- **Made to your own specifications:** you cannot cancel after building has started.
- If you live in a country listed in the section “If you change your mind”, your right to withdraw also applies before delivery, and nothing is taken off for a standard model. In every country, we take off costs only where the law allows it.
- If we cannot supply your harmonium, we refund everything you paid us.`,
  },
  {
    id: "refunds",
    title: "Refunds",
    text: `- We refund to the way you paid, within 14 days after the refund is agreed or due.
- We do not add a restocking fee.
- Import duty and VAT were paid to your government, not to us. You may be able to claim them back from customs, and we give you the papers you need.`,
  },
  {
    id: "warranty",
    title: "Six-month warranty",
    text: `- For 6 months from delivery, we repair faults in the wood, bellows, keys, reeds and inner parts that come from how the harmonium was made.
- First 14 days: we pay the courier both ways.
- After that: you pay the courier to us, and we pay the courier back to you. In the EU and the UK, we pay both ways when the law requires it.
- The warranty does not cover normal wear, later tuning, accidents, water, wrong storage, or repairs and changes that we did not agree.
- In the EU you also have a legal guarantee of at least 2 years for faults that were there at delivery. The warranty does not replace it.`,
  },
  {
    id: "lost",
    title: "Late, lost or damaged on the way",
    text: `- The harmonium is at our risk until it is delivered to you.
- We cannot control customs checks, weather, strikes or courier delays, but we follow the parcel and keep you informed.
- If the courier confirms that it is lost, or tracking shows no movement for 30 days, you choose a new harmonium or a full refund.`,
  },
  {
    id: "promises",
    title: "What we ask of each other",
    text: `| JustPrem promises | You promise |
| --- | --- |
| To describe every harmonium honestly | To read the description and ask before you order |
| To test, tune and film it before packing | To check it in time and tell us honestly what you find |
| To reply within 48 hours | To give us a fair chance to solve it before opening a payment dispute |
| To pay when the fault is ours | To pay import charges, and the return courier if you change your mind |

We may refuse a claim if the harmonium was changed, it is not the one in our photos, or the claim is not true. We always give the reason in writing.`,
  },
  {
    id: "support",
    title: "Complaints and law",
    text: `- Write to connect@justprem.in, or call or WhatsApp +91 9289001698 or +91 9971141996.
- Grievance contact: connect@justprem.in
- We confirm a complaint within 48 hours and aim to solve it within one month.
- Indian law applies. If you buy as a consumer, you also keep every right that the law of your own country gives you, and nothing here reduces it.
- The terms you accepted at checkout are the ones that apply to your order, even if we change this page later.`,
  },
];

const MODEL_FORM = `- To: VITTHAL PREM TRAVELS LLP, JustPrem Harmoniums, connect@justprem.in.
- I/We hereby give notice that I/We withdraw from my/our contract of sale of the following goods: ____________________.
- Ordered on / received on: ____________________.
- Name of consumer(s): ____________________.
- Address of consumer(s): ____________________.
- Date: ____________________.`;

export const europeanWithdrawalPolicy: PurchasePolicy = {
  id: "eu-withdrawal",
  title: "European withdrawal form",
  text: `You have 14 days from delivery to withdraw without giving a reason, as explained in “If you change your mind”. Use the [online withdrawal form](/withdraw-from-contract), which sends you a receipt by email, or write to connect@justprem.in with a clear statement that you wish to withdraw. You may use the model form below, but you do not have to.

In the EU, the legal guarantee is at least 2 years for faults that were there at delivery. The six-month warranty does not replace it or any longer rights in your country.

**Model withdrawal form** (complete and return only if you wish to withdraw):

${MODEL_FORM}`,
};

export const ukWithdrawalPolicy: PurchasePolicy = {
  id: "uk-withdrawal",
  title: "United Kingdom cancellation form",
  text: `You have 14 days after receiving the goods to cancel without giving a reason, as explained in “If you change your mind”. Use the [online form](/withdraw-from-contract) or write to connect@justprem.in with a clear statement that you wish to cancel. Nothing here limits your rights under UK consumer law.

**Model cancellation form** (complete and return only if you wish to cancel):

${MODEL_FORM}`,
};

export function applicablePurchasePolicies(countryCode: string) {
  const code = countryCode.toUpperCase();
  if (EEA_COUNTRY_CODES.has(code)) return [...purchasePolicies, europeanWithdrawalPolicy];
  if (code === "GB") return [...purchasePolicies, ukWithdrawalPolicy];
  return purchasePolicies;
}

export function buildPurchasePolicySnapshot(countryCode: string) {
  return {
    version: HARMONIUM_POLICY_VERSION,
    intro: POLICY_INTRO,
    sections: applicablePurchasePolicies(countryCode),
    additionalRightsNotice: "Mandatory consumer rights applicable to the purchase remain unaffected.",
  };
}
