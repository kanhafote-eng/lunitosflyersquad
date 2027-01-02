# MondQuest tools

- `python3 tools/bundle.py` — joins the game scripts listed in `tools/scripts.txt` into one file, `app.js`
  (needs `esbuild`: `npm i -g esbuild`). Run it after every change in `js/`, then bump `?v=N` in index.html
  and the cache name in `sw.js`.
- The sources stay in `js/`. `config.js` (the owner's settings) and `js/00-i18n.js` (language) load before `app.js`.
- `js/i18n-es.js` is the Spanish dictionary (English text → Spanish). It loads only when the game is in Spanish.
