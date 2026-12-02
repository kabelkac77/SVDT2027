import { ledgerFixture as f, setupLedgerDatabase } from "./partner-ledger-db";

export async function setupBudgetDatabase() {
  const ledger = await setupLedgerDatabase();
  try {
    await ledger.db.query(
      `insert into svdt_finance.budget_grants(edition_id,user_id,permission)
       values ($1,$2,'write'),($1,$3,'write'),($1,$4,'read'),($5,$3,'write')`,
      [f.edition, f.vlasta, f.vojta, f.reader, f.archive],
    );
    return ledger;
  } catch (error) {
    await ledger.db.close();
    throw error;
  }
}
