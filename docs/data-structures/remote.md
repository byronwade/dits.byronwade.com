# Remote Data Structure

**Maturity:** Current

A configured remote contains a name, URL, and optional push URL and is stored as JSON
in `.dits/remotes`. Saving a location establishes no authentication or access
rights. In matching source builds, experimental `sync` and `pull` receive a
single branch by fast-forward from a trusted local or HTTP(S) source. `push`
requires a local destination. `fetch-objects` imports objects without moving
refs. Standalone `fetch` and network clone are unavailable.

See [remote CLI status](../user-guide/cli-reference.md) and [`../STATUS.md`](../STATUS.md). Any serialized form not
explicitly governed by an accepted ADR and conformance corpus remains an implementation
detail.
