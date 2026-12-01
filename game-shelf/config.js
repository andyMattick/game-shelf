/* One settings file for the whole shelf. Fill these in after creating a free Supabase project (README.md).
 * Empty settings still work: every game plays vs bots and on one device, and scores are kept on this device. */
(function () {
  var KEYS = {
    supabaseUrl: 'https://zqjllrezwssmxqiyprog.supabase.co',      // e.g. 'https://abcdxyz.supabase.co'
    supabaseAnonKey: 'sb_publishable_NJXyluRLcib68f6kBwRmZA_qlpyqGi5'   // the sb_publishable_... key (or the older "anon public" key). Never the sb_secret key.
  };
  // each game sets window.GAME_PREFIX before loading this file, so its rooms get their own names
  window.GAME_CONFIG = Object.assign({}, KEYS, { prefix: window.GAME_PREFIX || 'shelf' });
})();
