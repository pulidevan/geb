/**
 * Static policy pages. Draft copy: legal pages (privacy, terms, returns,
 * grievance details) must be reviewed by counsel before launch. Phase 4 moves
 * these into the admin's legal-pages settings.
 */
export type StaticPage = { title: string; intro: string; sections: { heading: string; body: string }[] }

export const STATIC_PAGES: Record<string, StaticPage> = {
  about: {
    title: "About GEB",
    intro: "GEB is a streetwear label from Bengaluru. We make loud clothes for quiet people, in small runs, in India.",
    sections: [
      { heading: "Made here", body: "Every GEB piece is cut, sewn and printed in India, mostly in Tiruppur and Ludhiana, by partners we visit in person." },
      { heading: "Small runs", body: "We make limited quantities of each drop. When a size sells out, it might come back. It might not." },
    ],
  },
  faq: {
    title: "FAQ",
    intro: "Short answers to the things people ask us most.",
    sections: [
      { heading: "How do the sizes run?", body: "Regular is true to size, Relaxed is a little roomier, and Oversized is cut big on purpose. Every product page has a size chart and a fit note." },
      { heading: "Do you offer cash on delivery?", body: "Yes, on most PIN codes, for orders up to ₹10,000, with a ₹49 COD fee. Check your PIN code on any product page." },
      { heading: "How long does delivery take?", body: "Two to six working days in most cities, and one to two days in Bengaluru." },
      { heading: "Can I exchange a size?", body: "Yes, within 7 days of delivery. We pick up from your door and ship the new size once the pickup is scanned." },
    ],
  },
  shipping: {
    title: "Shipping",
    intro: "Free shipping on orders of ₹999 and above. Below that, standard shipping is ₹79.",
    sections: [
      { heading: "Delivery times", body: "Orders placed before 2pm ship the same working day. Standard delivery takes 2 to 6 working days; Express (₹149) takes 1 to 2 days in metro cities." },
      { heading: "Tracking", body: "You'll get WhatsApp and SMS updates when your order ships, goes out for delivery and is delivered." },
    ],
  },
  returns: {
    title: "Returns and exchanges",
    intro: "Exchange or return within 7 days of delivery. We'll pick it up from you.",
    sections: [
      { heading: "How to request", body: "Go to My account, open the order, and choose Return or Exchange. Pick a reason, add photos if something is wrong, and choose a pickup slot." },
      { heading: "Refunds", body: "Refunds go to your original payment method or to GEB store credit, within 5 to 7 working days of the pickup passing quality check. COD orders are refunded to store credit or a bank account." },
      { heading: "What can't be returned", body: "Items bought at 30% off or more, or as part of a Buy 2 Get 1 offer, can be exchanged for another size but not refunded. Innerwear and accessories are final sale." },
    ],
  },
  privacy: {
    title: "Privacy policy",
    intro: "We collect only what we need to deliver your order and improve the store, and we never sell your data.",
    sections: [
      { heading: "What we collect", body: "Your name, phone number, email, delivery addresses and order history. Payments are handled by our payment gateway; card details never reach our servers." },
      { heading: "Your rights", body: "Under India's Digital Personal Data Protection Act you can see, correct, download or delete your data at any time from My account, or by writing to privacy@geb.in." },
      { heading: "Grievance officer", body: "Write to grievance@geb.in. We acknowledge within 48 hours and resolve within 30 days." },
    ],
  },
  terms: {
    title: "Terms of use",
    intro: "By using geb.in you agree to these terms.",
    sections: [
      { heading: "Pricing", body: "All prices are in Indian rupees and include GST. MRP is shown on every product, as required by the Legal Metrology rules." },
      { heading: "Orders", body: "We may cancel an order if a product is out of stock or a price was listed in error. You'll get a full refund if we do." },
    ],
  },
  contact: {
    title: "Contact us",
    intro: "Real humans, Monday to Saturday, 10am to 7pm IST.",
    sections: [
      { heading: "WhatsApp", body: "The fastest way to reach us. Tap the green button at the bottom of any page." },
      { heading: "Email", body: "hello@geb.in for orders, bulk@geb.in for corporate and bulk orders." },
      { heading: "Registered office", body: "GEB Apparel Pvt. Ltd., Plot 14, KIADB Industrial Area, Bengaluru 560099, Karnataka." },
    ],
  },
}
