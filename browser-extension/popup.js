// Popup logic. Reads the active tab's address only when the user opens the
// popup (activeTab), looks up that domain in the ExhibitView legaltech
// dataset, and runs searches the user types. Nothing is stored.
"use strict";

const ext = globalThis.browser || globalThis.chrome;
const SITE_LINK = "https://mcp.exhibitview.net/?utm_source=extension";
const PAGE_SIZE = 10;

const els = {
  form: document.getElementById("search-form"),
  input: document.getElementById("search-input"),
  examples: document.getElementById("examples"),
  results: document.getElementById("search-results"),
  resultsBody: document.getElementById("search-body"),
  clear: document.getElementById("clear-search"),
  sitePanel: document.getElementById("site-panel"),
  siteDomain: document.getElementById("site-domain"),
  siteBody: document.getElementById("site-body"),
  permissionBox: document.getElementById("permission-box"),
  grant: document.getElementById("grant-permission"),
  dataset: document.getElementById("dataset")
};

let currentSearch = null;
let siteState = null;

// ---------- small DOM helpers (no innerHTML anywhere) ----------

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function safeUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch (err) {
    return null;
  }
}

function link(href, text, className) {
  const a = el("a", className, text);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

function hostOf(href) {
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch (err) {
    return href;
  }
}

// Source data can contain long dashes; show them as plain punctuation.
function plain(text) {
  if (text === null || text === undefined) return "";
  return String(text).replace(/\s+[\u2014\u2013]\s+/g, ": ").replace(/[\u2014\u2013]/g, "-");
}

function message(text, className) {
  return el("p", className || "message", text);
}

function loading(text) {
  const p = el("p", "message loading");
  p.appendChild(el("span", "spinner"));
  p.appendChild(document.createTextNode(text));
  return p;
}

// ---------- formatting ----------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseIso(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) } : null;
}

function formatDate(iso) {
  const p = parseIso(iso);
  return p ? MONTHS[p.mo - 1] + " " + p.d + ", " + p.y : "";
}

function formatRange(startIso, endIso) {
  const s = parseIso(startIso);
  const e = parseIso(endIso);
  if (!s) return "Dates to be announced";
  if (!e || (s.y === e.y && s.mo === e.mo && s.d === e.d)) return formatDate(startIso);
  if (s.y === e.y && s.mo === e.mo) return MONTHS[s.mo - 1] + " " + s.d + " to " + e.d + ", " + s.y;
  if (s.y === e.y) return MONTHS[s.mo - 1] + " " + s.d + " to " + MONTHS[e.mo - 1] + " " + e.d + ", " + s.y;
  return formatDate(startIso) + " to " + formatDate(endIso);
}

function formatAmount(amount) {
  if (!amount || typeof amount.value !== "number") return null;
  let text;
  try {
    text = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: amount.currency || "USD",
      notation: "compact",
      maximumFractionDigits: 1
    }).format(amount.value);
  } catch (err) {
    text = (amount.currency || "") + " " + amount.value.toLocaleString("en-US");
  }
  if (amount.qualifier === "approximate") text = "about " + text;
  if (amount.qualifier === "lower_bound") text = "at least " + text;
  return text;
}

const TYPE_LABELS = {
  funding: "Funding",
  funding_disclosure: "Funding total",
  debt_financing: "Debt financing",
  acquisition: "Acquisition",
  merger: "Merger",
  majority_investment: "Majority investment",
  asset_purchase: "Asset purchase",
  unresolved: "Unresolved lead"
};

const MILESTONE_LABELS = {
  announcement: "Announced",
  completion: "Completed",
  extension: "Extension",
  later_coverage: "Later coverage"
};

function mainMilestone(tx) {
  const list = Array.isArray(tx.milestones) ? tx.milestones : [];
  return list.find((m) => m.kind === "announcement") || list[0] || null;
}

function dealTitle(tx, amountText) {
  const company = plain(tx.company) || "Unnamed company";
  const buyer = plain(tx.buyer);
  switch (tx.type) {
    case "acquisition":
    case "asset_purchase":
      return buyer ? buyer + " acquired " + company : company + " was acquired";
    case "merger":
      return buyer ? company + " merged with " + buyer : company + " merger";
    case "majority_investment":
      return buyer ? buyer + " took a majority stake in " + company : "Majority investment in " + company;
    case "debt_financing":
      return amountText ? company + " secured " + amountText + " in debt" : company + " secured debt financing";
    default:
      return amountText ? company + " raised " + amountText : company + " raised funding";
  }
}

// ---------- cards ----------

