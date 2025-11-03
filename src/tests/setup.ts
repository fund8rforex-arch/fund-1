import { afterEach, vi } from 'vitest';

// Mock environment variables
process.env.VITE_SUPABASE_URL = 'http://localhost:54321';
process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key';
process.env.VITE_API_URL = 'http://localhost:5000/api';

// Cleanup after each test
afterEach(() => {
  vi.clearAllMocks();
});
