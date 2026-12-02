import { route, start, navigate, back, refresh, currentPath } from "./src/router.js";
import { state, subscribe, isLoggedIn } from "./src/state.js";
import { startTicker } from "./src/quotes.js";
import { startEngine, ensureSeeded } from "./src/engine.js";
import { closeAllSheets, openSheet } from "./src/components/sheet.js";
import { toggleMenu, closeMenu, isMenuOpen } from "./src/components/menu.js";
import { haptic } from "./src/util/dom.js";

import home from "./src/views/home.js";
import watchlist from "./src/views/watchlist.js";
import quote from "./src/views/quote.js";
import search from "./src/views/search.js";
import portfolio from "./src/views/portfolio.js";
import options from "./src/views/options.js";
import orders from "./src/views/orders.js";
import account from "./src/views/account.js";
import manage from "./src/views/manage.js";
import login from "./src/views/login.js";
import activity, { ClientActivityDetail } from "./src/views/activity.js";
import { TransferHub, TransferForm } from "./src/views/transfer.js";
import {
  SettingsHub,
  AccountSettings,
  TradingSettings,
  DisplaySettings,
  LocalizationSettings,
  AdvancedSettings,
  Profile,
  Security,
  NotifSettings,
  Permissions,
  MarketData,
  Help,
} from "./src/views/settings.js";
import { Analyst, Statements, Transactions, AccountDetail } from "./src/views/reports.js";
import { QuoteHome, Markets, News, Article, Calendar, Notifications, Alerts } from "./src/views/explore.js";

ensureSeeded();
startTicker(2200);
startEngine();

route("/login", login);
route("/home", home);
route("/watchlist", watchlist);
route("/quote", QuoteHome());
route("/quote/:sym", quote);
route("/search", search);
route("/portfolio", portfolio);
route("/portfolio/:tab", portfolio);
route("/options/:sym", options);
route("/orders", orders);
route("/orders/:tab", orders);
route("/account", account);
route("/account/manage", manage);
route("/account/activity", activity);
route("/account/activity/:id", ClientActivityDetail());
route("/account/detail/:id", AccountDetail());
route("/transfer", TransferHub());
route("/transfer/:kind", {
  nav: "account",
  render(p) {
    return TransferForm(p.kind).render();
  },
  mount(el, p) {
    return TransferForm(p.kind).mount?.(el);
  },
});
route("/settings", SettingsHub());
route("/settings/account", AccountSettings());
route("/settings/trading", TradingSettings());
route("/settings/display", DisplaySettings());
route("/settings/localization", LocalizationSettings());
route("/settings/advanced", AdvancedSettings());
route("/settings/profile", Profile());
route("/settings/security", Security());
route("/settings/notifications", NotifSettings());
route("/settings/permissions", Permissions());
route("/settings/marketdata", MarketData());
route("/settings/help", Help());
route("/analyst", Analyst());
route("/statements", Statements());
route("/statements/:mode", Statements());
route("/transactions", Transactions());
route("/transactions/sym/:sym", Transactions());
route("/markets", Markets());
route("/markets/:tab", Markets());
route("/news", News());
route("/news/sym/:sym", News());
route("/news/:id", Article());
route("/calendar", Calendar());
route("/notifications", Notifications());
route("/alerts", Alerts());
route("/alerts/new/:sym", Alerts());

const TABS = {
  portfolio: "/portfolio",
  home: "/home",
  trade: "/search",
  watchlist: "/watchlist",
  markets: "/markets",
};

const root = document.documentElement;

