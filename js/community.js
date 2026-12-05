// ---------- Page: my community ----------
async function loadCommunity() {
  $("famErr").textContent = "";
  $("managedErr").textContent = "";
  renderFriendsList();
  const [fam, mg] = await Promise.all([sb.rpc("my_families"), sb.rpc("my_managed")]);

  if (fam.error) {
    $("families").innerHTML = `<div class="err">${esc(fam.error.message)}</div>`;
  } else {
    const byFam = new Map();
    (fam.data || []).forEach(r => {
      if (!byFam.has(r.family_id)) byFam.set(r.family_id, { id: r.family_id, name: r.family_name, code: r.code, members: [] });
      byFam.get(r.family_id).members.push({ id: r.member_id, name: r.member_name, managed: r.member_managed });
    });
    const list = [...byFam.values()];
    $("families").innerHTML = list.length ? list.map(f => `<div class="card">
      <strong>${esc(f.name)}</strong>
      <div class="muted">Code pour rejoindre : <strong>${esc(f.code)}</strong></div>
      <div style="margin:8px 0">${f.members.map(m => m.id === me.id
            ? `<span class="badge">moi</span>`
            : `<button class="ghost small" data-open="${m.id}" style="margin:2px">${esc(m.name)}${m.managed ? " (sans compte)" : ""}</button>`).join(" ")}</div>
      <button class="ghost small" data-leave="${f.id}">Quitter la famille</button>
    </div>`).join("") : `<div class="muted">Aucune famille pour l'instant.</div>`;
  }

  if (mg.error) {
    $("managed").innerHTML = `<div class="err">${esc(mg.error.message)}</div>`;
  } else {
    const people = mg.data || [];
    $("managed").innerHTML = people.length ? people.map(p => `<div class="card">
      <strong>${esc(p.name)}</strong>
      <div class="muted">Géré par : ${esc(p.managers || "")}</div>
      <div class="row" style="margin-top:8px">
        <button class="ghost small" data-open="${p.id}" style="flex:0 0 auto">Voir la liste</button>
        <button class="ghost small" data-medit="${p.id}" style="flex:0 0 auto">${ICON_EDIT}Modifier</button>
        <button class="ghost small" data-mdel="${p.id}" style="flex:0 0 auto">${ICON_TRASH}Supprimer</button>
      </div>
    </div>`).join("") : `<div class="muted">Aucune personne sans compte pour l'instant.</div>`;
  }

  bindOpenButtons();

  document.querySelectorAll("[data-leave]").forEach(b => b.onclick = async () => {
    if (!confirm("Quitter cette famille ? Vous ne serez plus automatiquement amis avec ses membres.")) return;
    const { error } = await sb.rpc("leave_family", { p_id: b.dataset.leave });
    if (error) { $("famErr").textContent = error.message; return; }
    await loadFriends();
    loadCommunity();
  });

  document.querySelectorAll("[data-medit]").forEach(b => b.onclick = () => { location.hash = "#/proche/" + b.dataset.medit; });

  document.querySelectorAll("[data-mdel]").forEach(b => b.onclick = async () => {
    if (!confirm("Supprimer cette personne et les idées qui ne concernent qu'elle ?")) return;
    const { error } = await sb.rpc("delete_managed_person", { p_id: b.dataset.mdel });
    if (error) { $("managedErr").textContent = error.message; return; }
    await loadFriends();
    loadCommunity();
  });
}

$("createFamilyBtn").onclick = async () => {
  $("famErr").textContent = "";
  const { error } = await sb.rpc("create_family", { p_name: $("familyName").value });
  if (error) { $("famErr").textContent = error.message; return; }
  $("familyName").value = "";
  await loadFriends();
  loadCommunity();
};

$("joinFamilyBtn").onclick = async () => {
  $("famErr").textContent = "";
  const { error } = await sb.rpc("join_family", { p_code: $("familyCode").value });
  if (error) { $("famErr").textContent = error.message; return; }
  $("familyCode").value = "";
  await loadFriends();
  loadCommunity();
};

// ---------- Page: form for a person without an account ----------
// ---------- Generic "list + dropdown" picker (same behaviour as "Pour qui ?") ----------
// Selected items are listed with a ✕ button, the remaining ones are offered in a <select>
function createPicker(listId, selectId, addLabel, emptyText, noneText) {
  const picker = {
    options: [],   // [{ id, name }]
    selected: [],  // selected ids
    render() {
      const nameOf = id => picker.options.find(o => o.id === id)?.name || "?";
      $(listId).innerHTML = picker.selected.length ? picker.selected.map(id => `
        <div class="rcpt">
          <span style="flex:1">${esc(nameOf(id))}</span>
          <button type="button" class="ghost small" data-pick-rm="${id}" aria-label="Retirer">✕</button>
        </div>`).join("") : `<div class="muted">${picker.options.length ? emptyText : noneText}</div>`;

      const rest = picker.options.filter(o => !picker.selected.includes(o.id));
      $(selectId).innerHTML = `<option value="">${addLabel}</option>`
          + rest.map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join("");
      $(selectId).classList.toggle("hidden", !rest.length);

      $(listId).querySelectorAll("[data-pick-rm]").forEach(b => b.onclick = () => {
        picker.selected = picker.selected.filter(x => x !== b.dataset.pickRm);
        picker.render();
      });
    }
  };
  $(selectId).onchange = () => {
    const id = $(selectId).value;
    if (!id) return;
    picker.selected.push(id);
    picker.render();
  };
  return picker;
}