function dealCard(tx) {
  const card = el("article", "card");
  const main = mainMilestone(tx);
  const amountText = main ? formatAmount(main.amount) : null;

  const tags = el("div", "tags");
  tags.appendChild(el("span", "chip chip-" + (tx.type === "funding" || tx.type === "debt_financing" ? "fund" : "deal"), TYPE_LABELS[tx.type] || "Deal"));
  if (tx.round) tags.appendChild(el("span", "chip", plain(tx.round)));
  if (tx.review_status && tx.review_status !== "reviewed") tags.appendChild(el("span", "chip chip-warn", "Unconfirmed"));
  const date = formatDate(tx.announcement_date || (main && main.date));
  if (date) tags.appendChild(el("span", "date", date));
  card.appendChild(tags);

  card.appendChild(el("h3", "card-title", dealTitle(tx, amountText)));

  const facts = el("dl", "facts");
  const addFact = (label, value) => {
    if (!value) return;
    facts.appendChild(el("dt", null, label));
    facts.appendChild(el("dd", null, value));
  };
  const isFinancing = tx.type === "funding" || tx.type === "debt_financing" || tx.type === "funding_disclosure";
  if (isFinancing) {
    // The title already carries the amount when there is one.
    if (!amountText) addFact("Amount", "Not disclosed");
    addFact("Investors", plain(tx.investors) || "Not disclosed");
  } else {
    addFact("Price", amountText || "Not disclosed");
    if (tx.investors) addFact("Investors", plain(tx.investors));
  }
  (tx.milestones || []).forEach((m) => {
    if (m === main) return;
    const label = MILESTONE_LABELS[m.kind] || "Update";
    const bits = [formatDate(m.date), formatAmount(m.amount)].filter(Boolean).join(", ");
    if (bits) addFact(label, bits);
  });
  if (facts.childNodes.length) card.appendChild(facts);

  const sources = (tx.sources || [])
    .map((s) => ({ href: safeUrl(s.url), label: plain(s.label) }))
    .filter((s) => s.href)
    .slice(0, 3);
  if (sources.length) {
    card.appendChild(sourceRow(sources.length > 1 ? "Sources" : "Source", sources));
  }
  return card;
}

function sourceRow(label, sources) {
  const row = el("div", "sources");
  row.appendChild(el("span", "sources-label", label));
  const list = el("span", "source-list");
  sources.forEach((s) => {
    const a = link(s.href, hostOf(s.href), "source");
    if (s.label) a.title = s.label;
    list.appendChild(a);
  });
  row.appendChild(list);
  return row;
}

const FORMAT_LABELS = { "in-person": "In person", in_person: "In person", virtual: "Online", online: "Online", hybrid: "Hybrid" };

function eventCard(ev) {
  const card = el("article", "card");
  const tags = el("div", "tags");
  tags.appendChild(el("span", "chip chip-event", "Event"));
  if (ev.attendance_format) {
    const fmt = String(ev.attendance_format).toLowerCase();
    const label = FORMAT_LABELS[fmt] || plain(fmt.charAt(0).toUpperCase() + fmt.slice(1).replace(/[-_]/g, " "));
    tags.appendChild(el("span", "chip", label));
  }
  tags.appendChild(el("span", "date", formatRange(ev.start_date, ev.end_date)));
  card.appendChild(tags);
  card.appendChild(el("h3", "card-title", plain(ev.name)));

  const facts = el("dl", "facts");
  const where = [ev.city, ev.country].filter(Boolean).map(plain).join(", ");
  if (where || ev.venue) {
    facts.appendChild(el("dt", null, "Where"));
    facts.appendChild(el("dd", null, [plain(ev.venue), where].filter(Boolean).join(", ")));
  }
  if (ev.organizer) {
    facts.appendChild(el("dt", null, "Organizer"));
    facts.appendChild(el("dd", null, plain(ev.organizer)));
  }
  if (facts.childNodes.length) card.appendChild(facts);

  const official = safeUrl(ev.official_website) || safeUrl((ev.source_urls || [])[0]);
  if (official) card.appendChild(sourceRow("Website", [{ href: official, label: "" }]));
  return card;
}

function setDataset(data) {
  if (data && data.dataset_version && !els.dataset.textContent) {
    els.dataset.textContent = "Dataset " + data.dataset_version;
  }
}

// ---------- errors and permissions ----------

async function hasHostPermission() {
  if (!ext || !ext.permissions || !ext.permissions.contains) return true;
  try {
    return await ext.permissions.contains({ origins: [EV_ORIGIN + "/*"] });
  } catch (err) {
    return true;
  }
}

