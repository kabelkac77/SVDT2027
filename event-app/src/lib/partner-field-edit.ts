import { PartnerWriteRejected } from "./backend";
import {
  partnerOwnerAdminRequired,
  partnerWriteScope,
  validatePartner,
  type PartnerInput,
} from "./model";

export type PartnerFieldKey = Exclude<
  keyof PartnerInput,
  "id" | "version" | "organization_version" | "organization_id"
>;

type FieldWrite = {
  input: PartnerInput;
  scope: "edition" | "profile";
  requestId: string;
  confirmed?: boolean;
};

export type PartnerFieldEdit = {
  expected: string;
  pending?: FieldWrite;
};

function version(input: PartnerInput, scope: FieldWrite["scope"]) {
  const value =
    scope === "profile" ? input.organization_version : input.version;
  if (value === undefined)
    throw Error("Aktuální verzi údaje se nepodařilo načíst.");
  return value;
}

export async function cancelPartnerFieldEdit(
  edit: PartnerFieldEdit,
  read: () => Promise<PartnerInput>,
) {
  const pending = edit.pending;
  if (!pending) return;
  const current = await read();
  // The original request might still commit against the version it started on.
  if (version(current, pending.scope) <= version(pending.input, pending.scope))
    throw Error(
      "Výsledek původního zápisu zatím není známý. Zkus Zrušit znovu. K dokončení úpravy použij Uložit.",
    );
  edit.pending = undefined;
}

export async function savePartnerFieldEdit({
  current,
  key,
  value,
  edit,
  write,
  read,
}: {
  current: PartnerInput;
  key: PartnerFieldKey;
  value: string;
  edit: PartnerFieldEdit;
  write: (write: FieldWrite) => Promise<unknown>;
  read: () => Promise<PartnerInput>;
}) {
  async function confirm(writeRequest: FieldWrite, replay = false) {
    try {
      if (!writeRequest.confirmed) {
        await write(writeRequest);
        writeRequest.confirmed = true;
      }
    } catch (error) {
      // Session and permission failures can occur before consulting receipts.
      if (error instanceof PartnerWriteRejected) {
        if (
          error.message === partnerOwnerAdminRequired ||
          (error.code !== "42501" &&
            !(replay && error.code.startsWith("SVDT_SESSION_")))
        )
          edit.pending = undefined;
        throw error;
      }
      throw Error(
        "Uložení se nepodařilo ověřit. Další Uložit nejprve ověří původní zápis.",
      );
    }
    const saved = await read();
    if (
      version(saved, writeRequest.scope) <=
      version(writeRequest.input, writeRequest.scope)
    )
      throw Error(
        "Zápis byl potvrzen. Aktuální hodnotu se nepodařilo načíst. Zkus Uložit znovu.",
      );
    edit.pending = undefined;
    return saved;
  }

  const pending = edit.pending;
  if (pending) {
    // The full scoped payload and request ID belong to the first submission.
    // Resolve it before using the latest draft, even if it matches the original value.
    current = await confirm(pending, true);
    if (value === pending.input[key]) return;
    if (
      version(current, pending.scope) !==
      version(pending.input, pending.scope) + 1
    )
      throw Error("VERSION_CONFLICT");
    edit.expected = current[key] ?? "";
  }

  if ((current[key] ?? "") !== edit.expected) throw Error("VERSION_CONFLICT");
  const input = { ...current, [key]: value };
  const scope = partnerWriteScope(current, input);
  if (!scope) return;
  if (scope === "both") throw Error("Neplatná rychlá úprava partnera.");
  validatePartner(input, scope);
  const writeRequest = { input, scope, requestId: crypto.randomUUID() };
  edit.pending = writeRequest;
  await confirm(writeRequest);
}