const familyPicker = createPicker("managedFamilies", "managedFamilySelect",
    "+ Ajouter une famille…", "Aucune famille choisie.", "Aucune famille pour l'instant.");
const coManagerPicker = createPicker("managedCoManagers", "managedCoManagerSelect",
    "+ Ajouter un co-gérant…", "Aucun co-gérant choisi.", "Aucun ami avec un compte pour l'instant.");

async function openManagedForm(id) {
  editingManagedId = id;
  $("managedForm").reset();
  $("mErr").textContent = managedMsg;
  managedMsg = "";

  // Co-manager candidates: my friends who have a real account
  coManagerPicker.options = friends.filter(f => !f.managed).map(f => ({ id: f.id, name: f.name }));
  coManagerPicker.selected = [];
  coManagerPicker.render();
  managedManagersBefore = new Set();

  // Families: all mine, pre-checked when the edited person is already a member
  const { data: fams } = await sb.rpc("my_families");
  const all = new Map();
  managedFamiliesBefore = new Set();
  (fams || []).forEach(r => {
    all.set(r.family_id, r.family_name);
    if (id && r.member_id === id) managedFamiliesBefore.add(r.family_id);
  });
  familyPicker.options = [...all].map(([fid, fname]) => ({ id: fid, name: fname }));
  familyPicker.selected = [...managedFamiliesBefore];
  familyPicker.render();

  if (!id) {
    $("managedTitle").textContent = "Nouvelle personne";
    $("mSubmit").textContent = "Créer la personne";
    $("mManagersBox").classList.add("hidden");
    return;
  }
  $("managedTitle").textContent = "Modifier la personne";
  $("mSubmit").textContent = "Enregistrer les modifications";

  // Pre-select the current co-managers (only those who are in my friends list)
  const { data: mgrs } = await sb.rpc("managed_person_managers", { p_person: id });
  managedManagersBefore = new Set((mgrs || []).map(m => m.manager_id)
      .filter(mid => coManagerPicker.options.some(o => o.id === mid)));
  coManagerPicker.selected = [...managedManagersBefore];
  coManagerPicker.render();

  const { data, error } = await sb.rpc("my_managed");

  const p = (data || []).find(x => x.id === id);
  if (error || !p) { $("mErr").textContent = "Personne introuvable."; return; }
  $("mName").value = p.name;
  $("mManagers").textContent = "Gérée par : " + (p.managers || "");
  $("mManagersBox").classList.remove("hidden");
}

$("managedForm").onsubmit = async e => {
  e.preventDefault();
  $("mErr").textContent = "";
  const name = $("mName").value.trim();
  if (!name) { $("mErr").textContent = "Indique un prénom."; return; }

  const fams = familyPicker.selected;
  const coIds = coManagerPicker.selected;

  let pid = editingManagedId;
  const failed = [];
  if (!pid) {
    const { data, error } = await sb.rpc("create_managed_person", { p_name: name, p_families: fams });
    if (error) { $("mErr").textContent = error.message; return; }
    pid = data;
  } else {
    const { error } = await sb.rpc("rename_managed_person", { p_id: pid, p_name: name });
    if (error) { $("mErr").textContent = error.message; return; }
    // Families: only apply the differences
    for (const fid of fams.filter(f => !managedFamiliesBefore.has(f))) {
      const { error } = await sb.rpc("add_managed_to_family", { p_person: pid, p_family: fid });
      if (error) failed.push(error.message);
    }
    for (const fid of [...managedFamiliesBefore].filter(f => !fams.includes(f))) {
      const { error } = await sb.rpc("remove_managed_from_family", { p_person: pid, p_family: fid });
      if (error) failed.push(error.message);
    }
  }

  // Co-managers: only apply the differences
  const nameOf = mid => friends.find(f => f.id === mid)?.name || "?";
  for (const mid of coIds.filter(m => !managedManagersBefore.has(m))) {
    const { error } = await sb.rpc("add_manager_by_id", { p_person: pid, p_manager: mid });
    if (error) failed.push(nameOf(mid) + " : " + error.message);
  }
  for (const mid of [...managedManagersBefore].filter(m => !coIds.includes(m))) {
    const { error } = await sb.rpc("remove_manager_by_id", { p_person: pid, p_manager: mid });
    if (error) failed.push(nameOf(mid) + " : " + error.message);
  }

  await loadFriends();
  if (failed.length) {
    // The person is saved: stay on their form so the problem can be fixed
    const msg = "Enregistré, mais : " + failed.join(" · ");
    const target = "#/proche/" + pid;
    if (location.hash === target) {
      $("mErr").textContent = msg;
    } else {
      managedMsg = msg; // shown by openManagedForm after the page change
      location.hash = target;
    }
    return;
  }
  location.hash = "#/communaute";
};