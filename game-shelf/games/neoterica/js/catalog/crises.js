/* Neoterica catalog: crisis options (player-caused, made by lab equipment). One entry each; see docs/catalog-guide.md.
   K(id, family, name, icon, machine, machineIcon, tech, traits, popup tip, inside view)
   traits: loss, prepW, spread, know, teach, fx (special flag), after (mechanics applied after it strikes), tape (their reply) */
(function () {
  function K(id, fam, name, icon, machine, micon, tech, t, tip, inside) { var e = { id: id, fam: fam, name: name, icon: icon, machine: machine, micon: micon, tech: tech, tip: tip, inside: inside }; for (var k in t) e[k] = t[k]; return Cat.crisis(e); }
  /* water */
  K('flood', 'flood', 'Flood', '🌊', 'Flood Pump', '🚰', null, { tape: 'THE WATER CAME. WE ARE WET BUT HERE' }, 'Water rises in one district.', 'The ground turned to water under our feet.');
  K('surge', 'flood', 'Tidal Surge', '🌊', 'Wave Paddle', '🌀', 'hyd1', { loss: 1.2, spread: 0.35 }, 'A wave rolls across the tank and can reach a neighbouring district.', 'A wall of water walked across the land.');
  K('pipe', 'flood', 'Burst Pipe', '🚿', 'Pressure Valve Rig', '🔧', 'hyd1', { loss: 0.7, know: 1.3 }, 'A sudden jet of water. Fewer losses, more learning.', 'Water burst from the sky in a single spear.');
  K('monsoon', 'flood', 'Monsoon', '🌧️', 'Rain Bar', '☔', 'hyd2', { loss: 0.9, spread: 0.5, prepW: 0.9 }, 'Long rains over several districts.', 'The rain would not stop.');
  K('leak', 'flood', 'Slow Leak', '💧', 'Drip Line', '🪣', 'hyd2', { loss: 0.5, know: 1.2, after: [['prepdecay', 0.08]] }, 'A slow seep that softens every wall a little.', 'The walls grew soft and damp.');
  K('deluge', 'flood', 'Deluge', '🌊', 'Flood Gate', '🚪', 'hyd3', { loss: 1.5, spread: 0.5, know: 1.2 }, 'The great flood. Very dangerous, and they learn from it.', 'The whole world drowned, almost.');
  /* cold */
  K('freeze', 'freeze', 'Freeze', '❄️', 'Freezer Coil', '🧊', null, {}, 'One district freezes.', 'The air turned to knives.');
  K('frost', 'freeze', 'Black Frost', '🖤', 'Night Chiller', '🌙', 'cli1', { loss: 0.8, fx: 'crops' }, 'A killing frost overnight: crops die, fewer births next cycle.', 'In the morning the fields were black.');
  K('hail', 'freeze', 'Hailstorm', '🌨️', 'Hail Hopper', '🧊', 'cli1', { loss: 1.1, fx: 'crops' }, 'Ice falls hard: crops suffer too.', 'Stones of ice fell from above.');
  K('icestorm', 'freeze', 'Ice Storm', '🧊', 'Glaze Sprayer', '💨', 'cli2', { loss: 1.3, prepW: 0.85 }, 'Ice coats everything. Defenses help less.', 'Everything wore a coat of glass.');
  K('blizzard', 'freeze', 'Blizzard', '🌬️', 'Snow Cannon', '❄️', 'cli2', { loss: 1, spread: 0.4 }, 'Snow blows across districts.', 'White wind swallowed the roads.');
  K('permafrost', 'freeze', 'Permafrost', '🏔️', 'Deep Freezer', '🧊', 'cli3', { loss: 1, fx: 'crops', after: [['prepdecay', 0.05]] }, 'The ground itself freezes for a season: slow births, cracked walls.', 'The earth froze to its heart.');
  /* dry */
  K('drought', 'drought', 'Drought', '☀️', 'Dehumidifier', '🌬️', null, {}, 'One district dries out.', 'The wells went quiet.');
  K('heat', 'drought', 'Heat Wave', '🥵', 'Heat Lamp Array', '💡', 'cli1', { loss: 0.9, know: 1.2 }, 'A blazing heat. They learn to keep cool.', 'The light burned.');
  K('sand', 'drought', 'Sandstorm', '🏜️', 'Sand Blower', '🪭', 'cli2', { loss: 1.1, spread: 0.3, teach: 'materials' }, 'Grit scours the district. Teaches materials.', 'The air was made of sand.');
  K('famine', 'drought', 'Crop Failure', '🥀', 'Root Starver', '🪴', 'bio1', { loss: 0.8, fx: 'crops', teach: 'agri' }, 'The harvest fails: fewer losses now, fewer births next cycle.', 'Nothing grew.');
  K('saltcrust', 'drought', 'Salt Crust', '🧂', 'Brine Sprinkler', '🧂', 'geo2', { loss: 0.7, teach: 'materials', after: [['prepdecay', 0.1]] }, 'Salt creeps up through the soil and eats at walls.', 'White crust grew over everything.');
  K('dust', 'drought', 'Dust Bowl', '🌪️', 'Topsoil Fan', '🪭', 'cli3', { loss: 1.2, spread: 0.4, fx: 'crops' }, 'The topsoil blows away across districts.', 'The land itself blew away.');
  /* crops */
  K('blight', 'blight', 'Blight', '🍄', 'Spore Mister', '🍄', null, {}, 'Mold on their crops.', 'Gray fur grew on the grain.');
  K('mildew', 'blight', 'Mildew', '🟢', 'Damp Box', '📦', 'bio1', { loss: 0.7, know: 1.1 }, 'A mild mildew. Good practice for clinics.', 'A green breath settled on the leaves.');
  K('locusts', 'blight', 'Locusts', '🦗', 'Locust Cage', '🦗', 'bio1', { loss: 1, spread: 0.45, fx: 'crops' }, 'A swarm strips the fields and moves on.', 'A singing cloud ate the fields.');
  K('rootrot', 'blight', 'Root Rot', '🟤', 'Damp Soil Pump', '💧', 'bio2', { loss: 0.8, know: 1.3, teach: 'agri' }, 'Slow rot below ground. Teaches farming.', 'The roots went soft.');
  K('weed', 'blight', 'Weed Bloom', '🌿', 'Seed Scatterer', '🌱', 'bio2', { loss: 0.6, fx: 'crops', know: 1.2 }, 'Weeds choke the fields. Few losses, slow births.', 'Wild green choked the rows.');
  K('fungus', 'blight', 'Creeping Fungus', '🍄', 'Mycelium Tray', '🧫', 'bio3', { loss: 1.3, spread: 0.4 }, 'A fungus that crawls from district to district.', 'Pale threads crept through the ground.');
  /* earth */
  K('quake', 'quake', 'Quake', '💥', 'Shaker Table', '📳', null, {}, 'The ground shakes under one district.', 'The ground shouted.');
  K('tremors', 'quake', 'Tremor Swarm', '〰️', 'Buzz Plate', '📳', 'geo1', { loss: 0.6, know: 1.3 }, 'Many small shakes. They learn to brace.', 'The ground hummed for days.');
  K('sinkhole', 'quake', 'Sinkhole', '🕳️', 'Ground Drill', '🪛', 'geo1', { loss: 1.3, prepW: 0.8 }, 'The ground opens. Defenses help less.', 'A mouth opened in the earth.');
  K('landslide', 'quake', 'Landslide', '⛰️', 'Tilt Jack', '🏗️', 'geo1', { loss: 1, spread: 0.35 }, 'A slope gives way and slides into a neighbour.', 'The hill walked downhill.');
  K('eruption', 'quake', 'Eruption', '🌋', 'Magma Heater', '♨️', 'geo2', { loss: 1.4, spread: 0.4, know: 1.3 }, 'A tiny volcano: dangerous, and a great teacher.', 'Fire came up from below.');
  K('rift', 'quake', 'Rift', '✂️', 'Splitter Wedge', '🪓', 'geo3', { loss: 1.5, after: [['displace']] }, 'The land splits; a whole district’s people move.', 'The land broke in two and we crossed the gap.');
  /* light and dark */
  K('dark', 'dark', 'Darkness', '🌑', 'Blackout Shutters', '🪟', null, {}, 'Light fails in one district.', 'The light went out.');
  K('eclipse', 'dark', 'Eclipse', '🌘', 'Shadow Disc', '⚫', 'opt1', { loss: 0.7, know: 1.3, teach: 'energy' }, 'A long eclipse. They study the sky.', 'Something ate the sun.');
  K('glare', 'dark', 'Blinding Glare', '🔆', 'Mirror Array', '🪞', 'opt1', { loss: 0.9, teach: 'energy' }, 'Too much light, all at once.', 'The sky became a white wall.');
  K('longnight', 'dark', 'Long Night', '🌌', 'Lamp Thief', '🕯️', 'opt2', { loss: 1.1, spread: 0.4 }, 'Night across several districts.', 'Night came and did not leave.');
  K('smoke', 'dark', 'Smoke Pall', '🌫️', 'Smoke Pot', '🏺', 'opt2', { loss: 0.8, spread: 0.4 }, 'A smoky dimness drifts over several districts.', 'Gray smoke hid the sky.');
  K('aurora', 'dark', 'False Aurora', '🌈', 'Prism Wheel', '🎡', 'opt3', { loss: 0.3, teach: 'energy', after: [['soft', 1], ['faith', -0.03]] }, 'A strange, beautiful light. Few hurt; it unsettles their faith.', 'Colours danced where the sky should be.');
  /* pests */
  K('swarm', 'swarm', 'Mite Swarm', '🪲', 'Mite Hatchery', '🪲', null, {}, 'Mites overrun one district.', 'Tiny beasts poured over us.');
  K('moths', 'swarm', 'Moth Cloud', '🦋', 'Moth Box', '📦', 'bio1', { loss: 0.5, after: [['prepdecay', 0.06]] }, 'Moths eat cloth and rope: defenses everywhere weaken a little.', 'Soft wings ate our ropes.');
  K('rats', 'swarm', 'Rats', '🐀', 'Rat Run', '🐀', 'bio1', { loss: 1, spread: 0.3, fx: 'sickchance' }, 'Rats in the stores. They sometimes carry sickness.', 'Giants with tails came for the grain.');
  K('ants', 'swarm', 'Ant Raid', '🐜', 'Ant Farm', '🐜', 'bio2', { loss: 0.9, know: 1.2, teach: 'mech' }, 'Ants march through. Teaches machines.', 'An army of red marched through.');
  K('wasps', 'swarm', 'Wasp Nest', '🐝', 'Wasp Box', '🐝', 'bio2', { loss: 1.2, prepW: 0.9 }, 'Stinging swarms.', 'The air stung.');
  K('beetles', 'swarm', 'Bark Beetles', '🪳', 'Beetle Jar', '🫙', 'bio3', { loss: 0.9, spread: 0.4, teach: 'materials', after: [['prepdecay', 0.05]] }, 'Beetles bore into every wooden thing.', 'The wood crumbled into dust.');
  /* air and chemicals */
  K('fog', 'fog', 'Acid Fog', '🌫️', 'Fog Vent', '🌫️', null, {}, 'Sour mist in one district.', 'The air bit our throats.');
  K('saltspray', 'fog', 'Salt Spray', '🌊', 'Spray Nozzle', '💦', 'chem1', { loss: 0.8, after: [['damage']] }, 'A corrosive spray that also eats your own machines.', 'Salt mist rusted everything.');
  K('smog', 'fog', 'Smog', '🏭', 'Soot Burner', '🔥', 'chem1', { loss: 0.8, spread: 0.4 }, 'Dirty air drifts across districts.', 'The air turned brown.');
  K('spill', 'fog', 'Chemical Spill', '🧪', 'Drip Feeder', '⚗️', 'chem1', { loss: 1.1, know: 1.3 }, 'A spill. They learn chemistry fast.', 'A bright river ran through the streets.');
  K('gas', 'fog', 'Choking Gas', '☁️', 'Gas Bellows', '🎈', 'chem2', { loss: 1.3, prepW: 0.85 }, 'A heavy gas. Filters help less.', 'A heavy cloud lay on the ground.');
  K('vapor', 'fog', 'Sleep Vapor', '💤', 'Poppy Still', '⚗️', 'chem3', { loss: 0.2, know: 1.4, after: [['notes', 2]] }, 'Everyone sleeps for a day. Almost no harm; you learn a lot by watching.', 'We all slept, and dreamed of a giant’s eye.');
  /* fire */
  K('fire', 'fire', 'Wildfire', '🔥', 'Ember Box', '🧯', 'opt1', {}, 'A blaze in one district.', 'Red flowers grew and ate the houses.');
  K('brushfire', 'fire', 'Brush Fire', '🌾', 'Tinder Fan', '🪭', 'opt1', { loss: 0.9, spread: 0.45 }, 'Fast fire that jumps to a neighbour.', 'Fire ran across the grass like a horse.');
  K('lightning', 'fire', 'Lightning Strike', '🌩️', 'Bolt Tower', '🔋', 'opt2', { loss: 0.8, know: 1.4, teach: 'energy' }, 'A bolt from above. Teaches energy.', 'The sky split with light.');
  K('cinders', 'fire', 'Cinder Rain', '🌋', 'Ash Sifter', '🔥', 'opt2', { loss: 0.9, spread: 0.35, fx: 'crops' }, 'Hot cinders fall over districts and fields.', 'Burning snow fell.');
  K('smoulder', 'fire', 'Peat Smoulder', '♨️', 'Peat Pan', '🍳', 'opt3', { loss: 0.7, fx: 'crops', after: [['prepdecay', 0.05]] }, 'A fire underground that smoulders for a season.', 'The ground smoked and would not stop.');
  K('firestorm', 'fire', 'Firestorm', '🌪️', 'Furnace Blower', '🌬️', 'opt3', { loss: 1.4, spread: 0.5 }, 'A storm of fire. Very dangerous.', 'Fire became wind.');
  /* society */
  K('social', 'social', 'Unrest', '📢', 'Whisper Speaker', '📻', 'soc1', { loss: 0.3, fx: 'unrest' }, 'Rumours set districts against each other: few losses, Trust −3.', 'Neighbours shouted at neighbours.');
  K('prophet', 'social', 'False Prophet', '🧙', 'Voice Tube', '📯', 'soc1', { loss: 0.1, fx: 'prophet' }, 'A voice from the sky preaches nonsense. No losses, but faith in you wavers.', 'A voice from the sky told lies.');
  K('panic', 'social', 'Hoarding Panic', '🛒', 'Rumour Ticker', '📰', 'soc1', { loss: 0.2, fx: 'crops', after: [['trust', -2]] }, 'A rumour of famine: hoarding empties the stores (fewer births).', 'Everyone hid food from everyone.');
  K('cult', 'social', 'Cult', '🕯️', 'Idol Mold', '🗿', 'soc2', { loss: 0.2, fx: 'cult' }, 'A cult forms. Radicals grow.', 'Some began to pray to a stone.');
  K('riot', 'social', 'Riot Seeding', '✊', 'Agitator Pin', '📌', 'soc2', { loss: 0.6, fx: 'riot' }, 'Loyalists and radicals clash: the Shield works are damaged (Shield −6), and some are lost.', 'The red ones and the loyal ones fought.');
  K('stoppage', 'social', 'Work Stoppage', '🛑', 'Bell of Rest', '🔔', 'soc2', { loss: 0, fx: 'crops', know: 0.5, after: [['shield', -3]] }, 'Everyone lays down tools for a cycle: births slow, but the Shield work stops too.', 'Nobody worked, and nobody knew why.');
  K('schism', 'social', 'Great Schism', '⛪', 'Twin Pulpits', '📯', 'soc3', { loss: 0.3, after: [['cult', 12], ['faith', -0.05]] }, 'Their beliefs split in two; radicals grow strongly.', 'We split into two peoples.');
  K('crowd', 'social', 'Overcrowding', '🏘️', 'Wall Pusher', '🧱', 'soc3', { loss: 0.5, fx: 'crowd' }, 'You push the walls in: they lose room and temper.', 'The world got smaller.');
  /* sickness */
  K('germ', 'germ', 'Sickness', '🦠', 'Germ Cabinet', '🧫', 'bio1', {}, 'Release a sickness from the cabinet (pick which one).', 'Sickness came on the breeze.');
})();
