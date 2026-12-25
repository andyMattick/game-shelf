# Building charts (Jeremy Mattick's Cryo Miners rules)

These are copied from the original rules. "Faction" in a line means a worker's loyalty: each worker in the building triggers
their own faction's line. A building with no line for a worker's loyalty runs normally. "Mission X costs" means the
cost of missions for the building's owner. Decisions on gaps are listed at the end.

## Tier 1 (no prerequisites)

| Building | Size | Aether | Workers | Zenith | Dusk | Verdant | Forge |
|---|---|---|---|---|---|---|---|
| Atmospheric Extractor (O2) | 1x1 | +1/round | 1 farmer, 1 engineer | +1 oxygen-based missions offered | Settler Aether impact +1 | Mission oxygen costs -1 | Makes 1 less oxygen |
| Solar Array (energy) | 1x2 | +2/round | 2 engineers | Energy missions cost -1 energy | +1 food per mission needing energy | Makes +1 Aether | Turns 1 energy into 1 metal every 4 rounds |
| Hydroponic Farm (food) | 1x1 | +1/round | 2 farmers | Makes 1 less food | Turns 1 food into a tradeable resource every 3 rounds | Food missions cost -1 food | Food missions cost +1 food |
| Basic Mine (metal) | 2x1 | +2/round | 2 miners | Costs +1 oxygen to run | Missions bring back +1 metal | Mission metal costs +1 | +1 metal/round |
| Waste Storage Vault (waste) | 1x1 | stores Aether | 1 engineer, 1 soldier | Costs +1 energy to run | Mission Aether penalties -1 | Missions clear +1 waste | Aether storage -1 |

## Tier 2

| Building | Size | Aether | Workers | Needs | Zenith | Dusk | Verdant | Forge |
|---|---|---|---|---|---|---|---|---|
| Cryo-Air Processor (O2) | 1x2 | +1 when active | 1 engineer, 1 farmer | Atmospheric Extractor | Mission oxygen needs -1 | Missions cost +1 energy | Waking settlers costs -1 oxygen | Waking settlers costs +1 food |
| Aquaponics Center (food) | 2x2 | -1/round | 2 farmers | Hydroponic Farm | Settlers eat +1 food/round | Turns 1 food into a tradeable resource | Missions needing settlers cost -1 food | Food missions cost +1 food |
| Fusion Reactor (energy) | 2x2 | +3/round | 2 engineers | Solar Array | Building energy costs -1 | Mission food costs +1 | Mission Aether costs +1 | Turns 1 energy into metal every 3 rounds |
| Ore Refinery (metal) | 2x1 | +2/round | 2 miners | Basic Mine | Costs +1 oxygen to run | Metal missions cost -1 metal | Crew mood -1/round | +1 metal/round |
| Power Relay Node (energy) | 1x1 | none | 1 engineer, 1 soldier | Solar Array | Adjacent buildings' energy upkeep -1 | +1 food per adjacent building | Makes +1 Aether | Turns 1 energy into metal every 4 rounds |
| Recycling Plant (waste) | 2x1 | turns Aether into 1 metal | 1 engineer, 1 farmer | Waste Storage Vault | Missions cost +1 energy | Converts +1 extra Aether per mission | Metal missions cost -1 metal | Converts 1 less Aether/round |
| Filtration Station (O2) | 2x1 | lowers Aether next to it | 2 farmers | Atmospheric Extractor | Settlers use -1 oxygen | Cannot lower Aether on missions | Mission Aether penalties -1 | Oxygen missions cost +1 |
| Training Barracks (people) | 2x1 | +1 per 2 rounds | 2 soldiers | Basic Mine | Crew mood -1 | +1 settler action every 3 rounds | Missions cost +1 food | Military missions cost -1 metal |

## Tier 3 (also need a rare metal or an alien artifact to build)

| Building | Size | Aether | Workers | Needs | Zenith | Dusk | Verdant | Forge |
|---|---|---|---|---|---|---|---|---|
| Bio-Oxygen Reactor (O2) | 2x2 | uses 2/round | 2 farmers, 1 engineer | Extractor + Filtration Station | Settlers use -1 oxygen on missions | Mission Aether costs +1 | Mission Aether penalties -1 | Settlers eat +1 food |
| Fusion Core (energy) | 3x3 | +4 energy, +3 Aether | 3 engineers | Solar Array + Power Relay Node | Energy missions cost -1 energy | Food missions cost +1 food | Makes +1 Aether | Turns 1 energy into 1 metal every 2 rounds |
| Nutrient Synthesizer (food) | 2x2 | turns 2 Aether into 3 food | 1 farmer, 1 engineer | Hydroponic Farm + Aquaponics | Settler energy upkeep +1 | +1 tradeable resource every 3 rounds | Food missions cost -1 food | Makes 1 less food |
| Automated Smelter (metal) | 2x3 | +3 metal, +2 Aether | 2 miners, 1 engineer | Basic Mine + Ore Refinery | Crew mood -1 | Missions bring back +1 metal | Costs +1 oxygen/round | Metal missions cost -1 metal |
| Incineration Plant (waste) | 2x2 | uses 4/round | 1 engineer, 1 soldier | Vault + Recycling Plant | Costs +1 energy/round | Turns waste into +1 tradeable resource/round | Cannot do waste missions | +1 metal on waste missions |
| Command Hub (people) | 2x2 | uses 2, unlocks special abilities | 1 soldier, 1 engineer | Training Barracks + Power Relay Node | Mission energy costs +1 | +1 mission action/round | Costs +1 food per mission | Mission metal costs -1 |
| Cryo-Hospital Complex | 3x2 | lowers settler Aether impact | 2 engineers, 1 soldier | Cryo-Air Processor + Extractor | Settlers eat -1 food | Costs +1 oxygen per mission | Settler energy upkeep -1 | Mission oxygen costs +1 |
| Planetary Biosphere | 2x3 | no Aether in its zone | 1 farmer, 1 soldier | Filtration Station + Hydroponic Farm | Mission Aether penalties -1 | Makes +1 Aether | Also clears Aether in adjacent zones | Food missions cost +1 food |

## Decisions on gaps
- The Tier 3 "Fusion Reactor" is renamed the **Fusion Core** (the Tier 2 one keeps its name).
- Training Barracks is Tier 2 (it needs Basic Mine), so Command Hub is a two-step climb.
- **Crew mood:** each building has one. At -1 it makes 1 less every other round, shown as a frown on its tile.
- **Waste** is Aether stored in a zone of your grid, drawn as haze on the tiles.
- "Tradeable resource" means 1 of anything the player picks from the pot's spare stock (or a set trade good if simpler). Record your call.
- Where a line is vague ("special abilities", "settler action"), make a clear, small rule and record it in DECISIONS.md.
