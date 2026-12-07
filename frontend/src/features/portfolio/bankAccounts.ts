export type BankAccount = {
  id: string;
  name: string;
  balance: number;
  kind?: "bank" | "broker";
};
export const bankAccountsKey = "investor-bank-accounts";
export const peaCashName = "BoursoBank PEA reste";

export function isPeaCash(name: string) {
  return (
    name.trim().replace(/\s+/g, " ").toLowerCase() === peaCashName.toLowerCase()
  );
}

export function readBankAccounts(): BankAccount[] {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(bankAccountsKey) ?? "[]",
    );
    if (!Array.isArray(saved)) return [];
    const ids = new Set<string>();
    return saved
      .filter((account): account is BankAccount => {
        if (
          !account ||
          typeof account !== "object" ||
          typeof account.id !== "string" ||
          !account.id ||
          ids.has(account.id) ||
          typeof account.name !== "string" ||
          !account.name.trim() ||
          typeof account.balance !== "number" ||
          !Number.isFinite(account.balance) ||
          Math.abs(account.balance) > 1e15
        )
          return false;
        ids.add(account.id);
        return true;
      })
      .map(({ id, name, balance, kind }) => ({
        id,
        name,
        balance,
        kind: kind === "broker" || isPeaCash(name) ? "broker" : "bank",
      }));
  } catch {
    return [];
  }
}
