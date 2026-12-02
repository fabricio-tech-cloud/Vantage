import { state, update, getAccount, getAccounts } from "../state.js";
import { includedAccounts, accountSummary, money } from "../calc.js";
import { BANKS } from "../data/accounts.js";
import { profileUser } from "../state.js";
import { topbar, row, section, field, select, kv } from "../components/ui.js";
import { I } from "../components/icons.js";
import { openAccountPicker, accountFilterLabel } from "../components/accountPicker.js";
import { toast, confirmSheet, promptSheet } from "../components/sheet.js";
import { fxToUsd, convert } from "../quotes.js";
import { uid } from "../util/rng.js";
import { fmtMoneyAlways, fmtNum } from "../util/format.js";
import { esc } from "../util/dom.js";
import { navigate } from "../router.js";

const CCYS = ["USD", "EUR", "CHF", "GBP"];

const BANK_METHODS = [
  { id: "w1", type: "SEPA", name: "Sparkasse Nördl. Breisgau (...4773)", ccy: "USD" },
  { id: "w2", type: "SEPA", name: "Revolut Bank UAB (...5733)", ccy: "USD" },
];

function flagImg(ccy) {
  if (ccy === "USD") return `<img class="wd-flag" src="/assets/flag-us.png" alt="" width="18" height="18" />`;
  return `<span class="wd-flag wd-flag--text">${esc(ccy.slice(0, 2))}</span>`;
}

function fundsCopy(mode) {
  const deposit = mode === "deposit";
  return {
    title: deposit ? "Deposit Funds" : "Withdraw Funds",
    bar: deposit ? "Deposit" : "Withdrawal",
    avail: deposit ? "Available for Deposit" : "Available for Withdrawal",
    restrict: deposit
      ? "Deposits are currently restricted for this account"
      : "Withdrawals are currently restricted for this account",
    methods: deposit
      ? "Choose one of the deposit methods you've used before:"
      : "Choose one of the withdrawal methods you've used before:",
    amountLabel: deposit ? "Deposit amount" : "Withdrawal amount",
  };
}

function fundsPicker(mode, acc, revealed, ccy, amt) {
  const copy = fundsCopy(mode);
  const label = acc ? `${acc.alias} · ${acc.id}` : accountFilterLabel();
  const available = `0.00 ${esc(ccy)}`;
  return `${topbar({
    left: "close",
    title: copy.title,
    right: `<button class="icon-btn" type="button" aria-label="More">${I.moreVert()}</button>`,
  })}
  <div class="wd-bar">
    <div class="wd-bar-main">
      <span class="wd-bar-label">${copy.bar}</span>
      <span class="wd-bar-acct${revealed ? " is-revealed" : ""}">${esc(label)}</span>
      <button type="button" class="wd-reveal" data-action="toggle-acct" aria-label="${revealed ? "Hide account" : "Show account"}">${revealed ? I.eyeOff() : I.eye()}</button>
      <button type="button" class="wd-bar-link" data-action="pick-account">Select Account(s) ›</button>
    </div>
    <button type="button" class="wd-help" aria-label="Help">${I.helpFill()}</button>
  </div>
  <div class="wd-amount">
    <span class="wd-amount-label">Amount</span>
    <div class="wd-amount-main">
      <p class="wd-amount-avail">${copy.avail}: <strong>${available}</strong></p>
      <button type="button" class="wd-amount-btn" data-action="wd-amount">
        <span class="wd-amount-value" data-wd-amt>${amt ? fmtNum(amt) : "0.00"}</span>
        <span class="wd-amount-ccy">${esc(ccy)}</span>
        ${I.chevR()}
      </button>
    </div>
  </div>
  <div class="wd-ccy">
    <span class="wd-ccy-label">Currency</span>
    <div class="wd-ccy-options" role="listbox" aria-label="Currency">
      ${CCYS.map(
        (c) => `<button type="button" class="wd-ccy-opt${c === ccy ? " is-active" : ""}" data-ccy="${c}" role="option" aria-selected="${c === ccy}">${c}</button>`
      ).join("")}
    </div>
  </div>
  <p class="wd-restrict">${copy.restrict}</p>
  <div class="wd-panel">
    <p class="wd-panel-title">${copy.methods}</p>
    <div class="wd-grid">
      ${BANK_METHODS.map(
        (m) => `<button type="button" class="wd-method" data-method="${m.id}" disabled aria-disabled="true">
        <span class="wd-method-type"><img class="wd-sepa" src="/assets/sepa.png" alt="" width="72" height="22" /><span>Bank Wire</span></span>
        <span class="wd-method-info" aria-hidden="true">${I.info()}</span>
        <span class="wd-method-name">${esc(m.name)}</span>
        <span class="wd-method-holder">Fabricio Rubichi</span>
      </button>`
      ).join("")}
      <button type="button" class="wd-method wd-method--new" data-method="new" disabled aria-disabled="true">
        <span class="wd-method-plus">${I.plus()}</span>
        <span class="wd-method-new-label">Connect a Bank</span>
      </button>
    </div>
  </div>
  <div class="wd-footer">
    <button type="button" class="btn btn-primary btn-block wd-continue" data-action="wd-continue" disabled aria-disabled="true">Continue</button>
  </div>
`;
}