function isPwaMode() {
  return (
    window.navigator.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

// #region agent log
function agentLog(hypothesisId, location, message, data) {
  const payload = {
    sessionId: "d349f5",
    runId: "edge-fix-2.5",
    hypothesisId,
    location,
    message,
    data,
    timestamp: Date.now(),
  };
  const body = JSON.stringify(payload);
  fetch("/__agent_debug", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "d349f5" },
    body,
  }).catch(() => {});
  fetch("http://127.0.0.1:7522/ingest/bbd82b41-f9ca-404e-b1e9-1cd167f817b0", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "d349f5" },
    body,
  }).catch(() => {});
  // Public HTTPS sink (phone/PWA can reach this after push/sync)
  const remote = "https://webhook.site/c7bfd2f9-1ba6-47b1-9848-cba64d0e9b08";
  fetch(remote, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body,
    keepalive: true,
  }).catch(() => {});
  try {
    navigator.sendBeacon?.(remote, new Blob([body], { type: "text/plain" }));
  } catch (_) {}
  try {
    const key = "dbg_d349f5";
    const prev = JSON.parse(sessionStorage.getItem(key) || "[]");
    prev.push(payload);
    sessionStorage.setItem(key, JSON.stringify(prev.slice(-40)));
  } catch (_) {}
}

/** On-device HUD: remote phone cannot reach local ingest; screenshot = evidence. */
function renderLayoutHud(data) {
  let hud = document.getElementById("dbg-layout-hud");
  if (!hud) {
    hud = document.createElement("div");
    hud.id = "dbg-layout-hud";
    hud.setAttribute("aria-hidden", "true");
    hud.style.cssText =
      "position:fixed;left:0;right:0;top:0;z-index:99999;" +
      "padding:calc(env(safe-area-inset-top,0px) + 6px) 8px 8px;" +
      "background:rgba(0,0,0,.88);color:#0f0;" +
      "font:12px/1.35 ui-monospace,Menlo,monospace;white-space:pre;" +
      "pointer-events:none;border-bottom:2px solid #0f0";
    document.body.appendChild(hud);
  }
  const vv = data.vv;
  hud.textContent = [
    `v=2.5 r=${data.reason} pwa=${data.standalone || data.displayModeStandalone ? 1 : 0}`,
    `iH=${data.inner.h} vvH=${vv ? vv.h : "-"} scrH=${data.screen.h}`,
    `phH=${Math.round(data.phone.h)} phB=${Math.round(data.phone.b)} navB=${Math.round(data.nav.b)}`,
    `gapNavI=${Math.round(data.gapBelowNavVsInner)} gapPhI=${Math.round(data.gapBelowPhoneVsInner)}`,
    `gapNavVV=${data.gapBelowNavVsVV == null ? "-" : Math.round(data.gapBelowNavVsVV)}`,
    `short=${data.phoneShorterThanInner ? 1 : 0} navOff=${data.navNotAtPhoneBottom ? 1 : 0}`,
    `safeB=${data.safe.bottom||"?"} fbB=${data.safe.bottomFb||"?"} navPad=${data.nav.padBottom}`,
    `css=${data.phoneCSS.position} t=${data.phoneCSS.top} b=${data.phoneCSS.bottom} h=${data.phoneCSS.height}`,
  ].join("\n");
  if (data.phoneEl) data.phoneEl.style.outline = data.phoneShorterThanInner ? "3px solid #f00" : "3px solid #0f0";
  if (data.navEl) data.navEl.style.outline = data.navNotAtPhoneBottom ? "2px solid #ff0" : "2px solid #0ff";
}