async function showError(container, err, retry) {
  clear(container);
  if (err && err.kind === "network" && !(await hasHostPermission())) {
    els.permissionBox.hidden = false;
    container.appendChild(message("Allow access to mcp.exhibitview.net below, then try again."));
    return;
  }
  const text = err && err.kind === "network"
    ? "Could not reach the ExhibitView data service. Check your connection and try again."
    : "Something went wrong while loading results. Please try again.";
  container.appendChild(message(text, "message error"));
  if (retry) {
    const btn = el("button", "link-button", "Try again");
    btn.type = "button";
    btn.addEventListener("click", retry);
    container.appendChild(btn);
  }
}

els.grant.addEventListener("click", async () => {
  try {
    const granted = await ext.permissions.request({ origins: [EV_ORIGIN + "/*"] });
    if (granted) {
      els.permissionBox.hidden = true;
      if (siteState) lookupSite(siteState.host);
      if (currentSearch) runSearch(currentSearch.q);
    }
  } catch (err) {
    // The browser shows its own prompt; nothing else to do here.
  }
});

// ---------- this site ----------

function siteCandidates(hostname) {
  const host = hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  const labels = host.split(".");
  const list = [host];
  if (labels.length > 2) {
    const last2 = labels.slice(-2).join(".");
    const secondLevel = labels[labels.length - 2];
    const looksLikeCcSld = labels[labels.length - 1].length === 2 && secondLevel.length <= 3;
    const base = looksLikeCcSld && labels.length > 3 ? labels.slice(-3).join(".") : last2;
    if (!(looksLikeCcSld && labels.length === 3) && base !== host) list.push(base);
  }
  return list;
}

function isLookupHost(hostname) {
  if (!hostname || !hostname.includes(".")) return false;
  if (/^[\d.]+$/.test(hostname) || hostname.includes(":")) return false;
  if (/(^|\.)(localhost|local|internal|test|example)$/.test(hostname)) return false;
  return true;
}

async function activeTabUrl() {
  try {
    const tabs = await ext.tabs.query({ active: true, currentWindow: true });
    return tabs && tabs[0] && tabs[0].url ? tabs[0].url : null;
  } catch (err) {
    return null;
  }
}

async function initSite() {
  const raw = await activeTabUrl();
  let url = null;
  try {
    url = raw ? new URL(raw) : null;
  } catch (err) {
    url = null;
  }
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:") || !isLookupHost(url.hostname)) {
    els.siteDomain.textContent = "";
    clear(els.siteBody);
    els.siteBody.appendChild(message("Open a company website and click the extension again to see its funding rounds and acquisitions. You can also search above."));
    return;
  }
  lookupSite(url.hostname);
}

async function lookupSite(hostname, includePending) {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  siteState = { host, includePending: !!includePending };
  els.siteDomain.textContent = host;
  clear(els.siteBody);
  els.siteBody.appendChild(loading("Looking up " + host + "..."));

  try {
    let data = null;
    for (const candidate of siteCandidates(host)) {
      const result = await evSearchDeals({ company: candidate, limit: 20, include_pending: !!includePending });
      setDataset(result);
      // Close-spelling matches are not this site, so they are not shown here.
      if (result.close_spelling_used) continue;
      data = result;
      if ((result.transactions || []).length || result.pending_records_hidden) break;
    }
    renderSite(host, data);
  } catch (err) {
    showError(els.siteBody, err, () => lookupSite(host, includePending));
  }
}

function renderSite(host, data) {
  clear(els.siteBody);
  const list = (data && data.transactions) || [];
  if (!list.length) {
    els.siteBody.appendChild(message("No legaltech funding rounds or acquisitions found for " + host + " in the ExhibitView dataset."));
    els.siteBody.appendChild(message("The dataset covers legaltech deals announced in 2026. Try searching by company name above.", "message muted"));
    if (data && data.pending_records_hidden) appendPendingToggle(els.siteBody, data.pending_records_hidden, () => lookupSite(host, true));
    return;
  }
  const company = list.find((t) => (t.website && hostOf(t.website) === host))
    || list.find((t) => !t.buyer) || null;
  const summary = summarise(list, company ? company.company : null);
  if (summary) els.siteBody.appendChild(el("p", "summary", summary));
  list.forEach((tx) => els.siteBody.appendChild(dealCard(tx)));
  if (data.pending_records_hidden && !siteState.includePending) {
    appendPendingToggle(els.siteBody, data.pending_records_hidden, () => lookupSite(host, true));
  }
}

