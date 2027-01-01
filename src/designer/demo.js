// Preview only: a finished group so the organiser's page can be seen without collecting names first.
import { LOOKS } from './catalog'
import { randomId } from './group'

const PEOPLE = [['سارة أحمد', 'سارة', 'S'], ['سالم علي', 'SALIM', 'L'], ['نور خالد', 'NOOR', 'M'], ['مريم سعيد', 'مريم', 'S'], ['عمر ناصر', 'OMAR', 'XL'], ['ليان حمد', 'LAYAN', 'M'], ['يوسف راشد', 'يوسف', 'L'], ['هند محمد', 'HIND', 'M']]
export async function makeDemo(store) {
  const code = randomId(10), key = randomId(28), { body, sleeves, rib, ribStyle, stripe, snaps, items } = LOOKS[0]
  await store.create(code, key, { kind: 'group', title: 'دفعة 2027 (مثال)', info: { organizer: 'مثال', phone: '00000000', area: '', notes: '', allow: { name: true, patch: null }, files: [] }, design: { body, sleeves, rib, ribStyle, stripe, snaps, items } })
  for (const [person, name, size] of PEOPLE) await store.join(code, randomId(12), randomId(28), { person, name, size, phone: '00000000', notes: '', patch: null })
  return { code, key }
}
