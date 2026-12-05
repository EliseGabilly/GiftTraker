// Loads the HTML partials into the page, then the scripts in order.
// Needs an HTTP server (fetch does not work from file://): see README.

const SCRIPTS = ["core", "app", "community", "auth"]; // order matters: auth.js starts the app, so it goes last

async function includePartials() {
  const slots = [...document.querySelectorAll("[data-include]")];
  const htmls = await Promise.all(slots.map(async s => {
    const res = await fetch(s.dataset.include);
    if (!res.ok) throw new Error(res.status + " " + s.dataset.include);
    return res.text();
  }));
  slots.forEach((s, i) => { s.insertAdjacentHTML("afterend", htmls[i]); s.remove(); });
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = src;
    el.onload = resolve;
    el.onerror = () => reject(new Error("Cannot load " + src));
    document.body.appendChild(el);
  });
}

(async () => {
  try {
    await includePartials();
    for (const name of SCRIPTS) await loadScript(`js/${name}.js`);
  } catch (e) {
    document.querySelector("main").innerHTML = `<p class="err">Loading error: ${e.message}</p>`;
  }
})();
