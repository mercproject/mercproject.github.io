"use strict";
const API = "https://ncjpqruadnkcgaenjemb.supabase.co/rest/v1/rpc/";
const ANON = "sb_publishable_dB0JgO6O0hojC2V2i2GV5A_cPYqLJ7G";
const $ = (id) => document.getElementById(id);
const money = (c) => "$" + (c / 100).toFixed(2);
function el(tag, props, ...kids) { const e = document.createElement(tag); Object.assign(e, props || {}); for (const k of kids) e.append(k); return e; }
async function admin(action, args) {
  const r = await fetch(API + "shop_admin", { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" }, body: JSON.stringify({ p_key: $("k").value, p_action: action, p_args: args || {} }), referrerPolicy: "no-referrer", cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || "Server error " + r.status);
  if (!j.ok) throw new Error(j.error);
  return j;
}
async function act(action, args, msg) {
  $("err").textContent = "";
  try { await admin(action, args); if (msg) $("err").textContent = msg; await load(); } catch (e) { $("err").textContent = e.message; }
}
async function load() {
  let d; try { d = await admin("orders"); } catch (e) { $("err").textContent = e.message; $("panel").hidden = true; return; }
  $("panel").hidden = false;
  const tb = $("orders"); tb.replaceChildren();
  for (const o of d.orders) {
    const items = Object.entries(o.items).map(([k, q]) => q + "× " + k).join(", ");
    const btns = el("td");
    if (o.status === "pending") btns.append(
      el("button", { className: "btn solid", textContent: "Approve", onclick: () => confirm("Approve " + o.code + " for " + money(o.total_cents) + "? Only if that payment is in your Cash App activity.") && act("approve", { code: o.code }) }), " ",
      el("button", { className: "btn", textContent: "Cancel", onclick: () => confirm("Cancel " + o.code + "?") && act("cancel", { code: o.code }) }));
    const school = o.school_email ? el("div", { textContent: o.school_district + " · " + o.school_email }) : "";
    tb.append(el("tr", {}, el("td", {}, el("code", { textContent: o.code })), el("td", {}, items, school), el("td", { textContent: money(o.total_cents) }), el("td", { textContent: o.status + " · " + new Date(o.created_at).toLocaleString() }), btns));
  }
  if (!d.orders.length) tb.append(el("tr", {}, el("td", { colSpan: 5, textContent: "No orders yet." })));
  const pr = $("prices"); pr.replaceChildren();
  for (const p of d.products) {
    const inp = el("input", { type: "number", min: "1", max: "1000", step: "0.01", placeholder: "Not for sale", value: p.price_cents == null ? "" : (p.price_cents / 100).toFixed(2) });
    pr.append(el("div", { className: "row" }, el("span", { textContent: p.name + " · " + (d.stock[p.sku] || 0) + " keys left" }), inp,
      el("button", { className: "btn", textContent: "Save price", onclick: () => act("price", { sku: p.sku, cents: inp.value ? String(Math.round(parseFloat(inp.value) * 100)) : "" }, "Price saved.") })));
  }
}
$("load").onclick = load;
$("k").onkeydown = (e) => { if (e.key === "Enter") load(); };
$("add").onclick = async () => {
  const keys = $("keys").value.split(/\s+/).map((s) => s.trim()).filter((s) => /^[A-Za-z0-9]{4}-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/.test(s));
  try { const r = await admin("add_keys", { sku: $("sku").value, keys }); $("keys").value = ""; $("err").textContent = r.added + " of " + keys.length + " keys added."; await load(); } catch (e) { $("err").textContent = e.message; }
};
