// The issue window "הנפקת צ׳יפ" fills in what the residents register already
// knows (29/11/2026, Ronen): choosing "בעלים" or "שוכר" for an apartment fills
// the holder's name, mobile phone and email from the register — a renter's
// lease end date too, when the system holds one — and "פרטי המזמין" follows the
// same person. Everything stays editable, an edit applies to this issuance
// only, and NOTHING THE STAFF TYPED IS EVER REPLACED OR CLEARED.
//
// This module is the rule itself, free of React and of the database, so it can
// be tested as it is (tests/chip-registry-prefill.test.ts):
//   · a field is "typed" when it holds text that is not what the window last
//     filled in by itself (its mark);
//   · choosing a ROLE ("בעלים" / "שוכר" / "אורח") refills the block from the
//     register ONLY WHILE THE STAFF TYPED NOTHING IN IT (Ronen's rule, in his
//     words: "refills from the register only if staff have not typed anything
//     in that block yet") — every field then takes the register's value, an
//     empty one where the register has none, and "אורח", who is no person of
//     the register, empties them. Once any field of the block was typed, a
//     role switch changes the role and nothing else: no field is replaced, no
//     field is cleared, and typed text never ends up beside another person's
//     details (`untouchedBlockOnly`);
//   · choosing a NAME among several people of the role is the staff asking
//     for that person: the fields that were not typed take that person's
//     values, and every typed field stays exactly as it is.

export type RegistryRole = 'owner' | 'tenant' | 'operator';

/** One person of the residents register, of one apartment. */
export interface RegistryPerson {
  /** Stable within the apartment: `<role>:0` for the person of the apartment's
   *  own row, the id of the row for an additional owner / renter. */
  id: string;
  role: RegistryRole;
  name: string | null;
  phone: string | null;
  email: string | null;
  /** A renter's lease end (YYYY-MM-DD) when the system holds one for this
   *  person — from a paid chip order of the apartment — else null. */
  lease_end_date: string | null;
}

export interface RegistryAddress {
  street: string;
  city: string;
  zip: string;
}

/** GET /api/chips/registry-people?contact_id= */
export interface RegistryPrefill {
  contact_id: string;
  /** The register keeps ONE address per apartment row ("כתובת"), not one per
   *  person: it is read as the address of the apartment's owner. */
  address: RegistryAddress | null;
  /** Owners, renters, operator — in that order; within a role the person of
   *  the apartment's own row first, then the additional ones in their order. */
  people: RegistryPerson[];
}

/** The fields of a holder block that the register can fill. */
export const PREFILL_FIELDS = ['holderName', 'holderPhone', 'email', 'leaseEnd'] as const;
export type PrefillField = (typeof PREFILL_FIELDS)[number];
export type PrefillValues = Record<PrefillField, string>;
/** What the window itself last put in each field ('' / absent = nothing). */
export type PrefillMarks = Partial<Record<PrefillField, string>>;

const REGISTRY_ROLES: readonly string[] = ['owner', 'tenant', 'operator'];

export function isRegistryRole(role: string | null | undefined): role is RegistryRole {
  return typeof role === 'string' && REGISTRY_ROLES.includes(role);
}

/** The register's people of one role, in the register's order. */
export function registryPeopleOf(prefill: Pick<RegistryPrefill, 'people'> | null | undefined, role: string | null | undefined): RegistryPerson[] {
  if (!prefill || !isRegistryRole(role)) return [];
  return prefill.people.filter((p) => p.role === role);
}

/** The id of the person of the apartment's own row, per role. */
export function primaryPersonId(role: RegistryRole): string {
  return `${role}:0`;
}

/** The person a resident card of the window stands for — what the window knew
 *  before this module: a name and a phone, nothing else. Used while the
 *  register's people are still loading, or when they could not be loaded. */
export function personOfCard(card: { role: RegistryRole; name: string | null; phone: string | null }): RegistryPerson {
  return { id: primaryPersonId(card.role), role: card.role, name: card.name, phone: card.phone, email: null, lease_end_date: null };
}

/** What a person fills a block with ('' where the register has nothing; no
 *  person — "אורח" — fills nothing). */
export function prefillValuesOf(person: RegistryPerson | null): PrefillValues {
  return {
    holderName: person?.name?.trim() ?? '',
    holderPhone: person?.phone?.trim() ?? '',
    email: person?.email?.trim() ?? '',
    leaseEnd: person?.role === 'tenant' ? person.lease_end_date ?? '' : '',
  };
}

/** The staff typed this: there is text in the field, and it is not the text
 *  the window itself put there. */
export function isTypedByStaff(current: string, mark: string | undefined): boolean {
  return current.trim() !== '' && current !== (mark ?? '');
}

export interface PrefillResult {
  values: PrefillValues;
  marks: PrefillMarks;
  /** The fields whose value changed. */
  changed: PrefillField[];
  /** The block was left as it is because the staff typed in it (a role
   *  choice — `untouchedBlockOnly`). */
  kept: boolean;
}

