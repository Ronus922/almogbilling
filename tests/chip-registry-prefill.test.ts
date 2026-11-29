import { describe, it, expect } from 'vitest';
import {
  applyRegistryPrefill, chosenPerson, isTypedByStaff, leaseEndForRenter, ordererAddressFor, parseRegistryAddress, personOfCard,
  prefillValuesOf, registryPeopleOf, registryPersonShown,
  type PrefillMarks, type PrefillValues, type RegistryPerson, type RegistryPrefill,
} from '@/lib/chips/registryPrefill';

// The issue window "הנפקת צ׳יפ" fills in what the residents register already
// knows (29/11/2026, Ronen). This is the rule itself — which field takes the
// register's value and which stays as the staff typed it — with no window and
// no database around it. The window (IssueChipSheet) only calls it.

const OWNER: RegistryPerson = { id: 'owner:0', role: 'owner', name: 'דנה בעלים', phone: '0501111111', email: 'dana@example.test', lease_end_date: null };
const OWNER_2: RegistryPerson = { id: 'p-2', role: 'owner', name: 'יוסי בעלים', phone: '0502222222', email: null, lease_end_date: null };
const RENTER: RegistryPerson = { id: 'tenant:0', role: 'tenant', name: 'רון שוכר', phone: '0503333333', email: 'ron@example.test', lease_end_date: '2027-03-31' };
const PREFILL: RegistryPrefill = {
  contact_id: 'c-1',
  address: { street: 'הנמל 3', city: 'חיפה', zip: '3300000' },
  people: [OWNER, OWNER_2, RENTER],
};

const EMPTY: PrefillValues = { holderName: '', holderPhone: '', email: '', leaseEnd: '' };

/** A block as the window keeps it: the four fields and what the window itself put in them. */
interface Block { values: PrefillValues; marks: PrefillMarks }
const fresh = (): Block => ({ values: { ...EMPTY }, marks: {} });
const choose = (b: Block, person: RegistryPerson | null, opts?: Parameters<typeof applyRegistryPrefill>[3]): Block => {
  const r = applyRegistryPrefill(b.values, b.marks, person, opts);
  return { values: r.values, marks: r.marks };
};
const type = (b: Block, field: keyof PrefillValues, text: string): Block => ({ ...b, values: { ...b.values, [field]: text } });
/** A ROLE button: refills the block only while nothing was typed in it. */
const switchRole = (b: Block, person: RegistryPerson | null, fields?: readonly (keyof PrefillValues)[]): Block =>
  choose(b, person, { untouchedBlockOnly: true, ...(fields ? { fields } : {}) });

describe('choosing a role fills the block from the register', () => {
  it('an owner: the name, the mobile phone and the email — and no lease date', () => {
    expect(choose(fresh(), OWNER).values).toEqual({ holderName: 'דנה בעלים', holderPhone: '0501111111', email: 'dana@example.test', leaseEnd: '' });
  });

  it('a renter: also the lease end date the system holds', () => {
    expect(choose(fresh(), RENTER).values).toEqual({ holderName: 'רון שוכר', holderPhone: '0503333333', email: 'ron@example.test', leaseEnd: '2027-03-31' });
  });

  it('what the register does not hold stays empty', () => {
    expect(choose(fresh(), OWNER_2).values).toEqual({ holderName: 'יוסי בעלים', holderPhone: '0502222222', email: '', leaseEnd: '' });
    expect(prefillValuesOf({ ...RENTER, lease_end_date: null }).leaseEnd).toBe('');
  });

  it('a lease date is a renter\'s only — never taken from a person of another role', () => {
    expect(prefillValuesOf({ ...OWNER, lease_end_date: '2027-01-01' }).leaseEnd).toBe('');
  });

  it('reports which fields changed', () => {
    const r = applyRegistryPrefill(EMPTY, {}, OWNER_2);
    expect(r.changed).toEqual(['holderName', 'holderPhone']);
  });
});

