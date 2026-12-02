// Seed users + accounts.
// Fabricio (admin) manages all client accounts and sees activity.
// Each named client can log in and only sees their own account.

export const ADMIN_USER = {
  id: "admin",
  name: "Fabricio Rubichi",
  initials: "FR",
  username: "frubichi",
  email: "fabriciofreiburg@icloud.com",
  phone: "01622594648",
  address: "Moltkestraße 19, 79098 Freiburg im Breisgau",
  role: "admin",
  lastLoginDevice: "iPhone · Freiburg, DE",
};

/** @deprecated use currentUser() from state — kept for legacy imports during transition */
export const USER = ADMIN_USER;

/** Client users who can sign in to their own account. */
export const CLIENT_USERS = [
  { id: "ryan", name: "Ryan Augier", initials: "RA", username: "raugier", email: "ryan.augier@example.com" },
  { id: "aaron", name: "Aaron Schäferbarthold", initials: "AS", username: "aschaferbarthold", email: "aaron.schaeferbarthold@example.com" },
  { id: "nico", name: "Nico Zagarov", initials: "NZ", username: "nzagarov", email: "nico.zagarov@example.com" },
  { id: "lam", name: "Lam Nguyen", initials: "LN", username: "lnguyen", email: "lam.nguyen@example.com" },
  { id: "angelina", name: "Angelina Vintrici", initials: "AV", username: "avintrici", email: "angelina.vintrici@example.com" },
  { id: "pia", name: "Pia Walser", initials: "PW", username: "pwalser", email: "pia.walser@example.com" },
  { id: "alexander", name: "Alexander Ganter", initials: "AG", username: "aganter", email: "alexander.ganter@example.com" },
  { id: "louis", name: "Louis Ganter", initials: "LG", username: "lganter", email: "louis.ganter@example.com" },
  { id: "eliza", name: "Eliza Rubichi", initials: "ER", username: "erubichi", email: "eliza.rubichi@example.com" },
  { id: "luciano", name: "Luciano Rubichi", initials: "LR", username: "lrubichi", email: "luciano.rubichi@example.com" },
  { id: "erika", name: "Erika Rubichi", initials: "EK", username: "ekrubichi", email: "erika.rubichi@example.com" },
  { id: "samuel", name: "Samuel Njoya", initials: "SN", username: "snjoya", email: "samuel.njoya@example.com" },
  { id: "carlo", name: "Carlo Hemar", initials: "CH", username: "chemar", email: "carlo.hemar@example.com" },
  { id: "jason", name: "Jason Bala", initials: "JB", username: "jbala", email: "jason.bala@example.com" },
].map((u) => ({
  ...u,
  phone: "+41 •• ••• •• ••",
  address: "Switzerland",
  role: "client",
  lastLoginDevice: "iPhone · Switzerland",
}));

export const USERS = [ADMIN_USER, ...CLIENT_USERS];

export function userById(id) {
  return USERS.find((u) => u.id === id) || ADMIN_USER;
}

export function userByUsername(username) {
  const key = String(username || "")
    .trim()
    .toLowerCase()
    .replace(/^@/, "");
  return USERS.find((u) => u.username.toLowerCase() === key);
}

/** All managed accounts trade XAUUSD only — sized to CSV equity in calc. */
const XAU_PORTFOLIO = {
  type: "Margin",
  cash: { USD: 12000 },
  positions: [{ sym: "XAUUSD", qty: 35, avg: 2420.0 }],
};

const OPENED = [
  "2017-03-14",
  "2024-09-16",
  "2024-09-16",
  "2024-09-16",
  "2024-10-14",
  "2024-10-28",
  "2024-10-28",
  "2024-10-28",
  "2025-01-20",
  "2025-01-20",
];

const EQUITY_KEYS_CLIENT = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];

/** First 9 clients map to Konto A–I from the equity CSV. */
export const POOL_CLIENTS = CLIENT_USERS.slice(0, 9);

/** Stable U + 8-digit account numbers (look random, fixed across reloads). */
const CLIENT_IDS = [
  "U39285716",
  "U51847290",
  "U67419382",
  "U82956401",
  "U14573829",
  "U26791045",
  "U70318456",
  "U95126738",
  "U43852917",
];

function clientAccount(user, index, equityKey) {
  const id = CLIENT_IDS[index] || "U" + String(10000000 + index).slice(-8);
  return {
    id,
    alias: id,
    holder: user.name,
    type: XAU_PORTFOLIO.type,
    kind: "client",
    relationship: "Advisor client",
    userId: user.id,
    equityKey,
    opened: OPENED[index + 1],
    cash: { ...XAU_PORTFOLIO.cash },
    positions: XAU_PORTFOLIO.positions.map((x) => ({ ...x })),
  };
}

export const ACCOUNTS = [
  {
    id: "U84729103",
    alias: "U84729103",
    holder: "Fabricio Rubichi",
    type: "Margin",
    kind: "private",
    userId: "admin",
    equityKey: "haupt",
    opened: OPENED[0],
    cash: { USD: 14000 },
    positions: [{ sym: "XAUUSD", qty: 42, avg: 2385.0 }],
  },
  ...POOL_CLIENTS.map((u, i) => clientAccount(u, i, EQUITY_KEYS_CLIENT[i])),
];

/** Map client userId → account id */
export const USER_ACCOUNT = Object.fromEntries(ACCOUNTS.filter((a) => a.userId && a.kind === "client").map((a) => [a.userId, a.id]));

CLIENT_USERS.forEach((u) => {
  u.accountId = USER_ACCOUNT[u.id];
});

export const BANKS = [
  { id: "b1", name: "UBS Switzerland AG", iban: "CH93 0024 •••• •••• 4812 A", ccy: "CHF", type: "SEPA / SIC" },
  { id: "b2", name: "Deutsche Bank", iban: "DE89 3704 •••• •••• 0532 13", ccy: "EUR", type: "SEPA" },
  { id: "b3", name: "Chase Bank", iban: "•••• •••• •••• 7731", ccy: "USD", type: "ACH / Wire" },
];

/** Extra clients that can still be linked from Manage accounts. */
export const AVAILABLE_CLIENTS = CLIENT_USERS.slice(9);
