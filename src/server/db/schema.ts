import {
	pgTable,
	text,
	timestamp,
	varchar,
	uuid,
	numeric,
	pgEnum,
	bigint,
	date,
	jsonb,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: text("name"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const wallets = pgTable("wallets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// --- Sample table kept temporarily for existing postRouter/component ---
export const posts = pgTable("posts", {
	id: uuid("id").primaryKey().defaultRandom(),
	name: text("name").notNull(),
	createdAt: timestamp("created_at").defaultNow().notNull(),
});

// --- Domain enums ---
export const assetTypeEnum = pgEnum("asset_type", [
	"FII",
	"RF_PUBLIC",
	"RF_PRIVATE",
	"STOCK",
	"ETF",
	"BDR",
]);

export const txnTypeEnum = pgEnum("transaction_type", [
	"BUY",
	"SELL",
	"INCOME", // dividend/juros/JCP/cupom
	"FEE",
	"TAX",
]);

export const incomeTypeEnum = pgEnum("income_type", [
	"DIVIDEND",
	"JCP",
	"INTEREST",
	"COUPON",
	"AMORTIZATION",
]);

export const indexerEnum = pgEnum("indexer", ["CDI", "IPCA", "PRE"]);

// --- Core domain tables ---
export const assets = pgTable(
	"assets",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		ticker: varchar("ticker", { length: 32 }).notNull().unique(),
		type: assetTypeEnum("type").notNull(),
		name: text("name"),
		isin: varchar("isin", { length: 32 }),
		cnpj: varchar("cnpj", { length: 32 }),
		metadata: jsonb("metadata"), // provider-specific extra info
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
);

export const quotes = pgTable(
	"quotes",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		assetId: uuid("asset_id").notNull().references(() => assets.id),
		date: date("date").notNull(),
		open: numeric("open", { precision: 18, scale: 6 }),
		high: numeric("high", { precision: 18, scale: 6 }),
		low: numeric("low", { precision: 18, scale: 6 }),
		close: numeric("close", { precision: 18, scale: 6 }).notNull(),
		volume: bigint("volume", { mode: "number" }),
		provider: varchar("provider", { length: 32 }),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(table) => ({
		uniqAssetDate: {
			// unique (asset_id, date)
			columns: [table.assetId, table.date],
			isUnique: true,
		},
	}) as any,
);

export const dividends = pgTable(
	"dividends",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		assetId: uuid("asset_id").notNull().references(() => assets.id),
		payDate: date("pay_date").notNull(),
		valuePerShare: numeric("value_per_share", { precision: 18, scale: 8 }).notNull(),
		type: incomeTypeEnum("type").default("DIVIDEND").notNull(),
		provider: varchar("provider", { length: 32 }),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
	(table) => ({
		uniqAssetPayDate: {
			columns: [table.assetId, table.payDate, table.valuePerShare],
			isUnique: true,
		},
	}) as any,
);

export const transactions = pgTable(
	"transactions",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		walletId: uuid("wallet_id").notNull().references(() => wallets.id),
		assetId: uuid("asset_id").notNull().references(() => assets.id),
		type: txnTypeEnum("type").notNull(),
		incomeType: incomeTypeEnum("income_type"), // when type = INCOME
		quantity: numeric("quantity", { precision: 28, scale: 8 }).default("0").notNull(),
		price: numeric("price", { precision: 18, scale: 8 }).default("0").notNull(),
		fees: numeric("fees", { precision: 18, scale: 8 }).default("0").notNull(),
		taxes: numeric("taxes", { precision: 18, scale: 8 }).default("0").notNull(),
		tradeDate: timestamp("trade_date").notNull(),
		notes: text("notes"),
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
);

export const rfInstruments = pgTable(
	"rf_instruments",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		assetId: uuid("asset_id").notNull().references(() => assets.id),
		indexer: indexerEnum("indexer").notNull(), // CDI, IPCA, PRE
		rate: numeric("rate", { precision: 9, scale: 6 }).notNull(), // 1.10 for 110% CDI, or 0.065 for 6.5% a.a.
		couponRate: numeric("coupon_rate", { precision: 9, scale: 6 }),
		maturityDate: date("maturity_date").notNull(),
		isPublic: text("is_public"), // "T"/"F" or migrate to boolean if preferred later
		createdAt: timestamp("created_at").defaultNow().notNull(),
	},
);