function defaultAcc() {
  const inc = includedAccounts();
  return (state.accountFilter !== "ALL" && inc.find((a) => a.id === state.accountFilter)) || inc.find((a) => a.kind === "private") || inc[0];
}

function accOpts() {
  return includedAccounts().map((a) => ({ id: a.id, label: `${a.alias} · ${a.id}` }));
}

function pushTx(accountId, type, desc, amount, ccy) {
  update((s) => {
    s.extraTransactions.unshift({
      id: "tx" + uid(),
      accountId,
      t: Date.now(),
      type,
      desc,
      amount,
      ccy,
      status: type === "Deposit" || type === "Withdrawal" ? "Pending" : "Settled",
    });
  }, "tx");
}

export function TransferHub() {
  return {
    nav: "account",
    render() {
      const off = { href: "", chevron: true };
      return `${topbar({ left: "back", title: "Transfer & Pay" })}
      ${section("Move funds", `<div class="list card list--disabled">
        ${row({ icon: I.arrowDown(), title: "Deposit funds", sub: "Wire, ACH, SEPA", ...off })}
        ${row({ icon: I.arrowUp(), title: "Withdraw funds", sub: "To a linked bank", ...off })}
        ${row({ icon: I.convert(), title: "Convert currency", sub: "IDEALPRO spot FX", ...off })}
      </div>`)}
      ${section("Other", `<div class="list card list--disabled">
        ${row({ icon: I.swap(), title: "Transfer positions", sub: "ACATS / FOP from another broker", ...off })}
        ${row({ icon: I.bill(), title: "Pay bills", sub: "Bill Pay & recurring", ...off })}
        ${row({ icon: I.bank(), title: "Linked banks", sub: `${BANKS.length} institutions`, ...off })}
      </div>`)}`;
    },
  };
}

