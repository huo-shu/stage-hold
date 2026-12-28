// Apache-2.0. An advisory sidecar: no imports, writes or winner selection.
export function assess(plan, backup, announcement) {
  const stop = reason => ({ action: 'HOLD', reason, next: 0 })
  const valid = id => typeof id === 'string' && id.length > 0 && id.trim() === id
  const same = (a,b) => a.length === b.length && a.every((v,i) => v === b[i])
  if (![plan, backup, announcement].every(x => x && x.live === true &&
    valid(x.session) && valid(x.revision) &&
    x.session === plan.session && x.revision === plan.revision)) return stop('session')
  const { seats, quotas, award, cap } = plan
  if (!Array.isArray(seats) || !seats.every(valid) || new Set(seats).size !== seats.length ||
      !Number.isSafeInteger(cap) || cap < 1 || !quotas || Array.isArray(quotas) ||
      !valid(award) || !Object.hasOwn(quotas, award)) return stop('plan')
  const left = new Map(Object.entries(quotas))
  let committed = 0
  for (const [name, count] of left) {
    if (!valid(name) || !Number.isSafeInteger(count) || count < 1) return stop('plan')
    committed += count
  }
  if (committed > seats.length) return stop('overbooked')
  if (!Array.isArray(backup.batches) || !Array.isArray(announcement.batches) ||
      backup.batches.length !== announcement.batches.length) return stop('checkpoint')
  const eligible = new Set(seats)
  for (const [i, b] of backup.batches.entries()) {
    const live = announcement.batches[i]
    if (!b || !live || !left.has(b.award) || live.award !== b.award ||
        !Array.isArray(b.ids) || !Array.isArray(live.ids) ||
        !same(b.ids,live.ids)) return stop('checkpoint')
    const n = left.get(b.award)
    if (!n || b.ids.length !== Math.min(n,cap)) return stop('batch size')
    for (const id of b.ids) if (!eligible.delete(id)) return stop('seat')
    left.set(b.award, n-b.ids.length)
  }
  const next = Math.min(cap,left.get(award))
  return { action: next ? 'READY' : 'CLOSE_AWARD', next, eligible: eligible.size }
}

export function fixture() {
  const header = {live:true, session:'hall-B-run-2', revision:'seats-07'}
  const seats = Array.from({length:120},(_,i)=>'A'+String(i+1).padStart(3,'0'))
  const plan = {...header, seats, quotas:{gold:13}, award:'gold', cap:12}
  const backup = {...header, batches:[{award:'gold',ids:seats.slice(0,12)}]}
  return [plan, backup, structuredClone(backup)]
}

