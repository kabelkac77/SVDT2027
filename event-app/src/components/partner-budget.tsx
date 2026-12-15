"use client";

import type { ReactNode } from "react";
import { czk } from "@/lib/finance";
import { barterLabel, type LedgerIndex } from "@/lib/partner-ledger";
import type { Data, Edition } from "@/lib/model";
import { PartnerLedger } from "./partner-ledger";

export function PartnerBudget({
  actor,
  data,
  edition,
  ledger,
  unavailable,
  selected,
  onSelect,
  onChange,
  onPartner,
  manualItems,
}: {
  actor: string;
  data: Data;
  edition: Edition;
  ledger: LedgerIndex | undefined;
  unavailable: boolean;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onChange: () => void;
  onPartner: (id: string) => void;
  manualItems?: ReactNode;
}) {
  const partners = data.prospects
    .flatMap((p) => {
      const row = ledger?.[p.id];
      const organization = data.organizations.find(
        (o) => o.id === p.organization_id,
      );
      return p.edition_id === edition.id && row && organization
        ? [{ row, name: organization.name }]
        : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name, "cs"));
  const partner = partners.find(({ row }) => row.prospect_id === selected);
  const knownBarter = partners.filter(({ row }) => row.barter_minor !== null);
  const hasUnpriced = partners.some(({ row }) => row.unpriced_barters > 0);
  return (
    <section>
      <div className="section-heading">
        <div>
          <p className="eyebrow">{edition.name}</p>
          <h1>Rozpočet</h1>
        </div>
      </div>
      {!partner && manualItems}
      {!partner && <h2>Partnerské příjmy</h2>}
      {unavailable ? (
        <p role="status">
          Partnerské příjmy se nepodařilo načíst.{" "}
          <button onClick={onChange}>Načíst znovu</button>
        </p>
      ) : ledger === undefined ? (
        <p role="status">Načítám rozpočet…</p>
      ) : !partners.length ? (
        <p>V tomto ročníku nemáš přístup k žádným partnerským příjmům.</p>
      ) : (
        <>
          <dl className="ledger-totals" aria-label="Souhrn partnerských příjmů">
            <div>
              <dt>Přijaté peníze</dt>
              <dd>
                {czk(
                  partners.reduce(
                    (sum, { row }) => sum + row.received_minor,
                    0,
                  ),
                )}
              </dd>
            </div>
            <div>
              <dt>Bartr</dt>
              <dd>
                {knownBarter.length
                  ? czk(
                      knownBarter.reduce(
                        (sum, { row }) => sum + row.barter_minor!,
                        0,
                      ),
                    )
                  : "—"}
              </dd>
              {hasUnpriced && (
                <dd className="muted small">Evidováno i plnění bez ocenění</dd>
              )}
            </div>
          </dl>
          {!partner && (
            <ul className="ledger-rows budget-partners">
              {partners.map(({ row, name }) => (
                <li key={row.prospect_id}>
                  <button
                    type="button"
                    className="partner-link"
                    onClick={() => onSelect(row.prospect_id)}
                  >
                    {name}
                  </button>
                  <span>
                    Kč {czk(row.received_minor)} · Bartr {barterLabel(row)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {partner && (
        <section aria-label={unavailable ? undefined : partner.name}>
          {!unavailable && (
            <>
              <button
                type="button"
                className="back"
                onClick={() => onSelect(null)}
              >
                ← Partnerské příjmy
              </button>
              <h2>{partner.name}</h2>
            </>
          )}
          <PartnerLedger
            key={partner.row.prospect_id}
            actor={actor}
            edition={edition.id}
            row={partner.row}
            summaryUnavailable={unavailable}
            onChange={onChange}
            onPartner={() => onPartner(partner.row.prospect_id)}
          />
        </section>
      )}
    </section>
  );
}
