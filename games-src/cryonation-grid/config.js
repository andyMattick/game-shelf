/* Shelf settings. CryoNation is one player against three bots: no online rooms, so the Supabase fields stay empty;
 * the prefix names the saved-game marker (arcade:save:cn, the same slot as the shelf's CryoNation). A save from the
 * older CryoNation is ignored on resume (its game field is not 'cryonation-grid'). */
window.GAME_CONFIG = window.GAME_CONFIG || { supabaseUrl: '', supabaseAnonKey: '', prefix: 'cn' };
