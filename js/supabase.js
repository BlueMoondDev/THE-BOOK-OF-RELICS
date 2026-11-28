import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// THE BOOK OF RELICS

const SUPABASE_URL = 'https://twsnwbpolqdbwcgvjdxy.supabase.co';

const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_O8i42xuaXeMDrCLDKml_sw_vVSFC7OL';

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);