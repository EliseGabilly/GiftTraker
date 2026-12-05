// ---------- Pages (hash navigation) ----------
// #/ = lists, #/idee[/<id>] = idea, #/communaute = my community, #/proche[/<id>] = person without an account
const VIEWS = ["viewList", "viewForm", "viewCommunity", "viewManaged"];
const NAV_OF_VIEW = { viewList: "navLists", viewForm: "navLists", viewCommunity: "navCommunity", viewManaged: "navCommunity" };

function showView(id) {
  VIEWS.forEach(v => $(v).classList.toggle("hidden", v !== id));
  ["navLists", "navCommunity"].forEach(n => $(n).classList.toggle("active", n === NAV_OF_VIEW[id]));
}

function route() {
  if (!me) return;
  const h = location.hash;
  if (h.startsWith("#/idee")) {
    showView("viewForm");
    openForm(h.split("/")[2] || null);
  } else if (h.startsWith("#/proche")) {
    showView("viewManaged");
    openManagedForm(h.split("/")[2] || null);
  } else if (h === "#/communaute") {
    showView("viewCommunity");
    loadCommunity();
  } else {
    showView("viewList");
    loadIdeas();
  }
}
window.addEventListener("hashchange", route);

$("navLists").onclick = () => { location.hash = "#/"; };
$("navCommunity").onclick = () => { location.hash = "#/communaute"; };
$("newIdeaBtn").onclick = () => { location.hash = "#/idee"; };
$("newManagedBtn").onclick = () => { location.hash = "#/proche"; };

// ---------- Friends ----------
async function loadFriends() {
  const [fr, fam] = await Promise.all([sb.rpc("my_friends"), sb.rpc("my_families")]);
  friends = fr.error ? [] : (fr.data || []);
  if (fr.error) $("friendErr").textContent = fr.error.message;

  // Group the my_families rows (one row per member) into one entry per family
  const byFam = new Map();
  (fam.error ? [] : (fam.data || [])).forEach(r => {
    if (!byFam.has(r.family_id)) byFam.set(r.family_id, { id: r.family_id, name: r.family_name, members: new Set() });
    byFam.get(r.family_id).members.add(r.member_id);
  });
  myFamilies = [...byFam.values()];

  if (currentFamily !== "all" && !myFamilies.some(f => f.id === currentFamily)) currentFamily = "all";
  if (currentList !== me.id && !friends.some(f => f.id === currentList)) currentList = me.id;
  renderTabs();
}

$("addFriendBtn").onclick = async () => {
  $("friendErr").textContent = "";
  const email = $("friendEmail").value.trim();
  if (!email) return;
  const { error } = await sb.rpc("add_friend", { friend_email: email });
  if (error) { $("friendErr").textContent = error.message; return; }
  $("friendEmail").value = "";
  await loadFriends();
  renderFriendsList();
};

function renderFamilyTabs() {
  const t = $("familly-tabs");
  t.innerHTML = "";
  t.classList.toggle("hidden", !myFamilies.length);
  const mk = (id, label) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (currentFamily === id) b.className = "active";
    b.onclick = () => {
      currentFamily = id;
      // If the open list is no longer in the filtered tabs, go back to my own list
      if (currentList !== me.id && !visibleFriends().some(f => f.id === currentList)) {
        currentList = me.id;
        loadIdeas();
      }
      renderTabs();
    };
    t.appendChild(b);
  };
  mk("all", "Tous");
  myFamilies.forEach(f => mk(f.id, f.name));
}

// Friends shown in the people tabs, depending on the selected family
function visibleFriends() {
  if (currentFamily === "all") return friends;
  const fam = myFamilies.find(f => f.id === currentFamily);
  return friends.filter(f => fam?.members.has(f.id));
}

