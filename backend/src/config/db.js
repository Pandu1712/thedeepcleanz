const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "thedeepcleanerz",
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  connectTimeout: 10000,
});

// Helper to run query
async function query(sql, params) {
  const [results] = await pool.execute(sql, params);
  return results;
}

// Check database connection and auto-create tables if they don't exist
async function initDb() {
  try {
    console.log("Verifying MySQL Database connection...");

    let tempConn;
    try {
      // First attempt: Connect directly to the database (good for Hostinger where DB already exists)
      tempConn = await mysql.createConnection({
        host: process.env.DB_HOST || "127.0.0.1",
        user: process.env.DB_USER || "root",
        password: process.env.DB_PASSWORD || "",
        database: process.env.DB_NAME || "thedeepcleanerz",
        port: Number(process.env.DB_PORT) || 3306,
      });
      console.log("Connected to MySQL database directly.");
    } catch (dbErr) {
      // Second attempt: If connection failed because database doesn't exist, connect without database name and create it
      if (dbErr.code === "ER_BAD_DB_ERROR") {
        console.log(
          "Database does not exist. Attempting to create database...",
        );
        tempConn = await mysql.createConnection({
          host: process.env.DB_HOST || "127.0.0.1",
          user: process.env.DB_USER || "root",
          password: process.env.DB_PASSWORD || "",
          port: Number(process.env.DB_PORT) || 3306,
        });
        await tempConn.query(
          `CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || "thedeepcleanerz"}\``,
        );
      } else {
        throw dbErr;
      }
    }
    if (tempConn) {
      await tempConn.end();
    }

    // Create categories table
    await query(`
      CREATE TABLE IF NOT EXISTS categories (
        id VARCHAR(255) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        tagline VARCHAR(255),
        emoji VARCHAR(50),
        image VARCHAR(1000) DEFAULT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Create services table
    await query(`
      CREATE TABLE IF NOT EXISTS services (
        id VARCHAR(255) PRIMARY KEY,
        categoryId VARCHAR(255) NOT NULL,
        title VARCHAR(255) NOT NULL,
        price INT NOT NULL DEFAULT 0,
        description TEXT,
        includes JSON,
        image VARCHAR(1000) DEFAULT NULL,
        plans JSON DEFAULT NULL,
        disclaimer TEXT DEFAULT NULL,
        requirements TEXT DEFAULT NULL,
        FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Create reviews table
    await query(`
      CREATE TABLE IF NOT EXISTS reviews (
        id VARCHAR(255) PRIMARY KEY,
        serviceId VARCHAR(255) NOT NULL,
        userName VARCHAR(255) NOT NULL,
        rating INT NOT NULL,
        comment TEXT,
        createdAt VARCHAR(255) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Check if precautions column exists in services, if not, add it
    try {
      const cols = await query("SHOW COLUMNS FROM services LIKE 'precautions'");
      if (!cols || cols.length === 0) {
        await query("ALTER TABLE services ADD COLUMN precautions JSON DEFAULT NULL");
        console.log("Added column 'precautions' to services table.");
      }
    } catch (e) {
      console.warn("Could not add precautions column:", e.message);
    }

    // Drop foreign key constraint on reviews table if it exists (so we can review customized/mini services)
    try {
      const constraints = await query(`
        SELECT CONSTRAINT_NAME 
        FROM information_schema.KEY_COLUMN_USAGE 
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'reviews' 
          AND COLUMN_NAME = 'serviceId' 
          AND REFERENCED_TABLE_NAME = 'services'
      `);
      if (constraints && constraints.length > 0) {
        const constraintName = constraints[0].CONSTRAINT_NAME;
        await query(`ALTER TABLE reviews DROP FOREIGN KEY ${constraintName}`);
        console.log(
          `Successfully dropped foreign key constraint '${constraintName}' from reviews table.`,
        );
      }
    } catch (e) {
      console.warn(
        "Could not drop foreign key constraint from reviews:",
        e.message,
      );
    }

    // Create bookings table
    await query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id VARCHAR(255) PRIMARY KEY,
        createdAt VARCHAR(255) NOT NULL,
        customer JSON NOT NULL,
        schedule JSON NOT NULL,
        notes TEXT,
        coupon VARCHAR(100),
        discount INT DEFAULT 0,
        total INT NOT NULL,
        items JSON NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Create users table
    await query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        phone VARCHAR(15) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        createdAt VARCHAR(255) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Verify and add addresses JSON column to users if not existing
    let userColumns = await query("SHOW COLUMNS FROM users");
    const hasAddresses = userColumns.some((c) => c.Field === "addresses");
    if (!hasAddresses) {
      await query(`
        ALTER TABLE users 
        ADD COLUMN addresses JSON DEFAULT NULL
      `);
      console.log("Altered users table to add addresses JSON column.");
    }

    // Create customized_services table
    await query(`
      CREATE TABLE IF NOT EXISTS customized_services (
        id VARCHAR(255) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        price INT NOT NULL DEFAULT 0,
        image VARCHAR(1000) DEFAULT NULL,
        plans JSON DEFAULT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Create coupons table
    await query(`
      CREATE TABLE IF NOT EXISTS coupons (
        code VARCHAR(100) PRIMARY KEY,
        discount INT NOT NULL,
        minAmount INT NOT NULL DEFAULT 0,
        expiryDate VARCHAR(100) NOT NULL,
        isActive TINYINT(1) NOT NULL DEFAULT 1
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Insert default coupons if table is empty
    try {
      const existingCoupons = await query(
        "SELECT COUNT(*) as count FROM coupons",
      );
      if (
        existingCoupons &&
        existingCoupons[0] &&
        existingCoupons[0].count === 0
      ) {
        await query(
          "INSERT INTO coupons (code, discount, minAmount, expiryDate, isActive) VALUES ('WELCOME500', 500, 1500, '2030-12-31', 1)",
        );
        await query(
          "INSERT INTO coupons (code, discount, minAmount, expiryDate, isActive) VALUES ('FESTIVE250', 250, 1000, '2030-12-31', 1)",
        );
        console.log("Inserted default coupons.");
      }
    } catch (e) {
      console.warn("Could not insert default coupons:", e.message);
    }

    // Alter table bookings to add paymentStatus and paymentId if they don't exist
    const columns = await query("SHOW COLUMNS FROM bookings");
    const hasPaymentStatus = columns.some((c) => c.Field === "paymentStatus");
    if (!hasPaymentStatus) {
      await query(`
        ALTER TABLE bookings 
        ADD COLUMN paymentStatus VARCHAR(100) DEFAULT 'Pending',
        ADD COLUMN paymentId VARCHAR(255) DEFAULT NULL
      `);
      console.log("Altered bookings table to add payment status columns.");
    }
    const hasUserId = columns.some((c) => c.Field === "userId");
    if (!hasUserId) {
      await query(`
        ALTER TABLE bookings 
        ADD COLUMN userId VARCHAR(255) DEFAULT NULL
      `);
      console.log("Altered bookings table to add userId column.");
    }

    // Alter table bookings to add technicianId column if it doesn't exist
    const hasTechnicianId = columns.some((c) => c.Field === "technicianId");
    if (!hasTechnicianId) {
      await query(`
        ALTER TABLE bookings 
        ADD COLUMN technicianId VARCHAR(255) DEFAULT NULL
      `);
      console.log("Altered bookings table to add technicianId column.");
    }

    // Alter table bookings to add jobStatus column if it doesn't exist
    const hasJobStatus = columns.some((c) => c.Field === "jobStatus");
    if (!hasJobStatus) {
      await query(`
        ALTER TABLE bookings 
        ADD COLUMN jobStatus VARCHAR(100) DEFAULT 'Pending'
      `);
      console.log("Altered bookings table to add jobStatus column.");
    }

    // Alter table bookings to add statusNote column if it doesn't exist
    const hasStatusNote = columns.some((c) => c.Field === "statusNote");
    if (!hasStatusNote) {
      await query(`
        ALTER TABLE bookings 
        ADD COLUMN statusNote VARCHAR(1000) DEFAULT NULL
      `);
      console.log("Altered bookings table to add statusNote column.");
    }

    // Alter table bookings to add before_image and after_image columns if they don't exist
    const hasBeforeImage = columns.some((c) => c.Field === "before_image");
    if (!hasBeforeImage) {
      await query(`
        ALTER TABLE bookings 
        ADD COLUMN before_image VARCHAR(1000) DEFAULT NULL,
        ADD COLUMN after_image VARCHAR(1000) DEFAULT NULL
      `);
      console.log("Altered bookings table to add before_image and after_image columns.");
    }

    // Create technicians table
    await query(`
      CREATE TABLE IF NOT EXISTS technicians (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        phone VARCHAR(15) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE DEFAULT NULL,
        specialty VARCHAR(255) DEFAULT NULL,
        status VARCHAR(100) DEFAULT 'Active',
        createdAt VARCHAR(255) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Technicians table verified/created.");

    // Verify and add lat, lng, lastPing columns to technicians if not existing
    try {
      const techCols = await query("SHOW COLUMNS FROM technicians");
      const hasLat = techCols.some((c) => c.Field === "lat");
      if (!hasLat) {
        await query(`
          ALTER TABLE technicians 
          ADD COLUMN lat DECIMAL(10, 8) DEFAULT NULL,
          ADD COLUMN lng DECIMAL(11, 8) DEFAULT NULL,
          ADD COLUMN lastPing VARCHAR(100) DEFAULT NULL
        `);
        console.log("Altered technicians table to add GPS location columns.");
      }
    } catch (e) {
      console.warn("Could not alter technicians table for GPS columns:", e.message);
    }

    // Create reschedule_logs table
    await query(`
      CREATE TABLE IF NOT EXISTS reschedule_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        bookingId VARCHAR(255) NOT NULL,
        rescheduledBy VARCHAR(255) NOT NULL,
        previousDate VARCHAR(100) DEFAULT NULL,
        previousTime VARCHAR(100) DEFAULT NULL,
        newDate VARCHAR(100) NOT NULL,
        newTime VARCHAR(100) NOT NULL,
        createdAt VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Reschedule logs table verified/created.");

    // Create visitor_locations table
    await query(`
      CREATE TABLE IF NOT EXISTS visitor_locations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        userId VARCHAR(255) NULL,
        latitude VARCHAR(100) NOT NULL,
        longitude VARCHAR(100) NOT NULL,
        timestamp VARCHAR(255) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Visitor locations table verified/created.");

    // Create settings table
    await query(`
      CREATE TABLE IF NOT EXISTS settings (
        key_name VARCHAR(255) PRIMARY KEY,
        key_value VARCHAR(255) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Settings table verified/created.");

    // Create recent_transformations table
    await query(`
      CREATE TABLE IF NOT EXISTS recent_transformations (
        id VARCHAR(50) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        location VARCHAR(255) NOT NULL,
        beforeImage TEXT NOT NULL,
        afterImage TEXT NOT NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Recent transformations table verified/created.");

    // Create blocked_dates table for holiday / date block management
    await query(`
      CREATE TABLE IF NOT EXISTS blocked_dates (
        id VARCHAR(255) PRIMARY KEY,
        date VARCHAR(50) UNIQUE NOT NULL,
        reason VARCHAR(255) DEFAULT NULL,
        createdAt VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Blocked dates table verified/created.");

    // Create inquiries table for contact & callback requests
    await query(`
      CREATE TABLE IF NOT EXISTS inquiries (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        phone VARCHAR(15) NOT NULL,
        service VARCHAR(255) NOT NULL,
        message TEXT DEFAULT NULL,
        status VARCHAR(50) DEFAULT 'New',
        createdAt VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Inquiries table verified/created.");

    // Alter table users to add role column if it doesn't exist
    userColumns = await query("SHOW COLUMNS FROM users");
    const hasRole = userColumns.some((c) => c.Field === "role");
    if (!hasRole) {
      await query(`
        ALTER TABLE users 
        ADD COLUMN role VARCHAR(50) DEFAULT 'user'
      `);
      console.log("Altered users table to add role column.");
      // Set the seeded admin role to 'admin'
      await query("UPDATE users SET role = 'admin' WHERE email = ?", [
        "thedeepcleanerz.info@gmail.com",
      ]);
    }
    const hasReferralCode = userColumns.some((c) => c.Field === "referral_code");
    if (!hasReferralCode) {
      await query(`
        ALTER TABLE users 
        ADD COLUMN referral_code VARCHAR(100) DEFAULT NULL,
        ADD COLUMN wallet_balance INT DEFAULT 0
      `);
      console.log("Altered users table to add referral_code & wallet_balance columns.");
    }

    // Insert default settings (each key independently, so a fresh install gets all of them)
    await query(`
      INSERT IGNORE INTO settings (key_name, key_value) VALUES
      ('referral_reward_amount', '200'),
      ('referral_enabled', '1'),
      ('travel_rate_per_km', '10'),
      ('travel_free_radius_km', '5')
    `);

    // settings.key_value was VARCHAR(255), which truncated long promo texts
    try {
      const settingCols = await query("SHOW COLUMNS FROM settings LIKE 'key_value'");
      if (settingCols && settingCols[0] && !/text/i.test(settingCols[0].Type)) {
        await query("ALTER TABLE settings MODIFY key_value TEXT NOT NULL");
        console.log("Widened settings.key_value to TEXT.");
      }
    } catch (e) {
      console.warn("Could not widen settings.key_value:", e.message);
    }

    // Payment / refund tracking columns on bookings
    try {
      const bCols = (await query("SHOW COLUMNS FROM bookings")).map((c) => c.Field);
      const addBookingCol = async (name, ddl) => {
        if (!bCols.includes(name)) {
          await query(`ALTER TABLE bookings ADD COLUMN ${name} ${ddl}`);
          console.log(`Added column '${name}' to bookings table.`);
        }
      };
      await addBookingCol("amountPaid", "INT DEFAULT 0");
      await addBookingCol("balancePaymentId", "VARCHAR(255) DEFAULT NULL");
      await addBookingCol("balancePaid", "INT DEFAULT 0");
      await addBookingCol("refundAmount", "INT DEFAULT NULL");
      await addBookingCol("refundedAt", "VARCHAR(100) DEFAULT NULL");
    } catch (e) {
      console.warn("Could not add payment tracking columns to bookings:", e.message);
    }

    // Referral tracking columns on users (reward is paid after the friend's first completed job)
    try {
      const uCols = (await query("SHOW COLUMNS FROM users")).map((c) => c.Field);
      if (!uCols.includes("referred_by")) {
        await query("ALTER TABLE users ADD COLUMN referred_by VARCHAR(255) DEFAULT NULL");
      }
      if (!uCols.includes("referral_rewarded")) {
        await query("ALTER TABLE users ADD COLUMN referral_rewarded TINYINT(1) NOT NULL DEFAULT 0");
      }
    } catch (e) {
      console.warn("Could not add referral tracking columns to users:", e.message);
    }

    // Alter table technicians to add password column if it doesn't exist
    const techColumns = await query("SHOW COLUMNS FROM technicians");
    const hasPassword = techColumns.some((c) => c.Field === "password");
    if (!hasPassword) {
      await query(`
        ALTER TABLE technicians 
        ADD COLUMN password VARCHAR(255) DEFAULT NULL
      `);
      console.log("Altered technicians table to add password column.");
    }

    // Alter table categories to add image if it doesn't exist
    const catColumns = await query("SHOW COLUMNS FROM categories");
    const hasImage = catColumns.some((c) => c.Field === "image");
    if (!hasImage) {
      await query(`
        ALTER TABLE categories 
        ADD COLUMN image VARCHAR(1000) DEFAULT NULL
      `);
      console.log("Altered categories table to add image column.");
    }

    const hasParentId = catColumns.some((c) => c.Field === "parentId");
    if (!hasParentId) {
      await query(`
        ALTER TABLE categories 
        ADD COLUMN parentId VARCHAR(255) DEFAULT NULL
      `);
      console.log("Altered categories table to add parentId column.");
    }

    const hasIncludes = catColumns.some((c) => c.Field === "includes");
    if (!hasIncludes) {
      await query(`
        ALTER TABLE categories 
        ADD COLUMN includes JSON DEFAULT NULL
      `);
      console.log("Altered categories table to add includes column.");
    }

    const hasCatPaymentType = catColumns.some((c) => c.Field === "payment_type");
    if (!hasCatPaymentType) {
      await query(`
        ALTER TABLE categories 
        ADD COLUMN payment_type VARCHAR(50) DEFAULT 'fixed'
      `);
      console.log("Altered categories table to add payment_type column.");
    }

    // Display order chosen by the admin (1 = shown first). Existing rows start in the order
    // the website already used, so nothing moves until the admin changes it.
    const hasSortOrder = catColumns.some((c) => c.Field === "sort_order");
    if (!hasSortOrder) {
      await query("ALTER TABLE categories ADD COLUMN sort_order INT DEFAULT 0");
      await query(
        "UPDATE categories SET sort_order = CASE id WHEN 'full-house' THEN 1 WHEN 'customized' THEN 2 WHEN 'commercial' THEN 3 WHEN 'furnished' THEN 1 WHEN 'vacant' THEN 2 WHEN 'bungalow-villa' THEN 3 ELSE 10 END",
      );
      console.log("Altered categories table to add sort_order column.");
    }

    // Alter table services to add columns if they don't exist
    const svcColumns = await query("SHOW COLUMNS FROM services");
    const hasSvcImage = svcColumns.some((c) => c.Field === "image");
    if (!hasSvcImage) {
      await query(
        "ALTER TABLE services ADD COLUMN image VARCHAR(1000) DEFAULT NULL",
      );
      console.log("Altered services table to add image column.");
    }
    const hasSvcPlans = svcColumns.some((c) => c.Field === "plans");
    if (!hasSvcPlans) {
      await query("ALTER TABLE services ADD COLUMN plans JSON DEFAULT NULL");
      console.log("Altered services table to add plans column.");
    }
    const hasSvcDisclaimer = svcColumns.some((c) => c.Field === "disclaimer");
    if (!hasSvcDisclaimer) {
      await query(
        "ALTER TABLE services ADD COLUMN disclaimer TEXT DEFAULT NULL",
      );
      console.log("Altered services table to add disclaimer column.");
    }
    const hasSvcReqs = svcColumns.some((c) => c.Field === "requirements");
    if (!hasSvcReqs) {
      await query(
        "ALTER TABLE services ADD COLUMN requirements TEXT DEFAULT NULL",
      );
      console.log("Altered services table to add requirements column.");
    }
    const hasSvcPaymentType = svcColumns.some((c) => c.Field === "payment_type");
    if (!hasSvcPaymentType) {
      await query(
        "ALTER TABLE services ADD COLUMN payment_type VARCHAR(50) DEFAULT 'full'",
      );
      console.log("Altered services table to add payment_type column.");
    }

    // Alter table customized_services to add payment_type if it doesn't exist
    const custColumns = await query("SHOW COLUMNS FROM customized_services");
    const hasCustPaymentType = custColumns.some((c) => c.Field === "payment_type");
    if (!hasCustPaymentType) {
      await query(
        "ALTER TABLE customized_services ADD COLUMN payment_type VARCHAR(50) DEFAULT 'full'",
      );
      console.log("Altered customized_services table to add payment_type column.");
    }

    // Check if initial database seeding has already been completed.
    // If completed, we NEVER re-insert missing categories, services, reviews or transformations on restart/redeploy,
    // so any deletions or modifications made in the Admin Dashboard are 100% permanent.
    let isAlreadySeeded = false;
    try {
      const seedFlag = await query(
        "SELECT key_value FROM settings WHERE key_name = 'initial_seed_completed'",
      );
      if (seedFlag && seedFlag.length > 0 && seedFlag[0].key_value === "1") {
        isAlreadySeeded = true;
      } else {
        const existingCats = await query("SELECT COUNT(*) as count FROM categories");
        const existingSvcs = await query("SELECT COUNT(*) as count FROM services");
        if (
          (existingCats && existingCats[0]?.count > 0) ||
          (existingSvcs && existingSvcs[0]?.count > 0)
        ) {
          isAlreadySeeded = true;
          await query(
            "INSERT INTO settings (key_name, key_value) VALUES ('initial_seed_completed', '1') ON DUPLICATE KEY UPDATE key_value = '1'",
          );
          console.log(
            "Existing database catalog detected. Initial seed marked completed to preserve admin deletions.",
          );
        }
      }
    } catch (e) {
      console.warn("Could not check initial_seed_completed setting:", e.message);
    }

    if (isAlreadySeeded) {
      console.log(
        "Database catalog is already initialized. Skipping default category & service seeding to preserve admin deletions and modifications.",
      );
    } else {
      console.log(
        "Blank database detected. The catalog starts empty — add categories, services and customized items from the Admin dashboard.",
      );

    // Seed default settings in settings table
    try {
      const existingSettings = await query("SELECT COUNT(*) as count FROM settings");
      if (existingSettings && existingSettings[0] && existingSettings[0].count === 0) {
        await query("INSERT INTO settings (key_name, key_value) VALUES (?, ?)", [
          "travel_rate_per_km",
          "10",
        ]);
        await query("INSERT INTO settings (key_name, key_value) VALUES (?, ?)", [
          "travel_free_radius_km",
          "5",
        ]);
        console.log("Default travel rate settings seeded.");
      }
    } catch (e) {
      console.warn("Could not seed default settings:", e.message);
    }

      // Mark initial seed as permanently completed in settings table
      try {
        await query(
          "INSERT INTO settings (key_name, key_value) VALUES ('initial_seed_completed', '1') ON DUPLICATE KEY UPDATE key_value = '1'",
        );
        console.log("Initial seed marked permanently completed in settings table.");
      } catch (e) {
        console.warn("Could not save initial_seed_completed flag:", e.message);
      }
    }
  } catch (err) {
    console.error("MySQL database initialization failed:", err.message);
    console.warn(
      "PLEASE NOTE: Verify your local MySQL server is running and the database specified in DB_NAME exists.",
    );
  }
}

// High-speed In-Memory Cache for ultra-fast API response times (< 1ms)
const memCache = new Map();
const CACHE_TTL_MS = 60 * 1000; // 1 minute fresh cache

// Data the admin edits is ALWAYS read straight from MySQL. An in-memory copy is only
// invalidated in the process that handled the edit; when the host runs several Node
// processes the others kept serving the old catalog for up to a minute after a save.
const ALWAYS_FRESH_KEYS = new Set([
  "categories",
  "services",
  "catalog",
  "customized_services",
  "recent_transformations",
  "coupons",
]);

function getCached(key) {
  if (ALWAYS_FRESH_KEYS.has(key)) return null;
  const item = memCache.get(key);
  if (item && Date.now() - item.time < CACHE_TTL_MS) {
    return item.data;
  }
  return null;
}

function setCache(key, data) {
  memCache.set(key, { data, time: Date.now() });
}

// Tolerant JSON column parser: one corrupt row must never break a whole listing
function safeJson(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value !== "string") return value;
  try {
    const parsed = JSON.parse(value);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch (e) {
    return fallback;
  }
}

// Phone numbers are stored as 10-digit Indian mobiles; older rows may carry +91/91/0 prefixes
function phoneVariants(phone) {
  const raw = String(phone || "").trim();
  const digits = raw.replace(/\D/g, "");
  const last10 = digits.slice(-10);
  const variants = new Set([raw, digits]);
  if (last10.length === 10) {
    [last10, `91${last10}`, `+91${last10}`, `0${last10}`, `+91 ${last10}`].forEach((v) => variants.add(v));
  }
  return Array.from(variants).filter(Boolean);
}

function mapBookingRow(r, logsByBooking = {}) {
  return {
    ...r,
    customer: safeJson(r.customer, {}),
    schedule: safeJson(r.schedule, {}),
    items: safeJson(r.items, []),
    jobStatus: r.jobStatus || "Pending",
    statusNote: r.statusNote || null,
    beforeImage: r.before_image || null,
    afterImage: r.after_image || null,
    amountPaid: Number(r.amountPaid) || 0,
    balancePaid: Number(r.balancePaid) || 0,
    rescheduleLogs: logsByBooking[r.id] || [],
  };
}

function notFound(message) {
  const e = new Error(message);
  e.status = 404;
  return e;
}

function invalidateCache(...keys) {
  if (keys.length === 0) {
    memCache.clear();
  } else {
    keys.forEach((k) => memCache.delete(k));
  }
}

// Database methods
module.exports = {
  pool,
  query,
  initDb,
  invalidateCache,

  // Recent Transformations
  async getRecentTransformations() {
    const cached = getCached("recent_transformations");
    if (cached) return cached;
    const rows = await query("SELECT * FROM recent_transformations ORDER BY createdAt DESC");
    setCache("recent_transformations", rows);
    return rows;
  },
  async addRecentTransformation({ id, title, location, beforeImage, afterImage }) {
    invalidateCache("recent_transformations");
    await query(
      "INSERT INTO recent_transformations (id, title, location, beforeImage, afterImage) VALUES (?, ?, ?, ?, ?)",
      [id, title || "", location || "", beforeImage || "", afterImage || ""],
    );
    return { id, title, location, beforeImage, afterImage };
  },
  async updateRecentTransformation(id, patch) {
    invalidateCache("recent_transformations");
    const rows = await query("SELECT * FROM recent_transformations WHERE id = ? LIMIT 1", [id]);
    if (!rows || rows.length === 0) throw notFound("Transformation not found.");
    const ex = rows[0];
    const v = (k) => (patch[k] !== undefined && patch[k] !== null ? patch[k] : ex[k]);
    const next = {
      title: v("title") || "",
      location: v("location") || "",
      beforeImage: v("beforeImage") || "",
      afterImage: v("afterImage") || "",
    };
    await query(
      "UPDATE recent_transformations SET title = ?, location = ?, beforeImage = ?, afterImage = ? WHERE id = ?",
      [next.title, next.location, next.beforeImage, next.afterImage, id],
    );
    return { id, ...next, createdAt: ex.createdAt };
  },
  async deleteRecentTransformation(id) {
    invalidateCache("recent_transformations");
    await query("DELETE FROM recent_transformations WHERE id = ?", [id]);
    return { id };
  },

  // Categories
  async getCategories() {
    const cached = getCached("categories");
    if (cached) return cached;
    const rows = await query("SELECT * FROM categories ORDER BY sort_order ASC");
    const result = rows
      .map((r, i) => ({
        ...r,
        paymentType: r.payment_type || "fixed",
        includes: typeof r.includes === "string" ? JSON.parse(r.includes) : r.includes || [],
        sortOrder: Number(r.sort_order) || 0,
        _row: i,
      }))
      // admin-chosen order first; ties keep the database order
      .sort((a, b) => a.sortOrder - b.sortOrder || a._row - b._row)
      .map(({ _row, ...c }) => c);
    setCache("categories", result);
    return result;
  },
  async addCategory({ id, title, tagline, emoji, image, parentId, includes, paymentType }) {
    invalidateCache("categories", "services", "catalog");
    const pType = paymentType || "fixed";
    // a new category goes to the end of its row (after its siblings)
    const existing = await query("SELECT * FROM categories");
    const siblings = existing.filter((c) => (c.parentId || null) === (parentId || null));
    const sortOrder = siblings.reduce((m, c) => Math.max(m, Number(c.sort_order) || 0), 0) + 1;
    await query(
      "INSERT INTO categories (id, title, tagline, emoji, image, parentId, includes, payment_type, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [id, title, tagline || "", emoji || "✨", image || null, parentId || null, JSON.stringify(includes || []), pType, sortOrder],
    );
    return { id, title, tagline: tagline || "", emoji: emoji || "✨", image: image || null, parentId: parentId || null, includes: includes || [], paymentType: pType, sortOrder };
  },
  async updateCategory(id, patch) {
    invalidateCache("categories", "services", "catalog");
    const rows = await query("SELECT * FROM categories WHERE id = ? LIMIT 1", [id]);
    if (!rows || rows.length === 0) throw notFound("Category not found. It may have been deleted - please refresh.");
    const ex = rows[0];
    const has = (k) => patch[k] !== undefined;
    if (has("parentId") && patch.parentId === id) {
      const e = new Error("A category cannot be its own parent.");
      e.status = 400;
      throw e;
    }
    const next = {
      title: has("title") && String(patch.title).trim() ? String(patch.title).trim() : ex.title,
      tagline: has("tagline") ? patch.tagline || "" : ex.tagline || "",
      emoji: has("emoji") ? patch.emoji || "✨" : ex.emoji || "✨",
      image: has("image") ? patch.image || null : ex.image || null,
      parentId: has("parentId") ? patch.parentId || null : ex.parentId || null,
      includes: has("includes") ? patch.includes || [] : safeJson(ex.includes, []) || [],
      paymentType: has("paymentType") && patch.paymentType ? patch.paymentType : ex.payment_type || "fixed",
    };
    await query(
      "UPDATE categories SET title = ?, tagline = ?, emoji = ?, image = ?, parentId = ?, includes = ?, payment_type = ? WHERE id = ?",
      [next.title, next.tagline, next.emoji, next.image, next.parentId, JSON.stringify(next.includes), next.paymentType, id],
    );

    // Cascade pricing mode to this category's services (and sub-categories) when it changed
    const pType = next.paymentType;
    if (patch.cascadeToServices !== false && has("paymentType") && patch.paymentType) {
      try {
        const subCats = await query("SELECT id FROM categories WHERE parentId = ?", [id]);
        const targetCatIds = [id, ...(subCats || []).map((sc) => sc.id)];
        if (pType === "custom_quote" && subCats && subCats.length > 0) {
          await query(
            `UPDATE categories SET payment_type = 'custom_quote' WHERE id IN (${subCats.map(() => "?").join(",")})`,
            subCats.map((sc) => sc.id),
          );
        }
        const placeholders = targetCatIds.map(() => "?").join(",");
        if (pType === "custom_quote") {
          await query(
            // Keep the stored price: quote mode only HIDES it from customers, so switching the
            // category back to fixed prices restores every service price instead of leaving ₹0.
            `UPDATE services SET payment_type = 'custom_quote' WHERE categoryId IN (${placeholders})`,
            targetCatIds,
          );
        } else if (pType === "fixed" || pType === "full") {
          await query(
            `UPDATE services SET payment_type = 'full' WHERE categoryId IN (${placeholders}) AND payment_type = 'custom_quote'`,
            targetCatIds,
          );
        }
      } catch (cascadeErr) {
        console.warn("Cascade category paymentType error:", cascadeErr.message);
      }
    }
    invalidateCache("categories", "services", "catalog");
    return { id, ...next };
  },
  // ids in the new display order (1st, 2nd, 3rd ...) for one row of siblings
  async reorderCategories(ids) {
    invalidateCache("categories", "services", "catalog");
    for (let i = 0; i < ids.length; i++) {
      await query("UPDATE categories SET sort_order = ? WHERE id = ?", [i + 1, ids[i]]);
    }
    return true;
  },

  async deleteCategory(id) {
    // services.categoryId has ON DELETE CASCADE, so the services go too. Sub-categories are
    // moved to the top level instead of being left pointing at a missing parent.
    await query("UPDATE categories SET parentId = NULL WHERE parentId = ?", [id]);
    await query("DELETE FROM services WHERE categoryId = ?", [id]);
    await query("DELETE FROM categories WHERE id = ?", [id]);
    invalidateCache("categories", "services", "catalog");
    return true;
  },

  async getServices() {
    const cached = getCached("services");
    if (cached) return cached;
    const rows = await query("SELECT * FROM services");
    const result = rows.map((r) => ({
      ...r,
      paymentType: r.payment_type || "full",
      includes:
        typeof r.includes === "string"
          ? JSON.parse(r.includes)
          : r.includes || [],
      plans: typeof r.plans === "string" ? JSON.parse(r.plans) : r.plans || [],
      precautions:
        typeof r.precautions === "string"
          ? JSON.parse(r.precautions)
          : r.precautions || [],
    }));
    setCache("services", result);
    return result;
  },
  async addService({
    id,
    categoryId,
    title,
    price,
    description,
    includes,
    image,
    plans,
    disclaimer,
    requirements,
    paymentType,
    precautions,
  }) {
    invalidateCache("services", "catalog");
    const incString = JSON.stringify(includes || []);
    const plansString = JSON.stringify(plans || []);
    const precautionsString = JSON.stringify(precautions || []);
    await query(
      "INSERT INTO services (id, categoryId, title, price, description, includes, image, plans, disclaimer, requirements, payment_type, precautions) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        categoryId,
        title,
        price,
        description,
        incString,
        image || null,
        plansString,
        disclaimer || null,
        requirements || null,
        paymentType || "full",
        precautionsString,
      ],
    );
    return {
      id,
      categoryId,
      title,
      price,
      description,
      includes,
      image,
      plans,
      disclaimer,
      requirements,
      paymentType: paymentType || "full",
      precautions,
    };
  },
  async updateService(id, patch) {
    invalidateCache("services", "catalog");
    const rows = await query("SELECT * FROM services WHERE id = ? LIMIT 1", [id]);
    if (!rows || rows.length === 0) throw notFound("Service not found. It may have been deleted - please refresh.");
    const ex = rows[0];
    const has = (k) => patch[k] !== undefined;
    const next = {
      categoryId: has("categoryId") && patch.categoryId ? patch.categoryId : ex.categoryId,
      title: has("title") && String(patch.title).trim() ? String(patch.title).trim() : ex.title,
      price: has("price") ? Math.max(0, Math.round(Number(patch.price) || 0)) : Number(ex.price) || 0,
      description: has("description") ? patch.description || "" : ex.description || "",
      includes: has("includes") ? patch.includes || [] : safeJson(ex.includes, []) || [],
      image: has("image") ? patch.image || null : ex.image || null,
      plans: has("plans") ? patch.plans || [] : safeJson(ex.plans, []) || [],
      disclaimer: has("disclaimer") ? patch.disclaimer || null : ex.disclaimer || null,
      requirements: has("requirements") ? patch.requirements || null : ex.requirements || null,
      paymentType: has("paymentType") && patch.paymentType ? patch.paymentType : ex.payment_type || "full",
      precautions: has("precautions") ? patch.precautions || [] : safeJson(ex.precautions, []) || [],
    };
    await query(
      "UPDATE services SET categoryId = ?, title = ?, price = ?, description = ?, includes = ?, image = ?, plans = ?, disclaimer = ?, requirements = ?, payment_type = ?, precautions = ? WHERE id = ?",
      [
        next.categoryId,
        next.title,
        next.price,
        next.description,
        JSON.stringify(next.includes),
        next.image,
        JSON.stringify(next.plans),
        next.disclaimer,
        next.requirements,
        next.paymentType,
        JSON.stringify(next.precautions),
        id,
      ],
    );
    invalidateCache("services", "catalog");
    return { id, ...next };
  },
  async deleteService(id) {
    invalidateCache("services", "catalog");
    await query("DELETE FROM services WHERE id = ?", [id]);
    return true;
  },

  // Reviews
  async getReviews(serviceId) {
    return await query(
      "SELECT * FROM reviews WHERE serviceId = ? ORDER BY createdAt DESC",
      [serviceId],
    );
  },
  async getAllReviews() {
    return await query("SELECT * FROM reviews ORDER BY createdAt DESC");
  },
  async addReview({ id, serviceId, userName, rating, comment, createdAt }) {
    const createdDate = createdAt || new Date().toISOString();
    await query(
      "INSERT INTO reviews (id, serviceId, userName, rating, comment, createdAt) VALUES (?, ?, ?, ?, ?, ?)",
      [id, serviceId, userName, Number(rating), comment, createdDate],
    );
    return { id, serviceId, userName, rating, comment, createdAt: createdDate };
  },
  async deleteReview(id) {
    await query("DELETE FROM reviews WHERE id = ?", [id]);
    return true;
  },

  // Bookings
  async getBookings() {
    const rows = await query(`
      SELECT b.*, t.name as technicianName, t.phone as technicianPhone, t.email as technicianEmail, t.specialty as technicianSpecialty, t.status as technicianStatus, t.lat as technicianLat, t.lng as technicianLng, t.lastPing as technicianLastPing
      FROM bookings b
      LEFT JOIN technicians t ON b.technicianId = t.id
      ORDER BY b.createdAt DESC, b.id DESC
    `);

    // Get all reschedule logs
    const logs = await query("SELECT * FROM reschedule_logs ORDER BY id ASC");
    const logsByBooking = {};
    logs.forEach((log) => {
      if (!logsByBooking[log.bookingId]) {
        logsByBooking[log.bookingId] = [];
      }
      logsByBooking[log.bookingId].push(log);
    });

    return rows.map((r) => ({
      ...mapBookingRow(r, logsByBooking),
      technician: r.technicianId
        ? {
            id: r.technicianId,
            name: r.technicianName,
            phone: r.technicianPhone,
            email: r.technicianEmail,
            specialty: r.technicianSpecialty,
            status: r.technicianStatus,
            lat: r.technicianLat ? Number(r.technicianLat) : null,
            lng: r.technicianLng ? Number(r.technicianLng) : null,
            lastPing: r.technicianLastPing || null,
          }
        : null,
    }));
  },
  async getBookingById(id) {
    const rows = await query(
      `SELECT b.*, t.name as technicianName, t.phone as technicianPhone
       FROM bookings b LEFT JOIN technicians t ON b.technicianId = t.id
       WHERE b.id = ? LIMIT 1`,
      [id],
    );
    if (!rows || rows.length === 0) return null;
    return mapBookingRow(rows[0]);
  },
  async findBookingByPaymentId(paymentId) {
    if (!paymentId) return null;
    const rows = await query(
      "SELECT * FROM bookings WHERE paymentId = ? OR balancePaymentId = ? LIMIT 1",
      [paymentId, paymentId],
    );
    return rows && rows.length > 0 ? mapBookingRow(rows[0]) : null;
  },
  async recordBalancePayment(id, { paymentStatus, balancePaymentId, balancePaid }) {
    await query(
      "UPDATE bookings SET paymentStatus = ?, balancePaymentId = ?, balancePaid = ? WHERE id = ?",
      [paymentStatus, balancePaymentId, Number(balancePaid) || 0, id],
    );
    return true;
  },
  // Marks a booking cancelled exactly once. Returns false if it was already cancelled
  // (prevents double refunds when cancel is clicked twice or by two people).
  async markBookingCancelled(id, { statusNote, paymentStatus, refundAmount }) {
    const res = await query(
      `UPDATE bookings SET jobStatus = 'Cancelled', statusNote = ?, paymentStatus = ?, refundAmount = ?, refundedAt = ?
       WHERE id = ? AND (jobStatus IS NULL OR jobStatus <> 'Cancelled')`,
      [statusNote || null, paymentStatus, Number(refundAmount) || 0, new Date().toISOString(), id],
    );
    return !!(res && res.affectedRows > 0);
  },
  async updateBookingMedia(id, { beforeImage, afterImage }) {
    if (beforeImage !== undefined) {
      await query("UPDATE bookings SET before_image = ? WHERE id = ?", [beforeImage || null, id]);
    }
    if (afterImage !== undefined) {
      await query("UPDATE bookings SET after_image = ? WHERE id = ?", [afterImage || null, id]);
    }
    return true;
  },
  async addBooking({
    id,
    createdAt,
    customer,
    schedule,
    notes,
    coupon,
    discount,
    total,
    items,
    paymentStatus,
    paymentId,
    userId,
    amountPaid,
  }) {
    await query(
      "INSERT INTO bookings (id, createdAt, customer, schedule, notes, coupon, discount, total, items, paymentStatus, paymentId, userId, amountPaid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        createdAt,
        JSON.stringify(customer || {}),
        JSON.stringify(schedule || {}),
        notes || "",
        coupon || null,
        Number(discount) || 0,
        Number(total) || 0,
        JSON.stringify(items || []),
        paymentStatus || "Pending",
        paymentId || null,
        userId || null,
        Number(amountPaid) || 0,
      ],
    );
    return {
      id,
      createdAt,
      customer,
      schedule,
      notes,
      coupon,
      discount,
      total,
      items,
      paymentStatus,
      paymentId,
      userId,
      amountPaid: Number(amountPaid) || 0,
    };
  },
  async deleteBooking(id) {
    await query("DELETE FROM bookings WHERE id = ?", [id]);
    return true;
  },
  async updateBookingPayment(id, paymentStatus, paymentId) {
    await query(
      "UPDATE bookings SET paymentStatus = ?, paymentId = ? WHERE id = ?",
      [paymentStatus, paymentId, id],
    );
    return true;
  },

  // Users Authentication helper methods
  async getUserByEmail(email) {
    if (!email) return null;
    const rows = await query("SELECT * FROM users WHERE LOWER(email) = ?", [
      String(email).trim().toLowerCase(),
    ]);
    return rows[0] || null;
  },
  async getUserByPhone(phone) {
    const variants = phoneVariants(phone);
    if (variants.length === 0) return null;
    const placeholders = variants.map(() => "?").join(",");
    const rows = await query(`SELECT * FROM users WHERE phone IN (${placeholders})`, variants);
    return rows[0] || null;
  },
  async getUserById(id) {
    if (!id) return null;
    const rows = await query("SELECT * FROM users WHERE id = ?", [id]);
    return rows[0] || null;
  },
  async getUsers() {
    const rows = await query(
      "SELECT id, name, phone, email, role, referral_code, wallet_balance, createdAt FROM users ORDER BY createdAt DESC",
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      email: r.email,
      role: r.role || "user",
      referralCode: r.referral_code,
      walletBalance: Number(r.wallet_balance) || 0,
      createdAt: r.createdAt,
    }));
  },
  // Atomically deducts wallet credit. Returns true only if the full amount was available.
  async deductWalletAtomic(userId, amount) {
    const amt = Math.floor(Number(amount) || 0);
    if (!userId || amt <= 0) return amt === 0;
    const res = await query(
      "UPDATE users SET wallet_balance = wallet_balance - ? WHERE id = ? AND wallet_balance >= ?",
      [amt, userId, amt],
    );
    return !!(res && res.affectedRows > 0);
  },
  async creditWalletAtomic(userId, amount) {
    const amt = Math.floor(Number(amount) || 0);
    if (!userId || amt <= 0) return false;
    await query("UPDATE users SET wallet_balance = COALESCE(wallet_balance, 0) + ? WHERE id = ?", [amt, userId]);
    return true;
  },
  async isReferralCodeTaken(code) {
    const rows = await query("SELECT id FROM users WHERE UPPER(referral_code) = ? LIMIT 1", [
      String(code || "").trim().toUpperCase(),
    ]);
    return !!(rows && rows.length > 0);
  },
  async setUserReferredBy(userId, referrerId) {
    await query("UPDATE users SET referred_by = ?, referral_rewarded = 0 WHERE id = ?", [referrerId, userId]);
    return true;
  },
  // Claims the pending referral reward exactly once; returns the referrer id or null
  async claimReferralReward(userId) {
    const rows = await query(
      "SELECT referred_by FROM users WHERE id = ? AND referred_by IS NOT NULL AND referral_rewarded = 0 LIMIT 1",
      [userId],
    );
    if (!rows || rows.length === 0) return null;
    const res = await query(
      "UPDATE users SET referral_rewarded = 1 WHERE id = ? AND referral_rewarded = 0",
      [userId],
    );
    return res && res.affectedRows > 0 ? rows[0].referred_by : null;
  },
  async updateUserPassword(userId, hashedPassword) {
    const res = await query("UPDATE users SET password = ? WHERE id = ?", [hashedPassword, userId]);
    return !!(res && res.affectedRows > 0);
  },
  async saveVisitorLocation({ userId, latitude, longitude }) {
    await query(
      "INSERT INTO visitor_locations (userId, latitude, longitude, timestamp) VALUES (?, ?, ?, ?)",
      [
        userId || null,
        String(latitude),
        String(longitude),
        new Date().toISOString(),
      ],
    );
    return true;
  },
  // Customized Services
  async getCustomizedServices() {
    const cached = getCached("customized_services");
    if (cached) return cached;
    const rows = await query("SELECT * FROM customized_services");
    const result = rows.map((r) => ({
      ...r,
      paymentType: r.payment_type || "full",
      plans: typeof r.plans === "string" ? JSON.parse(r.plans) : r.plans || [],
    }));
    setCache("customized_services", result);
    return result;
  },
  async addCustomizedService({ id, title, price, image, plans, paymentType }) {
    invalidateCache("customized_services");
    await query(
      "INSERT INTO customized_services (id, title, price, image, plans, payment_type) VALUES (?, ?, ?, ?, ?, ?)",
      [id, title || "Custom Service", Math.max(0, Math.round(Number(price) || 0)), image || null, JSON.stringify(plans || []), paymentType || "full"],
    );
    return { id, title, price: Math.max(0, Math.round(Number(price) || 0)), image: image || null, plans: plans || [], paymentType: paymentType || "full" };
  },
  async updateCustomizedService(id, patch) {
    invalidateCache("customized_services");
    const rows = await query("SELECT * FROM customized_services WHERE id = ? LIMIT 1", [id]);
    if (!rows || rows.length === 0) throw notFound("Customized service not found. It may have been deleted - please refresh.");
    const ex = rows[0];
    const has = (k) => patch[k] !== undefined;
    const next = {
      title: has("title") && String(patch.title).trim() ? String(patch.title).trim() : ex.title,
      price: has("price") ? Math.max(0, Math.round(Number(patch.price) || 0)) : Number(ex.price) || 0,
      image: has("image") ? patch.image || null : ex.image || null,
      plans: has("plans") ? patch.plans || [] : safeJson(ex.plans, []) || [],
      paymentType: has("paymentType") && patch.paymentType ? patch.paymentType : ex.payment_type || "full",
    };
    await query(
      "UPDATE customized_services SET title = ?, price = ?, image = ?, plans = ?, payment_type = ? WHERE id = ?",
      [next.title, next.price, next.image, JSON.stringify(next.plans), next.paymentType, id],
    );
    invalidateCache("customized_services");
    return { id, ...next };
  },
  async deleteCustomizedService(id) {
    invalidateCache("customized_services");
    await query("DELETE FROM customized_services WHERE id = ?", [id]);
    return true;
  },

  async getUserByReferralCode(code) {
    if (!code) return null;
    const rows = await query("SELECT * FROM users WHERE UPPER(referral_code) = ?", [code.trim().toUpperCase()]);
    return rows[0] || null;
  },
  async updateUserWallet(userId, newBalance) {
    await query("UPDATE users SET wallet_balance = ? WHERE id = ?", [newBalance, userId]);
    return true;
  },
  async updateUserAddresses(userId, addresses) {
    await query("UPDATE users SET addresses = ? WHERE id = ?", [JSON.stringify(addresses), userId]);
    return true;
  },
  async updateUserProfile(userId, { name, email, phone }) {
    const updates = [];
    const params = [];
    if (name) {
      updates.push("name = ?");
      params.push(name);
    }
    if (email) {
      updates.push("email = ?");
      params.push(email);
    }
    if (phone) {
      updates.push("phone = ?");
      params.push(phone);
    }
    if (updates.length > 0) {
      params.push(userId);
      await query(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`, params);
    }
    return true;
  },

  async createUser({ id, name, phone, email, password, referral_code, wallet_balance }) {
    const createdAt = new Date().toISOString();
    await query(
      "INSERT INTO users (id, name, phone, email, password, createdAt, referral_code, wallet_balance) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [id, name, phone, email, password, createdAt, referral_code || null, wallet_balance || 0],
    );
    return { id, name, phone, email, password, createdAt, referral_code, wallet_balance: wallet_balance || 0 };
  },

  async getAdmins() {
    const admins = await query(
      "SELECT id, name, email, phone, role, createdAt FROM users WHERE role = 'admin' ORDER BY createdAt DESC"
    );
    return admins;
  },
  async createAdmin({ name, phone, email, password }) {
    const id = "admin-" + require("crypto").randomBytes(6).toString("hex");
    const createdAt = new Date().toISOString();
    await query(
      "INSERT INTO users (id, name, phone, email, password, role, createdAt) VALUES (?, ?, ?, ?, ?, 'admin', ?)",
      [id, name, phone, email, password, createdAt]
    );
    return { id, name, phone, email, createdAt };
  },
  async updateAdmin(currentEmail, { name, phone, email, password }) {
    if (password) {
      await query(
        "UPDATE users SET name = ?, phone = ?, email = ?, password = ? WHERE email = ?",
        [name, phone, email, password, currentEmail]
      );
    } else {
      await query(
        "UPDATE users SET name = ?, phone = ? WHERE email = ?",
        [name, phone, currentEmail]
      );
      if (email !== currentEmail) {
        await query(
          "UPDATE users SET email = ? WHERE email = ?",
          [email, currentEmail]
        );
      }
    }
    return { name, phone, email };
  },
  async deleteAdmin(email) {
    await query("DELETE FROM users WHERE email = ? AND role = 'admin'", [email]);
    return true;
  },
  async getCoupons() {
    const cached = getCached("coupons");
    if (cached) return cached;
    const rows = await query("SELECT * FROM coupons ORDER BY code ASC");
    setCache("coupons", rows);
    return rows;
  },
  async addCoupon({ code, discount, minAmount, expiryDate, isActive }) {
    invalidateCache("coupons");
    await query(
      "INSERT INTO coupons (code, discount, minAmount, expiryDate, isActive) VALUES (?, ?, ?, ?, ?)",
      [
        code.toUpperCase().trim(),
        Number(discount),
        Number(minAmount),
        expiryDate,
        isActive ? 1 : 0,
      ],
    );
    return {
      code: code.toUpperCase().trim(),
      discount,
      minAmount,
      expiryDate,
      isActive,
    };
  },
  async updateCoupon(code, { discount, minAmount, expiryDate, isActive }) {
    invalidateCache("coupons");
    const res = await query(
      "UPDATE coupons SET discount = ?, minAmount = ?, expiryDate = ?, isActive = ? WHERE code = ?",
      [Number(discount) || 0, Number(minAmount) || 0, expiryDate, isActive ? 1 : 0, code],
    );
    if (!res || res.affectedRows === 0) throw notFound("Coupon not found. It may have been deleted - please refresh.");
    invalidateCache("coupons");
    return { code, discount: Number(discount) || 0, minAmount: Number(minAmount) || 0, expiryDate, isActive: isActive ? 1 : 0 };
  },
  async deleteCoupon(code) {
    invalidateCache("coupons");
    await query("DELETE FROM coupons WHERE code = ?", [code]);
    return true;
  },
  async validateCoupon(code, total) {
    const coupons = await query("SELECT * FROM coupons WHERE code = ?", [
      code.toUpperCase().trim(),
    ]);
    if (!coupons || coupons.length === 0) {
      throw new Error("Coupon code is invalid.");
    }
    const c = coupons[0];
    if (!c.isActive) {
      throw new Error("Coupon code is not active.");
    }
    const today = new Date().toISOString().split("T")[0];
    if (c.expiryDate < today) {
      throw new Error("Coupon has expired.");
    }
    if (total < c.minAmount) {
      throw new Error(
        `Minimum order amount of ₹${c.minAmount} is required to apply this coupon.`,
      );
    }
    return { code: c.code, discount: c.discount };
  },

  async getTechnicians() {
    return await query("SELECT * FROM technicians ORDER BY name ASC");
  },
  async getTechnicianById(id) {
    const res = await query(
      "SELECT * FROM technicians WHERE id = ? LIMIT 1",
      [id],
    );
    return res && res.length > 0 ? res[0] : null;
  },
  async getTechnicianByEmail(email) {
    const res = await query(
      "SELECT * FROM technicians WHERE email = ? LIMIT 1",
      [email.trim().toLowerCase()],
    );
    return res && res.length > 0 ? res[0] : null;
  },
  async getTechnicianByPhone(phone) {
    const variants = phoneVariants(phone);
    if (variants.length === 0) return null;
    const res = await query(
      `SELECT * FROM technicians WHERE phone IN (${variants.map(() => "?").join(",")}) LIMIT 1`,
      variants,
    );
    return res && res.length > 0 ? res[0] : null;
  },
  async getAvailableBookings() {
    const rows = await query(
      "SELECT * FROM bookings WHERE (technicianId IS NULL OR technicianId = '') AND (jobStatus IS NULL OR (jobStatus != 'Cancelled' AND jobStatus != 'Completed')) ORDER BY createdAt DESC, id DESC",
    );
    return (rows || []).map((b) => {
      const customer = safeJson(b.customer, {}) || {};
      const schedule = safeJson(b.schedule, {}) || {};
      const items = Array.isArray(safeJson(b.items, [])) ? safeJson(b.items, []) : [];

      // MASK PRIVATE DATA for unclaimed leads: no prices, no email, masked phone, first name only.
      // Full contact details are only visible after the technician claims the job.
      const rawPhone = String(customer.phone || "").replace(/\D/g, "");
      const maskedPhone = rawPhone.length >= 4 ? `XXXXXX${rawPhone.slice(-4)}` : "";
      const firstName = String(customer.name || "Customer").trim().split(/\s+/)[0] || "Customer";
      const sanitizedItems = items.map((it) => ({
        title: it.title || it.serviceTitle || "Cleaning Service",
        category: it.category || it.categoryTitle || "",
        selectedPlan: it.selectedPlan ? {
          name: it.selectedPlan.name,
          duration: it.selectedPlan.duration,
          includes: it.selectedPlan.includes || [],
        } : null,
      }));

      return {
        id: b.id,
        createdAt: b.createdAt,
        customer: {
          name: firstName,
          phone: maskedPhone,
          email: "",
          address: customer.address || customer.locality || "",
          landmark: customer.landmark || "",
          city: customer.city || "Guntur",
          pincode: customer.pincode || "",
          gpsCoords: customer.gpsCoords || null,
          mapsLink: customer.mapsLink || "",
        },
        schedule: {
          date: schedule.date || "",
          time: schedule.time || "",
        },
        location: {
          area: customer.address || customer.locality || "Guntur",
          city: customer.city || "Guntur",
          landmark: customer.landmark || "",
          gpsCoords: customer.gpsCoords || null,
          mapsLink: customer.mapsLink || "",
        },
        items: sanitizedItems,
        jobStatus: b.jobStatus || "Open",
        technicianId: null,
      };
    });
  },
  async claimBooking(bookingId, technicianId) {
    const res = await query(
      "UPDATE bookings SET technicianId = ?, jobStatus = 'Assigned' WHERE id = ? AND (technicianId IS NULL OR technicianId = '')",
      [technicianId, bookingId],
    );
    return res && res.affectedRows > 0;
  },
  async getTechnicianBookings(technicianId) {
    const rows = await query(
      "SELECT * FROM bookings WHERE technicianId = ? ORDER BY createdAt DESC, id DESC",
      [technicianId],
    );
    const logs = await query("SELECT * FROM reschedule_logs ORDER BY id ASC");
    const logsByBooking = {};
    logs.forEach((log) => {
      if (!logsByBooking[log.bookingId]) {
        logsByBooking[log.bookingId] = [];
      }
      logsByBooking[log.bookingId].push(log);
    });

    return rows.map((r) => mapBookingRow(r, logsByBooking));
  },
  async addTechnician({ id, name, phone, email, specialty, status, password }) {
    const createdAt = new Date().toISOString();
    let hashedPassword = null;
    if (password) {
      const salt = bcrypt.genSaltSync(10);
      hashedPassword = bcrypt.hashSync(password, salt);
    }
    await query(
      "INSERT INTO technicians (id, name, phone, email, specialty, status, password, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        name,
        phone,
        email || null,
        specialty || null,
        status || "Active",
        hashedPassword,
        createdAt,
      ],
    );
    return { id, name, phone, email, specialty, status, createdAt };
  },
  async updateTechnician(id, patch) {
    // Merge with the stored record so a partial update (e.g. technician editing only
    // name/phone/specialty) never wipes email or status.
    const existingRows = await query("SELECT * FROM technicians WHERE id = ? LIMIT 1", [id]);
    if (!existingRows || existingRows.length === 0) {
      throw new Error("Technician not found.");
    }
    const ex = existingRows[0];
    const pick = (key) => (patch[key] !== undefined ? patch[key] : ex[key]);
    const name = pick("name");
    const phone = pick("phone");
    const email = pick("email");
    const specialty = pick("specialty");
    const status = pick("status");
    const password = patch.password;
    if (password) {
      const salt = bcrypt.genSaltSync(10);
      const hashedPassword = bcrypt.hashSync(password, salt);
      await query(
        "UPDATE technicians SET name = ?, phone = ?, email = ?, specialty = ?, status = ?, password = ? WHERE id = ?",
        [
          name,
          phone,
          email || null,
          specialty || null,
          status || "Active",
          hashedPassword,
          id,
        ],
      );
    } else {
      await query(
        "UPDATE technicians SET name = ?, phone = ?, email = ?, specialty = ?, status = ? WHERE id = ?",
        [name, phone, email || null, specialty || null, status || "Active", id],
      );
    }
    return { id, name, phone, email, specialty, status };
  },
  async deleteTechnician(id) {
    await query("DELETE FROM technicians WHERE id = ?", [id]);
    return true;
  },
  async updateBookingTechnician(id, technicianId) {
    await query("UPDATE bookings SET technicianId = ? WHERE id = ?", [
      technicianId || null,
      id,
    ]);
    return true;
  },
  async updateTechnicianLocation(id, lat, lng) {
    const lastPing = new Date().toISOString();
    await query("UPDATE technicians SET lat = ?, lng = ?, lastPing = ? WHERE id = ?", [
      lat !== null ? Number(lat) : null,
      lng !== null ? Number(lng) : null,
      lastPing,
      id,
    ]);
    return true;
  },
  async updateBookingJobStatus(id, jobStatus, statusNote = null) {
    await query(
      "UPDATE bookings SET jobStatus = ?, statusNote = ? WHERE id = ?",
      [jobStatus, statusNote, id],
    );
    return true;
  },
  async rescheduleBooking(id, date, time, rescheduledBy = "Admin") {
    // 1. Get old schedule details
    const bookingRes = await query(
      "SELECT schedule FROM bookings WHERE id = ? LIMIT 1",
      [id],
    );
    let prevDate = null;
    let prevTime = null;
    if (bookingRes && bookingRes.length > 0 && bookingRes[0].schedule) {
      try {
        const parsed =
          typeof bookingRes[0].schedule === "string"
            ? JSON.parse(bookingRes[0].schedule)
            : bookingRes[0].schedule;
        prevDate = parsed?.date || null;
        prevTime = parsed?.time || null;
      } catch (e) {
        console.error("Failed to parse previous schedule:", e);
      }
    }

    // 2. Update schedule in bookings
    const scheduleObj = { date, time };
    await query("UPDATE bookings SET schedule = ? WHERE id = ?", [
      JSON.stringify(scheduleObj),
      id,
    ]);

    // 3. Insert reschedule log record
    const createdAt = new Date().toISOString();
    await query(
      `
      INSERT INTO reschedule_logs (bookingId, rescheduledBy, previousDate, previousTime, newDate, newTime, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      [id, rescheduledBy, prevDate, prevTime, date, time, createdAt],
    );

    return true;
  },
  async getAllRescheduleLogs() {
    const rows = await query(`
      SELECT rl.*, b.customer as bookingCustomer
      FROM reschedule_logs rl
      LEFT JOIN bookings b ON rl.bookingId = b.id
      ORDER BY rl.id DESC
    `);
    return rows.map((r) => ({
      ...r,
      bookingCustomer:
        typeof r.bookingCustomer === "string"
          ? JSON.parse(r.bookingCustomer)
          : r.bookingCustomer || {},
    }));
  },
  async getSettings() {
    const rows = await query("SELECT * FROM settings");
    const settingsObj = {};
    rows.forEach((r) => {
      settingsObj[r.key_name] = r.key_value;
    });
    return settingsObj;
  },
  async updateSetting(key, value) {
    await query(
      "INSERT INTO settings (key_name, key_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE key_value = VALUES(key_value)",
      [key, String(value)],
    );
    return true;
  },
  async getSetting(key) {
    const rows = await query("SELECT key_value FROM settings WHERE key_name = ?", [key]);
    if (rows && rows.length > 0) {
      return rows[0].key_value;
    }
    return null;
  },
  async getBlockedDates() {
    try {
      const rows = await query("SELECT * FROM blocked_dates ORDER BY date ASC");
      return rows || [];
    } catch (e) {
      console.warn("getBlockedDates error:", e.message);
      return [];
    }
  },
  async addBlockedDate({ id, date, reason, createdAt }) {
    await query(
      "INSERT INTO blocked_dates (id, date, reason, createdAt) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE reason = VALUES(reason)",
      [id, date, reason || null, createdAt || new Date().toISOString()]
    );
    return { id, date, reason, createdAt };
  },
  async deleteBlockedDate(id) {
    await query("DELETE FROM blocked_dates WHERE id = ? OR date = ?", [id, id]);
    return true;
  },
  async isDateBlocked(dateStr) {
    try {
      const rows = await query("SELECT * FROM blocked_dates WHERE date = ?", [dateStr]);
      return rows && rows.length > 0 ? rows[0] : null;
    } catch (e) {
      console.warn("isDateBlocked error:", e.message);
      return null;
    }
  },
  async createInquiry({ id, name, phone, service, message, status, createdAt }) {
    await query(
      "INSERT INTO inquiries (id, name, phone, service, message, status, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        name,
        phone,
        service,
        message || null,
        status || "New",
        createdAt || new Date().toISOString(),
      ]
    );
    return { id, name, phone, service, message, status: status || "New", createdAt };
  },
  async getInquiries() {
    try {
      const rows = await query("SELECT * FROM inquiries ORDER BY createdAt DESC");
      return rows || [];
    } catch (e) {
      console.warn("getInquiries error:", e.message);
      return [];
    }
  },
  async updateInquiryStatus(id, status) {
    await query("UPDATE inquiries SET status = ? WHERE id = ?", [status, id]);
    return true;
  },
  async deleteInquiry(id) {
    await query("DELETE FROM inquiries WHERE id = ?", [id]);
    return true;
  },
};
