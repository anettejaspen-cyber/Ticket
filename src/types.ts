export interface User {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'worker';
}

export interface TicketTier {
  id: string;
  name: string;
  price: number;
  total: number;
  sold: number;
}

export interface Event {
  id: string;
  name: string;
  description: string;
  date: string;
  time: string;
  venue: string;
  total_capacity: number;
  available_capacity: number;
  ticket_tiers: TicketTier[];
  image_url: string;
}

export interface Ticket {
  id: string;
  event_id: string;
  user_id: string;
  qr_code_token: string;
  is_validated: boolean;
  validated_at: string | null;
  worker_id: string | null;
  tier_id: string;
  purchaser_name: string;
  purchaser_email: string;
  event_name: string;
  event_date: string;
  event_time: string;
  event_venue: string;
  price: number;
  tier_name: string;
}

export interface Scan {
  id: string;
  ticket_id: string;
  event_id: string;
  qr_code_token: string;
  worker_id: string;
  worker_name: string;
  status: 'success' | 'already_scanned' | 'invalid_ticket';
  scanned_at: string;
}

export interface DashboardStats {
  totalTicketsSold: number;
  totalRevenue: number;
  checkedInCount: number;
  totalCapacity: number;
  eventsCount: number;
  recentScans: Scan[];
}