describe('switching the role — the block is refilled only while nothing was typed in it', () => {
  it('nothing typed: every field is replaced by the other person\'s — the lease date too', () => {
    const asRenter = switchRole(switchRole(fresh(), OWNER), RENTER);
    expect(asRenter.values).toEqual({ holderName: 'רון שוכר', holderPhone: '0503333333', email: 'ron@example.test', leaseEnd: '2027-03-31' });
    const back = switchRole(asRenter, OWNER);
    expect(back.values).toEqual({ holderName: 'דנה בעלים', holderPhone: '0501111111', email: 'dana@example.test', leaseEnd: '' });
  });

  it('one field typed: the switch refills NOTHING — not the typed field, and not the others', () => {
    const typed = type(switchRole(fresh(), OWNER), 'holderPhone', '0549999999');
    const r = applyRegistryPrefill(typed.values, typed.marks, RENTER, { untouchedBlockOnly: true });
    expect(r.values).toEqual({ holderName: 'דנה בעלים', holderPhone: '0549999999', email: 'dana@example.test', leaseEnd: '' });
    expect(r.changed).toEqual([]);
    expect(r.kept).toBe(true);
    // …and it stays so through every later switch.
    const later = switchRole(switchRole({ values: r.values, marks: r.marks }, OWNER), RENTER);
    expect(later.values).toEqual(r.values);
  });

  it('an edit of a filled value counts as typed — one letter is enough', () => {
    const edited = type(switchRole(fresh(), OWNER), 'holderName', 'דנה בעלים-כהן');
    expect(switchRole(edited, RENTER).values).toEqual(edited.values);
  });

  it('text typed before any role was chosen: choosing a role fills nothing', () => {
    const typedFirst = type(type(fresh(), 'holderName', 'שם שהוקלד'), 'email', 'typed@example.test');
    expect(switchRole(typedFirst, OWNER).values).toEqual({ holderName: 'שם שהוקלד', holderPhone: '', email: 'typed@example.test', leaseEnd: '' });
  });

  it('a field the staff emptied is empty, not typed: the block is untouched again and a switch refills it', () => {
    const emptied = type(switchRole(fresh(), OWNER), 'email', '');
    expect(switchRole(emptied, RENTER).values).toEqual({ holderName: 'רון שוכר', holderPhone: '0503333333', email: 'ron@example.test', leaseEnd: '2027-03-31' });
    // Typed, then deleted: the same.
    const retyped = type(type(switchRole(fresh(), OWNER), 'holderPhone', '0549999999'), 'holderPhone', '');
    expect(switchRole(retyped, RENTER).values.holderName).toBe('רון שוכר');
  });

  it('choosing the same person again changes nothing and loses nothing', () => {
    const typed = type(switchRole(fresh(), OWNER), 'email', 'other@example.test');
    const again = applyRegistryPrefill(typed.values, typed.marks, OWNER, { untouchedBlockOnly: true });
    expect(again.values).toEqual(typed.values);
    expect(again.changed).toEqual([]);
  });
});

describe('"אורח" — no person of the register', () => {
  it('fills nothing', () => {
    expect(switchRole(fresh(), null).values).toEqual(EMPTY);
  });

  it('nothing typed: what the window filled is cleared', () => {
    expect(switchRole(switchRole(fresh(), RENTER), null).values).toEqual(EMPTY);
  });

  it('something typed: nothing is cleared', () => {
    const typed = type(switchRole(fresh(), RENTER), 'holderName', 'אורח של השוכר');
    expect(switchRole(typed, null).values).toEqual(typed.values);
  });

  it('a guest\'s own details survive a switch to a register role and back', () => {
    const guest = type(type(switchRole(fresh(), null), 'holderName', 'אורח קבלה'), 'holderPhone', '0541234567');
    const asOwner = switchRole(guest, OWNER);
    expect(asOwner.values).toEqual({ holderName: 'אורח קבלה', holderPhone: '0541234567', email: '', leaseEnd: '' });
    expect(switchRole(asOwner, null).values).toEqual(asOwner.values);
  });
});

describe('several people of one role', () => {
  it('the register\'s order: the apartment\'s own row first', () => {
    expect(registryPeopleOf(PREFILL, 'owner').map((p) => p.id)).toEqual(['owner:0', 'p-2']);
    expect(registryPeopleOf(PREFILL, 'tenant').map((p) => p.id)).toEqual(['tenant:0']);
    expect(registryPeopleOf(PREFILL, 'operator')).toEqual([]);
    expect(registryPeopleOf(PREFILL, 'other')).toEqual([]);
    expect(registryPeopleOf(null, 'owner')).toEqual([]);
  });

  it('the role\'s first person is filled; choosing another NAME refills what was not typed — a typed field stays', () => {
    const owners = registryPeopleOf(PREFILL, 'owner');
    const first = switchRole(fresh(), chosenPerson(owners, null));
    expect(first.values.holderName).toBe('דנה בעלים');
    const second = choose(first, chosenPerson(owners, 'p-2'));
    expect(second.values).toEqual({ holderName: 'יוסי בעלים', holderPhone: '0502222222', email: '', leaseEnd: '' });
    // A name is asked for by the staff: per field, unlike a role switch.
    const typed = type(first, 'email', 'typed@example.test');
    const picked = applyRegistryPrefill(typed.values, typed.marks, chosenPerson(owners, 'p-2'));
    expect(picked.values).toEqual({ holderName: 'יוסי בעלים', holderPhone: '0502222222', email: 'typed@example.test', leaseEnd: '' });
    expect(picked.kept).toBe(false);
  });

  it('which name the choice shows: the chosen one, by the name on the block; none when the name is somebody else\'s', () => {
    const owners = registryPeopleOf(PREFILL, 'owner');
    expect(registryPersonShown('', null, owners)?.id).toBe('owner:0');
    expect(registryPersonShown('', 'p-2', owners)?.id).toBe('p-2');
    expect(registryPersonShown('  יוסי   בעלים ', 'owner:0', owners)?.id).toBe('p-2');
    expect(registryPersonShown('אדם אחר', 'owner:0', owners)).toBeNull();
  });
});

