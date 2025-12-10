import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://gwedhslwoexyjitkmeke.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd3ZWRoc2x3b2V4eWppdGttZWtlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUxNDU3NTIsImV4cCI6MjA4MDcyMTc1Mn0.jCUlETAbcxp9--NmCfjBV_9cUZve8xqsBfgTmaxJ7aM';

export const supabase = createClient(supabaseUrl, supabaseKey);