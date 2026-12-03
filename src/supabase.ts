// Local test build only; deliberately cannot run as a production site.
import { supabase as demo } from './demo-supabase';
if (!import.meta.env.DEV || !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) {
  throw new Error('This isolated StockLogger test build must run on localhost with npm run dev. Never deploy it.');
}
export const supabase = demo;
