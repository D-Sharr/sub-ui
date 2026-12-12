DROP TABLE IF EXISTS regions;
CREATE TABLE regions (
    id TEXT PRIMARY KEY,
    name TEXT UNIQUE,
    vless_format TEXT
);

DROP TABLE IF EXISTS items;
CREATE TABLE items (
    id TEXT PRIMARY KEY,
    region TEXT,
    v2ray_key TEXT,
    subscription_link TEXT,
    custom_header TEXT,
    os_limit TEXT
);

DROP TABLE IF EXISTS sales;
CREATE TABLE sales (
    id TEXT PRIMARY KEY,
    customer_name TEXT,
    item_id TEXT,
    start_date TEXT,
    expire_date TEXT,
    generated_sub_link TEXT UNIQUE,
    hwid TEXT,
    announce TEXT,
    announce_url TEXT,
    profile_lock TEXT,
    hide_servers INTEGER DEFAULT 0
);

DROP TABLE IF EXISTS admins;
CREATE TABLE admins (
    username TEXT PRIMARY KEY,
    password_hash TEXT
);

CREATE TABLE IF NOT EXISTS proxy_urls (
    id TEXT PRIMARY KEY,
    url TEXT UNIQUE NOT NULL,
    label TEXT DEFAULT '',
    created_at INTEGER DEFAULT (strftime('%s','now'))
);


