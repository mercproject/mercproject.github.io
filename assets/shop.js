"use strict";
const API = "https://ncjpqruadnkcgaenjemb.supabase.co/rest/v1/";
const ANON = "sb_publishable_dB0JgO6O0hojC2V2i2GV5A_cPYqLJ7G";
const CASHTAG = "$RamonPascacio";
const $ = (id) => document.getElementById(id);
const money = (c) => "$" + (c / 100).toFixed(2);
function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, props || {});
  for (const k of kids) e.append(k);
  return e;
}
async function rpc(fn, args) {
  const r = await fetch(API + "rpc/" + fn, { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" }, body: JSON.stringify(args || {}), referrerPolicy: "no-referrer", cache: "no-store" });
  if (!r.ok) throw new Error("The shop server didn't answer (" + r.status + "). Try again.");
  return r.json();
}
function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch (_) { return null; } }

let products = [], stock = {}, cart = store("mk-cart") || {}, eduToken = null;

async function loadProducts() {
  const r = await fetch(API + "shop_products?select=sku,name,price_cents,edu&order=sort", { headers: { apikey: ANON, Authorization: "Bearer " + ANON }, cache: "no-store" });
  products = r.ok ? await r.json() : [];
  stock = await rpc("shop_stock").catch(() => ({}));
  const box = $("products"); box.replaceChildren();
  if (!products.length) { box.append(el("p", { textContent: "The shop couldn't load. Try again later." })); return; }
  for (const p of products) {
    const left = stock[p.sku] || 0, forSale = p.price_cents != null && left > 0;
    const n = el("b", { textContent: String(cart[p.sku] || 0) });
    const change = (d) => { const v = Math.max(0, Math.min(10, left, (cart[p.sku] || 0) + d)); if (v) cart[p.sku] = v; else delete cart[p.sku]; n.textContent = String(v); drawCart(); };
    box.append(el("div", { className: "app" },
      el("b", { textContent: p.name }),
      el("span", { textContent: p.price_cents == null ? "Price coming soon" : money(p.price_cents) + (left ? " · " + left + " left" : " · sold out") }),
      forSale ? el("div", { className: "qty" }, el("button", { textContent: "−", ariaLabel: "One fewer", onclick: () => change(-1) }), n, el("button", { textContent: "+", ariaLabel: "One more", onclick: () => change(1) })) : ""));
  }
  for (const k of Object.keys(cart)) if (!products.some((p) => p.sku === k && p.price_cents != null)) delete cart[k];
  drawCart();
}
function drawCart() {
  store("mk-cart", cart);
  const box = $("cart"); box.replaceChildren(); let total = 0;
  for (const p of products) {
    const q = cart[p.sku]; if (!q) continue;
    total += q * p.price_cents;
    box.append(el("div", { className: "line" }, el("span", { textContent: q + " × " + p.name }), el("span", { textContent: money(q * p.price_cents) })));
  }
  if (total) box.append(el("div", { className: "line total" }, el("span", { textContent: "Total" }), el("span", { textContent: money(total) })));
  else box.append(el("p", { textContent: "Your cart is empty." }));
  const needEdu = products.some((p) => p.edu && cart[p.sku]);
  $("edu").hidden = !needEdu;
  $("checkout").disabled = !total || (needEdu && !eduToken);
}

$("checkout").onclick = async () => {
  $("err").textContent = ""; $("checkout").disabled = true;
  try {
    const o = await rpc("shop_create_order", { p_items: cart, p_edu_token: eduToken });
    if (!o.ok) throw new Error(o.error);
    cart = {}; drawCart();
    const mine = store("mk-orders") || []; mine.unshift({ id: o.id, token: o.token, code: o.code }); store("mk-orders", mine.slice(0, 20));
    location.hash = "o=" + o.id + "." + o.token;
    showOrder(o.id, o.token);
  } catch (e) { $("err").textContent = e.message; drawCart(); }
};

let poll = 0;
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); if (btn) btn.textContent = "Copied"; return true; } catch (_) { return false; }
}
async function showOrder(id, token) {
  clearTimeout(poll);
  let s; try { s = await rpc("shop_order_status", { p_id: id, p_token: token }); } catch (e) { $("err").textContent = e.message; poll = setTimeout(() => showOrder(id, token), 15000); return; }
  const box = $("orderBody"); $("order").hidden = false; box.replaceChildren();
  if (!s.ok) { box.append(el("p", { textContent: "This order link isn't valid." })); return; }
  const amount = (s.total_cents / 100).toFixed(2);
  if (s.status === "pending") {
    const codeBtn = el("button", { className: "btn", textContent: "Copy code", onclick: (e) => copy(s.code, e.target) });
    box.append(
      el("p", { textContent: "Order code" }), el("div", { className: "code", textContent: s.code }),
      el("ol", { className: "steps" },
        el("li", { textContent: "Open Cash App and send exactly $" + amount + " to " + CASHTAG + "." }),
        el("li", { textContent: "Put " + s.code + " in the note (“For”). Without it the payment can't be matched to your order." }),
        el("li", { textContent: "Keep this page open, or come back with this page's link. Your keys show up here once the payment is confirmed by hand, usually within a day." })),
      el("div", { className: "btns" }, el("a", { className: "btn solid", href: "https://cash.app/" + CASHTAG + "/" + amount, target: "_blank", rel: "noopener noreferrer", textContent: "Pay $" + amount + " in Cash App" }), codeBtn),
      el("p", { className: "sub", textContent: "Save this link — it's the only way back to your keys" }),
      el("div", { className: "key" }, el("code", { textContent: location.href }), el("button", { className: "btn", textContent: "Copy link", onclick: (e) => copy(location.href, e.target) })));
    poll = setTimeout(() => showOrder(id, token), 15000);
  } else if (s.status === "paid") {
    const all = s.keys.map((k) => k.key).join("\n");
    const allBtn = el("button", { className: "btn solid", textContent: "Copy all keys", onclick: (e) => copy(all, e.target) });
    box.append(el("p", { textContent: "Paid. Thank you! Order " + s.code + "." }));
    for (const k of s.keys) box.append(el("div", { className: "key" }, el("span", {}, el("small", { textContent: k.edition }), el("br"), el("code", { textContent: k.key })), el("button", { className: "btn", textContent: "Copy", onclick: (e) => copy(k.key, e.target) })));
    box.append(el("div", { className: "btns" }, allBtn), el("p", { textContent: "In Mercury: Settings → Activation, then paste the key. Each key works on one PC." }));
    if (await copy(all)) allBtn.textContent = "Copied to your clipboard";
  } else {
    box.append(el("p", { textContent: "Order " + s.code + " was cancelled. If you already paid, message " + CASHTAG + " in Cash App with the code." }));
  }
}

