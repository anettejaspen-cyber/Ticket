import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { User, Event, Ticket, Scan, DashboardStats, TicketTier } from '../types';

// Let's store the database file in a path inside our app
const DB_FILE_PATH = path.join(process.cwd(), '.data', 'db_store.json');

// Cryptographic salt for signing QR tokens
const QR_SIGNING_SECRET = 'gatekeeper_super_secret_salt_2026';

// Helper to make sure directory exists
function ensureDbDirectory() {
  const dir = path.dirname(DB_FILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

interface DBState {
  users: Record<string, any>; // Includes password hash
  events: Event[];
  tickets: Ticket[];
  scans: Scan[];
}

// Initial seed data
const initialSeedData: DBState = {
  users: {
    'user-customer-1': {
      id: 'user-customer-1',
      name: 'Jane Doe',
      email: 'customer@tickets.com',
      passwordHash: crypto.createHash('sha256').update('password').digest('hex'),
      role: 'customer'
    },
    'user-worker-1': {
      id: 'user-worker-1',
      name: 'Marcus Gatekeeper',
      email: 'worker@tickets.com',
      passwordHash: crypto.createHash('sha256').update('password').digest('hex'),
      role: 'worker'
    }
  },
  events: [],
  tickets: [],
  scans: []
};

// Generates cryptographically secure signature for qr_code_tokens
export function generateQRToken(ticketId: string, eventId: string, userId: string): string {
  const payload = `${ticketId}:${eventId}:${userId}`;
  const hmac = crypto.createHmac('sha256', QR_SIGNING_SECRET).update(payload).digest('hex').substring(0, 16);
  // Returns a composite, easily parsed yet secure token
  return `TKT-${ticketId}-${eventId}-${userId}-${hmac}`;
}

// Verifies token signature consistency
export function verifyQRToken(token: string): { verified: boolean; ticketId?: string; eventId?: string; userId?: string } {
  try {
    if (!token || !token.startsWith('TKT-')) return { verified: false };
    const parts = token.split('-');
    if (parts.length !== 5) return { verified: false };
    const [_, ticketId, eventId, userId, hmac] = parts;
    
    // Recompute hmac
    const payload = `${ticketId}:${eventId}:${userId}`;
    const expectedHmac = crypto.createHmac('sha256', QR_SIGNING_SECRET).update(payload).digest('hex').substring(0, 16);
    
    if (hmac === expectedHmac) {
      return { verified: true, ticketId, eventId, userId };
    }
    return { verified: false };
  } catch (error) {
    return { verified: false };
  }
}

export class AppDatabase {
  private static loadState(): DBState {
    ensureDbDirectory();
    try {
      if (fs.existsSync(DB_FILE_PATH)) {
        const dataStr = fs.readFileSync(DB_FILE_PATH, 'utf-8');
        const parsed = JSON.parse(dataStr);
        // Ensure state correctness
        return {
          users: parsed.users || {},
          events: parsed.events || [],
          tickets: parsed.tickets || [],
          scans: parsed.scans || []
        };
      }
    } catch (e) {
      console.error('Error reading DB, resetting database to schema defaults', e);
    }
    
    // Write seeds on initial load
    AppDatabase.saveState(initialSeedData);
    
    // Pre-generate some tickets for seed users standard testing
    const preGeneratedTickets = AppDatabase.generateSeedTickets(initialSeedData);
    AppDatabase.saveState(preGeneratedTickets);
    return preGeneratedTickets;
  }

  private static generateSeedTickets(state: DBState): DBState {
    if (!state.events || state.events.length === 0) return state;
    const customer = state.users['user-customer-1'];
    const event = state.events[0]; // Summer Horizon Music Festival 2026
    const tier = event.ticket_tiers[0]; // General Admission
    
    // Create an already-scanned ticket
    const ticketId1 = 'tkt-seeded-scanned';
    const token1 = generateQRToken(ticketId1, event.id, customer.id);
    const completedTicket: Ticket = {
      id: ticketId1,
      event_id: event.id,
      user_id: customer.id,
      qr_code_token: token1,
      is_validated: true,
      validated_at: '2026-06-23T01:30:00Z',
      worker_id: 'user-worker-1',
      tier_id: tier.id,
      purchaser_name: customer.name,
      purchaser_email: customer.email,
      event_name: event.name,
      event_date: event.date,
      event_time: event.time,
      event_venue: event.venue,
      price: tier.price,
      tier_name: tier.name
    };

    // Create a fresh scan history for ticket 1
    const scanId1 = 'scan-seeded-1';
    const seededScan: Scan = {
      id: scanId1,
      ticket_id: ticketId1,
      event_id: event.id,
      qr_code_token: token1,
      worker_id: 'user-worker-1',
      worker_name: 'Marcus Gatekeeper',
      status: 'success',
      scanned_at: '2026-06-23T01:30:00Z'
    };

    // Create a fresh unscanned ticket
    const ticketId2 = 'tkt-seeded-unscanned';
    const token2 = generateQRToken(ticketId2, event.id, customer.id);
    const cleanTicket1: Ticket = {
      id: ticketId2,
      event_id: event.id,
      user_id: customer.id,
      qr_code_token: token2,
      is_validated: false,
      validated_at: null,
      worker_id: null,
      tier_id: tier.id,
      purchaser_name: customer.name,
      purchaser_email: customer.email,
      event_name: event.name,
      event_date: event.date,
      event_time: event.time,
      event_venue: event.venue,
      price: tier.price,
      tier_name: tier.name
    };

    // Create a VIP unscanned ticket
    const vipTier = event.ticket_tiers[1];
    const ticketId3 = 'tkt-seeded-vip';
    const token3 = generateQRToken(ticketId3, event.id, customer.id);
    const cleanTicket2: Ticket = {
      id: ticketId3,
      event_id: event.id,
      user_id: customer.id,
      qr_code_token: token3,
      is_validated: false,
      validated_at: null,
      worker_id: null,
      tier_id: vipTier.id,
      purchaser_name: customer.name,
      purchaser_email: customer.email,
      event_name: event.name,
      event_date: event.date,
      event_time: event.time,
      event_venue: event.venue,
      price: vipTier.price,
      tier_name: vipTier.name
    };

    state.tickets.push(completedTicket, cleanTicket1, cleanTicket2);
    state.scans.push(seededScan);
    return state;
  }

  private static saveState(state: DBState) {
    ensureDbDirectory();
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(state, null, 2), 'utf-8');
  }

  // --- Auth & Users ---
  public static findUserByEmail(email: string) {
    const state = this.loadState();
    return Object.values(state.users).find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  public static findUserById(id: string) {
    const state = this.loadState();
    return state.users[id] || null;
  }

  public static createUser(name: string, email: string, passwordPlain: string, role: 'customer' | 'worker') {
    const state = this.loadState();
    const existing = Object.values(state.users).find(u => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      throw new Error('User with this email already exists.');
    }
    const id = `user-${crypto.randomUUID()}`;
    const passwordHash = crypto.createHash('sha256').update(passwordPlain).digest('hex');
    const newUser = { id, name, email, passwordHash, role };
    state.users[id] = newUser;
    this.saveState(state);
    return { id, name, email, role };
  }

  // --- Events ---
  public static getAllEvents(): Event[] {
    const state = this.loadState();
    return state.events.filter(e => e.id !== 'event-1' && e.id !== 'event-2' && e.id !== 'event-3');
  }

  public static getEventById(id: string): Event | null {
    const state = this.loadState();
    return state.events.find(e => e.id === id) || null;
  }

  public static createEvent(eventData: Omit<Event, 'id' | 'available_capacity'>): Event {
    const state = this.loadState();
    const id = `event-${crypto.randomUUID()}`;
    
    // Keep custom tier ids consistent
    const ticket_tiers = eventData.ticket_tiers.map((t, idx) => ({
      ...t,
      id: t.id || `tier-${id.substring(6)}-${idx}`,
      sold: 0
    }));

    const newEvent: Event = {
      ...eventData,
      id,
      ticket_tiers,
      available_capacity: eventData.total_capacity
    };
    
    state.events.push(newEvent);
    this.saveState(state);
    return newEvent;
  }

  // --- Tickets ---
  public static getUserTickets(userId: string): Ticket[] {
    const state = this.loadState();
    return state.tickets.filter(t => t.user_id === userId);
  }

  public static getTicketById(id: string): Ticket | null {
    const state = this.loadState();
    return state.tickets.find(t => t.id === id) || null;
  }

  public static getAllTickets(): Ticket[] {
    const state = this.loadState();
    return state.tickets;
  }

  public static purchaseTicket(
    eventId: string,
    tierId: string,
    userId: string,
    purchaserName: string,
    purchaserEmail: string
  ): Ticket {
    const state = this.loadState();
    const eventIdx = state.events.findIndex(e => e.id === eventId);
    if (eventIdx === -1) {
      throw new Error('Event not found');
    }
    
    const event = state.events[eventIdx];
    if (event.available_capacity <= 0) {
      throw new Error('This event is fully booked.');
    }

    const tierIdx = event.ticket_tiers.findIndex(t => t.id === tierId);
    if (tierIdx === -1) {
      throw new Error('Ticket tier not found');
    }

    const tier = event.ticket_tiers[tierIdx];
    if (tier.sold >= tier.total) {
      throw new Error(`This ticket tier (${tier.name}) is sold out.`);
    }

    // Deduct capacities and record sales
    event.available_capacity -= 1;
    tier.sold += 1;

    // Create unique Ticket
    const ticketId = `tkt-${crypto.randomUUID()}`;
    const qr_code_token = generateQRToken(ticketId, eventId, userId);

    const newTicket: Ticket = {
      id: ticketId,
      event_id: eventId,
      user_id: userId,
      qr_code_token,
      is_validated: false,
      validated_at: null,
      worker_id: null,
      tier_id: tierId,
      purchaser_name: purchaserName,
      purchaser_email: purchaserEmail,
      event_name: event.name,
      event_date: event.date,
      event_time: event.time,
      event_venue: event.venue,
      price: tier.price,
      tier_name: tier.name
    };

    state.tickets.push(newTicket);
    this.saveState(state);
    return newTicket;
  }

  // --- Scan Validation Routine ---
  public static validateTicketQR(qrToken: string, workerId: string): { 
    status: 'success' | 'already_scanned' | 'invalid_ticket'; 
    message: string; 
    ticket?: Ticket;
    scanned_at: string;
  } {
    const state = this.loadState();
    const scanned_at = new Date().toISOString();
    
    // Retrieve worker details for auditing
    const worker = state.users[workerId] || { name: 'Staff Member' };
    const workerName = worker.name;

    // 1. Verify token signature
    const signatureCheck = verifyQRToken(qrToken);
    
    if (!signatureCheck.verified) {
      // Record failed scan
      const scan: Scan = {
        id: `scan-${crypto.randomUUID()}`,
        ticket_id: '',
        event_id: '',
        qr_code_token: qrToken,
        worker_id: workerId,
        worker_name: workerName,
        status: 'invalid_ticket',
        scanned_at
      };
      state.scans.push(scan);
      this.saveState(state);
      return { status: 'invalid_ticket', message: 'Token structural hash mismatch or modified.', scanned_at };
    }

    // 2. Fetch ticket by token
    const ticketIdx = state.tickets.findIndex(t => t.qr_code_token === qrToken);
    if (ticketIdx === -1) {
      const scan: Scan = {
        id: `scan-${crypto.randomUUID()}`,
        ticket_id: '',
        event_id: signatureCheck.eventId || '',
        qr_code_token: qrToken,
        worker_id: workerId,
        worker_name: workerName,
        status: 'invalid_ticket',
        scanned_at
      };
      state.scans.push(scan);
      this.saveState(state);
      return { status: 'invalid_ticket', message: 'Ticket does not exist in ledger.', scanned_at };
    }

    const ticket = state.tickets[ticketIdx];

    // 3. Check already scanned logic
    if (ticket.is_validated) {
      const scan: Scan = {
        id: `scan-${crypto.randomUUID()}`,
        ticket_id: ticket.id,
        event_id: ticket.event_id,
        qr_code_token: qrToken,
        worker_id: workerId,
        worker_name: workerName,
        status: 'already_scanned',
        scanned_at
      };
      state.scans.push(scan);
      this.saveState(state);
      return { 
        status: 'already_scanned', 
        message: `Ticket already scanned successfully on ${new Date(ticket.validated_at || '').toLocaleTimeString()} by staff member ${ticket.worker_id || 'System'}.`,
        ticket,
        scanned_at
      };
    }

    // 4. Successful validation
    ticket.is_validated = true;
    ticket.validated_at = scanned_at;
    ticket.worker_id = workerId;

    const scan: Scan = {
      id: `scan-${crypto.randomUUID()}`,
      ticket_id: ticket.id,
      event_id: ticket.event_id,
      qr_code_token: qrToken,
      worker_id: workerId,
      worker_name: workerName,
      status: 'success',
      scanned_at
    };

    state.scans.push(scan);
    this.saveState(state);
    return { status: 'success', message: 'Ticket checked in successfully. Access Granted.', ticket, scanned_at };
  }

  // --- Admin Stats & Logging ---
  public static getDashboardStats(): DashboardStats {
    const state = this.loadState();
    
    let totalTicketsSold = state.tickets.length;
    let totalRevenue = state.tickets.reduce((acc, t) => acc + t.price, 0);
    let checkedInCount = state.tickets.filter(t => t.is_validated).length;
    
    let totalCapacity = state.events.reduce((acc, e) => acc + e.total_capacity, 0);
    let eventsCount = state.events.length;

    // Get the last 30 scans sorted by most recent
    const recentScans = [...state.scans]
      .sort((a, b) => new Date(b.scanned_at).getTime() - new Date(a.scanned_at).getTime())
      .slice(0, 30);

    return {
      totalTicketsSold,
      totalRevenue,
      checkedInCount,
      totalCapacity,
      eventsCount,
      recentScans
    };
  }
}
