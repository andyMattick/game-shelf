/* Shelf settings. CryoNation is one person against three bots, or 2 to 4 people in an online room (bots take the
 * empty seats). The keys stay empty here: on the shelf, the shelf's own config.js has the live settings; with no keys,
 * rooms work between the tabs of one browser (GameNet's local adapter);
 * the prefix names the saved-game marker (arcade:save:cn, the same slot as the shelf's CryoNation). A save from the
 * older CryoNation is ignored on resume (its game field is not 'cryonation-grid'). */
window.GAME_CONFIG = window.GAME_CONFIG || { supabaseUrl: '', supabaseAnonKey: '', prefix: 'cn' };
