import { selectedAccounts, aggregate, money, signed, flatMetrics } from "../calc.js";
import { topbar, bellButton, segmented, empty } from "../components/ui.js";
import { I, logo } from "../components/icons.js";
import { accountFilterLabel, openAccountPicker } from "../components/accountPicker.js";
import { applyLive } from "../components/live.js";
import { onTick, getQuote } from "../quotes.js";
import { openOrderTicket } from "../components/trade.js";
import { state } from "../state.js";
import { equityDayChange, latestEquity } from "../data/equityHistory.js";
import { fmtPct, fmtPrice, fmtQty, fmtNum, signClass, isPrivate, MASK } from "../util/format.js";
import { esc, setSign } from "../util/dom.js";
import { navigate } from "../router.js";

function metricCell(label, value, cls = "") {
  return `<div class="port-metric"><span class="port-metric-label">${label}</span><span class="port-metric-value ${cls}">${value}</span></div>`;
}

function totalBalance(agg) {
  return isPrivate() ? MASK : `${fmtNum(agg.netLiq)} USD`;
}

function positionsTab(agg) {
  const m = flatMetrics(agg);
  const marginCls = "flat";
  const posCount = 0;
  const bal = totalBalance(agg);
  const balApprox = isPrivate() ? MASK : `≈ ${fmtNum(m.equity)} USD`;
  const pnlTxt = isPrivate() ? MASK : fmtNum(m.dayPnl);
  const freeTxt = isPrivate() ? MASK : fmtNum(m.freeMargin);
  const marginTxt = `${m.marginLevel.toFixed(2)}%`;
  return `
    ${empty("orders", "No activity", "In the last 90 days no orders were found.")}
    <h3 class="cfd-section-title">Account</h3>
    <div class="cfd-account card">
      <div class="cfd-account-top">
        <span class="cfd-account-name">Live Raw ECN</span>
      </div>
      <div class="cfd-balance">
        <span class="cfd-flag" aria-hidden="true"><img src="/assets/flag-us.png" alt="" width="34" height="34" /></span>
        <div>
          <strong>${bal}</strong>
          <small>${balApprox}</small>
        </div>
      </div>
      <div class="cfd-stats">
        <div>
          <span class="cfd-stat-label">PnL (USD)</span>
          <b class="${signClass(m.dayPnl)}">${pnlTxt}</b>
        </div>
        <div>
          <span class="cfd-stat-label">Free Margin (USD)</span>
          <b>${freeTxt}</b>
        </div>
        <div>
          <span class="cfd-stat-label">Margin Level</span>
          <b class="${marginCls}">${marginTxt}</b>
        </div>
      </div>
    </div>

    <button class="cfd-position-bar" data-sym="XAUUSD">
      <span>Current Position: ${posCount}</span>
      <span>Trade Now ›</span>
    </button>

    <div class="cfd-actions">
      <button type="button" data-href="/transfer">Transfer</button>
      <button type="button" data-href="/transfer/withdraw">Withdraw</button>
      <button type="button" data-href="/transfer/deposit">Deposit</button>
    </div>`;
}

function balancesTab(agg) {
  const m = flatMetrics(agg);
  const rows = [
    ["Equity", money(m.equity), "", "Net liquidation"],
    ["Kontostand", money(m.cash), "", "Cash · no open positions"],
    ["Freie Margin", money(m.freeMargin), "", "Equity − used margin"],
    ["Margin Level", `${m.marginLevel.toFixed(2)}%`, "flat", "No margin in use"],
    ["Market Value", money(m.mktVal), "", "Open positions"],
    ["Unrealized P&L", signed(m.unreal), signClass(m.unreal), "Floating P&L"],
    ["Day P&L", signed(m.dayPnl), signClass(m.dayPnl), "Today"],
    ["Maintenance Margin", money(m.maintMargin), "", "Required to hold"],
    ["Initial Margin", money(m.initMargin), "", "Required to open"],
    ["Buying Power", money(m.buyingPower), "", "≈ 1:100 leverage"],
    ["Available Funds", money(m.availableFunds), "", "Free to trade"],
  ];
  const perAcc = agg.summaries
    .map((a) => {
      const eq = a.account.equityKey ? latestEquity(a.account.equityKey) : a.netLiq;
      const day = a.account.equityKey ? equityDayChange(a.account.equityKey) : a.dayPnl;
      return `<div class="row row--plain">
        <span class="row-icon ${a.account.kind === "client" ? "ico-client" : "ico-private"}">${a.account.kind === "client" ? I.users() : I.user()}</span>
        <span class="row-main"><span class="row-title">${esc(a.account.alias)}</span><span class="row-sub">${esc(a.account.holder)} · ${a.account.id}</span></span>
        <span class="row-val"><span>${money(eq)}</span><span class="row-valsub ${signClass(day)}">${signed(day)}</span></span>
      </div>`;
    })
    .join("");
  return `<div class="kv-list card">${rows.map(([l, v, c, sub]) => `<div class="kv kv--rich"><span>${l}<small>${sub}</small></span><strong class="${c}">${v}</strong></div>`).join("")}</div>
    <div class="group-head"><span>By account (CSV)</span></div>
    <div class="list card">${perAcc}</div>`;
}

