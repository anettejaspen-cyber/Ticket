-- Event Ticketing System PostgreSQL Schema
-- Designed for complete referential integrity, indexes for fast gate-scans, and capacity controls

-- 1. Users Table
CREATE TABLE users (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'customer' CHECK (role IN ('customer', 'worker')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Events Table
CREATE TABLE events (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    date DATE NOT NULL,
    time TIME NOT NULL,
    venue VARCHAR(255) NOT NULL,
    total_capacity INTEGER NOT NULL DEFAULT 0,
    available_capacity INTEGER NOT NULL DEFAULT 0,
    image_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Ticket Tiers Table (One-to-Many with Events)
CREATE TABLE ticket_tiers (
    id VARCHAR(255) PRIMARY KEY,
    event_id VARCHAR(255) NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
    total INTEGER NOT NULL CHECK (total >= 0),
    sold INTEGER NOT NULL DEFAULT 0 CHECK (sold <= total),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tickets Table (Core ticket ledger)
CREATE TABLE tickets (
    id VARCHAR(255) PRIMARY KEY,
    event_id VARCHAR(255) NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
    user_id VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
    tier_id VARCHAR(255) NOT NULL REFERENCES ticket_tiers(id) ON DELETE RESTRICT,
    qr_code_token VARCHAR(512) UNIQUE NOT NULL, -- Cryptographically secure signed string/hash encoded in QR
    is_validated BOOLEAN NOT NULL DEFAULT FALSE,
    validated_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
    worker_id VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL, -- Worker who scanned the ticket
    purchaser_name VARCHAR(255) NOT NULL,
    purchaser_email VARCHAR(255) NOT NULL,
    price_paid DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Gate Scans Table (Detailed logging profile for audits/passbacks prevention)
CREATE TABLE gate_scans (
    id VARCHAR(255) PRIMARY KEY,
    ticket_id VARCHAR(255) REFERENCES tickets(id) ON DELETE SET NULL,
    event_id VARCHAR(255) NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    qr_code_token VARCHAR(512) NOT NULL,
    worker_id VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL CHECK (status IN ('success', 'already_scanned', 'invalid_ticket')),
    scanned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance critical paths:
CREATE INDEX idx_tickets_qr_token ON tickets(qr_code_token);
CREATE INDEX idx_tickets_event ON tickets(event_id);
CREATE INDEX idx_gate_scans_ticket ON gate_scans(ticket_id);
CREATE INDEX idx_gate_scans_event ON gate_scans(event_id);
CREATE INDEX idx_ticket_tiers_event ON ticket_tiers(event_id);
