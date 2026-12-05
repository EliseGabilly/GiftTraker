// ---------- Config: dev on localhost, prod everywhere else ----------
const CONFIGS = {
  dev:  { url: "https://likkkrsvforuyyomhigq.supabase.co", key: "sb_publishable_dPvnWL134mZwi4i2PNyWwQ_HcubQIaJ" },
  prod: { url: "https://kjigybkqoedthrohgqke.supabase.co", key: "sb_publishable_K98wWcPGK17nGaj5rs8sbw_Hs6PO6u2" }
};

const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
const { url: SUPABASE_URL, key: SUPABASE_KEY } = isLocal ? CONFIGS.dev : CONFIGS.prod;

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ---------- Shared helpers and icons ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Flat icons (SVG, they take the button's text color)
const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
const ICON_GIFT = SVG_OPEN + '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>';
const ICON_EDIT = SVG_OPEN + '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_TRASH = SVG_OPEN + '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
const ICON_EYE = SVG_OPEN + '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const ICON_EYE_OFF = SVG_OPEN + '<path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2"/><path d="M6.6 6.7C3.9 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.2-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

function monthsSince(dateStr) {
  const d = new Date(dateStr), n = new Date();
  let m = (n.getFullYear() - d.getFullYear()) * 12 + (n.getMonth() - d.getMonth());
  if (n.getDate() < d.getDate()) m--;
  return Math.max(0, m);
}

// ---------- Global app state (shared by all scripts) ----------
let me = null, myName = "", friends = [], currentList = null, signup = false, recovery = false;
let editingId = null, editingManagedId = null, showRsv = false, showSup = false;
let selected = []; // recipients of the idea being edited: [{ id, surprise }]
let started; // undefined at first, so the "not signed in" case is handled properly
let myFamilies = [];        // [{ id, name, members: Set of person ids }]
let currentFamily = "all";  // "all" or a family id (filters the people tabs)
let managedMsg = ""; // message to show in the form of a person without an account
let managedFamiliesBefore = new Set(); // families the edited person was in when the form opened
let managedManagersBefore = new Set(); // co-managers (friends) the edited person had when the form opened
