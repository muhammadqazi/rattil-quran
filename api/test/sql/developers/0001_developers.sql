-- Test copy of rattil-developers: a minimal Better Auth user table and api_key as in the contract
-- after the developers site's migration 0002: the day limit lives on the account
-- (user.day_limit, shared by all its keys) and api_key has no limit columns. Test users and keys; the
-- keys themselves are in test/keys.ts.
CREATE TABLE "user" (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'developer',
  banned INTEGER NOT NULL DEFAULT 0,
  day_limit INTEGER NOT NULL DEFAULT 5000,
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);
CREATE TABLE api_key (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  prefix TEXT NOT NULL,
  hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_used_on TEXT,
  revoked_at INTEGER
);
CREATE INDEX api_key_user ON api_key(user_id);

INSERT INTO "user" (id, name, email, banned, day_limit) VALUES
('user_ok', 'Test Developer', 'dev@example.test', 0, 5000),
('user_banned', 'Banned Developer', 'banned@example.test', 1, 5000),
('user_small', 'Small Developer', 'small@example.test', 0, 3);

INSERT INTO api_key (id, user_id, name, prefix, hash, created_at, last_used_on, revoked_at) VALUES
('key_00000000000000a1', 'user_ok', 'general', 'rtl_live_zutK', 'a629ef1330867240b32fa6c70d84bf80982fcc94f6a646454ca86862cb667b0b', 1760000000000, NULL, NULL),
('key_00000000000000a2', 'user_ok', 'revoked', 'rtl_live_C78Z', 'c436a331c864c5b75a22b6d3d4a8e5be4e62c2613f06e9e7d43d6bcaf5a1ad1f', 1760000000000, NULL, 1760000000000),
('key_00000000000000a3', 'user_banned', 'banned account', 'rtl_live_tYz5', 'aaf7d3db7c5205abd2b919d1b1a4f4859fec61a90a26ab2ada517f3654739675', 1760000000000, NULL, NULL),
('key_00000000000000a4', 'user_small', 'small account, first key', 'rtl_live_ilI7', 'e0d7cae3d54404b106ebc9aa0c002ddc7a00d616e757e6f6ee39eb8196b59142', 1760000000000, NULL, NULL),
('key_00000000000000a5', 'user_small', 'small account, second key', 'rtl_live_pYJq', '52af4bb5dc03bc4d85a2101981007a83fd4ca863a393d8b5e7b1c5ee05f50d6c', 1760000000000, NULL, NULL),
('key_00000000000000a6', 'user_ok', 'last used', 'rtl_live_v9Fd', '21f6afe973caaec0f4cec28d8df3450d09b35bfcf1a86448a0d03dd5b5d00e7d', 1760000000000, NULL, NULL),
('key_00000000000000a7', 'user_ok', 'cached', 'rtl_live_BKDB', '5b512041f92b2cec31b3f6e6165d5c9f5516dde5c834c83ee3b472e1dd523f2a', 1760000000000, NULL, NULL);
