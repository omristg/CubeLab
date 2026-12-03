// Run with: npm run test:rules (needs Java for the Firestore emulator)
const HOST = process.env.FIRESTORE_EMULATOR_HOST
const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-cubelab'
if (!HOST) throw new Error('Run through the emulator: npm run test:rules')
const DB = `projects/${PROJECT}/databases/(default)/documents`
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
/** An unsigned token, which only the emulator accepts. */
const token = (uid, provider = 'google.com', verified = true) => {
  const now = Math.floor(Date.now() / 1000)
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, user_id: uid, email: `${uid}@example.com`, email_verified: verified, iat: now, auth_time: now, exp: now + 3600, firebase: { sign_in_provider: provider, identities: {} } })}.`
}
const call = async (method, path, who, body) =>
  (await fetch(`http://${HOST}/v1/${path}`, { method, headers: { ...(who && { authorization: `Bearer ${who}` }), 'content-type': 'application/json' }, body: body && JSON.stringify(body) })).status
const write = (who, path, fields = { data: { stringValue: '{}' } }, at = true) =>
  call('POST', `${DB}:commit`, who, { writes: [{ update: { name: `${DB}/${path}`, fields }, ...(at && { updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }) }] })

const ann = token('ann')
const bob = token('bob')
let failed = 0
const check = async (name, allowed, status) => {
  const s = await status
  const ok = allowed ? s === 200 : s === 403 || s === 401
  if (!ok) failed++
  console.log(ok ? 'ok  ' : 'FAIL', name, s)
}
const own = 'users/ann/shards/progress'
await check('owner writes', true, write(ann, own))
await check('owner overwrites', true, write(ann, own))
await check('owner writes solves', true, write(ann, `users/ann/shards/solves-${new Date().toISOString().slice(0, 7)}`))
await check('owner writes undated solves', true, write(ann, 'users/ann/shards/solves-2000-01'))
await check('owner reads', true, call('GET', `${DB}/${own}`, ann))
await check('owner lists', true, call('GET', `${DB}/users/ann/shards`, ann))
await check('other user reads', false, call('GET', `${DB}/${own}`, bob))
await check('other user lists', false, call('GET', `${DB}/users/ann/shards`, bob))
await check('other user writes', false, write(bob, own))
await check('other user creates', false, write(bob, 'users/ann/shards/algs'))
await check('other user deletes', false, call('DELETE', `${DB}/${own}`, bob))
await check('signed out reads', false, call('GET', `${DB}/${own}`))
await check('signed out writes', false, write(undefined, own))
await check('shards across users', false, call('POST', `${DB}:runQuery`, ann, { structuredQuery: { from: [{ collectionId: 'shards', allDescendants: true }] } }))
await check('anonymous provider', false, write(token('ann', 'anonymous'), own))
await check('password provider reads', false, call('GET', `${DB}/${own}`, token('ann', 'password')))
await check('unverified email', false, write(token('ann', 'google.com', false), own))
await check('far future month', false, write(ann, `users/ann/shards/solves-${new Date().getUTCFullYear() + 2}-01`))
await check('old month', false, write(ann, 'users/ann/shards/solves-2024-01'))
await check('unknown shard', false, write(ann, 'users/ann/shards/other'))
await check('bad month', false, write(ann, `users/ann/shards/solves-${new Date().getUTCFullYear()}-13`))
await check('user document', false, write(ann, 'users/ann'))
await check('other collection', false, write(ann, 'public/x'))
await check('nested path', false, write(ann, `${own}/more/x`))
await check('extra field', false, write(ann, own, { data: { stringValue: '{}' }, admin: { booleanValue: true } }))
await check('wrong type', false, write(ann, own, { data: { integerValue: '1' } }))
await check('missing time', false, write(ann, own, undefined, false))
await check('false time', false, write(ann, own, { data: { stringValue: '{}' }, at: { timestampValue: '2020-01-01T00:00:00Z' } }, false))
await check('too large', false, write(ann, own, { data: { stringValue: 'x'.repeat(200001) } }))
await check('library too large', false, write(ann, 'users/ann/shards/library', { data: { stringValue: 'x'.repeat(900001) } }))
await check('largest allowed', true, write(ann, own, { data: { stringValue: 'x'.repeat(200000) } }))
await check('largest library', true, write(ann, 'users/ann/shards/library', { data: { stringValue: 'x'.repeat(900000) } }))
await check('owner deletes', true, call('DELETE', `${DB}/${own}`, ann))
if (failed) {
  console.error(`${failed} rule checks failed`)
  process.exit(1)
}
