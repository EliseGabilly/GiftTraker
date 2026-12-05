// ---------- Auth ----------
$("switchBtn").onclick = () => {
  if (recovery) return;
  signup = !signup;
  $("authTitle").textContent = signup ? "Inscription" : "Connexion";
  $("authBtn").textContent = signup ? "Créer mon compte" : "Se connecter";
  $("switchBtn").textContent = signup ? "J'ai déjà un compte" : "Pas de compte ? S'inscrire";
  $("name").classList.toggle("hidden", !signup);
  $("password").autocomplete = signup ? "new-password" : "current-password";
};

$("authBtn").onclick = async () => {
  $("authErr").textContent = "";
  const email = $("email").value.trim(), password = $("password").value;
  let res;
  if (recovery) {
    if (password.length < 6) { $("authErr").textContent = "Le mot de passe doit contenir au moins 6 caractères."; return; }
    const { error } = await sb.auth.updateUser({ password });
    if (error) { $("authErr").textContent = error.message; return; }
    recovery = false;
    $("email").classList.remove("hidden");
    $("switchBtn").classList.remove("hidden");
    $("forgotBtn").classList.remove("hidden");
    $("authTitle").textContent = "Connexion";
    $("authBtn").textContent = "Se connecter";
    $("switchBtn").textContent = "Pas de compte ? S'inscrire";
    $("password").placeholder = "Mot de passe (6 caractères min.)";
    $("password").autocomplete = "current-password";
    $("password").value = "";
    $("authErr").textContent = "Mot de passe changé. Tu peux maintenant te connecter.";
    await sb.auth.signOut();
    return;
  }
  if (signup) {
    const name = $("name").value.trim();
    if (!name) { $("authErr").textContent = "Indique ton prénom."; return; }
    res = await sb.auth.signUp({ email, password, options: { data: { name } } });
    if (!res.error && !res.data.session) {
      $("authErr").textContent = "Compte créé : confirme ton email puis connecte-toi.";
      return;
    }
  } else {
    res = await sb.auth.signInWithPassword({ email, password });
  }
  if (res.error) $("authErr").textContent = res.error.message;
};

$("forgotBtn").onclick = async () => {
  $("authErr").textContent = "";
  const email = $("email").value.trim();
  if (!email) { $("authErr").textContent = "Indique ton email pour recevoir le lien."; return; }
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.href.split("#")[0]
  });
  $("authErr").textContent = error
          ? error.message
          : "Un lien de réinitialisation a été envoyé sur cet email.";
};

$("logout").onclick = () => sb.auth.signOut();

async function start(session) {
  if (recovery) return;
  const uid = session?.user?.id ?? null;
  if (uid === started) return;
  started = uid;
  if (!session) {
    me = null;
    $("app").classList.add("hidden");
    $("auth").classList.remove("hidden");
    return;
  }
  me = session.user;
  $("auth").classList.add("hidden");
  $("app").classList.remove("hidden");
  const { data: prof } = await sb.from("profiles")
          .select("name, show_reservations, show_surprises").eq("id", me.id).single();
  myName = prof?.name || me.email;
  showRsv = !!prof?.show_reservations;
  showSup = !!prof?.show_surprises;
  $("who").textContent = "Connecté : " + myName;
  currentList = me.id;
  await loadFriends();
  route();
}

// ---------- Auth state listeners (this file is loaded last, once everything above is defined) ----------

sb.auth.onAuthStateChange((event, session) => {
  setTimeout(() => {
    if (event === "PASSWORD_RECOVERY") {
      recovery = true;
      started = null;
      $("app").classList.add("hidden");
      $("auth").classList.remove("hidden");
      $("authTitle").textContent = "Nouveau mot de passe";
      $("authBtn").textContent = "Changer le mot de passe";
      $("email").classList.add("hidden");
      $("name").classList.add("hidden");
      $("switchBtn").classList.add("hidden");
      $("forgotBtn").classList.add("hidden");
      $("password").placeholder = "Nouveau mot de passe (6 caractères min.)";
      $("password").autocomplete = "new-password";
      $("password").value = "";
      $("authErr").textContent = "";
    } else {
      start(session);
    }
  }, 0);
});

sb.auth.getSession().then(({ data }) => start(data.session));