loadProducts();
const m = /^#o=([0-9a-f-]{36})\.([0-9a-f]{64})$/.exec(location.hash);
if (m) showOrder(m[1], m[2]);
else { const last = (store("mk-orders") || [])[0]; if (last) { location.hash = "o=" + last.id + "." + last.token; showOrder(last.id, last.token); } }

const STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","AS","GU","MP","PR","VI"];
$("state").append(el("option", { value: "", textContent: "State" }), ...STATES.map((s) => el("option", { value: s, textContent: s })));
let look = 0;
$("district").oninput = () => {
  clearTimeout(look);
  look = setTimeout(async () => {
    const q = $("district").value.trim(); if (q.length < 2 || !$("state").value) return;
    const names = await rpc("shop_district_search", { p_q: q, p_state: $("state").value }).catch(() => []);
    $("districts").replaceChildren(...names.map((n) => el("option", { value: n })));
  }, 250);
};
$("send").onclick = async () => {
  $("eduMsg").textContent = "Sending…"; $("send").disabled = true;
  try {
    const r = await fetch(API.replace("/rest/v1/", "/functions/v1/shop-email"), { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email: $("email").value, district: $("district").value, state: $("state").value }), referrerPolicy: "no-referrer" });
    const j = await r.json().catch(() => ({ ok: false, error: "The shop server didn't answer. Try again." }));
    if (!j.ok) throw new Error(j.error);
    $("codeRow").hidden = false; $("eduMsg").textContent = "Code sent to " + $("email").value.trim() + ". Check your inbox (and spam).";
  } catch (e) { $("eduMsg").textContent = e.message; }
  $("send").disabled = false;
};
$("verify").onclick = async () => {
  try {
    const r = await rpc("shop_email_confirm", { p_email: $("email").value, p_code: $("ecode").value });
    if (!r.ok) throw new Error(r.error);
    eduToken = r.token; $("eduMsg").textContent = "Verified for " + r.district + ", " + r.state + ". You can check out now.";
    $("codeRow").hidden = true; drawCart();
  } catch (e) { $("eduMsg").textContent = e.message; }
};