function measureLayout(reason) {
  const phone = document.getElementById("phone");
  const app = document.getElementById("app");
  const nav = document.getElementById("nav");
  if (!phone || !app || !nav) {
    agentLog("H-C", "main.js:measureLayout", "missing shell nodes", { reason });
    return;
  }
  const pr = phone.getBoundingClientRect();
  const ar = app.getBoundingClientRect();
  const nr = nav.getBoundingClientRect();
  const vv = window.visualViewport;
  const pcs = getComputedStyle(phone);
  const acs = getComputedStyle(app);
  const ncs = getComputedStyle(nav);
  const rcs = getComputedStyle(root);
  const data = {
    reason,
    ua: navigator.userAgent,
    standalone: !!navigator.standalone,
    displayModeStandalone: window.matchMedia("(display-mode: standalone)").matches,
    inner: { w: window.innerWidth, h: window.innerHeight },
    client: { w: root.clientWidth, h: root.clientHeight },
    screen: { w: screen.width, h: screen.height, availH: screen.availHeight },
    vv: vv
      ? { w: vv.width, h: vv.height, offsetTop: vv.offsetTop, offsetLeft: vv.offsetLeft, scale: vv.scale }
      : null,
    phone: { t: pr.top, b: pr.bottom, h: pr.height, w: pr.width },
    app: { t: ar.top, b: ar.bottom, h: ar.height, padTop: acs.paddingTop },
    nav: { t: nr.top, b: nr.bottom, h: nr.height, padBottom: ncs.paddingBottom },
    phoneCSS: { position: pcs.position, top: pcs.top, bottom: pcs.bottom, height: pcs.height, width: pcs.width },
    safe: {
      top: rcs.getPropertyValue("--safe-top").trim(),
      bottom: rcs.getPropertyValue("--safe-bottom").trim(),
      topFb: rcs.getPropertyValue("--safe-top-fb").trim(),
      bottomFb: rcs.getPropertyValue("--safe-bottom-fb").trim(),
    },
    gapBelowNavVsInner: window.innerHeight - nr.bottom,
    gapBelowPhoneVsInner: window.innerHeight - pr.bottom,
    gapBelowNavVsVV: vv ? vv.height + (vv.offsetTop || 0) - nr.bottom : null,
    gapBelowPhoneVsScreen: screen.height - pr.bottom,
    phoneShorterThanInner: pr.height + 1 < window.innerHeight,
    navNotAtPhoneBottom: Math.abs(pr.bottom - nr.bottom) > 1,
    phoneEl: phone,
    navEl: nav,
  };
  renderLayoutHud(data);
  const { phoneEl, navEl, ...logData } = data;
  agentLog("H-A", "main.js:measureLayout", "shell vs viewport", logData);
  agentLog("H-B", "main.js:measureLayout", "safe-area probe", {
    reason,
    safe: data.safe,
    navPadBottom: data.nav.padBottom,
    appPadTop: data.app.padTop,
  });
  agentLog("H-C", "main.js:measureLayout", "nav/app flex placement", {
    reason,
    navNotAtPhoneBottom: data.navNotAtPhoneBottom,
    phoneH: data.phone.h,
    appH: data.app.h,
    navH: data.nav.h,
  });
  agentLog("H-D", "main.js:measureLayout", "viewport metrics mismatch", {
    reason,
    inner: data.inner,
    vv: data.vv,
    screen: data.screen,
    client: data.client,
    deltaInnerMinusVV: vv ? window.innerHeight - vv.height : null,
    deltaScreenMinusInner: screen.height - window.innerHeight,
  });
  agentLog("H-E", "main.js:measureLayout", "phone computed box", {
    reason,
    phoneCSS: data.phoneCSS,
    phoneRect: data.phone,
    gapBelowPhoneVsInner: data.gapBelowPhoneVsInner,
    phoneShorterThanInner: data.phoneShorterThanInner,
  });
}
// #endregion

/** If env(safe-area-inset-*) is 0 on a notched phone, force a usable fallback. */
function syncSafeAreaFallback() {
  const probe = document.createElement("div");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText =
    "position:fixed;left:0;bottom:0;visibility:hidden;pointer-events:none;" +
    "padding-top:env(safe-area-inset-top,0px);" +
    "padding-bottom:env(safe-area-inset-bottom,0px);";
  root.appendChild(probe);
  const cs = getComputedStyle(probe);
  const top = parseFloat(cs.paddingTop) || 0;
  const bottom = parseFloat(cs.paddingBottom) || 0;
  probe.remove();

  const short = Math.min(screen.width, screen.height);
  const long = Math.max(screen.width, screen.height);
  const likelyNotch = short >= 375 && long >= 780;
  const onPhone = /iPhone|iPad|iPod/i.test(navigator.userAgent || "") || isPwaMode();
  root.style.setProperty("--safe-top-fb", onPhone && top < 1 && likelyNotch ? "47px" : "0px");
  root.style.setProperty("--safe-bottom-fb", onPhone && bottom < 1 && likelyNotch ? "34px" : "0px");
  // #region agent log
  agentLog("H-B", "main.js:syncSafeAreaFallback", "env insets + fallback", {
    envTop: top,
    envBottom: bottom,
    likelyNotch,
    onPhone,
    topFb: root.style.getPropertyValue("--safe-top-fb"),
    bottomFb: root.style.getPropertyValue("--safe-bottom-fb"),
  });
  // #endregion
}

