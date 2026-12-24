// Private SQLite store for a NEW host. No reads from people's existing games.
// Each operation is a single statement. A second writer must reread and retry
// via the shared room API, even after a slot has wrapped.
export function sqlStore(sql) {
  sql.exec(
    'CREATE TABLE IF NOT EXISTS rooms (code TEXT NOT NULL, slot INTEGER NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(code, slot))'
  )
  return {
    load(code) {
      const [row] = sql
        .exec('SELECT rev, data FROM rooms WHERE code = ? ORDER BY rev DESC LIMIT 1', code)
        .toArray()
      if (!row) return null
      const value = JSON.parse(row.data)
      if (value.code !== code || value.secure !== true || value.revision !== row.rev)
        throw Error('Unexpected room record')
      return { value, tag: row.rev }
    },
    save(value, tag) {
      if (
        value?.secure !== true ||
        !/^[0-9a-f]{32}$/.test(value.code) ||
        !(tag === null || (Number.isSafeInteger(tag) && tag > 0))
      )
        throw Error('Unexpected room write')
      const revision = (tag ?? 0) + 1
      const rows = sql
        .exec(
          `INSERT INTO rooms (code, slot, rev, data)
   SELECT ?, ?, ?, ? WHERE (SELECT max(rev) FROM rooms WHERE code = ?) IS ?
   ON CONFLICT(code, slot) DO UPDATE SET rev = excluded.rev, data = excluded.data
   RETURNING rev`,
          value.code,
          revision % 8,
          revision,
          JSON.stringify({ ...value, revision }),
          value.code,
          tag
        )
        .toArray()
      return rows.length === 1
    },
  }
}
