import { useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import { money } from "../../lib/currency";
import { isPeaCash, peaCashName, type BankAccount } from "./bankAccounts";

export function BankAccounts({
  accounts,
  onChange,
  initialEditor,
}: {
  accounts: BankAccount[];
  onChange: (accounts: BankAccount[]) => void;
  initialEditor?: BankAccount | "broker";
}) {
  const [editor, setEditor] = useState<
    BankAccount | "new" | "broker" | undefined
  >(initialEditor);
  const editing = typeof editor === "object" ? editor : undefined;
  const broker = editor === "broker" || editing?.kind === "broker";
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    const balance = Number(data.get("balance"));
    if (!name || !Number.isFinite(balance)) return;
    const account: BankAccount = {
      id: editing?.id ?? crypto.randomUUID(),
      name,
      balance,
      kind:
        data.get("kind") === "broker" || isPeaCash(name) ? "broker" : "bank",
    };
    onChange(
      editing
        ? accounts.map((item) => (item.id === editing.id ? account : item))
        : [...accounts, account],
    );
    setEditor(undefined);
  }
  const groups = [
    {
      kind: "bank",
      title: "Comptes bancaires",
      accounts: accounts.filter(({ kind }) => kind !== "broker"),
    },
    {
      kind: "broker",
      title: "Liquidités courtier",
      accounts: accounts.filter(({ kind }) => kind === "broker"),
    },
  ];

  return (
    <section
      className="portfolio-content bank-accounts"
      aria-label="Comptes et liquidités"
    >
      <div className="portfolio-section-heading">
        <h2>Comptes et liquidités</h2>
        {!editor && (
          <button
            type="button"
            className="secondary-button"
            onClick={() => setEditor("new")}
          >
            Ajouter un compte
          </button>
        )}
      </div>
      {editor && (
        <form
          key={editing?.id ?? editor?.toString()}
          className="bank-account-form"
          onSubmit={save}
          aria-label={editing ? "Modifier le compte" : "Nouveau compte"}
        >
          <h3>{editing ? "Modifier le compte" : "Nouveau compte"}</h3>
          <div className="bank-account-fields">
            <label>
              Nom du compte
              <input
                name="name"
                autoFocus={!broker}
                required
                maxLength={100}
                defaultValue={
                  editing?.name ??
                  (editor === "broker" &&
                  !accounts.some(({ name }) => isPeaCash(name))
                    ? peaCashName
                    : undefined)
                }
              />
            </label>
            <label>
              Type de compte
              <select name="kind" defaultValue={broker ? "broker" : "bank"}>
                <option value="bank">Compte bancaire</option>
                <option value="broker">Liquidités courtier / PEA</option>
              </select>
            </label>
            <label>
              Solde (€)
              <input
                name="balance"
                autoFocus={broker}
                inputMode="decimal"
                required
                type="number"
                step="0.01"
                min={-1e15}
                max={1e15}
                defaultValue={editing?.balance}
              />
            </label>
          </div>
          <div className="bank-account-submit">
            <button className="primary-button" type="submit">
              {editing ? "Enregistrer" : "Ajouter le compte"}
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => setEditor(undefined)}
            >
              Annuler
            </button>
          </div>
        </form>
      )}
      {!accounts.length && !editor && (
        <p className="portfolio-empty">Aucun compte ajouté.</p>
      )}
      {groups
        .filter((group) => group.accounts.length)
        .map((group) => (
          <section
            key={group.kind}
            className="bank-account-group"
            aria-label={group.title}
          >
            <h3>{group.title}</h3>
            <ul className="bank-account-list">
              {[...group.accounts]
                .sort((a, b) => a.name.localeCompare(b.name, "fr"))
                .map((account) => (
                  <li key={account.id}>
                    <span>{account.name}</span>
                    <strong>{money(account.balance)}</strong>
                    <div className="bank-account-actions">
                      <button
                        type="button"
                        className="secondary-button"
                        aria-label={`Modifier ${account.name}`}
                        title="Modifier"
                        onClick={() => setEditor(account)}
                      >
                        <Icon name="edit" size={16} />
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        aria-label={`Supprimer ${account.name}`}
                        title="Supprimer"
                        onClick={() => {
                          onChange(
                            accounts.filter((item) => item.id !== account.id),
                          );
                          if (editing?.id === account.id) setEditor(undefined);
                        }}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          </section>
        ))}
    </section>
  );
}
