const keys = [
  "investor-quantities",
  "investor-portfolio-journal",
  "investor-strategies",
  "investor-favorites",
  "investor-removed-assets",
  "investor-bank-accounts",
  "investor-positions-history-opening",
  "investor-momentum-settings",
  "investor-momentum-settings-crypto",
  "investor-momentum-settings-etf",
];
const url = "/api/profile";
const migrated = "investor-profile-migrated";
const pending = "investor-profile-pending";
type Values = Record<string, string>;
let values: Values = {};
let revision = 0;
let queue = Promise.resolve();
let failed = false;
let writing = 0;
const dirty: Values = {};

async function upload(snapshot: Values) {
  const response = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ revision, values: snapshot }),
  });
  if (!response.ok) throw new Error(String(response.status));
  revision = (await response.json()).revision;
}

export async function loadProfile() {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("profile");
  const profile = await response.json();
  revision = profile.revision;
  values = profile.values;
  const local: Values = {};
  for (const key of keys) {
    const item = localStorage.getItem(key);
    if (item !== null) local[key] = item;
  }
  const unfinished = localStorage.getItem(pending);
  if (revision === 0 || unfinished || !localStorage.getItem(migrated)) {
    const source: Values = unfinished ? JSON.parse(unfinished) : local;
    const conflicts = keys.filter(
      (key) =>
        source[key] !== undefined &&
        values[key] !== undefined &&
        source[key] !== values[key],
    );
    const journal = "investor-portfolio-journal",
      quantities = "investor-quantities";
    if (
      (source[journal] && values[quantities] && !values[journal]) ||
      (values[journal] && source[quantities] && !source[journal])
    )
      conflicts.push(journal);
    let merged = { ...values, ...source };
    if (conflicts.length) {
      localStorage.setItem(
        "investor-profile-backup-" + Date.now(),
        JSON.stringify({ source, shared: values }),
      );
      const preferLocal = window.confirm(
        "Les données de ce navigateur diffèrent du profil partagé. Une copie des deux versions est conservée dans ce navigateur. Cliquez sur OK pour utiliser les données de ce navigateur en cas de conflit, ou sur Annuler pour garder la version partagée.",
      );
      if (!preferLocal) merged = { ...source, ...values };
      const preferred = preferLocal ? source : values;
      if (preferred[quantities] && !preferred[journal]) delete merged[journal];
    }
    if (keys.some((key) => values[key] !== merged[key])) await upload(merged);
    values = merged;
    if (revision > 0) localStorage.setItem(migrated, "1");
    localStorage.removeItem(pending);
  }
  for (const key of keys) {
    if (values[key] === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, values[key]);
  }
  window.addEventListener("beforeunload", (event) => {
    if (writing) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
}

export function saveSetting(key: string, value: string) {
  if (failed) throw new Error("Synchronisation interrompue");
  if (values[key] === value && localStorage.getItem(key) === value) return;
  const snapshot = { ...values, [key]: value };
  const encoded = JSON.stringify({ ...dirty, [key]: value });
  localStorage.setItem(pending, encoded);
  localStorage.setItem(key, value);
  dirty[key] = value;
  values = snapshot;
  writing++;
  queue = queue
    .then(async () => {
      if (failed) return;
      await upload(snapshot);
      localStorage.setItem(migrated, "1");
      if (dirty[key] === value) delete dirty[key];
      if (localStorage.getItem(pending) === encoded)
        localStorage.removeItem(pending);
    })
    .catch(() => {
      failed = true;
      window.alert(
        "Enregistrement partagé interrompu. Une autre fenêtre a pu modifier les données ou le serveur est indisponible. Votre saisie reste dans ce navigateur. Rechargez la page pour résoudre le conflit.",
      );
    })
    .finally(() => {
      writing--;
    });
}

// An already open browser can predate the first import from another browser.
export function watchProfile() {
  let checking = false;
  let edited = false;
  let notified = false;
  document.addEventListener("input", () => {
    edited = true;
  });
  async function check() {
    if (document.hidden || checking || writing || failed || notified) return;
    checking = true;
    try {
      const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return;
      const latest = await response.json();
      if (
        latest.revision <= revision ||
        writing ||
        failed ||
        localStorage.getItem(pending)
      )
        return;
      notified = true;
      if (
        !edited &&
        !document.querySelector(
          'input:focus, textarea:focus, select:focus, [role="dialog"], dialog[open]',
        )
      ) {
        window.location.reload();
        return;
      }
      const button = document.createElement("button");
      button.className = "profile-update";
      button.textContent =
        "Profil modifié dans une autre fenêtre · Recharger les données";
      button.onclick = () => window.location.reload();
      document.body.append(button);
    } catch {
      // Retry when the local server becomes reachable again.
    } finally {
      checking = false;
    }
  }
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", check);
  window.setInterval(check, 3000);
}