export function TransferForm(kind) {
  let withdrawAcctRevealed = false;
  let withdrawCcy = "USD";
  let withdrawAmt = 0;
  return {
    nav: "account",
    render() {
      const acc = defaultAcc();
      const s = acc ? accountSummary(acc) : null;
      const title = { deposit: "Deposit funds", withdraw: "Withdraw funds", convert: "Convert currency", positions: "Transfer positions", bills: "Pay bills", banks: "Linked banks" }[kind];
      if (kind === "withdraw" || kind === "deposit") {
        return fundsPicker(kind, acc, withdrawAcctRevealed, withdrawCcy, withdrawAmt);
      }
      if (kind === "banks") {
        return `${topbar({ left: "back", title })}
        <div class="list card sec">${BANKS.map((b) => `<div class="row row--plain"><span class="row-icon">${I.bank()}</span><span class="row-main"><span class="row-title">${esc(b.name)}</span><span class="row-sub">${esc(b.iban)} · ${b.ccy} · ${esc(b.type)}</span></span></div>`).join("")}</div>
        <p class="disclaimer">Bank details are masked in this demo.</p>`;
      }
      if (kind === "positions") {
        return `${topbar({ left: "back", title })}
        <div class="card pad sec">
          ${field("Delivering broker", `<input class="input" value="Schwab / Fidelity / other" />`)}
          ${field("Account number", `<input class="input" placeholder="Account at delivering firm" />`)}
          ${field("Receiving IBKR account", select("account", accOpts(), acc?.id))}
          ${field("Transfer type", select("type", [{ id: "ACATS", label: "ACATS (US)" }, { id: "FOP", label: "Free of payment" }, { id: "ATON", label: "ATON (Canada)" }], "ACATS"))}
          <button class="btn btn-primary btn-block" data-submit>Request transfer</button>
        </div>
        <p class="disclaimer">Position transfers typically settle in 3–5 business days. This demo records the request only.</p>`;
      }
      if (kind === "bills") {
        return `${topbar({ left: "back", title })}
        <div class="card pad sec">
          ${field("Pay from", select("account", accOpts(), acc?.id))}
          ${field("Payee", `<input class="input" placeholder="e.g. Swisscom, UBS credit card" />`)}
          ${field("Amount", `<input class="input mono" inputmode="decimal" name="amt" placeholder="0.00" />`)}
          ${field("Currency", select("ccy", CCYS.map((c) => ({ id: c, label: c })), "CHF"))}
          ${field("Memo", `<input class="input" placeholder="Optional" />`)}
          <button class="btn btn-primary btn-block" data-submit>Schedule payment</button>
        </div>`;
      }
      if (kind === "convert") {
        return `${topbar({ left: "back", title })}
        <div class="card pad sec">
          ${field("Account", select("account", accOpts(), acc?.id))}
          <div class="grid2">
            ${field("From", select("from", CCYS.map((c) => ({ id: c, label: c })), "EUR"))}
            ${field("To", select("to", CCYS.map((c) => ({ id: c, label: c })), "USD"))}
          </div>
          ${field("Amount (from)", `<input class="input mono" inputmode="decimal" name="amt" value="5000" />`)}
          <div class="ticket-summary" data-fx></div>
          <button class="btn btn-primary btn-block" data-submit>Convert</button>
        </div>
        <p class="disclaimer">Spot FX via IDEALPRO. Spread is simulated.</p>`;
      }
      return `${topbar({ left: "back", title })}
      <div class="card pad sec">
        ${field("Account", select("account", accOpts(), acc?.id))}
        ${field("Bank", select("bank", BANKS.map((b) => ({ id: b.id, label: `${b.name} · ${b.ccy}` })), BANKS[0].id))}
        ${field("Amount", `<input class="input mono" inputmode="decimal" name="amt" placeholder="0.00" />`)}
        ${field("Currency", select("ccy", CCYS.map((c) => ({ id: c, label: c })), "USD"))}
        ${s ? `<div class="ticket-summary">${kv("Available cash", money(s.cashUsd))}${kv("Buying power", money(s.buyingPower))}</div>` : ""}
        <button class="btn btn-primary btn-block" data-submit>Request</button>
      </div>
      <p class="disclaimer">Demo only — ${esc(profileUser().name)}.</p>`;
    },
    mount(el) {
      const rerender = () => {
        el.innerHTML = this.render();
      };
      const refreshFx = () => {
        const box = el.querySelector("[data-fx]");
        if (!box) return;
        const from = el.querySelector('[name="from"]')?.value || "EUR";
        const to = el.querySelector('[name="to"]')?.value || "USD";
        const amt = parseFloat(el.querySelector('[name="amt"]')?.value) || 0;
        const rate = convert(1, from, to);
        const out = amt * rate * 0.9994;
        box.innerHTML = `${kv("Rate", `1 ${from} = ${fmtNum(rate, 5)} ${to}`)}${kv("You receive (est.)", fmtMoneyAlways(out, to))}${kv("Spread / comm.", fmtMoneyAlways(amt * rate * 0.0006, to))}`;
      };
      refreshFx();
      el.addEventListener("input", refreshFx);
      el.addEventListener("change", refreshFx);
      const onClick = async (e) => {
        if (kind === "withdraw" || kind === "deposit") {
          if (e.target.closest("[data-action='pick-account']")) {
            openAccountPicker();
            return;
          }
          if (e.target.closest("[data-action='toggle-acct']")) {
            withdrawAcctRevealed = !withdrawAcctRevealed;
            rerender();
            return;
          }
          const ccyBtn = e.target.closest("[data-ccy]");
          if (ccyBtn) {
            withdrawCcy = ccyBtn.dataset.ccy;
            rerender();
            return;
          }
          if (e.target.closest("[data-action='wd-amount']")) {
            const copy = fundsCopy(kind);
            const next = await promptSheet({
              title: "Amount",
              label: `${copy.amountLabel} (${withdrawCcy})`,
              value: withdrawAmt ? String(withdrawAmt) : "",
              placeholder: "0.00",
              confirmLabel: "Set",
              type: "number",
            });
            if (next == null) return;
            const n = parseFloat(String(next).replace(",", "."));
            if (!Number.isFinite(n) || n < 0) return toast("Enter a valid amount", { type: "error" });
            withdrawAmt = n;
            rerender();
            return;
          }
          if (e.target.closest("[data-action='wd-continue']")) {
            return;
          }
          if (e.target.closest("[data-method]")) {
            return;
          }
        }
        if (!e.target.closest("[data-submit]")) return;
        const accountId = el.querySelector('[name="account"]')?.value || defaultAcc()?.id;
        const amt = parseFloat(el.querySelector('[name="amt"]')?.value);
        if (kind === "positions") {
          toast("Transfer request submitted", { type: "success" });
          navigate("/transactions");
          return;
        }
        if (kind === "bills") {
          const payee = el.querySelector('input[placeholder^="e.g."]')?.value || "Payee";
          const ccy = el.querySelector('[name="ccy"]')?.value || "CHF";
          if (!amt) return toast("Enter an amount", { type: "error" });
          if (!(await confirmSheet({ title: "Pay bill", text: `Pay ${fmtMoneyAlways(amt, ccy)} to ${payee}?`, confirmLabel: "Pay" }))) return;
          const acc = getAccount(accountId);
          if (acc) acc.cash[ccy] = (acc.cash[ccy] || 0) - amt;
          pushTx(accountId, "Withdrawal", `Bill pay · ${payee}`, -amt, ccy);
          toast("Payment scheduled", { type: "success" });
          navigate("/transactions");
          return;
        }
        if (kind === "convert") {
          const from = el.querySelector('[name="from"]').value;
          const to = el.querySelector('[name="to"]').value;
          if (!amt || from === to) return toast("Enter a valid conversion", { type: "error" });
          const out = amt * convert(1, from, to) * 0.9994;
          const acc = getAccounts().find((a) => a.id === accountId);
          if (acc) {
            acc.cash[from] = (acc.cash[from] || 0) - amt;
            acc.cash[to] = (acc.cash[to] || 0) + out;
            update(() => {}, "accounts");
          }
          pushTx(accountId, "FX Conversion", `Convert ${fmtNum(amt, 2)} ${from} → ${fmtNum(out, 2)} ${to}`, 0, to);
          toast(`Converted ${fmtMoneyAlways(amt, from)}`, { type: "success" });
          navigate("/account/detail/" + accountId);
          return;
        }
        const ccy = el.querySelector('[name="ccy"]')?.value || "USD";
        if (!amt || amt <= 0) return toast("Enter an amount", { type: "error" });
        const isIn = kind === "deposit";
        if (!isIn && !(await confirmSheet({ title: "Withdraw funds", text: `Withdraw ${fmtMoneyAlways(amt, ccy)} to your linked bank?`, confirmLabel: "Withdraw" }))) return;
        const acc = getAccounts().find((a) => a.id === accountId);
        if (acc) {
          acc.cash[ccy] = (acc.cash[ccy] || 0) + (isIn ? amt : -amt);
          update(() => {}, "accounts");
        }
        const bankId = el.querySelector('[name="bank"]')?.value;
        const bankName =
          BANK_METHODS.find((b) => b.id === bankId)?.name ||
          BANKS.find((b) => b.id === bankId)?.name ||
          "Bank";
        pushTx(accountId, isIn ? "Deposit" : "Withdrawal", `${isIn ? "Deposit" : "Withdrawal"} · ${bankName}`, isIn ? amt : -amt, ccy);
        toast(isIn ? "Deposit requested" : "Withdrawal requested", { type: "success" });
        navigate("/transactions");
      };
      el.addEventListener("click", onClick);
      return () => el.removeEventListener("click", onClick);
    },
  };
}

void fxToUsd;
