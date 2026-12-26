// Legaltech deals app (/app). Searches the public, read-only ExhibitView MCP endpoint from the browser with one
// JSON-RPC "tools/call" request per lookup. No cookies or identifiers are sent and nothing is stored, only the search
// terms. The page's static text stays in the HTML so it can be read without JavaScript; this file only fills in results.
"use strict";
(function () {
  const ENDPOINT = "/public/mcp";
  const PAGE = 10;

  const $ = (id) => document.getElementById(id);
  const els = {
    tabs: Array.from(document.querySelectorAll("[role=tab]")),
    form: $("search-form"), q: $("q"), qLabel: $("q-label"),
    filterField: $("filter-field"), filter: $("filter"), filterLabel: $("filter-label"),
    go: $("go"), examples: $("examples"), results: $("results"), install: $("install")
  };

  const TABS = {
    deals: {
      label: "Search deals", placeholder: "Company, investor or topic, for example contract review",
      filterLabel: "Type", filter: [["", "Any type"], ["funding", "Funding"], ["acquisition", "Acquisitions"]],
      examples: ["contract review", "Series A", "ediscovery acquired"]
    },
    events: {
      label: "Search events", placeholder: "Name, city, country or topic, for example London",
      filterLabel: "Year", filter: [["", "Any year"], ["2026", "2026"], ["2027", "2027"]],
      examples: ["New York", "London", "ediscovery"]
    },
    company: {
      label: "Company name or website", placeholder: "For example harvey.ai or Clio",
      filterLabel: "", filter: null,
      examples: ["harvey.ai", "Legora", "Clio"]
    }
  };

  let state = { tab: "deals", q: "", filter: "" };
  let run = 0;

  // ---------- small DOM helpers (textContent only, never innerHTML) ----------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function safeUrl(value) {
    try { const u = new URL(String(value)); return u.protocol === "https:" || u.protocol === "http:" ? u.href : null; } catch (e) { return null; }
  }
  function hostOf(href) { try { return new URL(href).hostname.replace(/^www\./, ""); } catch (e) { return href; } }
  function link(href, text) { const a = el("a", null, text); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; return a; }
  // Source text can contain long dashes; show them as plain punctuation.
  function plain(text) {
    if (text === null || text === undefined) return "";
    return String(text).replace(/\s+[\u2014\u2013]\s+/g, ": ").replace(/[\u2014\u2013]/g, "-");
  }
  function status(text, kind) { return el("p", "status" + (kind ? " " + kind : ""), text); }
  function loading(text) { const p = status(""); p.appendChild(el("span", "spinner")); p.appendChild(document.createTextNode(text)); return p; }

  // ---------- formatting ----------
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function parseIso(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "")); return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null; }
  function formatDate(iso) { const p = parseIso(iso); return p ? MONTHS[p.mo - 1] + " " + p.d + ", " + p.y : ""; }
  function formatRange(a, b) {
    const s = parseIso(a), e = parseIso(b);
    if (!s) return "Dates to be announced";
    if (!e || (s.y === e.y && s.mo === e.mo && s.d === e.d)) return formatDate(a);
    if (s.y === e.y && s.mo === e.mo) return MONTHS[s.mo - 1] + " " + s.d + " to " + e.d + ", " + s.y;
    if (s.y === e.y) return MONTHS[s.mo - 1] + " " + s.d + " to " + MONTHS[e.mo - 1] + " " + e.d + ", " + s.y;
    return formatDate(a) + " to " + formatDate(b);
  }
  function formatAmount(amount) {
    if (!amount || typeof amount.value !== "number") return null;
    let text;
    try {
      text = new Intl.NumberFormat("en-US", { style: "currency", currency: amount.currency || "USD", notation: "compact", maximumFractionDigits: 1 }).format(amount.value);
    } catch (e) { text = (amount.currency || "") + " " + amount.value.toLocaleString("en-US"); }
    if (amount.qualifier === "approximate") text = "about " + text;
    if (amount.qualifier === "lower_bound") text = "at least " + text;
    return text;
  }
  const TYPE_LABELS = { funding: "Funding", funding_disclosure: "Funding total", debt_financing: "Debt financing", acquisition: "Acquisition", merger: "Merger", majority_investment: "Majority investment", asset_purchase: "Asset purchase", unresolved: "Unresolved lead" };
  const MILESTONE_LABELS = { announcement: "Announced", completion: "Completed", extension: "Extension", later_coverage: "Later coverage" };
  const FORMAT_LABELS = { "in-person": "In person", in_person: "In person", virtual: "Online", online: "Online", hybrid: "Hybrid" };
  const mainMilestone = (tx) => { const l = Array.isArray(tx.milestones) ? tx.milestones : []; return l.find((m) => m.kind === "announcement") || l[0] || null; };
  const companyOf = (tx) => plain(tx.company || tx.company_name) || "Unnamed company";
  function dealTitle(tx, amountText) {
    const company = companyOf(tx), buyer = plain(tx.buyer);
    switch (tx.type) {
      case "acquisition": case "asset_purchase": return buyer ? buyer + " acquired " + company : company + " was acquired";
      case "merger": return buyer ? company + " merged with " + buyer : company + " merger";
      case "majority_investment": return buyer ? buyer + " took a majority stake in " + company : "Majority investment in " + company;
      case "debt_financing": return amountText ? company + " secured " + amountText + " in debt" : company + " secured debt financing";
      case "unresolved": return company + ": unresolved lead";
      default: return amountText ? company + " raised " + amountText : company + " raised funding";
    }
  }

  // ---------- cards ----------
  function sourceRow(label, sources) {
    const row = el("div", "sources");
    row.appendChild(el("span", "sources-label", label));
    sources.forEach((s) => { const a = link(s.href, hostOf(s.href)); if (s.label) a.title = s.label; row.appendChild(a); });
    return row;
  }
  function facts(pairs) {
    const dl = el("dl", "facts");
    pairs.forEach(([k, v]) => { if (!v) return; dl.appendChild(el("dt", null, k)); dl.appendChild(el("dd", null, v)); });
    return dl.childNodes.length ? dl : null;
  }
  function dealCard(tx) {
    const card = el("article", "card"), main = mainMilestone(tx), amountText = main ? formatAmount(main.amount) : null;
    const tags = el("div", "tags");
    const financing = tx.type === "funding" || tx.type === "debt_financing" || tx.type === "funding_disclosure";
    tags.appendChild(el("span", "chip " + (financing ? "chip-fund" : "chip-deal"), TYPE_LABELS[tx.type] || "Deal"));
    if (tx.round) tags.appendChild(el("span", "chip", plain(tx.round)));
    if (tx.review_status && tx.review_status !== "reviewed") tags.appendChild(el("span", "chip chip-warn", "Unconfirmed"));
    const date = formatDate(tx.announcement_date || (main && main.date));
    if (date) tags.appendChild(el("span", "date", date));
    card.appendChild(tags);
    card.appendChild(el("h3", null, dealTitle(tx, amountText)));
    if (tx.product) card.appendChild(el("p", "product", plain(tx.product)));
    const pairs = [];
    if (financing) { if (!amountText) pairs.push(["Amount", "Not disclosed"]); pairs.push(["Investors", plain(tx.investors) || "Not disclosed"]); }
    else { pairs.push(["Price", amountText || "Not disclosed"]); if (tx.investors) pairs.push(["Investors", plain(tx.investors)]); }
    (tx.milestones || []).forEach((m) => {
      if (m === main) return;
      const bits = [formatDate(m.date), formatAmount(m.amount)].filter(Boolean).join(", ");
      if (bits) pairs.push([MILESTONE_LABELS[m.kind] || "Update", bits]);
    });
    const website = safeUrl(tx.website);
    if (website) pairs.push(["Website", hostOf(website)]);
    const dl = facts(pairs); if (dl) card.appendChild(dl);
    const sources = (tx.sources || []).map((s) => ({ href: safeUrl(s.url), label: plain(s.label) })).filter((s) => s.href).slice(0, 3);
    if (sources.length) card.appendChild(sourceRow(sources.length > 1 ? "Sources" : "Source", sources));
    return card;
  }
  function eventCard(ev) {
    const card = el("article", "card"), tags = el("div", "tags");
    tags.appendChild(el("span", "chip chip-event", "Event"));
    if (ev.attendance_format) {
      const f = String(ev.attendance_format).toLowerCase();
      tags.appendChild(el("span", "chip", FORMAT_LABELS[f] || plain(f.charAt(0).toUpperCase() + f.slice(1).replace(/[-_]/g, " "))));
    }
    if (ev.schedule_status && /pending|tba|unconfirmed/i.test(ev.schedule_status)) tags.appendChild(el("span", "chip chip-warn", "Dates pending"));
    tags.appendChild(el("span", "date", formatRange(ev.start_date, ev.end_date)));
    card.appendChild(tags);
    card.appendChild(el("h3", null, plain(ev.name)));
    const where = [ev.city, ev.country].filter(Boolean).map(plain).join(", ");
    const dl = facts([["Where", [plain(ev.venue), where].filter(Boolean).join(", ")], ["Organizer", plain(ev.organizer)]]);
    if (dl) card.appendChild(dl);
    const official = safeUrl(ev.official_website) || safeUrl((ev.source_urls || [])[0]);
    if (official) card.appendChild(sourceRow("Website", [{ href: official, label: "" }]));
    return card;
  }
  function citeLine(data) {
    const text = data && (data.how_to_cite || (data.dataset_version ? "ExhibitView research, version " + data.dataset_version + ", https://mcp.exhibitview.net" : ""));
    return text ? el("p", "cite-line", "Cite as: " + plain(text) + " (accessed " + new Date().toISOString().slice(0, 10) + ")") : null;
  }

  // ---------- calling the MCP endpoint ----------
  class ApiError extends Error { constructor(message, kind) { super(message); this.kind = kind; } }
  let rpcId = 0;
  async function callTool(name, args) {
    let res;
    try {
      res = await fetch(ENDPOINT, {
        method: "POST", credentials: "omit", cache: "no-store",
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } })
      });
    } catch (e) {
      throw new ApiError(navigator.onLine === false ? "You are offline. Searches need an internet connection." : "Could not reach the research service. Check your connection and try again.", "network");
    }
    let body = null;
    try { body = await readPayload(res); } catch (e) { body = null; }
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after")) || (body && body.retry_after) || 60;
      throw new ApiError("Too many searches in a short time. Please try again in " + wait + " seconds.", "limit");
    }
    if (!res.ok) throw new ApiError((body && body.error) || "The research service answered with an error (" + res.status + "). Please try again.", "server");
    if (!body || body.error) throw new ApiError((body && body.error && body.error.message) || "The research service returned an error.", "server");
    const result = body.result || {};
    if (result.structuredContent && typeof result.structuredContent === "object" && !result.isError) return result.structuredContent;
    const textPart = (result.content || []).find((p) => p && p.type === "text");
    if (result.isError) throw new ApiError(textPart ? String(textPart.text).slice(0, 240) : "The search could not be completed.", "tool");
    try { return JSON.parse(textPart.text); } catch (e) { throw new ApiError("The research service returned an answer this page cannot read.", "server"); }
  }
  // The endpoint answers with plain JSON. If it ever streams, read the last "data:" line with the JSON-RPC response.
  async function readPayload(res) {
    const type = res.headers.get("content-type") || "";
    if (!type.includes("text/event-stream")) return res.json();
    const lines = (await res.text()).split(/\r?\n/).filter((l) => l.startsWith("data:"));
    for (let i = lines.length - 1; i >= 0; i--) { try { const p = JSON.parse(lines[i].slice(5).trim()); if (p && (p.result || p.error)) return p; } catch (e) { /* keep looking */ } }
    return null;
  }

  // ---------- searches ----------
  function showError(err, retry) {
    clear(els.results);
    els.results.appendChild(status(err && err.message ? err.message : "Something went wrong. Please try again.", "error"));
    if (retry && err && err.kind !== "tool") {
      const b = el("button", "more", "Try again"); b.type = "button"; b.addEventListener("click", retry); els.results.appendChild(b);
    }
  }
  function notices(data) {
    const out = [];
    if (data && data.close_spelling_used) out.push(status("No exact match, so close spellings were used. Check the names before relying on them.", "notice"));
    return out;
  }
  function pager(list, render, container, data) {
    let shown = 0;
    const more = el("button", "more", "Show more"); more.type = "button";
    const cite = citeLine(data);
    function next() {
      const slice = list.slice(shown, shown + PAGE); shown += slice.length;
      slice.forEach((item) => container.insertBefore(render(item), more));
      if (shown >= list.length) more.remove();
    }
    container.appendChild(more);
    if (cite) container.appendChild(cite);
    more.addEventListener("click", next);
    next();
  }

  // Deals come back oldest first. Fetch every match (the collection is a few hundred records), then show newest first.
  async function searchDeals(token) {
    const args = { limit: 100, offset: 0 };
    if (state.q) args.query = state.q;
    if (state.filter) args.type = state.filter;
    const first = await callTool("search_transactions", args);
    let list = first.transactions || [];
    let offset = first.next_offset;
    for (let i = 0; offset != null && i < 4 && token === run; i++) {
      const page = await callTool("search_transactions", Object.assign({}, args, { offset }));
      list = list.concat(page.transactions || []); offset = page.next_offset;
    }
    if (token !== run) return;
    list.sort((a, b) => String(b.announcement_date || "").localeCompare(String(a.announcement_date || "")));
    clear(els.results);
    notices(first).forEach((n) => els.results.appendChild(n));
    const total = first.total_matches != null ? first.total_matches : list.length;
    if (!list.length) {
      els.results.appendChild(status("No deals match. Try fewer words, a company website, or another type."));
      return;
    }
    els.results.appendChild(status(total + (total === 1 ? " deal" : " deals") + ", newest first" + (first.pending_records_hidden ? ". " + first.pending_records_hidden + (first.pending_records_hidden === 1 ? " unconfirmed record is" : " unconfirmed records are") + " hidden; use the Company tab to see unconfirmed records." : ".")));
    pager(list, dealCard, els.results, first);
  }

  async function searchEvents(token, offset, container) {
    const args = { limit: 20, offset: offset || 0 };
    if (state.q) args.query = state.q;
    if (state.filter) args.year = Number(state.filter);
    const data = await callTool("search_events", args);
    if (token !== run) return;
    const list = data.events || [];
    if (!container) {
      clear(els.results);
      notices(data).forEach((n) => els.results.appendChild(n));
      if (!list.length) { els.results.appendChild(status("No upcoming events match. Try a city, a country or fewer words.")); return; }
      els.results.appendChild(status(data.total_matches + (data.total_matches === 1 ? " upcoming event" : " upcoming events") + ", soonest first. Confirm dates with the organizer before booking."));
      container = el("div"); els.results.appendChild(container);
      const cite = citeLine(data); if (cite) els.results.appendChild(cite);
    }
    list.forEach((ev) => container.appendChild(eventCard(ev)));
    if (data.next_offset != null) {
      const more = el("button", "more", "Show more"); more.type = "button";
      more.addEventListener("click", async () => {
        more.disabled = true; more.textContent = "Loading...";
        try { await searchEvents(token, data.next_offset, container); more.remove(); }
        catch (e) { more.disabled = false; more.textContent = "Show more"; container.appendChild(status(e.message, "error")); }
      });
      container.appendChild(more);
    }
  }

  async function lookupCompany(token, exact) {
    let name = exact;
    if (!name) {
      const found = await callTool("resolve_company", { name: state.q });
      if (token !== run) return;
      const matches = (found.matches || []).filter((m) => m && m.company);
      if (!matches.length) {
        clear(els.results);
        els.results.appendChild(status("No company by that name in the research. It may not be covered. Try the company's website, or search deals by topic instead."));
        return;
      }
      const top = matches[0];
      if (matches.length > 1 && !(top.score >= 95 && (!matches[1].score || matches[1].score < top.score))) {
        clear(els.results);
        els.results.appendChild(status("Several companies match. Choose one:"));
        const box = el("div", "choices");
        matches.slice(0, 8).forEach((m) => {
          const b = el("button", null, plain(m.company)); b.type = "button";
          b.addEventListener("click", () => start(() => lookupCompany(run, m.company)));
          box.appendChild(b);
        });
        els.results.appendChild(box);
        return;
      }
      name = top.company;
    }
    const hist = await callTool("get_company_history", { company: name, include_pending: true });
    if (token !== run) return;
    const list = (hist.transactions || []).slice().sort((a, b) => String(b.announcement_date || "").localeCompare(String(a.announcement_date || "")));
    clear(els.results);
    const head = el("div", "company-head");
    head.appendChild(el("h3", null, plain(name)));
    const pending = list.filter((t) => t.review_status && t.review_status !== "reviewed").length;
    const summary = list.length + (list.length === 1 ? " deal" : " deals") + " in the research" + (pending ? ", " + pending + " of them unconfirmed" : "") + ".";
    const p = el("p", null, summary);
    const site = list.map((t) => safeUrl(t.website)).find(Boolean);
    if (site) { p.appendChild(document.createTextNode(" Website: ")); p.appendChild(link(site, hostOf(site))); }
    head.appendChild(p);
    els.results.appendChild(head);
    if (!list.length) { els.results.appendChild(status("No deals recorded for this company yet.")); return; }
    pager(list, dealCard, els.results, hist);
  }

  function start(task) {
    const token = ++run;
    clear(els.results);
    els.results.appendChild(loading("Searching..."));
    els.go.disabled = true;
    Promise.resolve().then(() => task(token)).catch((err) => { if (token === run) showError(err, () => start(task)); })
      .then(() => { if (token === run) els.go.disabled = false; });
  }

  function search() {
    state.q = els.q.value.trim().slice(0, 200);
    state.filter = TABS[state.tab].filter ? els.filter.value : "";
    syncUrl();
    if (state.tab === "company") {
      if (!state.q) { clear(els.results); els.results.appendChild(status("Type a company name or website, for example harvey.ai.")); els.q.focus(); return; }
      start((t) => lookupCompany(t));
    } else if (state.tab === "events") {
      start((t) => searchEvents(t));
    } else {
      if (!state.q && !state.filter) { clear(els.results); els.results.appendChild(status("Type a company, investor or topic, or choose a type.")); els.q.focus(); return; }
      start((t) => searchDeals(t));
    }
  }

  // ---------- tabs, examples and the address bar ----------
  function setTab(tab, keepInput) {
    if (!TABS[tab]) tab = "deals";
    state.tab = tab;
    const cfg = TABS[tab];
    els.tabs.forEach((b) => { const on = b.dataset.tab === tab; b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
    els.qLabel.textContent = cfg.label;
    els.q.placeholder = cfg.placeholder;
    if (cfg.filter) {
      els.filterField.hidden = false;
      els.filterLabel.textContent = cfg.filterLabel;
      clear(els.filter);
      cfg.filter.forEach(([v, t]) => { const o = el("option", null, t); o.value = v; els.filter.appendChild(o); });
    } else els.filterField.hidden = true;
    clear(els.examples);
    els.examples.appendChild(el("span", null, "Try:"));
    cfg.examples.forEach((q) => {
      const b = el("button", null, q); b.type = "button"; b.dataset.q = q;
      b.addEventListener("click", () => { els.q.value = q; search(); });
      els.examples.appendChild(b);
    });
    if (!keepInput) { els.q.value = ""; clear(els.results); run++; els.go.disabled = false; }
  }
  function syncUrl() {
    const p = new URLSearchParams();
    if (state.tab !== "deals") p.set("tab", state.tab);
    if (state.q) p.set("q", state.q);
    if (state.filter) p.set("f", state.filter);
    const qs = p.toString();
    try { history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "")); } catch (e) { /* ignore */ }
  }

  els.tabs.forEach((b, i) => {
    b.addEventListener("click", () => { setTab(b.dataset.tab); syncUrl(); if (b.dataset.tab === "events") search(); });
    b.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const next = els.tabs[(i + (e.key === "ArrowRight" ? 1 : els.tabs.length - 1)) % els.tabs.length];
      next.focus(); next.click();
    });
  });
  els.form.addEventListener("submit", (e) => { e.preventDefault(); search(); });

  // Start from the address bar (?tab=events&q=London), so links and app shortcuts open a search directly.
  const params = new URLSearchParams(location.search);
  setTab(params.get("tab") || "deals");
  if (params.get("q")) els.q.value = params.get("q").slice(0, 200);
  if (params.get("f") && TABS[state.tab].filter) els.filter.value = params.get("f");
  if (params.get("q") || state.tab === "events") search();

  // ---------- install and offline support ----------
  let deferred = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; els.install.hidden = false; });
  els.install.addEventListener("click", async () => {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) { /* ignore */ }
    deferred = null; els.install.hidden = true;
  });
  window.addEventListener("appinstalled", () => { els.install.hidden = true; });
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
  }
})();
