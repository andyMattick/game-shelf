/* One settings file for the whole shelf. Fill these in after creating a free Supabase project (README.md).
 * Empty settings still work: every game plays vs bots and on one device, and scores are kept on this device. */
(function () {
  // profiles.js gives each profile on this device its own storage, so it has to run before any game code
  var me = document.currentScript, src = (me ? me.src : '').replace(/config\.js(\?.*)?$/, 'profiles.js');
  if (/profiles\.js$/.test(src) && !window.ArcadeProfiles) document.write('<script src="' + src + '"><\/script>');
  var KEYS = {
    supabaseUrl: 'https://zqjllrezwssmxqiyprog.supabase.co',      // e.g. 'https://abcdxyz.supabase.co'
    supabaseAnonKey: 'sb_publishable_NJXyluRLcib68f6kBwRmZA_qlpyqGi5'   // the sb_publishable_... key (or the older "anon public" key). Never the sb_secret key.
  };
  // each game sets window.GAME_PREFIX before loading this file, so its rooms get their own names
  window.GAME_CONFIG = Object.assign({}, KEYS, { prefix: window.GAME_PREFIX || 'shelf' });
})();
