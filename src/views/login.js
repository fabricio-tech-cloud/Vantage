import { login } from "../state.js";
import { ADMIN_USER, CLIENT_USERS, USERS, userByUsername } from "../data/accounts.js";
import { I } from "../components/icons.js";
import { toast, actionSheet } from "../components/sheet.js";
import { toggle } from "../components/ui.js";
import { navigate, refresh } from "../router.js";
import { esc, haptic } from "../util/dom.js";

let selectedId = ADMIN_USER.id;
let username = ADMIN_USER.username;
let showPass = false;
let paperTrading = false;

function selectedUser() {
  return USERS.find((u) => u.id === selectedId) || ADMIN_USER;
}

export default {
  nav: null,
  cls: "screen--login",
  render() {
    return `<section class="login">
      <header class="login-bar">
        <button type="button" class="icon-btn" data-action="back" aria-label="Back">${I.back()}</button>
        <button type="button" class="icon-btn" data-action="more" aria-label="More">${I.moreVert()}</button>
      </header>

      <img class="login-logo" src="/assets/interactive-brokers.svg" alt="Interactive Brokers" width="220" height="38" />

      <div class="login-form">
        <div class="login-field">
          <span class="login-field-icon" aria-hidden="true">${I.user()}</span>
          <input class="login-input" name="user" type="text" value="${esc(username)}" placeholder="username" autocomplete="username" spellcheck="false" />
          <button type="button" class="login-field-action ${username ? "" : "is-hidden"}" data-action="clear-user" aria-label="Clear">${I.close()}</button>
        </div>
        <div class="login-field">
          <span class="login-field-icon" aria-hidden="true">${I.lock()}</span>
          <input class="login-input" name="pass" type="${showPass ? "text" : "password"}" value="••••••••" placeholder="Password" autocomplete="current-password" />
          <button type="button" class="login-field-action" data-action="toggle-pass" aria-label="${showPass ? "Hide password" : "Show password"}">${showPass ? I.eye() : I.eyeOff()}</button>
        </div>
        <button type="button" class="login-help" data-action="help">Login Help</button>
        <button type="button" class="btn btn-login btn-block" data-action="login">Log In</button>
      </div>

      <div class="login-menu">
        <button type="button" class="login-row" data-action="ibkey">
          <span class="login-row-icon">${I.shieldPlain()}</span>
          <span class="login-row-title">IB Key Authentication</span>
          <span class="login-row-chev">${I.chevR()}</span>
        </button>
        <button type="button" class="login-row" data-action="banking">
          <span class="login-row-icon">${I.bank()}</span>
          <span class="login-row-title">Banking</span>
          <span class="login-row-chev">${I.chevR()}</span>
        </button>
        <div class="login-row login-row--toggle">
          <span class="login-row-icon">${I.paper()}</span>
          <span class="login-row-title">Paper Trading</span>
          ${toggle("paper", paperTrading, 'data-setting="paper"')}
        </div>
      </div>

      <div class="login-footer">
        <p class="login-support">Need help? <button type="button" class="login-link" data-action="contact">Contact Us</button></p>
        <p class="login-version">Version 0.1.0</p>
      </div>
      <button type="button" class="login-secure" data-action="secure" aria-label="Security">${I.shieldPlain()}</button>
    </section>`;
  },
  mount(el) {
    const userInput = el.querySelector('[name="user"]');
    const passInput = el.querySelector('[name="pass"]');

    const go = () => {
      haptic(12);
      const typed = userInput?.value?.trim();
      const byName = typed ? userByUsername(typed) : null;
      const id = byName?.id || selectedId;
      login(id);
      const u = byName || selectedUser();
      toast(`Signed in as ${u.name}`, { type: "success" });
      navigate("/home", { replace: true });
    };

    const openAccounts = () => {
      actionSheet({
        title: "Sign in as",
        actions: [
          {
            label: `${ADMIN_USER.name} (Admin)`,
            sub: `@${ADMIN_USER.username}`,
            icon: "user",
            onClick: () => {
              selectedId = ADMIN_USER.id;
              username = ADMIN_USER.username;
              refresh("login-pick");
            },
          },
          ...CLIENT_USERS.map((c) => ({
            label: c.name,
            sub: `@${c.username}`,
            icon: "user",
            onClick: () => {
              selectedId = c.id;
              username = c.username;
              refresh("login-pick");
            },
          })),
        ],
      });
    };

    const onClick = (e) => {
      const a = e.target.closest("[data-action]");
      if (!a) return;
      switch (a.dataset.action) {
        case "login":
          go();
          break;
        case "back":
          toast("You're already on the sign-in screen");
          break;
        case "more":
          openAccounts();
          break;
        case "clear-user":
          username = "";
          if (userInput) userInput.value = "";
          refresh("login-clear");
          break;
        case "toggle-pass":
          showPass = !showPass;
          refresh("login-pass");
          break;
        case "help":
          toast("Demo login — use any listed username or pick an account via ⋯");
          break;
        case "ibkey":
          toast("IB Key is not available in this demo");
          break;
        case "banking":
          toast("Banking opens after you sign in");
          break;
        case "contact":
          toast("Demo support · not affiliated with Interactive Brokers");
          break;
        case "secure":
          toast("Connection is simulated locally");
          break;
      }
    };

    const onInput = (e) => {
      if (e.target.name !== "user") return;
      username = e.target.value;
      const clear = el.querySelector('[data-action="clear-user"]');
      clear?.classList.toggle("is-hidden", !username);
    };

    const onChange = (e) => {
      if (e.target.dataset.setting === "paper") {
        paperTrading = e.target.checked;
        toast(paperTrading ? "Paper Trading on" : "Paper Trading off", { type: "info" });
      }
    };

    el.addEventListener("click", onClick);
    el.addEventListener("input", onInput);
    el.addEventListener("change", onChange);
    passInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") go();
    });
    userInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") passInput?.focus();
    });

    return () => {
      el.removeEventListener("click", onClick);
      el.removeEventListener("input", onInput);
      el.removeEventListener("change", onChange);
    };
  },
};