describe('the late fill — the register\'s people arrived after the role was chosen', () => {
  it('adds the email and the lease date to a block the residents card filled', () => {
    const card = personOfCard({ role: 'tenant', name: 'רון שוכר', phone: '0503333333' });
    expect(card).toEqual({ id: 'tenant:0', role: 'tenant', name: 'רון שוכר', phone: '0503333333', email: null, lease_end_date: null });
    const fromCard = choose(fresh(), card);
    expect(fromCard.values).toEqual({ holderName: 'רון שוכר', holderPhone: '0503333333', email: '', leaseEnd: '' });
    const late = applyRegistryPrefill(fromCard.values, fromCard.marks, RENTER, { onlyEmpty: true });
    expect(late.values).toEqual({ holderName: 'רון שוכר', holderPhone: '0503333333', email: 'ron@example.test', leaseEnd: '2027-03-31' });
    expect(late.changed).toEqual(['email', 'leaseEnd']);
  });

  it('never replaces what is shown, and never refills a field the staff emptied', () => {
    const filled = choose(fresh(), RENTER);
    const emptied = type(type(filled, 'email', ''), 'holderPhone', '0549999999');
    const late = applyRegistryPrefill(emptied.values, emptied.marks, { ...RENTER, phone: '0500000000', email: 'new@example.test' }, { onlyEmpty: true });
    expect(late.values).toEqual({ holderName: 'רון שוכר', holderPhone: '0549999999', email: '', leaseEnd: '2027-03-31' });
    expect(late.changed).toEqual([]);
  });

  it('is the same when it runs again', () => {
    const fromCard = choose(fresh(), personOfCard({ role: 'tenant', name: 'רון שוכר', phone: '0503333333' }));
    const once = choose(fromCard, RENTER, { onlyEmpty: true });
    expect(choose(once, RENTER, { onlyEmpty: true })).toEqual(once);
  });
});

describe('a block that edits saved chips: a role switch reaches the name and the phone only', () => {
  it('the chips\' email and lease date are not touched', () => {
    const saved: Block = {
      values: { holderName: 'שם שעל הצ׳יפ', holderPhone: '0507777777', email: 'chip@example.test', leaseEnd: '2026-12-10' },
      marks: { holderName: 'שם שעל הצ׳יפ', holderPhone: '0507777777' },
    };
    const r = switchRole(saved, OWNER, ['holderName', 'holderPhone']);
    expect(r.values).toEqual({ holderName: 'דנה בעלים', holderPhone: '0501111111', email: 'chip@example.test', leaseEnd: '2026-12-10' });
  });

  it('a name the staff edited on such a block: the switch touches neither the name nor the phone', () => {
    const saved: Block = {
      values: { holderName: 'שם שתוקן ביד', holderPhone: '0507777777', email: '', leaseEnd: '' },
      marks: { holderName: 'שם שעל הצ׳יפ', holderPhone: '0507777777' },
    };
    expect(switchRole(saved, OWNER, ['holderName', 'holderPhone']).values).toMatchObject({ holderName: 'שם שתוקן ביד', holderPhone: '0507777777' });
  });
});

describe('isTypedByStaff', () => {
  it('text that is not the window\'s own', () => {
    expect(isTypedByStaff('', undefined)).toBe(false);
    expect(isTypedByStaff('   ', 'x')).toBe(false);
    expect(isTypedByStaff('x', 'x')).toBe(false);
    expect(isTypedByStaff('x ', 'x')).toBe(true);
    expect(isTypedByStaff('y', undefined)).toBe(true);
    expect(isTypedByStaff('y', '')).toBe(true);
  });
});