function renderTabs() {
  renderFamilyTabs();
  const t = $("tabs");
  t.innerHTML = "";
  const mk = (id, label) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (currentList === id) b.className = "active";
    b.onclick = () => { currentList = id; renderTabs(); loadIdeas(); };
    t.appendChild(b);
  };
  mk(me.id, "Ma liste");
  visibleFriends().forEach(f => mk(f.id, f.name + (f.mine ? " (géré)" : "")));
}

function renderFriendsList() {
  $("friendsList").innerHTML = friends.length
          ? `<div class="muted" style="margin-top:8px">Mes amis (${friends.length}) :</div><div style="margin-top:4px">`
          + friends.map(f => `<button class="ghost small" data-open="${f.id}" style="margin:2px">${esc(f.name)}${f.managed ? " (sans compte)" : ""}</button>`).join(" ")
          + `</div>`
          : `<div class="muted" style="margin-top:8px">Aucun ami pour l'instant.</div>`;
  bindOpenButtons();
}

// data-open buttons open that person's list
function bindOpenButtons() {
  document.querySelectorAll("[data-open]").forEach(b => b.onclick = () => {
    currentList = b.dataset.open;
    renderTabs();
    location.hash = "#/";
  });
}

// ---------- Recipients of an idea (dropdown) ----------
const allPeople = () => [{ id: me.id, name: "Moi" }, ...friends];

function renderRecipients() {
  const people = allPeople();
  const nameOf = id => people.find(p => p.id === id)?.name || "?";
  $("recipients").innerHTML = selected.length ? selected.map(s => `
  <div class="rcpt">
    <span style="flex:1">${esc(nameOf(s.id))}</span>
    <label class="check muted"><input type="checkbox" data-s="${s.id}" ${s.surprise ? "checked" : ""}> c'est une surprise</label>
    <button type="button" class="ghost small" data-rm="${s.id}" aria-label="Retirer">✕</button>
  </div>`).join("") : `<div class="muted">Personne pour l'instant : choisis quelqu'un ci-dessous.</div>`;

  const rest = people.filter(p => !selected.some(s => s.id === p.id));
  $("recipientSelect").innerHTML = `<option value="">+ Ajouter une personne…</option>`
          + rest.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  $("recipientSelect").classList.toggle("hidden", !rest.length);

  document.querySelectorAll("[data-s]").forEach(c => c.onchange = () => {
    const s = selected.find(x => x.id === c.dataset.s);
    if (s) s.surprise = c.checked;
  });
  document.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => {
    selected = selected.filter(x => x.id !== b.dataset.rm);
    renderRecipients();
  });
}

$("recipientSelect").onchange = () => {
  const id = $("recipientSelect").value;
  if (!id) return;
  selected.push({ id, surprise: false });
  renderRecipients();
};

// ---------- Page: idea list ----------
function renderToggles(mine) {
  $("toggleRsv").classList.toggle("hidden", !mine);
  $("toggleSup").classList.toggle("hidden", !mine);
  $("toggleRsv").innerHTML = showRsv ? ICON_EYE_OFF + "Masquer les réservations" : ICON_EYE + "Afficher les réservations";
  $("toggleSup").innerHTML = showSup ? ICON_EYE_OFF + "Masquer les surprises" : ICON_GIFT + "Afficher les surprises";
}

