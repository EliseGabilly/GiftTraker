# Listes de Noël

Static site (no build step), but it must be served over HTTP:

    python3 -m http.server 8000   # then open http://localhost:8000

Opening index.html directly (file://) will not work, because the HTML partials are loaded with fetch().
Any free static host works as-is.
