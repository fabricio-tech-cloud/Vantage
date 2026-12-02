import { I } from "./icons.js";
import { includedAccounts, selectedAccounts, aggregate, money, signed, flatMetrics } from "../calc.js";
import { profileUser, logout, state, subscribe } from "../state.js";
import { openAccountPicker, accountFilterLabel } from "./accountPicker.js";
import { esc } from "../util/dom.js";
import { navigate } from "../router.js";
import { closeAllSheets } from "./sheet.js";
import { signClass } from "../util/format.js";

function accountLabel() {
  const inc = includedAccounts();
  if (state.accountFilter === "ALL") return "All Accounts";
  const a = inc.find((x) => x.id === state.accountFilter);
  if (!a) return accountFilterLabel();
  const alias = a.alias && a.alias !== a.id ? a.alias : "";
  return alias ? `${a.id} · ${alias}` : a.id;
}

function menuItems() {
  return [
    { icon: "settings", label: "Settings", sub: "Manage Your Account & App", href: "/settings" },
    { icon: "dollar", label: "Transactions", sub: "Orders, Trades & Transfers", href: "/transactions" },
    { icon: "bellPlus", label: "Alerts", sub: "Price Alerts & More", href: "/alerts" },
    { icon: "mail", label: "Message Center", sub: "Send & Receive Secure Messages", href: "/notifications" },
    { icon: "key", label: "Two-Factor Authentication", sub: "Generate a Code Using IB Key", href: "/settings/security" },
    { icon: "swap", label: "Transfer Positions", sub: "ACATS, ATON, FOP & More", href: "/transfer/positions" },
    { icon: "doc", label: "Statements & Tax", sub: "View & Download Reports", href: "/statements" },
    { icon: "help", label: "Help & Support", sub: "Guides, FAQs & Contact", href: "/settings/help" },
  ];
}

function showDeliveryIntent(accs) {
  return accs.some((a) => a.type === "Margin" || a.kind === "private");
}

let open = false;
let unsub = null;

export function isMenuOpen() {
  return open;
}

export function closeMenu() {
  const el = document.getElementById("drawer");
  if (!el) return;
  el.classList.remove("open");
  el.setAttribute("aria-hidden", "true");
  open = false;
  unsub?.();
  unsub = null;
}

function renderDrawer(el) {
  const USER = profileUser();
  const items = menuItems();
  const selected = selectedAccounts();
  const agg = aggregate(selected);
  const m = flatMetrics(agg);
  const delivery = showDeliveryIntent(selected);
  const dayCls = signClass(m.dayPnl);

  el.innerHTML = `<aside class="drawer-panel" role="dialog" aria-label="Menu">
    <div class="drawer-top">
      <button type="button" class="drawer-acct" data-action="pick-account">
        <span class="drawer-acct-label">Account</span>
        <span class="drawer-acct-value">${esc(accountLabel())}${I.chevD()}</span>
      </button>

      <div class="drawer-metrics">
        <div><span>Net Liq. Value</span><strong>${money(m.equity)}</strong></div>
        <div><span>Buying Power</span><strong>${money(m.buyingPower)}</strong></div>
        <div><span>Total Cash</span><strong>${money(m.cash)}</strong></div>
        <div><span>Daily P&amp;L</span><strong class="${dayCls}">${signed(m.dayPnl)}</strong></div>
      </div>

      <button type="button" class="btn btn-primary btn-block drawer-deposit" disabled aria-disabled="true">Deposit Funds</button>

      <div class="drawer-quick${delivery ? "" : " drawer-quick--3"}">
        <button type="button" data-href="/transfer/withdraw">${I.arrowUp()}<span>Withdraw</span></button>
        <button type="button" data-href="/transfer/convert">${I.convert()}<span>Convert</span></button>
        <button type="button" data-href="/portfolio">${I.close()}<span>Close Positions</span></button>
        ${
          delivery
            ? `<button type="button" data-href="/transfer/positions">${I.flag()}<span>Delivery Intent</span></button>`
            : ""
        }
      </div>
    </div>

    <nav class="drawer-list">
      ${items
        .map(
          (it) => `<button type="button" class="drawer-item" data-href="${it.href}">
          <span class="drawer-item-ico">${I[it.icon]()}</span>
          <span class="drawer-item-text">
            <strong>${esc(it.label)}</strong>
            <small>${esc(it.sub)}</small>
          </span>
          ${I.chevR()}
        </button>`
        )
        .join("")}
    </nav>

    <button type="button" class="drawer-logout" data-action="logout">${I.logout()}<span>Logout</span><small>Abmelden</small></button>
    <p class="drawer-user muted small">Signed in as ${esc(USER.name)}</p>
  </aside>`;
}

export function openMenu() {
  closeAllSheets();
  let el = document.getElementById("drawer");
  if (!el) {
    el = document.createElement("div");
    el.id = "drawer";
    el.className = "drawer";
    document.getElementById("overlays").appendChild(el);
    el.addEventListener("click", (e) => {
      if (e.target === el) {
        closeMenu();
        return;
      }
      if (e.target.closest("[data-action='pick-account']")) {
        openAccountPicker();
        return;
      }
      if (e.target.closest("[data-action='logout']")) {
        closeMenu();
        logout();
        navigate("/login", { replace: true });
        return;
      }
      const link = e.target.closest("[data-href]");
      if (link) {
        closeMenu();
        navigate(link.dataset.href);
      }
    });
  }
  renderDrawer(el);
  el.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => el.classList.add("open"));
  open = true;
  unsub?.();
  unsub = subscribe((reason) => {
    if (!open) return;
    if (reason === "filter" || reason === "accounts" || reason === "tx") {
      const d = document.getElementById("drawer");
      if (d) renderDrawer(d);
    }
  });
}

export function toggleMenu() {
  if (open) closeMenu();
  else openMenu();
}
