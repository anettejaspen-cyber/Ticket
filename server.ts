import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { AppDatabase } from './src/db/db';

const PORT = 3000;
const AUTH_SECRET = 'auth_secret_key_2026';

// Extend express requests to hold current user
interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    name: string;
    email: string;
    role: 'customer' | 'worker';
  };
}

// Custom symmetric JWT-like signed tokens helper
function signUserToken(user: { id: string; name: string; email: string; role: 'customer' | 'worker' }): string {
  const payload = JSON.stringify({ id: user.id, name: user.name, email: user.email, role: user.role, exp: Date.now() + 24 * 60 * 60 * 1000 });
  const signature = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('hex');
  return Buffer.from(payload).toString('base64') + '.' + signature;
}

function verifyUserToken(token: string): any {
  try {
    if (!token) return null;
    const [payloadBase64, signature] = token.split('.');
    const payloadStr = Buffer.from(payloadBase64, 'base64').toString('utf-8');
    const expectedSignature = crypto.createHmac('sha256', AUTH_SECRET).update(payloadStr).digest('hex');
    
    if (signature !== expectedSignature) return null;
    
    const parsed = JSON.parse(payloadStr);
    if (parsed.exp < Date.now()) return null; // Expired
    return parsed;
  } catch (e) {
    return null;
  }
}

// Authentication Middleware
function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token' });
    return;
  }
  
  const decoded = verifyUserToken(token);
  if (!decoded) {
    res.status(403).json({ error: 'Invalid or expired token' });
    return;
  }
  
  req.user = decoded;
  next();
}

// Worker Authorization Guard
function requireWorkerRole(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'worker') {
    res.status(403).json({ error: 'Forbidden. Worker access level is required.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // --- API ROUTES ---

  // Register Endpoint
  app.post('/api/auth/register', (req: Request, res: Response) => {
    try {
      const { name, email, password, role } = req.body;
      if (!name || !email || !password || !role) {
        res.status(400).json({ error: 'Name, email, password, and role are required.' });
        return;
      }
      if (role !== 'customer' && role !== 'worker') {
        res.status(400).json({ error: 'Invalid role. Must be customer or worker.' });
        return;
      }

      const newUser = AppDatabase.createUser(name, email, password, role);
      const token = signUserToken(newUser);
      res.status(201).json({ user: newUser, token });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Login Endpoint
  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const user = AppDatabase.findUserByEmail(email);
      if (!user) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }

      const hash = crypto.createHash('sha256').update(password).digest('hex');
      if (user.passwordHash !== hash) {
        res.status(401).json({ error: 'Invalid credentials' });
        return;
      }

      const clientUser = { id: user.id, name: user.name, email: user.email, role: user.role };
      const token = signUserToken(clientUser);
      res.json({ user: clientUser, token });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Current User Self Retrieve
  app.get('/api/auth/me', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  // Events Retrieval
  app.get('/api/events', (req: Request, res: Response) => {
    try {
      const events = AppDatabase.getAllEvents();
      res.json(events);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Create Event - Permitted for worker / organizer users for quick demonstration
  app.post('/api/events', authenticateToken, requireWorkerRole, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { name, description, date, time, venue, total_capacity, ticket_tiers, image_url } = req.body;
      if (!name || !date || !time || !venue || !total_capacity || !ticket_tiers) {
        res.status(400).json({ error: 'Required fields missing for event creation' });
        return;
      }
      
      const newEvent = AppDatabase.createEvent({
        name,
        description: description || '',
        date,
        time,
        venue,
        total_capacity: Number(total_capacity),
        ticket_tiers,
        image_url: image_url || 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&q=80&w=800'
      });
      res.status(201).json(newEvent);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/events/:id', (req: Request, res: Response) => {
    const event = AppDatabase.getEventById(req.params.id);
    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }
    res.json(event);
  });

  // Ticket Booking Simulation / Purchase
  app.post('/api/tickets/purchase', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { event_id, tier_id } = req.body;
      if (!event_id || !tier_id) {
        res.status(400).json({ error: 'Event ID and Ticket Tier ID are required.' });
        return;
      }

      const user = req.user!;
      const ticket = AppDatabase.purchaseTicket(event_id, tier_id, user.id, user.name, user.email);
      res.status(201).json(ticket);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // User tickets list
  app.get('/api/tickets/user', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user!.id;
      const tickets = AppDatabase.getUserTickets(userId);
      res.json(tickets);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Ticket detail lookup
  app.get('/api/tickets/:id', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
    try {
      const ticket = AppDatabase.getTicketById(req.params.id);
      if (!ticket) {
        res.status(404).json({ error: 'Ticket not found' });
        return;
      }
      
      // Make sure the ticket belongs to the user OR a worker is looking at it
      if (ticket.user_id !== req.user!.id && req.user!.role !== 'worker') {
        res.status(403).json({ error: 'Unauthorized ticket access' });
        return;
      }
      res.json(ticket);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // --- KEY VALIDATION ENDPOINT ---
  // POST /api/tickets/validate (Gate Workers scanning ledger check)
  app.post('/api/tickets/validate', authenticateToken, requireWorkerRole, (req: AuthenticatedRequest, res: Response) => {
    try {
      const { qr_code_token } = req.body;
      if (!qr_code_token) {
        res.status(400).json({ error: 'Missing QR code token to validate.' });
        return;
      }

      const workerId = req.user!.id;
      const scanResult = AppDatabase.validateTicketQR(qr_code_token, workerId);
      
      if (scanResult.status === 'success') {
        res.status(200).json(scanResult);
      } else if (scanResult.status === 'already_scanned') {
        // Return 200 with result state so client handles visual indicators correctly
        res.status(200).json(scanResult);
      } else {
        res.status(200).json(scanResult);
      }
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Get all tickets (for gate simulator matching)
  app.get('/api/worker/tickets', authenticateToken, requireWorkerRole, (req: AuthenticatedRequest, res: Response) => {
    try {
      const tickets = AppDatabase.getAllTickets();
      res.json(tickets);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Dashboard metrics (Protected for worker/admin roles)
  app.get('/api/dashboard/stats', authenticateToken, requireWorkerRole, (req: AuthenticatedRequest, res: Response) => {
    try {
      const stats = AppDatabase.getDashboardStats();
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });


  // --- VITE AND STATIC ASSET MIDDLEWARE ---

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[EventSystem] Server successfully running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(console.error);