async function loadIdeas() {
  const mine = currentList === me.id;
  const friend = friends.find(f => f.id === currentList);
  $("listTitle").textContent = mine ? "Ma liste au Père Noël" : "Liste de " + (friend?.name || "");
  renderToggles(mine);

  const { data: links, error: e1 } = await sb.from("idea_recipients").select("idea_id").eq("person_id", currentList);
  if (e1) { $("ideas").innerHTML = `<div class="err">${esc(e1.message)}</div>`; return; }
  const ids = (links || []).map(l => l.idea_id);
  if (!ids.length) { $("ideas").innerHTML = `<div class="muted">Aucune idée pour l'instant.</div>`; return; }

  const { data, error } = await sb.from("ideas")
          .select("*, idea_recipients(person_id, person_name, visible), idea_validations(id, person_id, person_name, validated_at), idea_reservations(id, person_id, person_name, reserved_at)")
          .in("id", ids).order("added_at", { ascending: false });
  if (error) { $("ideas").innerHTML = `<div class="err">${esc(error.message)}</div>`; return; }

  $("ideas").innerHTML = data.map(i => {
    const safeUrl = /^https?:\/\//i.test(i.url || "") ? i.url : null;
    const vals = [...(i.idea_validations || [])].sort((a, b) => a.validated_at < b.validated_at ? -1 : 1);
    const who = (i.idea_recipients || []).map(r =>
            esc(r.person_id === me.id ? "moi" : r.person_name) + (r.visible ? "" : " <span class='muted'>(surprise)</span>")
    ).join(", ");
    // Age: last validation, or the date added if there is none
    const lastDate = vals.length ? vals[vals.length - 1].validated_at : i.added_at;
    const age = monthsSince(lastDate);
    // grey (muted) < 6 months, orange from 6 months, red from 10 months
    const ageClass = age < 6 ? "" : age < 10 ? "warn" : "late";
    // Reservation: the database does not return it to recipients, unless they chose to show it
    const isRecipient = (i.idea_recipients || []).some(r => r.person_id === me.id);
    const mySurprise = (i.idea_recipients || []).some(r => r.person_id === me.id && !r.visible);
    const rsv = [].concat(i.idea_reservations || [])[0];
    return `<div class="card">
    <strong>${esc(i.name)}</strong>
    ${i.price != null ? ` — ~${Number(i.price).toFixed(2)} €` : ""}
    ${mySurprise ? `<span class="badge">surprise pour moi</span>` : ""}
    <div style="margin:6px 0">
      ${safeUrl ? `<a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">Lien d'inspiration</a>` : ""}
      ${safeUrl ? `<span class="badge ${i.exact_link ? "ok" : ""}">${i.exact_link ? "lien exact" : "simple inspiration"}</span>` : ""}
    </div>
    ${i.notes ? `<div class="muted" style="margin:6px 0;white-space:pre-wrap">${esc(i.notes)}</div>` : ""}
    <div class="muted">Pour : ${who}</div>
    <div class="muted ${ageClass}" style="margin-top:6px">${vals.length
            ? "Validé par " + vals.map(v =>
            esc(v.person_id === me.id ? "moi" : v.person_name) + " le " + new Date(v.validated_at).toLocaleDateString("fr-FR")
            + (v.person_id === me.id ? ` <a href="#" data-unval="${v.id}">✕</a>` : "")).join(" · ")
            : "Ajouté par " + esc(i.added_by_name) + " le " + new Date(i.added_at).toLocaleDateString("fr-FR")}</div>
    ${rsv ? `<div style="margin-top:6px"><span class="badge">🎁 Réservé par ${esc(rsv.person_id === me.id ? "moi" : rsv.person_name)} le ${new Date(rsv.reserved_at).toLocaleDateString("fr-FR")}</span></div>` : ""}
    <div class="row" style="margin-top:8px">
      ${age >= 6 ? `<button class="small" data-val="${i.id}" style="flex:0 0 auto">✓ Approuver</button>` : ""}
      ${isRecipient ? "" : rsv
            ? (rsv.person_id === me.id ? `<button class="ghost small" data-unreserve="${rsv.id}" style="flex:0 0 auto">Annuler ma réservation</button>` : "")
            : `<button class="small" data-reserve="${i.id}" style="flex:0 0 auto">${ICON_GIFT}Réserver</button>`}
      <button class="ghost small" data-edit="${i.id}" style="flex:0 0 auto">${ICON_EDIT}Modifier</button>
      <button class="ghost small" data-del="${i.id}" style="flex:0 0 auto">${ICON_TRASH}Supprimer</button>
    </div>
  </div>`;
  }).join("");

  document.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => { location.hash = "#/idee/" + b.dataset.edit; });

  document.querySelectorAll("[data-reserve]").forEach(b => b.onclick = async () => {
    const { error } = await sb.rpc("reserve_idea", { p_idea_id: b.dataset.reserve });
    if (error) alert(error.message);
    loadIdeas();
  });

  document.querySelectorAll("[data-unreserve]").forEach(b => b.onclick = async () => {
    await sb.from("idea_reservations").delete().eq("id", b.dataset.unreserve);
    loadIdeas();
  });

  document.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    if (!confirm("Supprimer cette idée ?")) return;
    await sb.from("ideas").delete().eq("id", b.dataset.del);
    loadIdeas();
  });

  document.querySelectorAll("[data-val]").forEach(b => b.onclick = async () => {
    const { error } = await sb.rpc("validate_idea", { p_idea_id: b.dataset.val });
    if (error) alert(error.message);
    loadIdeas();
  });

  document.querySelectorAll("[data-unval]").forEach(a => a.onclick = async ev => {
    ev.preventDefault();
    await sb.from("idea_validations").delete().eq("id", a.dataset.unval);
    loadIdeas();
  });
}

// Show / hide reservation details on my own list (setting saved on the account)
$("toggleRsv").onclick = async () => {
  const { error } = await sb.rpc("set_show_reservations", { p_show: !showRsv });
  if (error) { alert(error.message); return; }
  showRsv = !showRsv;
  loadIdeas();
};

// Show / hide surprises: the ideas hidden from me (setting saved on the account)
$("toggleSup").onclick = async () => {
  const { error } = await sb.rpc("set_show_surprises", { p_show: !showSup });
  if (error) { alert(error.message); return; }
  showSup = !showSup;
  loadIdeas();
};

// ---------- Page: idea form ----------
async function openForm(id) {
  editingId = id;
  $("ideaErr").textContent = "";
  $("ideaForm").reset();
  if (!id) {
    $("formTitle").textContent = "Nouvelle idée";
    $("submitBtn").textContent = "Ajouter l'idée";
    selected = [{ id: currentList, surprise: false }];
    renderRecipients();
    return;
  }
  $("formTitle").textContent = "Modifier l'idée";
  $("submitBtn").textContent = "Enregistrer les modifications";
  const { data: i, error } = await sb.from("ideas")
          .select("*, idea_recipients(person_id, person_name, visible)").eq("id", id).single();
  if (error || !i) {
    $("ideaErr").textContent = "Idée introuvable.";
    selected = [];
    renderRecipients();
    return;
  }
  $("iName").value = i.name;
  $("iUrl").value = i.url || "";
  $("iExact").checked = !!i.exact_link;
  $("iPrice").value = i.price ?? "";
  $("iNotes").value = i.notes || "";
  // Only show people I know (other recipients are kept by the database)
  const known = allPeople();
  selected = (i.idea_recipients || [])
          .filter(r => known.some(p => p.id === r.person_id))
          .map(r => ({ id: r.person_id, surprise: !r.visible }));
  renderRecipients();
}

$("ideaForm").onsubmit = async e => {
  e.preventDefault();
  $("ideaErr").textContent = "";
  if (!selected.length) { $("ideaErr").textContent = "Choisis au moins une personne."; return; }
  const price = $("iPrice").value;
  const fields = {
    p_name: $("iName").value.trim(),
    p_url: $("iUrl").value.trim(),
    p_exact: $("iExact").checked,
    p_price: price === "" ? null : Number(price),
    p_notes: $("iNotes").value.trim() || null,
    p_recipients: selected.map(s => ({ id: s.id, visible: !s.surprise }))
  };
  const { error } = editingId
          ? await sb.rpc("update_idea", { p_id: editingId, ...fields })
          : await sb.rpc("add_idea", { p_revalidate: null, ...fields });
  if (error) { $("ideaErr").textContent = error.message; return; }
  location.hash = "#/";
};