describe('a renter\'s lease end date — only this renter\'s', () => {
  const lines = [
    { name: 'שוכר חדש', phoneKey: '+972509999999', lease_end_date: '2028-01-01' },
    { name: 'רון שוכר', phoneKey: '+972503333333', lease_end_date: '2027-03-31' },
    { name: 'רון שוכר', phoneKey: '+972503333333', lease_end_date: '2026-03-31' },
  ];

  it('the newest line of the same phone', () => {
    expect(leaseEndForRenter({ name: 'שם אחר במרשם', phoneKey: '+972503333333' }, lines)).toBe('2027-03-31');
  });

  it('or of the same name, when the phone is another', () => {
    expect(leaseEndForRenter({ name: ' רון  שוכר ', phoneKey: '+972501234567' }, lines)).toBe('2027-03-31');
    expect(leaseEndForRenter({ name: 'רון שוכר', phoneKey: null }, lines)).toBe('2027-03-31');
  });

  it('another renter\'s lease is not his', () => {
    expect(leaseEndForRenter({ name: 'דייר שלישי', phoneKey: '+972508888888' }, lines)).toBeNull();
    expect(leaseEndForRenter({ name: null, phoneKey: null }, lines)).toBeNull();
    expect(leaseEndForRenter({ name: 'רון שוכר', phoneKey: '+972503333333' }, [])).toBeNull();
  });
});

describe('the register\'s address — one line per apartment row', () => {
  it('"street, city zip" and "street, city" are split', () => {
    expect(parseRegistryAddress('דוד אלעזר 10, חיפה 3687772')).toEqual({ street: 'דוד אלעזר 10', city: 'חיפה', zip: '3687772' });
    expect(parseRegistryAddress('  הנמל 3 ,  קריית  ים ')).toEqual({ street: 'הנמל 3', city: 'קריית ים', zip: '' });
  });

  it('anything else stays whole in the street field', () => {
    expect(parseRegistryAddress('הנמל 3 חיפה')).toEqual({ street: 'הנמל 3 חיפה', city: '', zip: '' });
    expect(parseRegistryAddress('הנמל 3, כניסה ב, חיפה')).toEqual({ street: 'הנמל 3, כניסה ב, חיפה', city: '', zip: '' });
    expect(parseRegistryAddress('הנמל 3, דירה 4')).toEqual({ street: 'הנמל 3, דירה 4', city: '', zip: '' });
    expect(parseRegistryAddress('הנמל 3, חיפה 33000')).toEqual({ street: 'הנמל 3, חיפה 33000', city: '', zip: '' });
  });

  it('no address is no address', () => {
    expect(parseRegistryAddress(null)).toBeNull();
    expect(parseRegistryAddress('  ')).toBeNull();
    expect(parseRegistryAddress('א')).toBeNull();
  });
});

describe('"פרטי המזמין" — the address of the first chip holder', () => {
  it('the register\'s address, when the first holder is the owner the register knows', () => {
    expect(ordererAddressFor({ role: 'owner', holderName: 'דנה בעלים' }, PREFILL)).toEqual(PREFILL.address);
    expect(ordererAddressFor({ role: 'owner', holderName: 'יוסי בעלים' }, PREFILL)).toEqual(PREFILL.address);
    expect(ordererAddressFor({ role: 'owner', holderName: '' }, PREFILL)).toEqual(PREFILL.address);
  });

  it('no address for a renter, an operator or a guest — the register holds none for them', () => {
    expect(ordererAddressFor({ role: 'tenant', holderName: 'רון שוכר' }, PREFILL)).toBeNull();
    expect(ordererAddressFor({ role: 'operator', holderName: '' }, PREFILL)).toBeNull();
    expect(ordererAddressFor({ role: 'other', holderName: 'אורח' }, PREFILL)).toBeNull();
    expect(ordererAddressFor({ role: null, holderName: '' }, PREFILL)).toBeNull();
  });

  it('nor for an owner block that names somebody else, nor before the register loaded, nor when it has no address', () => {
    expect(ordererAddressFor({ role: 'owner', holderName: 'אדם אחר' }, PREFILL)).toBeNull();
    expect(ordererAddressFor({ role: 'owner', holderName: 'דנה בעלים' }, null)).toBeNull();
    expect(ordererAddressFor({ role: 'owner', holderName: 'דנה בעלים' }, { ...PREFILL, address: null })).toBeNull();
    expect(ordererAddressFor(undefined, PREFILL)).toBeNull();
  });
});
