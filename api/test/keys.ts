// Test keys (not real); their hashes are in test/sql/developers/0001_developers.sql. smallA and
// smallB belong to one account (user_small) with a day limit of 3; the banned key to user_banned;
// the rest to user_ok (day limit 5000).
export const KEYS = {
  "general": { id: 'key_00000000000000a1', key: 'rtl_live_zutKckHamT7yF065mEcYRCsDz4JQ6S4y' },
  "revoked": { id: 'key_00000000000000a2', key: 'rtl_live_C78ZBlBIHXjGT2v0MbT0cjO6o57N7xeH' },
  "banned": { id: 'key_00000000000000a3', key: 'rtl_live_tYz5aZHJOSjyIXkRarEwqBEfoUNpf0Ef' },
  "smallA": { id: 'key_00000000000000a4', key: 'rtl_live_ilI7dmb3ixHsGDmccK6UKuOaChhJ64ZL' },
  "smallB": { id: 'key_00000000000000a5', key: 'rtl_live_pYJqreCdpOFaFerc5yHn8mCWvTNLbSX7' },
  "lastUsed": { id: 'key_00000000000000a6', key: 'rtl_live_v9Fdvt7SLC6Xzw8w7sHGlojYWkseHa4q' },
  "cached": { id: 'key_00000000000000a7', key: 'rtl_live_BKDBnLEofV3maZs9eDqHxbUQ86r7mWn5' },
} as const;