function syncViewportLayout() {
  root.classList.toggle("pwa", isPwaMode());
  syncSafeAreaFallback();
  // #region agent log
  requestAnimationFrame(() => measureLayout("syncViewportLayout"));
  // #endregion
}
syncViewportLayout();
window.addEventListener("resize", syncViewportLayout);
window.addEventListener("orientationchange", () => setTimeout(syncViewportLayout, 80));
// #region agent log
window.addEventListener("load", () => measureLayout("load"));
setTimeout(() => measureLayout("t+1500"), 1500);
// #endregion

function syncNav(view, path) {
  const nav = document.getElementById("nav");
  const app = document.getElementById("app");
  const hide = !view?.nav || path === "/login";
  nav.classList.toggle("is-hidden", hide);
  app.classList.toggle("no-nav", hide);
  const tab = view?.nav;
  nav.querySelectorAll("[data-tab]").forEach((b) => {
    const on =
      b.dataset.tab === tab ||
      (tab === "search" && b.dataset.tab === "trade") ||
      (tab === "quote" && b.dataset.tab === "markets");
    b.classList.toggle("is-active", on);
  });
}

function gate() {
  if (!state.settings.requireLogin) return true;
  if (isLoggedIn()) return true;
  if (currentPath() !== "/login") navigate("/login", { replace: true });
  return false;
}

document.getElementById("app").addEventListener("click", (e) => {
  const restrictInfo = e.target.closest("[data-action='restrict-info']");
  if (restrictInfo) {
    e.preventDefault();
    openSheet({
      title: "Account restriction",
      html: `<p class="disclaimer" style="margin:0;padding:0.2rem 1rem 0.8rem">Withdrawals, new bank connections, and some account features are temporarily unavailable for this user. Trading and portfolio viewing remain available. Contact support if you need help.</p>`,
    });
    return;
  }
  const menuBtn = e.target.closest("[data-action='menu']");
  if (menuBtn) {
    e.preventDefault();
    haptic();
    toggleMenu();
    return;
  }
  if (e.target.closest("input, select, textarea, .switch, [data-inc]")) return;
  const backBtn = e.target.closest("[data-nav='back']");
  if (backBtn) {
    e.preventDefault();
    closeMenu();
    closeAllSheets();
    back();
    return;
  }
  const link = e.target.closest("[data-href]");
  if (link) {
    e.preventDefault();
    closeMenu();
    closeAllSheets();
    haptic(6);
    navigate(link.dataset.href);
  }
});

document.getElementById("nav").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]");
  if (!b) return;
  e.preventDefault();
  closeMenu();
  closeAllSheets();
  haptic(8);
  navigate(TABS[b.dataset.tab] || "/home");
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (isMenuOpen()) closeMenu();
    else closeAllSheets();
  }
});

subscribe((reason) => {
  if (reason === "seed") return;
  refresh(reason);
});

if (state.settings.requireLogin && !isLoggedIn() && !String(location.hash).includes("/login")) {
  location.replace("#/login");
}

start((view, path, reason) => {
  if (path !== "/login" && !gate()) return;
  syncNav(view, path);
  if (reason === "route") {
    closeMenu();
    closeAllSheets();
  }
  document.body.dataset.route = path;
});