function summarise(list, name) {
  const raised = list.filter((t) => t.type === "funding" || t.type === "debt_financing").length;
  const bought = name ? list.filter((t) => t.buyer && plain(t.buyer) === plain(name)).length : 0;
  const parts = [];
  if (raised) parts.push(raised + (raised === 1 ? " funding round" : " funding rounds"));
  if (bought) parts.push(bought + (bought === 1 ? " acquisition made" : " acquisitions made"));
  const other = list.length - raised - bought;
  if (other > 0) parts.push(other + (other === 1 ? " other deal" : " other deals"));
  if (!parts.length) return null;
  return (name ? plain(name) + ": " : "") + parts.join(", ") + ".";
}

function appendPendingToggle(container, count, onClick) {
  const p = el("p", "message muted");
  p.appendChild(document.createTextNode(count + (count === 1 ? " unconfirmed record is" : " unconfirmed records are") + " hidden. "));
  const btn = el("button", "link-button", "Show unconfirmed");
  btn.type = "button";
  btn.addEventListener("click", onClick);
  p.appendChild(btn);
  container.appendChild(p);
}

// ---------- search ----------

async function runSearch(q, more) {
  const query = String(q || "").trim().slice(0, 200);
  if (!query) return;
  if (!more) currentSearch = { q: query, dealsOffset: 0, eventsOffset: 0 };
  const state = currentSearch;
  els.results.hidden = false;
  els.examples.hidden = true;

  if (!more) {
    clear(els.resultsBody);
    els.resultsBody.appendChild(loading("Searching for “" + query + "”..."));
  }

  const wantDeals = !more || more === "deals";
  const wantEvents = !more || more === "events";
  try {
    const [deals, events] = await Promise.all([
      wantDeals ? evSearchDeals({ query, limit: PAGE_SIZE, offset: state.dealsOffset }) : null,
      wantEvents ? evSearchEvents({ query, limit: PAGE_SIZE, offset: state.eventsOffset }) : null
    ]);
    if (state !== currentSearch) return; // a newer search started
    setDataset(deals || events);
    if (!more) {
      clear(els.resultsBody);
      state.dealsBox = el("div", "group");
      state.eventsBox = el("div", "group");
      els.resultsBody.appendChild(state.dealsBox);
      els.resultsBody.appendChild(state.eventsBox);
    }
    if (deals) renderGroup(state, "deals", deals, deals.transactions || [], dealCard);
    if (events) renderGroup(state, "events", events, events.events || [], eventCard);
    if (!more && !(deals.transactions || []).length && !(events.events || []).length) {
      clear(els.resultsBody);
      els.resultsBody.appendChild(message("Nothing found for “" + query + "”. Try a company name, an investor, or a topic such as contracts or e-discovery."));
    }
  } catch (err) {
    if (err && err.name === "AbortError") return;
    showError(els.resultsBody, err, () => runSearch(query));
  }
}

function renderGroup(state, kind, data, items, makeCard) {
  const box = kind === "deals" ? state.dealsBox : state.eventsBox;
  const offsetKey = kind === "deals" ? "dealsOffset" : "eventsOffset";
  const oldMore = box.querySelector(".more");
  if (oldMore) oldMore.remove();

  if (state[offsetKey] === 0) {
    clear(box);
    if (!items.length) return;
    const total = typeof data.total_matches === "number" ? data.total_matches : items.length;
    const label = kind === "deals" ? (total === 1 ? "1 deal" : total + " deals") : (total === 1 ? "1 event" : total + " events");
    box.appendChild(el("h3", "group-title", label));
    if (data.close_spelling_used) box.appendChild(message("No exact match, so close spellings are shown.", "message muted"));
  }
  items.forEach((item) => box.appendChild(makeCard(item)));
  state[offsetKey] += items.length;

  if (data.next_offset !== null && data.next_offset !== undefined && items.length) {
    state[offsetKey] = data.next_offset;
    const btn = el("button", "more", kind === "deals" ? "Show more deals" : "Show more events");
    btn.type = "button";
    btn.addEventListener("click", () => {
      btn.disabled = true;
      btn.textContent = "Loading...";
      runSearch(state.q, kind);
    });
    box.appendChild(btn);
  }
}

// ---------- wiring ----------

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  runSearch(els.input.value);
});

els.examples.addEventListener("click", (event) => {
  const target = event.target.closest("button[data-q]");
  if (!target) return;
  els.input.value = target.dataset.q;
  runSearch(target.dataset.q);
});

els.clear.addEventListener("click", () => {
  currentSearch = null;
  els.input.value = "";
  clear(els.resultsBody);
  els.results.hidden = true;
  els.examples.hidden = false;
  els.input.focus();
});

document.getElementById("data-by").href = SITE_LINK;
els.input.focus();
initSite();
