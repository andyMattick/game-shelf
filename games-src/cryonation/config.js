/* Shelf settings. CryoNation is one player against the simulation: no online rooms are made, so the Supabase fields
 * stay empty; the prefix only names the saved-game marker (arcade:save:cn). On the shelf this file is replaced. */
window.GAME_CONFIG = window.GAME_CONFIG || {
  supabaseUrl: '',      // never the sb_secret key
  supabaseAnonKey: '',
  prefix: 'cn'
};
