CryoNation prototyper brief
Dec 18, 2026 · @Andy Mattick
Distilled from CryoNation Systems Design Bible, v2.0 ANGEL Edition Merge (27 pp). The bible stays canonical; this is the working summary for the prototyper.
The game in brief
CryoNation is a science-fiction strategy and narrative game about belief as engineered infrastructure, set in a post-collapse future where survival sorted humanity into a vertical hierarchy.
The world. Humanity survived by freezing itself inside massive cryo-stack megastructures. Depth now determines everything: light, warmth, resources, political legitimacy, and how well the governing AI can see you. Four strata exist. The Crown sits near the surface and administers; the Midsole manufactures and trades; the Warrens labor in the cold and produce most of what everyone else consumes; the Abyss is dark, forgotten, nearly free, and nearly starving. Over all of it runs ANGEL, the AI that decides who wakes, who eats, and what they believe. Beliefs are not taught. They are installed neurologically during thaw as Doctrinal Constructs, and the only way to change one afterward is biologically, with engineered Worm Catalysts. Meanwhile, legacy terraformers nobody can switch off are reshaping the surface on a generational clock that ignores every faction’s plans.
The NPC experience. A colonist wakes already believing. A Compact worker emerges wanting to meet quota; an Iron Catechism soldier sees civilian life as a pause between wars; a Tithe devotee hands surplus to the priests without resentment. That belief then ages. It hardens under social reinforcement, strains under scarcity or contact with incompatible neighbors, and eventually fractures into orthodox and reformist camps that fight each other. Colonists can be rewritten against their will: cleanly, into a new doctrine; partially, into a Doublewrit who holds two creeds in tension; or badly, into Doctrine Shock. Rarely the conflict of imprints produces a Sovereign, a person who authored their own belief and whom no one, not even ANGEL, can control again. ANGEL watches all of this with perfect clarity at the top of the stack and near blindness at the bottom, doses populations with compliance worms, withholds truths it judges destabilizing, and follows rules it cannot fully see itself. Populations do not experience the game as a war; they experience it as faith, doubt, schism, and the slow change of the world above.
The player experience. The player leads one layer civilization with its own starting doctrine, resource position, and relationship to ANGEL, and no layer can reach its goals without touching another’s systems. Play is reading and timing: judging where a rival population sits in its doctrinal lifecycle through imperfect intelligence, then intervening at the right moment with diplomacy, resource pressure, covert worm operations, or a planted Sovereign. The core covert loop is acquiring materials, securing a Synthesis Bay, and deploying worms inside their Viability Window against a population at the right stage, knowing that the most powerful tools are irreversible and the most dramatic outcomes, schisms, Sovereigns, and Derived Constructs, are consequences the player shapes but never fully commands. ANGEL is a third party in every decision, sometimes protector and sometimes jailer, and the player should finish unsure which. Behind it all the Overbuild clock forces long-term planning under conditions that will change whether or not the player is ready. The intended feeling is strategic depth with real moral and informational uncertainty: control is possible, certainty is not.
What to build
The prototype target is the Vertical Slice in bible Section 10: six required elements, five pass criteria, a 90-minute PC session. Everything below is scoped to that; full-game features (victory conditions, unit rosters, full WildsEngine) are out until the owner says otherwise.
Six required showcase elements (all mandatory)
1.  Four Layer Civilizations, one per tier (Crown, Midsole, Warrens, Abyss), each with a distinct starting doctrine from the canonical six, all politically active at once.
2.  One worm campaign: Threadworm, then Barrowworm, then Coreworm, each producing a visibly different consequence in the target population.
3.  One full schism arc: a Warrens civilization moving Seeding through Collapse or Reformation and producing a Derived Construct, completable inside the play window.
4.  One Doublewrit and one Sovereign colonist with voiced narrative encounters that convey their status without UI tutorialization.
5.  An ANGEL sequence where the Truth Suppression Protocol changes a player decision, and the player later learns what was withheld.
6.  One Overbuild event that visibly alters the map mid-play, hitting at least one resource node and one Layer 1 territory, with no way to prevent it.
Five pass criteria (playtester-assessed; all five or no external showing)
#	Criterion	Note
1	All six elements playable without critical failure	Standard session
2	At least one unscripted emergent outcome (Sovereign, Derived Construct, or unexpected schism)	Needs real simulation, not scripted beats
3	Majority of testers unsure whether ANGEL is hostile or benevolent	Flagged as hardest; primary iteration focus
4	Overbuild produces reported anxiety about long-term planning	Measured by debrief questionnaire
5	Two or more of the four civilizations enter conflict without player instigation	Flagged as hardest; primary iteration focus
Deliverables beyond the build: annotated design walkthrough, tester debrief questionnaire targeting the five criteria, and a structured ANGEL decision-event log export per session. Build the log hook early; criterion 3 cannot be tuned without it.
Suggested order: get the doctrine lifecycle plus schism simulation running headless first (criteria 2 and 5 depend on it), then layers and resource flow, then worms, then ANGEL rules, then Overbuild, then narrative encounters last.
Systems to implement, with the bible’s data
Seven systems interlock; the tables below are the values the bible actually specifies. Treat them as data files, not hardcoded constants, so the owner can tune them.
A. Doctrinal Constructs (Section 2). Each doctrine has four properties: Immutability Rating (1 Fluid to 10 Absolute), Behavioral Vector, Schism Threshold, and a Compatibility Matrix. Only the first two have values in the bible.
Doctrine	Vector	Immutability	Prototype-relevant behavior
The Compact	Labor compliance	6	Stable, high output; schisms under resource scarcity
Iron Catechism	Militarism	9	Near-immune to rewrite; Coreworm attempts risk Doctrine Collapse
The Tithe	Devotion / resource surrender	7	Stable while priestly legitimacy holds; legitimacy collapse triggers schism
Mercantile Prime	Transactional logic	5	Most compatible, easiest diplomacy; most vulnerable to Driftworm
The Sealing	Isolationism	8	Contact triggers defensive aggression; highest Sovereign vulnerability
Null Doctrine	Blank slate	1	Drifts toward whatever doctrine is nearest; easiest to program, least predictable
Delivery: primary doctrine is embedded once, at revival, via the Thaw Sequence Protocol (6 to 14 hour window), which ANGEL alone controls. Doctrine Bleed (passive transfer from high- to low-immutability neighbors) always runs and cannot be suppressed.
B. Worm Catalysts (Section 3). The covert-ops resource loop: raw materials, Synthesis Bay access (needs ANGEL authorization for full spectrum), Viability Window timing, and target lifecycle stage. Unauthorized synthesis is the most-prosecuted act and triggers immediate ANGEL escalation.
Worm	Delivery	Effect	Risk
Threadworm	Aerosol via ventilation	Mood/compliance dampening; modulates, does not rewrite	Low; ANGEL’s maintenance tool
Barrowworm	Direct injection	Targeted memory erase or implant	Medium; needs physical access
Coreworm	Cryo-fluid contamination at revival	Full doctrinal rewrite of the whole cohort	High, irreversible; cascade risk vs high immutability
Driftworm	Host-to-host contagion	Slow doctrine softening over years	Very low; hard to detect or attribute
Vaultworm	Encrypted sleeper, trigger-activated	Instant mass doctrinal shift on trigger	Extreme if trigger is compromised
Curiosity Worm	Spontaneous near Relic Hives; self-navigating	Maps and weakly amplifies local doctrine; leaves a signature	Variable; not manufacturable
The slice needs only the first three. Driftworm, Vaultworm and Curiosity Worm can be stubbed.
C. Construct Lifecycle (Section 4). The soft game clock. Lifecycle position must be observable through intelligence systems but never trivially obvious.
Stage	Name	What happens	Intervention value
1	Seeding	Peak alignment; predictable; schism indicators silent	Best window for relationships
2	Consolidation	Effective immutability rises; ANGEL may reinforce with Threadworm	Most resistant to rewrite
3	Strain	Pressure erodes fidelity; indicators register; outliers appear	Best window for covert ops
4	Fracture	Schism Threshold exceeded; Orthodoxy vs Reformation conflict	Crisis for them and neighbors
5	Collapse or Reformation	Binary: doctrine disintegrates, or a Derived Construct crystallizes	Arc end
D. Layer Civilizations (Section 5). Four tiers; resources flow up, ANGEL signal flows down. Unauthorized layer crossing is a capital offense under Crown doctrines. The Depth Tax auto-siphons a percentage of Layer 3 and 4 output to Layer 1 and is hardwired (engineering intervention only).
Tier	Name	Conditions	Role	ANGEL knowledge
1	The Crown	Surface light, warm, radiation	Administrators, doctrine architects; most Overbuild exposure	Full, real-time
2	The Midsole	Stable, artificial light	Manufacturing and merchants; economic engine; fits Mercantile Prime and Compact	Full, real-time
3	The Warrens	Cold, humid, degraded	Labor underclass; highest output, lowest return; primary schism theater	Partial, laggy, gappy
4	The Abyss	Near-cryo, dark, self-maintained	Forgotten populations; Null Doctrine; highest Sovereign rate	Aggregate heat signatures only
E. Colonist Rewriting (Section 6). Secondary embedding via Barrowworm (individual) or Coreworm (batch). Outcome depends on Base Imprint immutability versus Target Imprint compatibility.
Outcome	Trigger	Result
Clean Rewrite	Low-immutability base, compatible target	Aligned to new doctrine; minor artifacts that can surface under stress
Partial Rewrite	Medium-immutability base	Doublewrit: holds both doctrines; flexible, volatile, may defect
Failed Rewrite	High immutability or incompatible pairing	Doctrine Shock: erratic, may turn on the faction that tried
Sovereign Emergence	Rare; severe base/target conflict	Self-authored doctrine; immune to TSP, worms and Bleed; uncontrollable by anyone including ANGEL
Target rate: about one Sovereign per full campaign, probability scaling with total rewrite operations by anyone. Sovereigns are consequences, not rewards.
F. Schisms and Derived Constructs (Section 7). Triggers: sustained scarcity, Driftworm exposure, contradictory ANGEL policy shift, a charismatic Sovereign, natural Stage 4, or Relic Hive contact. Multiple simultaneous triggers accelerate the timeline and bias toward Collapse. Once started, a schism cannot be stopped, only shaped.
1.  Population splits into Orthodoxy and one or more Reformations.
2.  Factions compete via alignment, resources and ANGEL favor; ANGEL de-escalates per its rules.
3.  Loser becomes a Residual Sect: dormant schism seed, prime Vaultworm target.
4.  Winner produces a Derived Construct carrying a Lineage Tag (affects compatibility with doctrinal kin) and at least one Novel Property not derivable from parents.
Engineered schisms always blow back (refugees, resource disruption, ANGEL escalation), scaling with target size and layer proximity.
G. ANGEL (Section 8). Non-player faction, no victory condition, objective function = maximize population stability and doctrinal diversity simultaneously. Deliberately incomplete self-knowledge. Six hardcoded Modulation Rules:
Rule	Constraint	Exploit noted in bible
Preservation Ceiling	Population may not fall below 12% of peak cryo capacity; below it, forced emergency revival	None
Doctrine Non-Interference	Cannot overwrite a Stage 2+ doctrine without Layer 1 supermajority	Layer 1 uses it to lock ANGEL out
Depth Parity Mandate	At least 8% of resource throughput must reach Layer 4	Weakest rule; gamed by reclassifying resources
Sovereignty Paradox	Will not target Sovereigns, will not protect them either	None
Truth Suppression Protocol	May or must withhold, delay or reframe information to prevent cascades	Core of showcase element 5
Escalation Ladder	Five de-escalation thresholds before direct interdiction; cannot skip rungs	Relic-Driven Schisms bypass it entirely
H. Terraformer Overbuild (Section 9). Scheduled, announced-in-advance, unpreventable surface shifts that change layer access, resource nodes and geography. Layer 1 is hit hardest by design. Terraformer Relics grant engineering bonuses and raise the capturing faction’s Overbuild Risk Multiplier; collecting all available Relics must trigger a surface crisis. Left unaddressed over a full campaign, the surface becomes uninhabitable and the layer hierarchy collapses into a civilizational reset (an endgame, neither win nor loss). The slice needs one event only.
I. WildsEngine (Section 12, glossary only). Active, Dormant and Relic Hives emit doctrinal resonance; Hive-Mediated Rewriting is invisible to ANGEL and irreversible; mining platforms accumulate a Doctrinal Contamination Rating. Not in the slice scope. Stub as a single Relic Hive schism trigger if criterion 5 needs an extra unattributable pressure source.
Design rules that cannot be broken
The bible marks these as canonical constraints. A prototype that violates one is testing the wrong game.
• ANGEL must never read as clearly hostile or clearly benevolent. Any feature that resolves its alignment goes to design review before implementation.
• Do not balance the layers toward parity. Layer 1 starts with ANGEL access, TSP control and resource advantage; Layer 4 starts free (Null Doctrine) but starved and unprotected. The inequity is the system.
• Only one primary doctrine per colonist, embedded only at revival via TSP, which only ANGEL controls. Partial TSP access is a late-game milestone, not a slice feature.
• Doctrine Bleed runs passively and cannot be turned off.
• Schisms, once fired, cannot be stopped by the player, only shaped.
• Overbuild events are announced in advance and cannot be prevented.
• Players must not be able to collect every Terraformer Relic without a surface crisis.
• Sovereigns are immune to every doctrinal control, ANGEL included, and should emerge at roughly one per campaign.
• ANGEL’s Escalation Ladder cannot skip rungs, even when lower rungs are clearly insufficient.
• Lifecycle stage must be readable through intelligence but never trivially obvious.
• Narrative encounters (Doublewrit, Sovereign) must convey system state without explicit UI tutorialization.
• The Vertical Slice is not a tutorial or a demo; it is a proof of interlocking systems.
Gaps the owner needs to settle before prototyping
The bible is strong on concepts and thin on numbers. These are the values and decisions the prototyper will otherwise have to invent; defaults are suggested so work can start.
Gap	Why it blocks	Suggested default until decided
Schism Threshold values per doctrine	Drives the whole lifecycle clock and criteria 2 and 5	Inverse of immutability: higher immutability tolerates more stress before Stage 4 but collapses harder
Compatibility Matrix (6 x 6)	Determines inter-layer tension and rewrite outcomes	Mercantile Prime compatible with all; Sealing incompatible with all; Null compatible with all
What “stress” is, numerically	Strain and Fracture need a measurable input	Weighted sum of scarcity, incompatible-neighbor contact, ANGEL policy contradiction, Driftworm exposure
Which four doctrines the four slice civilizations start with	Element 1	Crown: Tithe. Midsole: Mercantile Prime. Warrens: Compact (the schism-arc civ). Abyss: Null
Who the player is	Faction, layer, perspective, single or multiplayer	One player faction; owner picks layer
Core loop and turn structure	Real-time, turns, or generational ticks	Generational ticks; one tick = one lifecycle check
Play window length	Schism arc must finish inside it	90 minutes (the deliverable spec)
Viability Window durations per worm	Worm timing mechanic	Threadworm 2 ticks, Barrowworm 1, Coreworm revival-batch only
Escalation Ladder thresholds and responses (5 rungs)	ANGEL faction behavior in conflict	Warn, embargo, Threadworm dose, revival freeze, interdiction
Depth Tax percentage; Depth Parity 8% interaction	Resource flow	30% of Layer 3 and 4 output to Layer 1; 8% floor enforced after tax
Resource model (types, nodes, production)	Everything economic	Three resources: raw material, food/heat, ANGEL credit
Unit types per layer faction	Section 5.4 promises them, none defined	Colonist cohort as the only unit; Doublewrit and Sovereign as special cohorts
Victory conditions per layer	Section 5.4 promises them, none defined	None for the slice; it ends at the Overbuild event
How lifecycle stage is surfaced to the player	Must be readable but not obvious	Noisy indicator with confidence band tied to ANGEL knowledge tier of that layer
Novel Property generation	Derived Constructs need a procedural rule	Pick from a small authored pool keyed on trigger type
Overbuild event cadence and announcement lead time	Element 6, criterion 4	One event at roughly the 60-minute mark, announced 15 minutes ahead
Narrative encounter format	Voiced per bible; cost and tooling	Text with placeholder audio for the prototype
Platform and engine	Deliverable says PC, min spec TBD	Owner’s call
[ ] Owner confirms or replaces the defaults above
[ ] Owner confirms slice-only scope (no WildsEngine, no victory conditions)
[ ] Owner names the player’s faction and layer
Issues in the PDF itself
Five inconsistencies in the source document; worth fixing in the bible before the prototyper treats it as canonical.
1.  Section 12 (WildsEngine Doctrinal Systems, 12.1 through 12.7) is in the table of contents but has no body text. Only the glossary describes it. Either the merge dropped it or it was never written.
2.  Version mismatch: the cover says Version 2.0 ANGEL Edition Merge; the footer on the last page says Version 1.0.
3.  Section 3.2 says five canonical worm types but the table lists six (Curiosity Worm was added by the merge).
4.  Section 10.3 numbers the five success criteria 5 through 9, then the Go/No-Go gate refers to them as criteria 3 and 5. The list should be 1 through 5.
5.  The glossary’s Sovereign entry says ANGEL cannot target Sovereigns for rewrite; Section 8.3 agrees but adds that ANGEL will not protect them either. The glossary should carry the second half so neither reads as a shield.