/* ui.js stand-in: only the markers the text checks look for. */
GameSave.whoMoves = doc => [];
Saves.mountContinue(document.body, {});
function pause() { Saves.pauseSheet({}); }
const TOUR = [{ id: 'pile', text: 'Take 1 to 3 pebbles.' }];
function advice() { return '💡 Take enough to leave a multiple of four.'; }
function showCard(piece) { return piece.intents; }      // hover a pile: its card and what the bot will do
function baseChecklist() { return ['✓ your turn', '✗ 4 pebbles is too many']; }
const settings = { 'Fast bots': false }; const skip = 'Skip';
function why() { return 'Why?'; }                       // on every choice: keeps answering until how you win