/**
 * The fields of a block after a person was chosen for it (null = "אורח").
 *
 * `fields` — the fields in play; the others are returned as they came.
 * `onlyEmpty` — the late fill (the register's people arrived after the role
 * was chosen; nobody asked for it by a click): only a field that is EMPTY and
 * that the window never filled before is filled. Nothing that is shown is
 * replaced, typed or not — and a field the staff emptied stays empty.
 * `untouchedBlockOnly` — a ROLE choice: when any of the fields in play was
 * typed by the staff, the block is returned exactly as it came (`kept`).
 */
export function applyRegistryPrefill(
  current: PrefillValues,
  marks: PrefillMarks,
  person: RegistryPerson | null,
  opts: { fields?: readonly PrefillField[]; onlyEmpty?: boolean; untouchedBlockOnly?: boolean } = {},
): PrefillResult {
  const fields = opts.fields ?? PREFILL_FIELDS;
  if (opts.untouchedBlockOnly && fields.some((f) => isTypedByStaff(current[f], marks[f]))) {
    return { values: { ...current }, marks: { ...marks }, changed: [], kept: true };
  }
  const wanted = prefillValuesOf(person);
  const values: PrefillValues = { ...current };
  const nextMarks: PrefillMarks = { ...marks };
  const changed: PrefillField[] = [];
  for (const f of fields) {
    if (isTypedByStaff(current[f], marks[f])) continue; // never replaced, never cleared
    if (opts.onlyEmpty && (current[f].trim() !== '' || wanted[f] === '' || (marks[f] ?? '') !== '')) continue;
    if (values[f] !== wanted[f]) changed.push(f);
    values[f] = wanted[f];
    nextMarks[f] = wanted[f];
  }
  return { values, marks: nextMarks, changed, kept: false };
}

const sameText = (a: string | null | undefined, b: string | null | undefined): boolean =>
  (a ?? '').trim().replace(/\s+/g, ' ') === (b ?? '').trim().replace(/\s+/g, ' ');

/** The person the block stands for: the chosen one, else the role's first. */
export function chosenPerson(people: RegistryPerson[], personId: string | null | undefined): RegistryPerson | null {
  return people.find((p) => p.id === personId) ?? people[0] ?? null;
}

/**
 * The person of the register a block SHOWS: with no name yet — the chosen one
 * (else the role's first); with a name — the person of that name (the chosen
 * one first, when two share it). null when the name is somebody else's: a name
 * the staff typed for another person is not the register's person, and nothing
 * more of the register is attached to it.
 */
export function registryPersonShown(holderName: string, personId: string | null | undefined, people: RegistryPerson[]): RegistryPerson | null {
  if (holderName.trim() === '') return chosenPerson(people, personId);
  const sameName = people.filter((p) => p.name !== null && sameText(p.name, holderName));
  return sameName.find((p) => p.id === personId) ?? sameName[0] ?? null;
}

/** A renter's line of a paid chip order of the apartment that carries a lease
 *  end date. `phoneKey` is the phone in one spelling (E.164), or null. */
export interface RenterLeaseLine {
  name: string | null;
  phoneKey: string | null;
  lease_end_date: string;
}

/**
 * The lease end the system holds for THIS renter of the register: the first of
 * the lines (the caller orders them newest first) that names the same person —
 * the same phone, or the same name. The lease of another renter of the
 * apartment (an earlier one, one the register does not know) is not his.
 */
export function leaseEndForRenter(
  person: { name: string | null; phoneKey: string | null },
  lines: RenterLeaseLine[],
): string | null {
  const hit = lines.find((l) =>
    (person.phoneKey !== null && l.phoneKey !== null && person.phoneKey === l.phoneKey)
    || ((person.name ?? '').trim() !== '' && sameText(person.name, l.name)));
  return hit?.lease_end_date ?? null;
}

/**
 * The register's one address line of an apartment row, as the three fields of
 * "פרטי המזמין". Only the two shapes that cannot be misread are split:
 *   "רחוב 10, עיר 1234567" → street · city · zip
 *   "רחוב 10, עיר"         → street · city
 * Anything else stays whole in the street field — the staff sees it and edits.
 * A city of one letter, or with a digit in it, is not taken for a city.
 */
export function parseRegistryAddress(raw: string | null | undefined): RegistryAddress | null {
  const text = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (text.length < 2) return null;
  const whole: RegistryAddress = { street: text, city: '', zip: '' };
  const parts = text.split(',').map((p) => p.trim());
  if (parts.length !== 2 || parts[0].length < 2) return whole;
  const withZip = /^(\D+?)\s+(\d{7})$/.exec(parts[1]);
  if (withZip && withZip[1].trim().length >= 2) return { street: parts[0], city: withZip[1].trim(), zip: withZip[2] };
  if (/^\D{2,}$/.test(parts[1])) return { street: parts[0], city: parts[1], zip: '' };
  return whole;
}

/** The address "פרטי המזמין" starts from: the register's — which is the
 *  apartment owner's — when the first chip holder of the save is the owner the
 *  register knows. A renter, an operator and a guest have no address there. */
export function ordererAddressFor(
  holder: { role: string | null; holderName: string } | null | undefined,
  prefill: RegistryPrefill | null | undefined,
): RegistryAddress | null {
  if (!holder || !prefill || holder.role !== 'owner' || !prefill.address) return null;
  return registryPersonShown(holder.holderName, null, registryPeopleOf(prefill, 'owner')) ? prefill.address : null;
}
