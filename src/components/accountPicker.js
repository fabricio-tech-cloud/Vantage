import { openSheet } from "./sheet.js";
import { I } from "./icons.js";
import { state, update } from "../state.js";
import { userById } from "../data/accounts.js";
import { includedAccounts, accountSummary, aggregate, money, signed } from "../calc.js";
import { fmtPct, signClass } from "../util/format.js";
import { esc } from "../util/dom.js";

function initialsFor(a) {
  const u = a.userId ? userById(a.userId) : null;
  if (u?.initials) return u.initials;
  return String(a.holder || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function accountFilterLabel() {
  const inc = includedAccounts();
  if (state.accountFilter === "ALL") return `All accounts (${inc.length})`;
  const a = inc.find((x) => x.id === state.accountFilter);
  return a ? a.id : "All accounts";
}

export function openAccountPicker() {
  const inc = includedAccounts();
  const agg = aggregate(inc);
  const rows = inc
    .map((a) => {
      const s = accountSummary(a);
      const initials = initialsFor(a);
      return `<button class="row acc-row ${state.accountFilter === a.id ? "is-selected" : ""}" data-acc="${a.id}">
        <span class="row-icon ${a.kind === "client" ? "ico-client" : "ico-private"}">${a.kind === "client" ? I.users() : I.user()}</span>
        <span class="row-main">
          <span class="row-title">${esc(a.id)} <span class="acc-initials">${esc(initials)}</span></span>
          ${a.kind === "client" ? `<span class="row-sub"><span class="tag">Client</span></span>` : ""}
        </span>
        <span class="row-val">
          <span><span class="acc-bal-label">Balance</span> ${money(s.netLiq)}</span>
          <span class="row-valsub ${signClass(s.dayPnl)}"><span class="acc-margin">${esc(a.type)}</span> ${signed(s.dayPnl)} (${fmtPct(s.dayPct)})</span>
        </span>
        <span class="row-chev">${state.accountFilter === a.id ? I.check() : ""}</span>
      </button>`;
    })
    .join("");
  openSheet({
    title: "Select account",
    html: `<div class="list">
      <button class="row acc-row ${state.accountFilter === "ALL" ? "is-selected" : ""}" data-acc="ALL">
        <span class="row-icon ico-all">${I.layers()}</span>
        <span class="row-main"><span class="row-title">All accounts</span><span class="row-sub">${inc.length} accounts · combined view</span></span>
        <span class="row-val"><span>${money(agg.netLiq)}</span><span class="row-valsub ${signClass(agg.dayPnl)}">${signed(agg.dayPnl)} (${fmtPct(agg.dayPct)})</span></span>
        <span class="row-chev">${state.accountFilter === "ALL" ? I.check() : ""}</span>
      </button>
      ${rows}
    </div>
    <p class="acc-picker-restrict">This user account is currently restricted</p>
    <div class="acc-picker-actions">
      <button type="button" class="btn btn-ghost" disabled aria-disabled="true">${I.plus()} Add</button>
      <button type="button" class="btn btn-ghost" disabled aria-disabled="true">${I.plus()} Create</button>
      <button type="button" class="btn btn-ghost" disabled aria-disabled="true">${I.settings()} Manage</button>
    </div>`,
    onMount(body, close) {
      body.addEventListener("click", (e) => {
        const r = e.target.closest("[data-acc]");
        if (r) {
          update((s) => (s.accountFilter = r.dataset.acc), "filter");
          close();
        }
      });
    },
  });
}
