export const HARMONIUM_POLICY_VERSION = "2026-12-29-v3";
/** Orders accepted just before the change can still be paid. */
export const PREVIOUS_HARMONIUM_POLICY_VERSIONS = ["2026-12-28-v1", "2026-12-29-v2"];

/** The text uses a little Markdown, shown by PolicyText: lists, tables, **bold** and [links](/page). */
export type PurchasePolicy = { id: string; title: string; text: string };

/** The EU, with Iceland, Liechtenstein and Norway. */
const EEA_COUNTRY_CODES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "IS", "LI", "NO",
]);

export const POLICY_INTRO = `If your harmonium arrives damaged, faulty or wrong, we put it right and we pay. If you change your mind, you have 14 days: you pay the return courier, and we refund everything you paid us. Customs duty and VAT in your country are not included in our price.

The seller is VITTHAL PREM TRAVELS LLP, India, trading as JustPrem Harmoniums.`;

export const purchasePolicies: PurchasePolicy[] = [
  {
    id: "glance",
    title: "Who is responsible for what",
    text: `| JustPrem is responsible for | You are responsible for |
| --- | --- |
| A harmonium that is as described, tested and tuned | Reading the description and asking us before you order |
| Photos and videos of your harmonium, sent to you before it ships | A complete address and a phone number the courier can reach |
| Safe packing and delivery to your address | Customs duty, VAT and the courier's customs fee in your country |
| Repair, replacement or refund if it arrives damaged, faulty or wrong, and the return courier for it | Checking it within 14 days, and keeping the box |
| A full refund if you return it within 14 days | The return courier if you change your mind |`,
  },
  {
    id: "price",
    title: "Price and delivery",
    text: `- The harmonium and the delivery are two separate amounts. You see both, and the total, before you pay. Delivery is charged once per order.
- **Customs duty, VAT and import fees in your country are never included.**
- Your order is confirmed when we receive your full payment.`,
  },
  {
    id: "shipping",
    title: "When it ships",
    text: `- **In stock:** 7 to 15 days after we receive your payment.
- **On demand:** we build it for you, and it ships 30 to 45 days after we receive your payment.
- The courier's journey and customs come after that. We email you when it is on its way.
- If we cannot ship in time, you choose: wait for a new date, or get everything you paid us back.`,
  },
  {
    id: "before-shipping",
    title: "Photos and videos before it ships",
    text: `- We test and tune every harmonium to A = 440 Hz.
- Before it ships, we send you photos of your harmonium and a video of it being played.
- If something looks or sounds wrong to you, tell us then. We keep the photos and videos with your order, so both of us can see how it left.`,
  },
  {
    id: "customs",
    title: "Customs",
    text: `- Your country decides the duty, the VAT and the fees. You pay them when the parcel arrives. In the EU, you normally pay your country's VAT, any customs duty and the courier's handling fee.
- Ask your customs office or the courier for the amount before you order.
- We send correct papers with the true value. **We do not control customs, so we cannot guarantee how long it takes, what it costs or what customs decides.**
- If customs asks you for a payment, a paper or an answer, please give it in time. If the parcel comes back because this was not done, or because nobody accepted it, we take the actual courier and customs costs off your refund, where the law allows it.
- If the parcel does not reach you for a reason that is not yours, we send a new harmonium or refund you.`,
  },
  {
    id: "problems",
    title: "If it arrives damaged or faulty",
    text: `1. Film the unboxing if you can. It makes everything faster, but it is not required.
2. Tell us about visible damage within 48 hours if you can, and about sound, tuning, reeds, keys or bellows within 14 days. Your teacher may check it too.
3. Write to connect@justprem.in or WhatsApp +91 9289001698 with your order number, photos and a short video. We reply within 48 hours.
4. If the fault was there when it arrived, **we pay** for one of these, agreed with you:
   - a repair or tuning near you, at a price we agree first;
   - a repair or a new harmonium from us, with the courier both ways;
   - a full refund, if the first two are not possible or take too long.

Please do not repair it or send it back before we have agreed. Your legal rights do not end with these dates.`,
  },
  {
    id: "handcrafted",
    title: "What is a fault, and what is not",
    text: `| A fault | Not a fault |
| --- | --- |
| Broken wood or parts | Natural grain, small colour differences and handmade marks |
| Keys that stick or stay silent | A tone you like less than another harmonium |
| Reeds that buzz or do not sound, or a harmonium clearly out of tune on arrival | Small tuning changes later, from use, heat or humidity |
| Bellows that leak clearly | Normal wear |
| The wrong model or missing parts | Damage from water, a fall, wrong storage or a repair we did not agree |`,
  },
  {
    id: "returns",
    title: "If you change your mind: 14 days, full refund",
    text: `- You have **14 days after delivery** to tell us that you want to return it. You do not have to give a reason. This is for every country.
- Send it back within 14 days after you tell us, in its box, with the bag and everything that came with it.
- **You pay the return courier** and any export or customs cost of sending it back. It can cost about as much as the delivery to you. Please use a courier with tracking and insurance.
- **We refund everything you paid us**, the harmonium and our delivery charge, within 14 days after you tell us. We may wait until it is back with us or you show us proof that you sent it.
- You may try it as you would in a shop. If it comes back damaged or worn, we take off the value it has lost, and show you why.
- Customs duty and VAT were paid to your country, not to us. Your customs office can tell you if you get them back.
- A harmonium made to your own specifications or personalised, such as with your name on it, cannot be returned this way. A standard model can, also when it is made on demand.`,
  },
  {
    id: "cancellation",
    title: "If you cancel before it ships",
    text: `- You can cancel until it ships, and we refund everything you paid us.
- A harmonium made to your own specifications or personalised cannot be cancelled after building has started.`,
  },
  {
    id: "warranty",
    title: "Six-month warranty",
    text: `- For 6 months after delivery, we repair faults in the wood, bellows, keys, reeds and inner parts that come from how the harmonium was made.
- After the first 14 days, you pay the courier to us and we pay the courier back to you. In the EU and the UK, we pay both ways when the law requires it.
- In the EU, you also have a legal guarantee of at least 2 years for faults that were there at delivery.`,
  },
  {
    id: "lost",
    title: "Late or lost parcels",
    text: `- The harmonium is at our risk until it is delivered to you.
- We cannot control courier delays, weather or strikes, but we follow the parcel with you.
- If the courier confirms that it is lost, or tracking shows no movement for 30 days, you choose a new harmonium or a full refund.`,
  },
  {
    id: "support",
    title: "Questions, complaints and law",
    text: `- Grievance contact: JustPrem Customer Care, connect@justprem.in, call or WhatsApp +91 9289001698 or +91 9971141996.
- We confirm a complaint within 48 hours and aim to solve it within one month.
- Please write to us before you open a payment dispute, so we can solve it quickly.
- Indian law applies. As a consumer you also keep every right that the law of your own country gives you.
- The terms you accepted at checkout apply to your order, even if we change this page later.`,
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
  text: `You have 14 days from delivery to withdraw without giving a reason, as explained in “If you change your mind: 14 days, full refund”. Use the [online withdrawal form](/withdraw-from-contract), which sends you a receipt by email, or write to connect@justprem.in with a clear statement that you wish to withdraw. You may use the model form below, but you do not have to.

In the EU, the legal guarantee is at least 2 years for faults that were there at delivery. The six-month warranty does not replace it or any longer rights in your country.

**Model withdrawal form** (complete and return only if you wish to withdraw):

${MODEL_FORM}`,
};

export const ukWithdrawalPolicy: PurchasePolicy = {
  id: "uk-withdrawal",
  title: "United Kingdom cancellation form",
  text: `You have 14 days after receiving the goods to cancel without giving a reason, as explained in “If you change your mind: 14 days, full refund”. Use the [online form](/withdraw-from-contract) or write to connect@justprem.in with a clear statement that you wish to cancel. Nothing here limits your rights under UK consumer law.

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
