(() => {
  'use strict';

  // JetFood legacy demo mode:
  // Admin entry is handled locally by index.html using phone number only.
  // No password, OTP, SMS, Supabase Auth session, or privileged database writes.
  // Demo management data remains local to this browser session/device.
  // Supabase project and database are intentionally left untouched.
  window.jetFoodSupabase = null;
  console.info('JetFood: legacy phone-only demo mode is active.');
})();
