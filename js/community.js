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
async function openManagedForm(id) {
  editingManagedId = id;
  $("managedForm").reset();
  $("mErr").textContent = managedMsg;
  managedMsg = "";
  if (!id) {
    $("managedTitle").textContent = "Nouvelle personne";
    $("mSubmit").textContent = "Créer la personne";
    $("mManagersBox").classList.add("hidden");
    $("mFamiliesBox").classList.remove("hidden");
    const { data } = await sb.rpc("my_families");
    const seen = new Map();
    (data || []).forEach(r => seen.set(r.family_id, r.family_name));
    $("managedFamilies").innerHTML = seen.size
            ? [...seen].map(([fid, fname]) => `<label class="check"><input type="checkbox" value="${fid}"> ${esc(fname)}</label>`).join("")
            : `<div class="muted">Aucune famille pour l'instant.</div>`;
    return;
  }
  $("managedTitle").textContent = "Modifier la personne";
  $("mSubmit").textContent = "Enregistrer les modifications";
  $("mFamiliesBox").classList.add("hidden");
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
  const email = $("mEmail").value.trim();
  if (!name) { $("mErr").textContent = "Indique un prénom."; return; }

  let pid = editingManagedId;
  if (!pid) {
    const fams = [...document.querySelectorAll("#managedFamilies input:checked")].map(i => i.value);
    const { data, error } = await sb.rpc("create_managed_person", { p_name: name, p_families: fams });
    if (error) { $("mErr").textContent = error.message; return; }
    pid = data;
  } else {
    const { error } = await sb.rpc("rename_managed_person", { p_id: pid, p_name: name });
    if (error) { $("mErr").textContent = error.message; return; }
  }

  if (email) {
    const { error } = await sb.rpc("add_manager", { p_person: pid, p_email: email });
    if (error) {
      // The person is created / updated: stay on their form so the email can be fixed
      await loadFriends();
      const msg = "Enregistré, mais le co-gérant n'a pas pu être ajouté : " + error.message;
      const target = "#/proche/" + pid;
      if (location.hash === target) {
        $("mErr").textContent = msg;
      } else {
        managedMsg = msg;          // shown by openManagedForm after the page change
        location.hash = target;
      }
      return;
    }
  }
  await loadFriends();
  location.hash = "#/communaute";
};
