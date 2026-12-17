import { useState } from "react";
import { Icon } from "../../components/Icon";
import { date } from "../../lib/format";
import type { Asset } from "../../lib/types";
import { companyProfiles } from "./companyProfiles";

type Props = { asset: Asset; assets: Asset[] };

function Source({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {label}
      <Icon name="external" size={14} />
    </a>
  );
}

const labels = {
  title: "Titre",
  introduction: "Introduction",
  position: "Position sur le marché",
  competitors: "Position et concurrence",
  advantage: "Avantages et limites",
  activities: "Activités clés · une par ligne",
};
type Field = keyof typeof labels;
type Overrides = Partial<Record<Field, string>>;
const fields = Object.keys(labels) as Field[];

function readOverrides(key: string): Overrides {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "{}");
    return Object.fromEntries(
      fields
        .filter((k) => typeof data?.[k] === "string")
        .map((k) => [k, data[k]]),
    );
  } catch {
    return {};
  }
}

function paragraphs(value: string) {
  return value
    .split("\n")
    .filter((line) => line.trim())
    .map((line, i) => <p key={i}>{line}</p>);
}

export function CompanyDescription({ asset, assets }: Props) {
  const profile = companyProfiles[asset.id];
  const storageKey = "investor-company-v1:" + asset.id;
  const [saved, setSaved] = useState(() => readOverrides(storageKey));
  const [draft, setDraft] = useState<Overrides | null>(null);
  const [error, setError] = useState("");
  const defaults = {
    title: profile?.activity || asset.name,
    introduction: profile
      ? [profile.description, profile.detail].join("\n")
      : asset.summary_fr || asset.business_summary || "",
    position: profile?.position || "",
    competitors: profile?.competitors || "",
    advantage: profile?.advantage || "",
    activities: profile?.activities.join("\n") || "",
  };
  const values = { ...defaults, ...(draft ?? saved) };
  const activities = values.activities
    .split("\n")
    .filter((line) => line.trim());
  const custom = Object.keys(saved).length > 0;
  function save() {
    const changes = Object.fromEntries(
      fields
        .filter((k) => values[k] !== defaults[k])
        .map((k) => [k, values[k]]),
    );
    try {
      if (Object.keys(changes).length)
        localStorage.setItem(storageKey, JSON.stringify(changes));
      else localStorage.removeItem(storageKey);
      setSaved(changes);
      setDraft(null);
      setError("");
    } catch {
      setError(
        "Enregistrement impossible. Vérifie le stockage de ce navigateur.",
      );
    }
  }
  const peers = asset.industry
    ? assets.filter(
        (a) =>
          a.category === "stock" &&
          a.id !== asset.id &&
          a.industry === asset.industry,
      )
    : [];

  return (
    <article className="company-description">
      <div className="company-copy">
        {draft ? (
          <form
            className="company-editor"
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <h2>Modifier la fiche de {asset.name}</h2>
            <small>
              Les modifications restent dans ce navigateur. Les rubriques
              inchangées suivent les mises à jour de la fiche.
            </small>
            {fields.map((k) => (
              <label key={k}>
                {labels[k]}
                <textarea
                  rows={
                    k === "title"
                      ? 1
                      : k === "position"
                        ? 2
                        : k === "introduction"
                          ? 7
                          : 4
                  }
                  value={values[k]}
                  onChange={(event) =>
                    setDraft({ ...draft, [k]: event.target.value })
                  }
                />
              </label>
            ))}
            {error && <p role="alert">{error}</p>}
            <div className="company-tools">
              <button type="submit" className="primary-button">
                Enregistrer
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setDraft(null);
                  setError("");
                }}
              >
                Annuler
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setDraft({})}
              >
                Rétablir la fiche par défaut
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="company-tools">
              <h2>{values.title || asset.name}</h2>
              <button
                className="secondary-button"
                onClick={() => setDraft(saved)}
              >
                Modifier la fiche
              </button>
            </div>
            {values.introduction.trim() ? (
              paragraphs(values.introduction)
            ) : (
              <small>
                Décris les produits, les services et les clients de
                l’entreprise.
              </small>
            )}
            {!profile && asset.summary_fr && (
              <details>
                <summary>Voir le texte original</summary>
                <p lang="en">{asset.business_summary}</p>
              </details>
            )}
            <section>
              <h3>Position et concurrence</h3>
              {values.position && <strong>{values.position}</strong>}
              {paragraphs(values.competitors)}
              {!values.competitors.trim() && (
                <small>
                  Quels concurrents proposent une alternative et sur quels
                  marchés ?
                </small>
              )}
            </section>
            <section>
              <h3>Avantages et limites</h3>
              {values.advantage.trim() ? (
                paragraphs(values.advantage)
              ) : (
                <small>
                  Pourquoi les clients choisissent-ils cette entreprise ?
                  Qu’est-ce qui pourrait fragiliser cet avantage ?
                </small>
              )}
            </section>
            {custom && (
              <small>
                Fiche personnalisée · Enregistrée dans ce navigateur
              </small>
            )}
          </>
        )}
      </div>
      <aside className="company-activities">
        <h3>Activités clés</h3>
        {activities.length ? (
          <ul>
            {activities.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        ) : (
          <span>À compléter</span>
        )}
        {profile ? (
          <>
            <h3>Pour approfondir</h3>
            <Source href={`https://${profile.website}`} label="Site officiel" />
            <Source
              href={profile.reference}
              label={
                asset.id === "yf-2330.tw"
                  ? "Étude TrendForce"
                  : "Document de référence"
              }
            />
            {asset.id === "yf-asml.as" && (
              <Source
                href="https://www.asml.com/en/products/euv-lithography-systems"
                label="EUV et puces d’IA"
              />
            )}
            {asset.id === "yf-ho.pa" && (
              <Source
                href="https://www.thalesgroup.com/sites/default/files/2026-03/Thales%20-%20investor%20meeting%20-%20March%202026_1.pdf#page=31"
                label="Activités par métier"
              />
            )}

            <small>Source initiale · Analyse éditoriale · Décembre 2026</small>
          </>
        ) : (
          <>
            {asset.industry && (
              <>
                <h3>Branche Yahoo Finance</h3>
                <span>{asset.industry_fr || asset.industry}</span>
              </>
            )}
            {peers.length > 0 && (
              <>
                <h3>Même branche dans la liste</h3>
                <ul>
                  {peers.map((p) => (
                    <li key={p.id}>{p.name}</li>
                  ))}
                </ul>
              </>
            )}
            {asset.id.startsWith("yf-") && (
              <Source
                label="Profil Yahoo Finance"
                href={`https://finance.yahoo.com/quote/${encodeURIComponent(asset.id.slice(3).toUpperCase())}/profile/`}
              />
            )}

            <small>
              Fiche automatique · Yahoo Finance
              {asset.summary_fr && " · Traduction automatique OPUS-MT"}
              {asset.summary_date &&
                " · Résumé récupéré le " + date(asset.summary_date)}
            </small>
          </>
        )}
      </aside>
    </article>
  );
}