function ordersTab(agg) {
  const ids = new Set(agg.accounts.map((a) => a.id));
  const orders = state.orders.filter((o) => ids.has(o.accountId) && o.sym === "XAUUSD");
  const open = orders.filter((o) => o.status === "Submitted" || o.status === "PreSubmitted");
  const hist = orders.filter((o) => o.status === "Filled" || o.status === "Cancelled");
  const trades = state.trades.filter((t) => ids.has(t.accountId) && t.sym === "XAUUSD");
  const row = (o) => {
    const q = getQuote(o.sym);
    const detail =
      o.status === "Filled"
        ? `Filled @ ${fmtPrice(o.fillPrice, "USD")}`
        : o.type === "LMT"
          ? `LMT ${fmtPrice(o.limit, "USD")}`
          : o.type === "STP"
            ? `STP ${fmtPrice(o.stop, "USD")}`
            : o.type;
    return `<button class="row" data-href="/orders">
      <span class="row-icon">${logo("XAUUSD", 32)}</span>
      <span class="row-main"><span class="row-title">${o.side} ${fmtQty(o.qty)} XAUUSD</span><span class="row-sub">${esc(detail)} · ${o.accountId}</span></span>
      <span class="row-val"><span class="tag">${esc(o.status)}</span><span class="row-valsub">${q ? fmtPrice(q.price, q.ccy) : ""}</span></span>
    </button>`;
  };
  if (!orders.length && !trades.length) {
    return empty("orders", "No orders", "In the last 90 days no orders were found.");
  }
  return `
    ${open.length ? `<div class="group-head"><span>Working</span><span>${open.length}</span></div><div class="list card">${open.map(row).join("")}</div>` : ""}
    ${hist.length ? `<div class="group-head"><span>History</span><span>${hist.length}</span></div><div class="list card">${hist.map(row).join("")}</div>` : ""}
    ${trades.length ? `<div class="group-head"><span>Trades</span><span>${trades.length}</span></div><div class="list card">${trades
      .map(
        (t) => `<div class="row row--plain">
      <span class="row-icon">${logo("XAUUSD", 32)}</span>
      <span class="row-main"><span class="row-title">${t.side} ${fmtQty(t.qty)} XAUUSD</span><span class="row-sub">${fmtPrice(t.price, t.ccy)} · ${t.accountId}</span></span>
      <span class="row-val"><span>${money(t.qty * t.price, 0)}</span><span class="row-valsub">Comm ${fmtPrice(t.commission, "USD")}</span></span>
    </div>`
      )
      .join("")}</div>` : ""}`;
}

export default {
  nav: "portfolio",
  render(params) {
    const tab = params.tab || "positions";
    const accs = selectedAccounts();
    const agg = aggregate(accs);
    const body = tab === "balances" ? balancesTab(agg) : tab === "orders" ? ordersTab(agg) : positionsTab(agg);
    const m = flatMetrics(agg);
    return `${topbar({
      left: `<button class="acct-pill acct-pill--bar" data-action="pick-account">${I.layers()}<span>${esc(accountFilterLabel())}</span>${I.chevD()}</button>`,
      center: `<div class="topbar-title"><h1>Portfolio</h1></div>`,
      right: `<button class="icon-btn" data-href="/search" aria-label="Search">${I.search()}</button>${bellButton()}`,
      cls: "topbar--acct",
    })}
    <div class="port-hero">
      <p class="port-value" data-h="netliq">${totalBalance(agg)}</p>
      <p class="port-day ${signClass(m.dayPnl)}" data-h="day">${signed(m.dayPnl)} (${fmtPct(m.dayPct)})</p>
    </div>
    <div class="port-metrics">
      ${metricCell("Equity", money(m.equity))}
      ${metricCell("Kontostand", money(m.cash))}
      ${metricCell("Freie Margin", isPrivate() ? MASK : fmtNum(m.freeMargin))}
      ${metricCell("Margin Level", `${m.marginLevel.toFixed(2)}%`, "flat")}
      ${metricCell("Mkt Val", money(m.mktVal))}
      ${metricCell("Unrealized P&L", signed(m.unreal), signClass(m.unreal))}
      ${metricCell("Maint Margin", money(m.maintMargin))}
      ${metricCell("Buying Power", money(m.buyingPower))}
    </div>
    ${segmented(
      "tab",
      [
        { id: "positions", label: "Positions" },
        { id: "balances", label: "Balances" },
        { id: "orders", label: "Orders" },
      ],
      tab,
      "seg--tabs"
    )}
    <div class="tab-body">${body}</div>`;
  },
  mount(el, params) {
    const onClick = (e) => {
      const seg = e.target.closest("[data-seg='tab'] button");
      if (seg) {
        const v = seg.dataset.value;
        navigate(v === "positions" ? "/portfolio" : "/portfolio/" + v, { replace: true });
        return;
      }
      const pos = e.target.closest("[data-sym]");
      if (pos) {
        openOrderTicket({ sym: pos.dataset.sym, side: "BUY" });
        return;
      }
      const a = e.target.closest("[data-action]");
      if (a?.dataset.action === "pick-account") openAccountPicker();
    };
    el.addEventListener("click", onClick);
    const unTick = onTick(() => {
      applyLive(el);
      const agg = aggregate(selectedAccounts());
      const m = flatMetrics(agg);
      const n = el.querySelector("[data-h=netliq]");
      if (n) n.textContent = totalBalance(agg);
      const d = el.querySelector("[data-h=day]");
      if (d) {
        d.textContent = `${signed(m.dayPnl)} (${fmtPct(m.dayPct)})`;
        setSign(d, m.dayPnl);
      }
    });
    void params;
    return () => {
      el.removeEventListener("click", onClick);
      unTick();
    };
  },
};

export function openPositionActions(sym) {
  openOrderTicket({ sym, side: "BUY" });
}
