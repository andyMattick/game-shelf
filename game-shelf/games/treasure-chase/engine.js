var TreasureChase = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/engine/index.ts
  var index_exports = {};
  __export(index_exports, {
    ARTIFACTS: () => ARTIFACTS,
    CITIES: () => CITIES,
    DAYS: () => DAYS,
    DIFF: () => DIFF,
    INTERVIEWS_PER_CITY: () => INTERVIEWS_PER_CITY,
    INTERVIEW_HOURS: () => INTERVIEW_HOURS,
    START_HOUR: () => START_HOUR,
    SUSPECTS: () => SUSPECTS,
    TRAITS: () => TRAITS,
    TRAIT_LABEL: () => TRAIT_LABEL,
    VERSION: () => VERSION,
    WRONG_FLIGHT_TRIPS: () => WRONG_FLIGHT_TRIPS,
    actor: () => actor,
    apply: () => apply,
    artifactById: () => artifactById,
    botAction: () => botAction,
    check: () => check,
    cityById: () => cityById,
    cityOfClue: () => cityOfClue,
    clock: () => clock,
    clueById: () => clueById,
    distanceKm: () => distanceKm,
    flightHours: () => flightHours,
    hash: () => hash,
    isFinal: () => isFinal,
    isOver: () => isOver,
    knownTraits: () => knownTraits,
    legalActions: () => legalActions,
    matchSuspects: () => matchSuspects,
    newGame: () => newGame,
    result: () => result,
    siteName: () => siteName,
    suspectById: () => suspectById,
    view: () => view
  });

  // src/engine/data/cities.ts
  var CITIES = [
    {
      "id": "cairo",
      "name": "Cairo",
      "country": "Egypt",
      "continent": "Africa",
      "lat": 30.0444,
      "lng": 31.2357,
      "flag": "🇪🇬",
      "historicalEraName": "Mamluk & Fatimid Era",
      "shortDescription": "The City of a Thousand Minarets along the Nile, founded by the Fatimid dynasty in 969 CE.",
      "landmarks": [
        "Al-Azhar Mosque",
        "Citadel of Saladin",
        "Khan el-Khalili",
        "Bab Zuweila"
      ],
      "climateNote": "Dry desert heat swept by the Khamseen wind from the Sahara.",
      "clues": [
        {
          "id": "cairo_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was studying the 1260 Battle of Ain Jalut, won by the Mamluk sultans who ruled from a great capital at the head of the Nile delta.",
          "hintHelp": "The Mamluk sultans ruled Egypt from the city where the Nile splits into its delta.",
          "searchKeywords": [
            "Battle of Ain Jalut",
            "Mamluk capital",
            "Nile delta"
          ]
        },
        {
          "id": "cairo_clue_2",
          "category": "dynasty",
          "difficulty": "detective",
          "text": "The fugitive booked passage with an itinerary referencing the Fatimid general Jawhar al-Siqilli who founded the walled royal enclosure in 969 CE.",
          "hintHelp": 'Jawhar named the city Al-Qahirah, meaning "The Victorious".',
          "searchKeywords": [
            "Jawhar al-Siqilli",
            "Fatimid founded 969"
          ]
        },
        {
          "id": "cairo_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "The informant saw the suspect boarding an express train with sketches of the spiral minaret of the Mosque of Ibn Tulun.",
          "hintHelp": "Ibn Tulun is one of the oldest and largest mosques in Egypt, in the old quarter of its capital.",
          "searchKeywords": [
            "Mosque of Ibn Tulun"
          ]
        },
        {
          "id": "cairo_clue_4",
          "category": "astronomy_coordinates",
          "difficulty": "scholar",
          "text": `A scribbled navigational note noted: "Destination coordinates: 30° 02' N latitude, at the historic head of the Nile river bifurcation."`,
          "hintHelp": "30° North latitude, right before the Nile splits into the Rosetta and Damietta branches.",
          "searchKeywords": [
            "30 degrees north latitude Nile delta"
          ]
        }
      ]
    },
    {
      "id": "athens",
      "name": "Athens",
      "country": "Greece",
      "continent": "Europe",
      "lat": 37.9838,
      "lng": 23.7275,
      "flag": "🇬🇷",
      "historicalEraName": "Classical Antiquity",
      "shortDescription": "The cradle of Western democracy and philosophy, guarded by the limestone crag of the Acropolis.",
      "landmarks": [
        "The Parthenon",
        "Ancient Agora",
        "Temple of Olympian Zeus",
        "Erechtheion"
      ],
      "climateNote": "Warm Mediterranean breezes rolling over the Saronic Gulf.",
      "clues": [
        {
          "id": "athens_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner purchased a rare facsimile of Thucydides detailing the 415 BCE Sicilian Expedition launched during the Peloponnesian War.",
          "hintHelp": "Which city-state sent the armada under Alcibiades and Nicias that met disaster at Syracuse?",
          "searchKeywords": [
            "Sicilian Expedition Thucydides 415 BCE",
            "Peloponnesian War"
          ]
        },
        {
          "id": "athens_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The suspect was heard asking about the Porch of the Caryatids on the Erechtheion, where carved women hold up the roof instead of columns.",
          "hintHelp": "The Erechtheion stands on the Acropolis, next to the Parthenon.",
          "searchKeywords": [
            "Porch of the Caryatids",
            "Erechtheion"
          ]
        },
        {
          "id": "athens_clue_3",
          "category": "numismatics_culture",
          "difficulty": "rookie",
          "text": "Witnesses observed the fugitive exchanging currency while examining an ancient silver tetradrachm stamped with the Owl of Athena.",
          "hintHelp": "The city whose patron deity is the goddess of wisdom, symbolized by the owl.",
          "searchKeywords": [
            "silver tetradrachm owl of Athena"
          ]
        },
        {
          "id": "athens_clue_4",
          "category": "geography",
          "difficulty": "scholar",
          "text": "A shipping receipt indicated travel toward the Saronic Gulf harbor of Piraeus, connected to the inland citadel by ancient Long Walls.",
          "hintHelp": "In the 400s BCE the Long Walls joined this city to its navy at the port of Piraeus.",
          "searchKeywords": [
            "Piraeus Long Walls Themistocles"
          ]
        }
      ]
    },
    {
      "id": "rome",
      "name": "Rome",
      "country": "Italy",
      "continent": "Europe",
      "lat": 41.9028,
      "lng": 12.4964,
      "flag": "🇮🇹",
      "historicalEraName": "Imperial & Renaissance Era",
      "shortDescription": "The Eternal City on the banks of the Tiber, centered around the Seven Hills and Roman Forum.",
      "landmarks": [
        "Colosseum",
        "Pantheon",
        "Roman Forum",
        "Castel Sant'Angelo"
      ],
      "climateNote": "Temperate Mediterranean climate over the rolling Alban Hills.",
      "clues": [
        {
          "id": "rome_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was tracing troop movements for the Battle of the Milvian Bridge in 312 CE, where Emperor Constantine is said to have seen a vision of the Chi-Rho sign.",
          "hintHelp": "The Milvian Bridge crosses the Tiber River just north of the old imperial capital.",
          "searchKeywords": [
            "Battle of the Milvian Bridge 312 Constantine"
          ]
        },
        {
          "id": "rome_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": 'Informants spotted the fugitive studying the Pantheon, still the largest unreinforced concrete dome in the world, with an open round "eye" (oculus) at the top.',
          "hintHelp": "The Pantheon was rebuilt by Emperor Hadrian in the 120s CE.",
          "searchKeywords": [
            "Pantheon",
            "unreinforced concrete dome",
            "oculus"
          ]
        },
        {
          "id": "rome_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "A clerk overheard the suspect muttering about crossing the River Tiber to find an escape safehouse near the Aventine Hill.",
          "hintHelp": "One of the legendary Seven Hills along the Tiber.",
          "searchKeywords": [
            "Aventine Hill Tiber River"
          ]
        },
        {
          "id": "rome_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "A courier dropped a pouch of brass sesterces minted during the reign of the Flavian emperors who erected the Flavian Amphitheatre.",
          "hintHelp": "The Flavian dynasty constructed Rome’s most iconic gladiatorial arena.",
          "searchKeywords": [
            "Flavian Amphitheatre sesterces"
          ]
        }
      ]
    },
    {
      "id": "istanbul",
      "name": "Istanbul",
      "country": "Turkey",
      "continent": "Europe",
      "lat": 41.0082,
      "lng": 28.9784,
      "flag": "🇹🇷",
      "historicalEraName": "Byzantine & Ottoman Era",
      "shortDescription": "The transcontinental metropolis straddling the Bosphorus Strait between the Black Sea and Sea of Marmara.",
      "landmarks": [
        "Hagia Sophia",
        "Topkapi Palace",
        "Blue Mosque",
        "Basilica Cistern"
      ],
      "climateNote": "Brisk sea air channeling through the Golden Horn.",
      "clues": [
        {
          "id": "ist_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive was researching the 53-day siege of 1453 CE, specifically the overland transport of Ottoman galleys into the Golden Horn by Mehmed II.",
          "hintHelp": "The epic fall of Constantinople that ended the Eastern Roman Empire.",
          "searchKeywords": [
            "1453 siege Golden Horn Mehmed II overland ships"
          ]
        },
        {
          "id": "ist_clue_2",
          "category": "geography",
          "difficulty": "detective",
          "text": "The suspect booked a private ferry across the Bosphorus, claiming they had to cross from Thrace into Anatolia before dawn.",
          "hintHelp": "The famous city on both sides of the Bosphorus, part in Europe and part in Asia.",
          "searchKeywords": [
            "Bosphorus Thrace Anatolia cross continent"
          ]
        },
        {
          "id": "ist_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "A witness saw the suspect inspecting pendentive vaulting supporting a 31-meter dome completed under Emperor Justinian in 537 CE.",
          "hintHelp": "Hagia Sophia, the masterpiece of Byzantine architecture.",
          "searchKeywords": [
            "Justinian dome 537 pendentive vaulting"
          ]
        },
        {
          "id": "ist_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect paid an informant with a gold hyperpyron, the Byzantine coin first struck under Emperor Alexios I Komnenos in 1092.",
          "hintHelp": "The hyperpyron was minted in the Byzantine capital on the Bosphorus.",
          "searchKeywords": [
            "hyperpyron",
            "Alexios I Komnenos"
          ]
        }
      ]
    },
    {
      "id": "kyoto",
      "name": "Kyoto",
      "country": "Japan",
      "continent": "Asia",
      "lat": 35.0116,
      "lng": 135.7681,
      "flag": "🇯🇵",
      "historicalEraName": "Heian & Muromachi Era",
      "shortDescription": "The imperial capital for over a millennium, planned on a grid imitating Tang Dynasty Chang'an.",
      "landmarks": [
        "Kinkaku-ji",
        "Fushimi Inari-taisha",
        "Kiyomizu-dera",
        "Gion Quarter"
      ],
      "climateNote": "Misty bamboo groves nestled among the Higashiyama hills.",
      "clues": [
        {
          "id": "kyo_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect left notes on the 1467–1477 Ōnin War, which left much of the imperial capital in ashes.",
          "hintHelp": "The civil war in the capital that initiated the Sengoku (Warring States) period.",
          "searchKeywords": [
            "Onin War 1467 capital destroyed"
          ]
        },
        {
          "id": "kyo_clue_2",
          "category": "dynasty",
          "difficulty": "detective",
          "text": 'A ticket stub mentioned traveling to the original Heian-kyō ("Capital of Peace and Tranquility"), laid out along the Kamo River in 794 CE.',
          "hintHelp": "Emperor Kanmu shifted the capital here from Nagaoka-kyo.",
          "searchKeywords": [
            "Heian-kyo 794 Kamo River"
          ]
        },
        {
          "id": "kyo_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "The suspect was seen sketching the dry landscape rock garden (karesansui) of Ryōan-ji temple, counting its 15 stones.",
          "hintHelp": "The most celebrated Zen rock garden in Japan.",
          "searchKeywords": [
            "Ryoan-ji 15 stones rock garden"
          ]
        },
        {
          "id": "kyo_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The fugitive was examining hand-painted waka scrolls quoting Murasaki Shikibu, who wrote The Tale of Genji at this imperial court.",
          "hintHelp": "Murasaki Shikibu served Empress Shōshi at the Heian court.",
          "searchKeywords": [
            "Murasaki Shikibu court Tale of Genji Heian"
          ]
        }
      ]
    },
    {
      "id": "cusco",
      "name": "Cusco",
      "country": "Peru",
      "continent": "Americas",
      "lat": -13.5319,
      "lng": -71.9675,
      "flag": "🇵🇪",
      "historicalEraName": "Inca Empire (Tahuantinsuyo)",
      "shortDescription": 'The "Navel of the World" at 3,400 meters altitude, former capital of the Inca Empire.',
      "landmarks": [
        "Sacsahuaman",
        "Coricancha (Temple of the Sun)",
        "Plaza de Armas",
        "Twelve-Angled Stone"
      ],
      "climateNote": "Crisp, rarefied Andean mountain air under intense equatorial sunshine.",
      "clues": [
        {
          "id": "cusco_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner had maps of the 1536 Siege of Cusco, when Manco Inca's army fought the Pizarro brothers at the fortress of Sacsayhuamán.",
          "hintHelp": "Sacsayhuamán is the giant zigzag stone fortress above the old Inca capital.",
          "searchKeywords": [
            "Siege of Cusco 1536",
            "Sacsayhuaman",
            "Manco Inca"
          ]
        },
        {
          "id": "cusco_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The suspect was marveling at ashlar masonry where huge green diorite blocks fit together with no mortar, including the famous Twelve-Angled Stone.",
          "hintHelp": "Located on Hatun Rumiyoc street in this Andean imperial capital.",
          "searchKeywords": [
            "Twelve angled stone Hatun Rumiyoc"
          ]
        },
        {
          "id": "cusco_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Witnesses said the fugitive bought coca-leaf tea for altitude sickness after landing in a city 3,400 meters up in the Andes.",
          "hintHelp": "The historic gateway to Machu Picchu and the Sacred Valley of the Urubamba.",
          "searchKeywords": [
            "3400 meters altitude Inca capital Andes"
          ]
        },
        {
          "id": "cusco_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect carried knotted cords called quipu, used by royal chaski messengers along the Qhapaq Ñan road network radiating from the central plaza.",
          "hintHelp": "Qhapaq Ñan was the 40,000 km royal highway system centered on Tahuantinsuyo's heart.",
          "searchKeywords": [
            "Qhapaq Nan quipu Inca capital"
          ]
        }
      ]
    },
    {
      "id": "samarkand",
      "name": "Samarkand",
      "country": "Uzbekistan",
      "continent": "Asia",
      "lat": 39.627,
      "lng": 66.9749,
      "flag": "🇺🇿",
      "historicalEraName": "Timurid Empire & Silk Road",
      "shortDescription": "The glittering oasis jewel of Central Asia, crowned by azure-tiled madrasahs on the ancient Silk Road.",
      "landmarks": [
        "The Registan",
        "Bibi-Khanym Mosque",
        "Gur-e-Amir Mausoleum",
        "Ulugh Beg Observatory"
      ],
      "climateNote": "Arid continental winds sweeping off the Kyzylkum desert.",
      "clues": [
        {
          "id": "sam_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive carried rubbings of the dark green jade slab on the tomb of Timur (Tamerlane) in the Gur-e-Amir. Legend says opening his tomb brings war.",
          "hintHelp": "Scientists opened Timur's tomb on June 19–20, 1941; Germany invaded the Soviet Union two days later.",
          "searchKeywords": [
            "Gur-e-Amir jade slab Timur curse 1941"
          ]
        },
        {
          "id": "sam_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The suspect toured the Registan square, admiring the tile picture on the Sher-Dor Madrasah of striped beasts chasing deer under a sun with a human face.",
          "hintHelp": 'Sher-Dor means "with tigers" (or lions); the Registan is the heart of this Silk Road city.',
          "searchKeywords": [
            "Registan Sher-Dor Madrasah tigers"
          ]
        },
        {
          "id": "sam_clue_3",
          "category": "astronomy_coordinates",
          "difficulty": "scholar",
          "text": "A notebook described a giant curved sextant, with a radius of about 40 meters, built in the 1420s by astronomer-king Ulugh Beg.",
          "hintHelp": "Ulugh Beg measured the length of the year to within about one minute of today's value.",
          "searchKeywords": [
            "Ulugh Beg sextant observatory 1420"
          ]
        },
        {
          "id": "sam_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "A telegram mentioned an escape along the fertile Zeravshan River valley, upstream from Bukhara.",
          "hintHelp": "The ancient capital of Sogdiana on the Silk Road, home of the Registan.",
          "searchKeywords": [
            "Zeravshan River Silk Road oasis"
          ]
        }
      ]
    },
    {
      "id": "mexico_city",
      "name": "Mexico City",
      "country": "Mexico",
      "continent": "Americas",
      "lat": 19.4326,
      "lng": -99.1332,
      "flag": "🇲🇽",
      "historicalEraName": "Aztec Tenochtitlan & New Spain",
      "shortDescription": "Built upon the drained bed of Lake Texcoco where the Mexica saw the eagle perched upon a nopal cactus.",
      "landmarks": [
        "Templo Mayor",
        "Zócalo Plaza",
        "Chapultepec Castle",
        "Palacio de Bellas Artes"
      ],
      "climateNote": "High plateau mountain climate at 2,240 meters above sea level.",
      "clues": [
        {
          "id": "cdmx_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": 'The suspect possessed a chronicle describing "La Noche Triste" (June 30, 1520), when Hernán Cortés wept under an ahuehuete tree in Tacuba.',
          "hintHelp": "The night the Spanish conquistadors suffered disastrous retreat across the causeways of Lake Texcoco.",
          "searchKeywords": [
            "La Noche Triste 1520 Ahuehuete tree Tacuba"
          ]
        },
        {
          "id": "cdmx_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive tracing the twin staircases of the excavated Templo Mayor dedicated to Tlaloc and Huitzilopochtli.",
          "hintHelp": "The main pyramid temple at the center of ancient Tenochtitlan.",
          "searchKeywords": [
            "Templo Mayor twin shrines Tlaloc Huitzilopochtli"
          ]
        },
        {
          "id": "cdmx_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The informant heard the suspect say they were heading to a giant capital built over the bed of old Lake Texcoco.",
          "hintHelp": "The capital of modern Mexico, sinking several centimeters a year into the old lake mud.",
          "searchKeywords": [
            "city built on Lake Texcoco lakebed"
          ]
        },
        {
          "id": "cdmx_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect left behind a bag of cacao beans and obsidian blades, the primary currency and tribute items recorded in the Codex Mendoza.",
          "hintHelp": "The tribute pictorial manuscript created for Viceroy Antonio de Mendoza in Tenochtitlan.",
          "searchKeywords": [
            "Codex Mendoza tribute cacao beans obsidian"
          ]
        }
      ]
    },
    {
      "id": "baghdad",
      "name": "Baghdad",
      "country": "Iraq",
      "continent": "Middle East",
      "lat": 33.3152,
      "lng": 44.3661,
      "flag": "🇮🇶",
      "historicalEraName": "Islamic Golden Age (Abbasid)",
      "shortDescription": "The Round City of Peace (Madinat al-Salam), established on the Tigris River by Caliph al-Mansur in 762 CE.",
      "landmarks": [
        "Al-Mustansiriya Madrasah",
        "Bab al-Wastani",
        "National Museum of Iraq",
        "Mutanabbi Street"
      ],
      "climateNote": "Hot Mesopotamian desert air blowing between the Tigris and Euphrates.",
      "clues": [
        {
          "id": "bag_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was investigating documents from the House of Wisdom (Bayt al-Hikma), founded during the reign of Harun al-Rashid and al-Ma'mun.",
          "hintHelp": "The premier intellectual translation center of the Islamic Golden Age.",
          "searchKeywords": [
            "House of Wisdom Bayt al-Hikma Harun al-Rashid"
          ]
        },
        {
          "id": "bag_clue_2",
          "category": "battle",
          "difficulty": "scholar",
          "text": "A marked timeline highlighted the 1258 siege by Hulagu Khan. Legend says the Mongols threw so many books into the Tigris that the river ran black with ink.",
          "hintHelp": "The destruction of the Abbasid Caliphate's round capital.",
          "searchKeywords": [
            "1258 Hulagu Khan siege Tigris black ink"
          ]
        },
        {
          "id": "bag_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect hired a riverboat on the Tigris to reach the old book market of Mutanabbi Street, near the riverbank.",
          "hintHelp": "Mutanabbi Street is the famous historic literary and intellectual lane of this city.",
          "searchKeywords": [
            "Mutanabbi Street Tigris River booksellers"
          ]
        },
        {
          "id": "bag_clue_4",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The runner carried sketches of the circular city wall plan designed with four equidistant gates: Kufa, Basra, Khurasan, and Damascus.",
          "hintHelp": "Caliph al-Mansur's famous original 762 CE Round City.",
          "searchKeywords": [
            "Round City al-Mansur four gates Kufa Basra"
          ]
        }
      ]
    },
    {
      "id": "london",
      "name": "London",
      "country": "United Kingdom",
      "continent": "Europe",
      "lat": 51.5074,
      "lng": -0.1278,
      "flag": "🇬🇧",
      "historicalEraName": "Tudor, Victorian & Modern",
      "shortDescription": "The historic capital on the River Thames, founded as Roman Londinium around 47 CE.",
      "landmarks": [
        "Tower of London",
        "Westminster Abbey",
        "British Museum",
        "St Paul's Cathedral"
      ],
      "climateNote": "Maritime temperate climate with frequent Atlantic drizzle and mist.",
      "clues": [
        {
          "id": "lon_clue_1",
          "category": "astronomy_coordinates",
          "difficulty": "detective",
          "text": "The suspect was spotted standing with one foot in the Eastern Hemisphere and one in the Western Hemisphere along the Royal Observatory meridian line.",
          "hintHelp": "The Greenwich Prime Meridian (0° longitude).",
          "searchKeywords": [
            "Greenwich prime meridian Royal Observatory 0 longitude"
          ]
        },
        {
          "id": "lon_clue_2",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive left notes referencing the 1666 Great Fire that began in Thomas Farriner’s bakery on Pudding Lane after the Great Plague of 1665.",
          "hintHelp": "The cataclysm that destroyed 13,200 houses and old St Paul's.",
          "searchKeywords": [
            "Pudding Lane bakery Great Fire 1666"
          ]
        },
        {
          "id": "lon_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "A customs agent noticed the suspect booking a hotel near the White Tower, the fortress William the Conqueror began around 1078.",
          "hintHelp": "The Tower of London along the north bank of the River Thames.",
          "searchKeywords": [
            "White Tower William the Conqueror 1078"
          ]
        },
        {
          "id": "lon_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect traded for gold guineas struck while Isaac Newton ran the Royal Mint.",
          "hintHelp": "Newton was Master of the Mint from 1699 to 1727, when the Mint stood inside the Tower of London.",
          "searchKeywords": [
            "Isaac Newton",
            "Master of the Royal Mint",
            "guinea"
          ]
        }
      ]
    },
    {
      "id": "paris",
      "name": "Paris",
      "country": "France",
      "continent": "Europe",
      "lat": 48.8566,
      "lng": 2.3522,
      "flag": "🇫🇷",
      "historicalEraName": "Capetian, Enlightenment & Empire",
      "shortDescription": "The City of Light, founded on the Île de la Cité within the Seine River basin.",
      "landmarks": [
        "Notre-Dame Cathedral",
        "The Louvre",
        "Eiffel Tower",
        "Sainte-Chapelle"
      ],
      "climateNote": "Gentle oceanic breezes over the limestone boulevards.",
      "clues": [
        {
          "id": "par_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive was researching the 1572 St. Bartholomew's Day Massacre, which (the story goes) began when the bells of Saint-Germain-l'Auxerrois rang.",
          "hintHelp": "The targeted assassination of Huguenots across the French capital during the Wars of Religion.",
          "searchKeywords": [
            "St Bartholomew Massacre Saint-Germain l'Auxerrois 1572"
          ]
        },
        {
          "id": "par_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The runner was admiring the Rayonnant Gothic stained-glass walls of the Sainte-Chapelle built by King Louis IX to house the Crown of Thorns.",
          "hintHelp": "Located on the Île de la Cité in the Seine.",
          "searchKeywords": [
            "Sainte-Chapelle Louis IX Crown of Thorns"
          ]
        },
        {
          "id": "par_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Witnesses overheard the suspect arranging a rendezvous at a café situated on the Left Bank (Rive Gauche) of the Seine River near the Sorbonne.",
          "hintHelp": "The Latin Quarter on the south side of the Seine.",
          "searchKeywords": [
            "Rive Gauche Seine Latin Quarter Sorbonne"
          ]
        },
        {
          "id": "par_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": `The suspect carried gold louis d'or coins showing King Louis XIV, the "Sun King".`,
          "hintHelp": "The Bourbon king ruled from this capital before moving his court to nearby Versailles in 1682.",
          "searchKeywords": [
            "Louis XIV",
            "louis d'or",
            "Sun King"
          ]
        }
      ]
    },
    {
      "id": "venice",
      "name": "Venice",
      "country": "Italy",
      "continent": "Europe",
      "lat": 45.4408,
      "lng": 12.3155,
      "flag": "🇮🇹",
      "historicalEraName": "Republic of Venice (Serenissima)",
      "shortDescription": "The floating queen of the Adriatic, built upon 118 submerged islands connected by 400 bridges.",
      "landmarks": [
        "St Mark's Basilica",
        "Doge's Palace",
        "Rialto Bridge",
        "Grand Canal"
      ],
      "climateNote": "Briny lagoon tides accompanied by periodic acqua alta surges.",
      "clues": [
        {
          "id": "ven_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was studying naval logistics of the 1571 Battle of Lepanto, where Venetian galleasses spearheaded the Holy League against Ottoman fleets.",
          "hintHelp": "Which maritime republic assembled warships in its famed Arsenale?",
          "searchKeywords": [
            "Battle of Lepanto 1571 Venetian galleasses Arsenale"
          ]
        },
        {
          "id": "ven_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The runner crossed the Bridge of Sighs connecting the New Prisons to the interrogation rooms of the Doge's Palace.",
          "hintHelp": "The poet Lord Byron made this covered bridge over the Rio di Palazzo famous.",
          "searchKeywords": [
            "Bridge of Sighs Doge Palace New Prisons"
          ]
        },
        {
          "id": "ven_clue_3",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The fugitive attempted to exchange Venetian gold ducats (zecchini) stamped with Saint Mark presenting a banner to the kneeling Doge.",
          "hintHelp": "The zecchino was the benchmark trade currency across the Mediterranean for 500 years.",
          "searchKeywords": [
            "Venetian gold ducat zecchino Doge Saint Mark"
          ]
        },
        {
          "id": "ven_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "An informant spotted the suspect boarding a black gondola along the Grand Canal near the Rialto Bridge.",
          "hintHelp": "The world-famous canal city of northern Italy.",
          "searchKeywords": [
            "Grand Canal Rialto Bridge gondola"
          ]
        }
      ]
    },
    {
      "id": "vienna",
      "name": "Vienna",
      "country": "Austria",
      "continent": "Europe",
      "lat": 48.2082,
      "lng": 16.3738,
      "flag": "🇦🇹",
      "historicalEraName": "Habsburg Empire",
      "shortDescription": "The imperial heart of the Habsburg dynasty on the Danube, city of Mozart, Beethoven, and grand palaces.",
      "landmarks": [
        "Hofburg Palace",
        "St. Stephen's Cathedral",
        "Schönbrunn Palace",
        "Belvedere"
      ],
      "climateNote": "Alpine-influenced continental air brushing against the Vienna Woods.",
      "clues": [
        {
          "id": "vie_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was analyzing the 1683 Battle of Vienna, where King Jan III Sobieski led the Polish Winged Hussars in one of history's largest cavalry charges.",
          "hintHelp": "The battle that broke the second Ottoman siege of the Habsburg capital.",
          "searchKeywords": [
            "Battle of Vienna 1683 Jan Sobieski winged hussars"
          ]
        },
        {
          "id": "vie_clue_2",
          "category": "dynasty",
          "difficulty": "detective",
          "text": "Informants traced the runner to the Imperial Crypt (Kaisergruft) under the Capuchin Church, where 145 members of the Habsburg family are buried.",
          "hintHelp": "The burial vaults of Maria Theresa, Franz Joseph, and the Habsburg rulers.",
          "searchKeywords": [
            "Kaisergruft Capuchin Crypt Habsburg sarcophagi"
          ]
        },
        {
          "id": "vie_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "The suspect was seen pacing the Ringstraße, the grand boulevard built where the old city walls stood after Emperor Franz Joseph ordered them torn down in 1857.",
          "hintHelp": "The famous circular grand boulevard commissioning historicist architecture.",
          "searchKeywords": [
            "Ringstrasse boulevard Franz Joseph 1857"
          ]
        },
        {
          "id": "vie_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": 'The fugitive carried Maria Theresa thalers, silver coins with the Latin motto "Justitia et Clementia", first struck in 1741.',
          "hintHelp": "Widely used in the Levant and Horn of Africa long after her death.",
          "searchKeywords": [
            "Maria Theresa Thaler Justitia et Clementia silver coin"
          ]
        }
      ]
    },
    {
      "id": "delhi",
      "name": "Delhi",
      "country": "India",
      "continent": "Asia",
      "lat": 28.6139,
      "lng": 77.209,
      "flag": "🇮🇳",
      "historicalEraName": "Delhi Sultanate & Mughal Empire",
      "shortDescription": "The historic seat of seven imperial cities along the Yamuna River, crowned by the Red Fort.",
      "landmarks": [
        "Red Fort (Lal Qila)",
        "Qutub Minar",
        "Humayun's Tomb",
        "Jama Masjid"
      ],
      "climateNote": "Blazing pre-monsoon Loo winds followed by torrential monsoon downpours.",
      "clues": [
        {
          "id": "del_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect possessed a treatise on the 1526 First Battle of Panipat, where Babur’s field artillery and matchlocks defeated Ibrahim Lodi to inaugurate the Mughal Empire.",
          "hintHelp": "Panipat sits just north of this historic Yamuna capital.",
          "searchKeywords": [
            "First Battle of Panipat 1526 Babur Lodi"
          ]
        },
        {
          "id": "del_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive standing beneath the 73-meter fluted red sandstone minaret commissioned by Qutb-ud-din Aibak in 1199 CE.",
          "hintHelp": "The Qutub Minar complex, which also houses a rust-resistant 4th-century iron pillar.",
          "searchKeywords": [
            "Qutub Minar Qutb-ud-din Aibak iron pillar"
          ]
        },
        {
          "id": "del_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The fugitive booked a passage crossing the sacred Yamuna River adjacent to the massive red sandstone walls of the Lal Qila fortress.",
          "hintHelp": "The Red Fort built by Shah Jahan in Old Delhi.",
          "searchKeywords": [
            "Red Fort Lal Qila Yamuna River Shah Jahan"
          ]
        },
        {
          "id": "del_clue_4",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner was carrying an architectural survey of Humayun's Tomb, the Persian charbagh garden tomb that served as the stylistic blueprint for the Taj Mahal.",
          "hintHelp": "Commissioned by Empress Bega Begum in Delhi in 1558.",
          "searchKeywords": [
            "Humayun Tomb charbagh blueprint Taj Mahal"
          ]
        }
      ]
    },
    {
      "id": "xian",
      "name": "Xi'an",
      "country": "China",
      "continent": "Asia",
      "lat": 34.3416,
      "lng": 108.9398,
      "flag": "🇨🇳",
      "historicalEraName": "Qin, Han & Tang Dynasties (Chang'an)",
      "shortDescription": "The eastern terminus of the Silk Road and ancient Chang'an, guarded by the Terracotta Army.",
      "landmarks": [
        "Terracotta Warriors",
        "Giant Wild Goose Pagoda",
        "Ancient City Wall of Xi'an",
        "Bell Tower"
      ],
      "climateNote": "Dusty yellow loess winds from the Shaanxi plateau.",
      "clues": [
        {
          "id": "xian_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was researching the subterranean necropolis of Qin Shi Huang, containing rivers of liquid mercury beneath Mount Li.",
          "hintHelp": "The first Emperor of unified China whose tomb is flanked by 8,000 clay soldiers.",
          "searchKeywords": [
            "Qin Shi Huang tomb rivers of mercury Mount Li"
          ]
        },
        {
          "id": "xian_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "A witness saw the runner visiting the Giant Wild Goose Pagoda, erected in 652 CE to house Buddhist sutras brought back from India by monk Xuanzang.",
          "hintHelp": "The Tang Dynasty pagoda built in ancient Chang'an.",
          "searchKeywords": [
            "Giant Wild Goose Pagoda Xuanzang 652 CE"
          ]
        },
        {
          "id": "xian_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants traced the suspect to the eastern starting milestone of the ancient overland Silk Road in the Wei River valley.",
          "hintHelp": "Ancient Chang'an in Shaanxi province.",
          "searchKeywords": [
            "eastern terminus Silk Road Wei River valley"
          ]
        },
        {
          "id": "xian_clue_4",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner carried an account of the 755 CE An Lushan Rebellion that forced Tang Emperor Xuanzong to abandon this imperial capital for Sichuan.",
          "hintHelp": "The rebellion that devastated Chang'an and nearly toppled the Tang Dynasty.",
          "searchKeywords": [
            "An Lushan Rebellion 755 Chang'an Xuanzong"
          ]
        }
      ]
    },
    {
      "id": "timbuktu",
      "name": "Timbuktu",
      "country": "Mali",
      "continent": "Africa",
      "lat": 16.7666,
      "lng": -3.0026,
      "flag": "🇲🇱",
      "historicalEraName": "Mali & Songhai Empires",
      "shortDescription": "The fabled desert center of Islamic scholarship, gold trade, and earthen architectural marvels.",
      "landmarks": [
        "Djinguereber Mosque",
        "Sankore Madrasah",
        "Ahmed Baba Institute",
        "Sidi Yahya Mosque"
      ],
      "climateNote": "Harmattan wind carrying fine Saharan dust across the Niger bend.",
      "clues": [
        {
          "id": "tim_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was reading about Mansa Musa's famous 1324 pilgrimage to Mecca, when he gave away so much gold that its price fell for years in the lands he passed through.",
          "hintHelp": "Mansa Musa, emperor of Mali, is often called the richest person in history. His empire's great desert city of learning sits near the Niger.",
          "searchKeywords": [
            "Mansa Musa 1324 pilgrimage gold Mali Empire"
          ]
        },
        {
          "id": "tim_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses spotted the suspect near the Djinguereber Mosque, engineered from banco mud, earth, and timber beams by Andalusian architect Abu Ishaq al-Sahili in 1327.",
          "hintHelp": "The famous earthen mosque at the southern edge of the Sahara.",
          "searchKeywords": [
            "Djinguereber Mosque Abu Ishaq al-Sahili mud brick"
          ]
        },
        {
          "id": "tim_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "An informant reported the suspect taking a traditional wooden pirogue along the northernmost apex of the great Niger River bend.",
          "hintHelp": "Where the Niger River sweeps closest to the Sahara Desert.",
          "searchKeywords": [
            "Niger River bend southern Sahara trade post"
          ]
        },
        {
          "id": "tim_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The runner tried to acquire illuminated manuscripts on astronomy and Islamic jurisprudence preserved in leather pouches by the Ahmed Baba Institute.",
          "hintHelp": "The famed desert libraries holding hundreds of thousands of medieval African manuscripts.",
          "searchKeywords": [
            "Ahmed Baba Institute Timbuktu manuscripts"
          ]
        }
      ]
    },
    {
      "id": "edinburgh",
      "name": "Edinburgh",
      "country": "United Kingdom",
      "continent": "Europe",
      "lat": 55.9533,
      "lng": -3.1883,
      "flag": "🏴󠁧󠁢󠁳󠁣󠁴󠁿",
      "historicalEraName": "Kingdom of Scotland & Enlightenment",
      "shortDescription": "The Athens of the North, perched on an extinct volcanic plug overlooking the Firth of Forth.",
      "landmarks": [
        "Edinburgh Castle",
        "The Royal Mile",
        "Holyrood Palace",
        "Arthur's Seat"
      ],
      "climateNote": "Chilly haar coastal sea fog drifting up from the North Sea.",
      "clues": [
        {
          "id": "edi_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": `The suspect left behind documents detailing the 1573 "Lang Siege", when English artillery pulverized the David's Tower of the fortress on Castle Rock.`,
          "hintHelp": "The siege against the supporters of Mary, Queen of Scots.",
          "searchKeywords": [
            "Lang Siege 1573 Castle Rock David's Tower"
          ]
        },
        {
          "id": "edi_clue_2",
          "category": "geography",
          "difficulty": "detective",
          "text": "A ticket was stamped for a harbor overlooking the Firth of Forth, beneath the ancient volcanic crag of Arthur’s Seat.",
          "hintHelp": "The Scottish capital crowned by an extinct volcanic plug.",
          "searchKeywords": [
            "Arthur's Seat Firth of Forth volcanic crag"
          ]
        },
        {
          "id": "edi_clue_3",
          "category": "numismatics_culture",
          "difficulty": "rookie",
          "text": "The runner was spotted reading David Hume and Adam Smith in an 18th-century tavern along the cobbled Royal Mile.",
          "hintHelp": "The main street of the Old Town connecting the castle to Holyroodhouse.",
          "searchKeywords": [
            "Royal Mile David Hume Adam Smith Old Town"
          ]
        },
        {
          "id": "edi_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The fugitive carried sketches of the Honours of Scotland, the oldest crown jewels in the British Isles, kept in the Crown Room of a castle on a volcanic rock.",
          "hintHelp": "The crown, sceptre and sword of state are on show in the castle above the Royal Mile.",
          "searchKeywords": [
            "Honours of Scotland",
            "Crown Room"
          ]
        }
      ]
    },
    {
      "id": "marrakech",
      "name": "Marrakech",
      "country": "Morocco",
      "continent": "Africa",
      "lat": 31.6295,
      "lng": -7.9811,
      "flag": "🇲🇦",
      "historicalEraName": "Almoravid, Almohad & Saadian Dynasties",
      "shortDescription": "The Ochre City beneath the snow-capped High Atlas Mountains, bustling around the Jemaa el-Fnaa.",
      "landmarks": [
        "Koutoubia Mosque",
        "Jemaa el-Fnaa",
        "Saadian Tombs",
        "Bahia Palace"
      ],
      "climateNote": "Warm dry desert air with sweet orange blossoms and cedar smoke.",
      "clues": [
        {
          "id": "mar_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": 'The runner had notes on Sultan Ahmad al-Mansur "the Golden", who built the grand El Badi Palace, paid for partly with gold from the Songhai lands.',
          "hintHelp": 'The 16th-century Saadian sultan who commissioned El Badi ("The Incomparable").',
          "searchKeywords": [
            "Ahmad al-Mansur El Badi Palace Songhai gold"
          ]
        },
        {
          "id": "mar_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive gazing up at the 77-meter minaret of the Koutoubia Mosque, topped with shining copper globes.",
          "hintHelp": "The classic Almohad minaret of Morocco's red city.",
          "searchKeywords": [
            "Koutoubia Mosque minaret prototype Giralda"
          ]
        },
        {
          "id": "mar_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants spotted the suspect navigating snake charmers, acrobats, and storyteller rings in the bustling open-air market square of Jemaa el-Fnaa.",
          "hintHelp": "The world-famous UNESCO square in the heart of Morocco’s red medina.",
          "searchKeywords": [
            "Jemaa el-Fnaa square snake charmers medina"
          ]
        },
        {
          "id": "mar_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect attempted to purchase rare saffron with square silver dirhams minted by the Almohad Caliphate during the 12th century.",
          "hintHelp": "The distinct square coins issued by Ibn Tumart's Almohad dynasty.",
          "searchKeywords": [
            "Almohad square silver dirham"
          ]
        }
      ]
    },
    {
      "id": "angkor",
      "name": "Siem Reap",
      "country": "Cambodia",
      "continent": "Asia",
      "lat": 13.3671,
      "lng": 103.8448,
      "flag": "🇰🇭",
      "historicalEraName": "Khmer Empire",
      "shortDescription": "Gateway to Angkor, the giant temple city of the Khmer god-kings and the largest religious monument in the world.",
      "landmarks": [
        "Angkor Wat",
        "Bayon Temple",
        "Ta Prohm",
        "Banteay Srei"
      ],
      "climateNote": "Tropical monsoon warmth enveloped by dense jungle canopy.",
      "clues": [
        {
          "id": "ang_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The suspect was studying temple bas-reliefs commissioned by King Suryavarman II in the early 12th century, portraying the Churning of the Ocean of Milk (Samudra Manthan).",
          "hintHelp": "The monarch who built Angkor Wat as a funerary temple dedicated to Vishnu.",
          "searchKeywords": [
            "Suryavarman II Churning of Ocean of Milk Vishnu"
          ]
        },
        {
          "id": "ang_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the runner admiring the more than 200 giant smiling stone faces on the towers of the Bayon Temple.",
          "hintHelp": "Built by King Jayavarman VII at the center of Angkor Thom.",
          "searchKeywords": [
            "Bayon Temple 216 smiling stone faces Jayavarman VII"
          ]
        },
        {
          "id": "ang_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect boarded a long-tail boat toward the Tonlé Sap lake, whose river reverses its flow every rainy season.",
          "hintHelp": "The vast freshwater lake that fed the Khmer Empire's hydraulic city.",
          "searchKeywords": [
            "Tonle Sap lake reverses flow Angkor"
          ]
        },
        {
          "id": "ang_clue_4",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive was translating inscriptions about 1177, when a Cham fleet sailed up to the Great Lake and sacked the Khmer capital.",
          "hintHelp": "The Cham naval invasion from modern central Vietnam that drove the Khmers to rebuild in stone.",
          "searchKeywords": [
            "1177 naval battle Cham invasion Angkor Tonle Sap"
          ]
        }
      ]
    },
    {
      "id": "seville",
      "name": "Seville",
      "country": "Spain",
      "continent": "Europe",
      "lat": 37.3891,
      "lng": -5.9845,
      "flag": "🇪🇸",
      "historicalEraName": "Al-Andalus & Spanish Golden Age",
      "shortDescription": "The port of the Americas on the Guadalquivir River, blending Moorish Mudéjar grandeur and flamenco.",
      "landmarks": [
        "Real Alcázar",
        "Seville Cathedral",
        "Giralda Tower",
        "Plaza de España"
      ],
      "climateNote": "Sultry Andalusian sun scenting the air with bitter orange blossoms.",
      "clues": [
        {
          "id": "sev_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner was examining shipping manifests of the Casa de la Contratación, which held the crown monopoly on all trade with the New World from 1503 to 1717.",
          "hintHelp": "The royal house of trade located in this inland river port on the Guadalquivir.",
          "searchKeywords": [
            "Casa de la Contratacion 1503 New World monopoly"
          ]
        },
        {
          "id": "sev_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Informants spotted the fugitive climbing the 35 ramps of the Giralda bell tower, designed for the muezzin to ride up on horseback.",
          "hintHelp": "The converted Almohad minaret of Seville Cathedral.",
          "searchKeywords": [
            "Giralda ramps horseback muezzin minaret"
          ]
        },
        {
          "id": "sev_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect chartered a caravel slipping down the historic Guadalquivir River toward Sanlúcar de Barrameda and the Atlantic Ocean.",
          "hintHelp": "The departure point of Ferdinand Magellan's 1519 expedition to circumnavigate the globe.",
          "searchKeywords": [
            "Guadalquivir River Magellan expedition departure"
          ]
        },
        {
          "id": "sev_clue_4",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect dropped notes on the 1248 Siege by Ferdinand III of Castile, who used a flotilla of river warships under Ramón de Bonifaz to break the Puente de Barcas.",
          "hintHelp": "The reconquest of Ishbiliya that ended five centuries of Muslim rule here.",
          "searchKeywords": [
            "1248 Siege Ferdinand III Ramon Bonifaz Puente de Barcas"
          ]
        }
      ]
    },
    {
      "id": "jerusalem",
      "name": "Jerusalem",
      "country": "Israel",
      "continent": "Middle East",
      "lat": 31.7683,
      "lng": 35.2137,
      "flag": "🇮🇱",
      "historicalEraName": "Biblical, Roman & Crusader Eras",
      "shortDescription": "The holy city sacred to Abrahamic faiths, encircled by Suleiman the Magnificent's stone battlements.",
      "landmarks": [
        "Western Wall",
        "Dome of the Rock",
        "Church of the Holy Sepulchre",
        "Tower of David"
      ],
      "climateNote": "Crisp Judean highland air over limestone valleys.",
      "clues": [
        {
          "id": "jer_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect left annotations regarding the 1099 Siege during the First Crusade led by Godfrey of Bouillon and Raymond of Saint-Gilles.",
          "hintHelp": "The bloody breach of the northern walls on July 15, 1099.",
          "searchKeywords": [
            "First Crusade 1099 siege Godfrey of Bouillon"
          ]
        },
        {
          "id": "jer_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses spotted the runner inspecting the octagonal plan and Byzantine mosaics of the Dome of the Rock built by Umayyad Caliph Abd al-Malik in 691 CE.",
          "hintHelp": "One of the oldest surviving masterworks of Islamic architecture.",
          "searchKeywords": [
            "Dome of the Rock 691 Abd al-Malik octagonal"
          ]
        },
        {
          "id": "jer_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect was seen walking the Via Dolorosa near the Damascus Gate in the Ottoman stone walls of the Old City.",
          "hintHelp": "The ancient stone gate in the Muslim Quarter of the Old City.",
          "searchKeywords": [
            "Via Dolorosa Damascus Gate Old City"
          ]
        },
        {
          "id": "jer_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": 'The fugitive carried a silver shekel stamped with a chalice and the paleo-Hebrew inscription "Jerusalem the Holy" from the First Jewish Revolt (66–73 CE).',
          "hintHelp": "Coinage struck by Jewish rebels defending the city against Titus.",
          "searchKeywords": [
            "First Jewish Revolt silver shekel chalice 66 CE"
          ]
        }
      ]
    },
    {
      "id": "st_petersburg",
      "name": "St. Petersburg",
      "country": "Russia",
      "continent": "Europe",
      "lat": 59.9343,
      "lng": 30.3351,
      "flag": "🇷🇺",
      "historicalEraName": "Russian Empire",
      "shortDescription": `Tsar Peter the Great's "Window on Europe", a baroque city of canals built over the Gulf of Finland marshes.`,
      "landmarks": [
        "The Hermitage (Winter Palace)",
        "Peter and Paul Fortress",
        "Church of the Savior on Spilled Blood",
        "St. Isaac's Cathedral"
      ],
      "climateNote": "Biting Baltic winds and luminous White Nights during midsummer.",
      "clues": [
        {
          "id": "stp_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The suspect was researching Peter the Great's 1703 foundation of the Peter and Paul Fortress on Zayachy Island during the Great Northern War against Sweden.",
          "hintHelp": "The fortress built to secure Russian access to the Baltic Sea.",
          "searchKeywords": [
            "Peter and Paul Fortress 1703 Zayachy Island Great Northern War"
          ]
        },
        {
          "id": "stp_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Informants saw the fugitive photographing the green-and-white baroque front of the Winter Palace, designed by Bartolomeo Rastrelli.",
          "hintHelp": "The main residence of the Russian Tsars, now the Hermitage Museum.",
          "searchKeywords": [
            "Winter Palace Bartolomeo Rastrelli baroque Hermitage"
          ]
        },
        {
          "id": "stp_clue_3",
          "category": "battle",
          "difficulty": "scholar",
          "text": 'The runner possessed military journals from the 872-day WWII siege, tracking rations distributed across the frozen Lake Ladoga "Road of Life".',
          "hintHelp": "The Siege of Leningrad (1941–1944).",
          "searchKeywords": [
            "872-day siege Road of Life Lake Ladoga"
          ]
        },
        {
          "id": "stp_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect booked a hydrofoil along the Neva River heading to the fountain cascades of Peterhof on the Gulf of Finland.",
          "hintHelp": "The majestic river flowing through Russia's cultural capital.",
          "searchKeywords": [
            "Neva River Peterhof hydrofoil Gulf of Finland"
          ]
        }
      ]
    },
    {
      "id": "havana",
      "name": "Havana",
      "country": "Cuba",
      "continent": "Americas",
      "lat": 23.1136,
      "lng": -82.3666,
      "flag": "🇨🇺",
      "historicalEraName": "Spanish Empire (Key to the New World)",
      "shortDescription": 'The "Key to the New World", staging port for the Spanish treasure fleets before crossing the Atlantic.',
      "landmarks": [
        "Castillo del Morro",
        "La Cabaña Fortress",
        "Old Havana (Habana Vieja)",
        "Malecón"
      ],
      "climateNote": "Tropical Caribbean sea breeze carrying scents of cigar tobacco and ocean spray.",
      "clues": [
        {
          "id": "hav_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive left notes on the 1762 Battle of Havana, when British forces under Admiral George Pocock and the Earl of Albemarle breached the Morro Castle.",
          "hintHelp": "The eleven-month British occupation of Spain’s premier Caribbean naval base.",
          "searchKeywords": [
            "1762 Battle of Havana George Pocock Morro Castle siege"
          ]
        },
        {
          "id": "hav_clue_2",
          "category": "geography",
          "difficulty": "detective",
          "text": "The runner asked about the assembly of the Flota de Indias (Spanish Silver Fleet) in the bottle-shaped Bahia de la Habana before catching the Gulf Stream.",
          "hintHelp": "Where the Galleons gathered before sailing through the Florida Straits.",
          "searchKeywords": [
            "Flota de Indias treasure fleet assembly Havana bay Gulf Stream"
          ]
        },
        {
          "id": "hav_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "Witnesses saw the suspect walking along the seawall of the Malecón toward the 16th-century Castillo de la Real Fuerza.",
          "hintHelp": "One of the oldest stone fortresses in the Americas, topped by the bronze La Giraldilla weather vane.",
          "searchKeywords": [
            "Castillo de la Real Fuerza Malecon La Giraldilla"
          ]
        },
        {
          "id": "hav_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The runner visited El Templete, built where (tradition says) the city's first Mass was held under a ceiba tree in 1519.",
          "hintHelp": "El Templete stands on the Plaza de Armas in the old town of Cuba's capital.",
          "searchKeywords": [
            "El Templete",
            "ceiba tree 1519",
            "Plaza de Armas"
          ]
        }
      ]
    },
    {
      "id": "beijing",
      "name": "Beijing",
      "country": "China",
      "continent": "Asia",
      "lat": 39.9042,
      "lng": 116.4074,
      "flag": "🇨🇳",
      "historicalEraName": "Ming & Qing Dynasties",
      "shortDescription": "The Northern Capital, seat of the Dragon Throne inside the 9,999-room Forbidden City.",
      "landmarks": [
        "The Forbidden City",
        "Temple of Heaven",
        "Summer Palace",
        "Great Wall (Mutianyu)"
      ],
      "climateNote": "Dry northern winds blowing from the Gobi Desert across the Yan mountains.",
      "clues": [
        {
          "id": "bei_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The suspect was studying imperial edicts of the Yongle Emperor, who moved the Ming capital north from Nanjing and oversaw the construction of the Forbidden City between 1406 and 1420.",
          "hintHelp": "The third Ming emperor who also commissioned Zheng He’s treasure voyages.",
          "searchKeywords": [
            "Yongle Emperor moved capital 1406 1420 Forbidden City"
          ]
        },
        {
          "id": "bei_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Informants spotted the fugitive at the Hall of Prayer for Good Harvests in the Temple of Heaven, famous for being built without nails.",
          "hintHelp": "The circular triple-gabled wooden rotunda in China's northern capital.",
          "searchKeywords": [
            "Hall of Prayer for Good Harvests Temple of Heaven dougong"
          ]
        },
        {
          "id": "bei_clue_3",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner was reading about the 1900 Siege of the International Legations during the Boxer Rebellion, defended for 55 days.",
          "hintHelp": "The diplomatic quarter in Beijing defended against the Society of Righteous and Harmonious Fists.",
          "searchKeywords": [
            "Siege of the Legations 1900 Boxer Rebellion"
          ]
        },
        {
          "id": "bei_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect hired a vehicle heading north toward Juyongguan pass, an ancient fortified gatehouse along the mountain spine of the Great Wall.",
          "hintHelp": "The famous pass guarding the northern approach to China's capital.",
          "searchKeywords": [
            "Juyongguan pass Great Wall northern approach"
          ]
        }
      ]
    },
    {
      "id": "prague",
      "name": "Prague",
      "country": "Czechia",
      "continent": "Europe",
      "lat": 50.0755,
      "lng": 14.4378,
      "flag": "🇨🇿",
      "historicalEraName": "Kingdom of Bohemia & Holy Roman Empire",
      "shortDescription": "The City of a Hundred Spires on the Vltava River, capital of alchemy under Emperor Rudolf II.",
      "landmarks": [
        "Charles Bridge",
        "Prague Castle",
        "Astronomical Clock (Orloj)",
        "Old Jewish Cemetery"
      ],
      "climateNote": "Crisp Central European air laden with medieval cobblestone mist.",
      "clues": [
        {
          "id": "pra_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive was researching the Second Defenestration of Prague on May 23, 1618, when Protestant nobles hurled Catholic regents from the castle windows into a dung heap, triggering the Thirty Years' War.",
          "hintHelp": "The historic incident at Prague Castle that ignited Europe’s deadliest religious conflict.",
          "searchKeywords": [
            "Defenestration of Prague 1618 Thirty Years War castle windows"
          ]
        },
        {
          "id": "pra_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "A witness saw the runner waiting for the mechanical hourly show of the Apostles on the 1410 Astronomical Clock (Orloj) on the Old Town Hall.",
          "hintHelp": "The oldest astronomical clock still operating in the world.",
          "searchKeywords": [
            "Astronomical Clock Orloj 1410 Old Town Hall Apostles"
          ]
        },
        {
          "id": "pra_clue_3",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect left alchemy notes linked to Edward Kelley and John Dee, who worked at the court of Emperor Rudolf II.",
          "hintHelp": "Rudolf II made this Bohemian capital a center of alchemy and astronomy.",
          "searchKeywords": [
            "Emperor Rudolf II alchemy John Dee Edward Kelley Prague"
          ]
        },
        {
          "id": "pra_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants spotted the suspect crossing the 14th-century Gothic stone bridge flanked by 30 statues of saints over the River Vltava.",
          "hintHelp": "The Charles Bridge, commissioned by Holy Roman Emperor Charles IV.",
          "searchKeywords": [
            "Charles Bridge 30 statues River Vltava"
          ]
        }
      ]
    },
    {
      "id": "zanzibar",
      "name": "Zanzibar",
      "country": "Tanzania",
      "continent": "Africa",
      "lat": -6.1659,
      "lng": 39.2026,
      "flag": "🇹🇿",
      "historicalEraName": "Omani Empire & Swahili Coast",
      "shortDescription": "The Spice Island in the Indian Ocean, where the Sultans of Oman and Zanzibar ruled from Stone Town with its carved, brass-studded doors.",
      "landmarks": [
        "House of Wonders",
        "Old Fort",
        "Sultan's Palace",
        "Forodhani Gardens"
      ],
      "climateNote": "Warm tropical maritime air pungent with cloves, cinnamon, and nutmeg.",
      "clues": [
        {
          "id": "zan_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was reading about Sultan Said bin Sultan of Oman, who in 1840 permanently relocated his imperial capital from Muscat to this Indian Ocean island to control clove plantations.",
          "hintHelp": "The Omani sultan who made this East African island his main seat of power.",
          "searchKeywords": [
            "Said bin Sultan 1840 moved capital Muscat clove trade"
          ]
        },
        {
          "id": "zan_clue_2",
          "category": "battle",
          "difficulty": "detective",
          "text": "The runner possessed logs from the 38-minute Anglo-Zanzibar War of August 27, 1896, recorded as the shortest war in recorded world history.",
          "hintHelp": "The Royal Navy bombarded the Sultan's palace on the waterfront for under 40 minutes.",
          "searchKeywords": [
            "Anglo-Zanzibar War 1896 shortest war 38 minutes"
          ]
        },
        {
          "id": "zan_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "Witnesses spotted the suspect photographing the intricately carved coral-rag buildings and brass-studded wooden doors of Stone Town.",
          "hintHelp": "The historic Swahili-Arab trading port on Unguja island.",
          "searchKeywords": [
            "Stone Town brass-studded carved doors coral rag"
          ]
        },
        {
          "id": "zan_clue_4",
          "category": "geography",
          "difficulty": "scholar",
          "text": "The runner booked a dhow passage sailing across the Zanzibar Channel on the seasonal Kaskazi northeast monsoon winds.",
          "hintHelp": "The maritime trade wind system connecting the Swahili coast to Arabia and India.",
          "searchKeywords": [
            "dhow sailing Kaskazi monsoon trade winds Swahili coast"
          ]
        }
      ]
    },
    {
      "id": "cartagena",
      "name": "Cartagena",
      "country": "Colombia",
      "continent": "Americas",
      "lat": 10.391,
      "lng": -75.4794,
      "flag": "🇨🇴",
      "historicalEraName": "Spanish Main (Viceroyalty of New Granada)",
      "shortDescription": "The walled bastion of the Spanish Main, fortified with massive coral-limestone ramparts against pirate buccaneers.",
      "landmarks": [
        "Castillo San Felipe de Barajas",
        "Las Bóvedas",
        "Palacio de la Inquisición",
        "Clock Tower Gate"
      ],
      "climateNote": "Steamy tropical Caribbean humidity tempered by coastal breakers.",
      "clues": [
        {
          "id": "car_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was studying the 1741 Battle of Cartagena de Indias, where one-eyed, one-armed Spanish Admiral Blas de Lezo repelled Admiral Edward Vernon's massive British fleet.",
          "hintHelp": "Vernon had already pre-minted victory medals before suffering humiliating defeat.",
          "searchKeywords": [
            "Battle of Cartagena de Indias 1741 Blas de Lezo Edward Vernon"
          ]
        },
        {
          "id": "car_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive in the tunnels under the Castillo San Felipe de Barajas.",
          "hintHelp": "The greatest military fortress built by the Spanish Crown anywhere in the Americas.",
          "searchKeywords": [
            "Castillo San Felipe de Barajas tunnels fortress"
          ]
        },
        {
          "id": "car_clue_3",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The runner wanted diving charts for the sunken galleon San José, which sank in 1708 carrying gold, silver and emeralds.",
          "hintHelp": "The Spanish treasure galleon sunk by the British in 1708 off the Barú peninsula.",
          "searchKeywords": [
            "galleon San Jose 1708 Baru emeralds gold treasure"
          ]
        },
        {
          "id": "car_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants traced the suspect through the Puerta del Reloj (Clock Tower Gate) into the colonial walled center facing the Caribbean Sea.",
          "hintHelp": "Colombia's historic fortified coastal jewel.",
          "searchKeywords": [
            "Puerta del Reloj Clock Tower walled city Caribbean"
          ]
        }
      ]
    },
    {
      "id": "addis_ababa",
      "name": "Addis Ababa",
      "country": "Ethiopia",
      "continent": "Africa",
      "lat": 9.032,
      "lng": 38.7422,
      "flag": "🇪🇹",
      "historicalEraName": "Solomonic Dynasty",
      "shortDescription": `The "New Flower", Ethiopia's highland capital founded in 1886 at the foot of the Entoto hills.`,
      "landmarks": [
        "Holy Trinity Cathedral",
        "National Museum of Ethiopia (Lucy)",
        "St. George's Cathedral",
        "Entoto Maryam"
      ],
      "climateNote": "Mild Afro-alpine highland temperatures at 2,355 meters elevation.",
      "clues": [
        {
          "id": "add_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner possessed maps of the March 1, 1896 Battle of Adwa, where Emperor Menelik II and Empress Taytu Betul decisively defeated Italian colonial armies.",
          "hintHelp": "The historic victory that preserved this nation's independence during the Scramble for Africa.",
          "searchKeywords": [
            "Battle of Adwa 1896 Menelik II Taytu Betul victory"
          ]
        },
        {
          "id": "add_clue_2",
          "category": "dynasty",
          "difficulty": "detective",
          "text": 'The suspect was reading the 14th-century national epic Kebra Nagast ("Glory of the Kings"), tracing the descent of the emperors from King Solomon and the Queen of Sheba (Makeda).',
          "hintHelp": "The Solomonic dynasty that reigned until the late 20th century.",
          "searchKeywords": [
            "Kebra Nagast Solomon Queen of Sheba Makeda Solomonic"
          ]
        },
        {
          "id": "add_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": 'Witnesses saw the fugitive visiting the fossil cast of "Lucy" (Dinkinesh), the 3.2-million-year-old Australopithecus afarensis at the National Museum.',
          "hintHelp": "Located in the capital of the Horn of Africa.",
          "searchKeywords": [
            "Lucy Dinkinesh Australopithecus National Museum"
          ]
        },
        {
          "id": "add_clue_4",
          "category": "dynasty",
          "difficulty": "detective",
          "text": 'The suspect studied how Emperor Menelik II and Empress Taytu founded a new capital by hot springs in 1886; Taytu named it "New Flower".',
          "hintHelp": "The capital of Ethiopia, high in the highlands.",
          "searchKeywords": [
            "New Flower",
            "Menelik II 1886",
            "Empress Taytu"
          ]
        }
      ]
    },
    {
      "id": "reykjavik",
      "name": "Reykjavik",
      "country": "Iceland",
      "continent": "Europe",
      "lat": 64.1466,
      "lng": -21.9426,
      "flag": "🇮🇸",
      "historicalEraName": "Viking Age & Commonwealth",
      "shortDescription": 'The "Smoky Bay", northernmost capital of a sovereign state, settled by Norseman Ingólfr Arnarson in 874 CE.',
      "landmarks": [
        "Hallgrímskirkja",
        "Harpa Concert Hall",
        "National Museum of Iceland",
        "Þingvellir Plain"
      ],
      "climateNote": "Crisp subpolar maritime air with dancing Aurora Borealis across the midnight sky.",
      "clues": [
        {
          "id": "rey_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was consulting the Landnámabók (Book of Settlement), detailing how Ingólfr Arnarson threw his high-seat pillars (öndvegissúlur) into the sea to determine his landing.",
          "hintHelp": "The settlement saga of the world’s northernmost capital.",
          "searchKeywords": [
            "Landnamabok Ingolfr Arnarson high-seat pillars 874 CE"
          ]
        },
        {
          "id": "rey_clue_2",
          "category": "geography",
          "difficulty": "detective",
          "text": "Informants spotted the runner visiting Þingvellir, where the Eurasian and North American tectonic plates drift apart and the Alþingi parliament was founded in 930 CE.",
          "hintHelp": "The world's oldest surviving parliamentary assembly.",
          "searchKeywords": [
            "Thingvellir Althingi 930 CE tectonic plates rift"
          ]
        },
        {
          "id": "rey_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "Witnesses saw the suspect gazing up at the 74-meter expressionist tower of Hallgrímskirkja, designed to mimic hexagonal basalt lava columns.",
          "hintHelp": "The iconic landmark church designed by Guðjón Samúelsson.",
          "searchKeywords": [
            "Hallgrimskirkja basalt lava columns Guðjon Samuelsson"
          ]
        },
        {
          "id": "rey_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect sought a vellum folio of the Flateyjarbók containing the Grænlendinga saga, which chronicles Leif Erikson’s expedition to Vinland (North America) around 1000 CE.",
          "hintHelp": "The celebrated medieval Icelandic saga manuscripts preserved at the Árni Magnússon Institute.",
          "searchKeywords": [
            "Flateyjarbok Groenlendinga saga Leif Erikson Vinland"
          ]
        }
      ]
    },
    {
      "id": "varanasi",
      "name": "Varanasi",
      "country": "India",
      "continent": "Asia",
      "lat": 25.3176,
      "lng": 82.9739,
      "flag": "🇮🇳",
      "historicalEraName": "Ancient Vedic & Kashi Kingdom",
      "shortDescription": "Kashi, the City of Light, one of the continuously inhabited oldest cities in human history on the sacred Ganges.",
      "landmarks": [
        "Dashashwamedh Ghat",
        "Kashi Vishwanath Temple",
        "Manikarnika Ghat",
        "Sarnath (Dhamek Stupa)"
      ],
      "climateNote": "Humid subtropical air filled with the fragrance of sandalwood, incense, and marigold garlands.",
      "clues": [
        {
          "id": "var_clue_1",
          "category": "geography",
          "difficulty": "detective",
          "text": "The suspect took a wooden rowboat at dawn along the crescent-shaped western bank of the sacred Ganges River between the Varuna and Assi tributaries.",
          "hintHelp": "The city named after the two river tributaries Varuna and Assi.",
          "searchKeywords": [
            "Varuna and Assi rivers crescent bank Ganges"
          ]
        },
        {
          "id": "var_clue_2",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The runner visited the Deer Park at nearby Sarnath, where the Buddha is said to have given his first sermon.",
          "hintHelp": "Where the wheel of Buddhist Dharma was first set in motion.",
          "searchKeywords": [
            "Sarnath Deer Park first sermon Buddha Dhamek Stupa"
          ]
        },
        {
          "id": "var_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "Witnesses observed the fugitive observing the evening Ganga Aarti fire ceremony at Dashashwamedh Ghat.",
          "hintHelp": "The famous ghat where Brahma is said to have sacrificed ten horses.",
          "searchKeywords": [
            "Dashashwamedh Ghat Ganga Aarti evening ceremony"
          ]
        },
        {
          "id": "var_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect paid for rare books with punch-marked silver karshapana coins, some of the oldest coins of India, from the ancient Kingdom of Kashi.",
          "hintHelp": "The ancient Vedic kingdom whose capital was Kashi.",
          "searchKeywords": [
            "Karshapana punch-marked coin Mahajanapada Kashi"
          ]
        }
      ]
    },
    {
      "id": "petra",
      "name": "Petra",
      "country": "Jordan",
      "continent": "Middle East",
      "lat": 30.3285,
      "lng": 35.4444,
      "flag": "🇯🇴",
      "historicalEraName": "Nabataean Kingdom (Raqmu)",
      "shortDescription": "The Rose-Red City half as old as time, carved into the sandstone canyons of the Jabal Al-Madbah.",
      "landmarks": [
        "Al-Khazneh (The Treasury)",
        "The Monastery (Ad Deir)",
        "The Siq gorge",
        "Royal Tombs"
      ],
      "climateNote": "Dry desert canyon winds scouring ancient pink sandstone cliffs.",
      "clues": [
        {
          "id": "pet_clue_1",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The fugitive was seen entering the narrow 1.2-kilometer Siq fissure gorge leading straight to the Corinthian-style facade of Al-Khazneh (The Treasury).",
          "hintHelp": "The rock-cut rose-red facade made famous by the Nabataean kingdom.",
          "searchKeywords": [
            "The Siq Al-Khazneh Nabataean rock cut"
          ]
        },
        {
          "id": "pet_clue_2",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner was studying records of King Aretas IV Philopatris (9 BCE–40 CE), under whose reign the Nabataeans perfected subterranean terracotta conduits for water conservation.",
          "hintHelp": "The Nabataean king mentioned by Apostle Paul in 2 Corinthians.",
          "searchKeywords": [
            "Aretas IV Philopatris Nabataean hydraulic engineering"
          ]
        },
        {
          "id": "pet_clue_3",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect left notes on the 106 CE annexation by Roman Emperor Trajan, who converted this kingdom into the province of Arabia Petraea.",
          "hintHelp": "Trajan annexed the desert incense crossroads without a major recorded battle.",
          "searchKeywords": [
            "annexation 106 CE Trajan Arabia Petraea"
          ]
        },
        {
          "id": "pet_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants spotted the suspect buying pure frankincense and myrrh along the ancient King's Highway route in Jordan.",
          "hintHelp": "The ancient desert trading corridor connecting the Red Sea to Damascus.",
          "searchKeywords": [
            "King's Highway frankincense route Jordan"
          ]
        }
      ]
    },
    {
      "id": "berlin",
      "name": "Berlin",
      "country": "Germany",
      "continent": "Europe",
      "lat": 52.52,
      "lng": 13.405,
      "flag": "🇩🇪",
      "historicalEraName": "Kingdom of Prussia & Cold War",
      "shortDescription": "The metropolis on the Spree River, bearing the marks of Prussian emperors, Cold War division, and Museum Island.",
      "landmarks": [
        "Brandenburg Gate",
        "Pergamon Museum",
        "Reichstag",
        "Checkpoint Charlie"
      ],
      "climateNote": "Crisp continental air brushing over the Spree and Tiergarten.",
      "clues": [
        {
          "id": "ber_clue_1",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses spotted the suspect studying the reconstructed Ishtar Gate and the Processional Way of Babylon inside the Pergamon Museum.",
          "hintHelp": "Located on Museum Island in this central European capital.",
          "searchKeywords": [
            "Pergamon Museum Ishtar Gate Museum Island Spree"
          ]
        },
        {
          "id": "ber_clue_2",
          "category": "battle",
          "difficulty": "scholar",
          "text": 'The runner had maps of the 1948–1949 Airlift (Operation Vittles), when Allied "Raisin Bombers" landed at Tempelhof Airport around the clock.',
          "hintHelp": "The Soviet blockade that divided this capital during the Cold War.",
          "searchKeywords": [
            "Berlin Airlift 1948 Operation Vittles Tempelhof"
          ]
        },
        {
          "id": "ber_clue_3",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The suspect had papers on Frederick the Great of Prussia (Old Fritz), who played flute concertos at Sanssouci and transformed his state into a European superpower.",
          "hintHelp": "The Hohenzollern monarch whose capital was situated on the Spree.",
          "searchKeywords": [
            "Frederick the Great Prussia Hohenzollern Spree"
          ]
        },
        {
          "id": "ber_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants saw the fugitive walking through the neoclassical sandstone triumphal arch crowned by Schadow's bronze Quadriga.",
          "hintHelp": "The Brandenburg Gate, the best-known symbol of the German capital.",
          "searchKeywords": [
            "Brandenburg Gate Schadow bronze Quadriga"
          ]
        }
      ]
    },
    {
      "id": "seoul",
      "name": "Seoul",
      "country": "South Korea",
      "continent": "Asia",
      "lat": 37.5665,
      "lng": 126.978,
      "flag": "🇰🇷",
      "historicalEraName": "Joseon Dynasty (Hanyang)",
      "shortDescription": "Ancient Hanyang along the Han River, protected by Mount Bugaksan and the Five Grand Palaces.",
      "landmarks": [
        "Gyeongbokgung Palace",
        "Bukchon Hanok Village",
        "Changdeokgung Secret Garden",
        "N Seoul Tower"
      ],
      "climateNote": "Sharp seasonal winds blowing over the granite peaks of Bukhansan.",
      "clues": [
        {
          "id": "seo_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was examining the 1446 Hunminjeongeum manuscript, in which King Sejong the Great introduced the Hangul phonetic alphabet to liberate commoners from classical Chinese characters.",
          "hintHelp": "The fourth king of Joseon whose bronze statue sits in Gwanghwamun Plaza.",
          "searchKeywords": [
            "Hunminjeongeum 1446 King Sejong the Great Hangul Joseon"
          ]
        },
        {
          "id": "seo_clue_2",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner had books on Admiral Yi Sun-sin, whose armored Turtle Ships fought Hideyoshi's fleets in the 1592–1598 Imjin War. His statue stands in Gwanghwamun Plaza.",
          "hintHelp": "His bronze statue stands in the heart of the Joseon capital on the Han River.",
          "searchKeywords": [
            "Admiral Yi Sun-sin Turtle Ship Geobukseon Imjin War 1592"
          ]
        },
        {
          "id": "seo_clue_3",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the suspect walking the stone ramparts of the 18.6-kilometer Fortress Wall of Hanyang circling four inner mountains.",
          "hintHelp": "The historic capital wall built in 1396 by King Taejo.",
          "searchKeywords": [
            "Fortress Wall of Seoul 1396 Hanyang Bugaksan"
          ]
        },
        {
          "id": "seo_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants reported the runner crossing the wide bridges of the Han River heading towards the Cheonggyecheon stream promenade.",
          "hintHelp": "The modern metropolis centered around the Han River.",
          "searchKeywords": [
            "Han River Cheonggyecheon stream Gyeongbokgung"
          ]
        }
      ]
    },
    {
      "id": "cape_town",
      "name": "Cape Town",
      "country": "South Africa",
      "continent": "Africa",
      "lat": -33.9249,
      "lng": 18.4241,
      "flag": "🇿🇦",
      "historicalEraName": "Cape of Good Hope & VOC Era",
      "shortDescription": "The Mother City in the shadow of flat-topped Table Mountain where the Atlantic and Indian oceans converse.",
      "landmarks": [
        "Table Mountain",
        "Castle of Good Hope",
        "Robben Island",
        "Kirstenbosch"
      ],
      "climateNote": 'Brisk Atlantic gales known as the "Cape Doctor" sweeping False Bay.',
      "clues": [
        {
          "id": "cpt_clue_1",
          "category": "geography",
          "difficulty": "detective",
          "text": 'The suspect stood atop a flat-topped sandstone mountain shrouded by a dense orographic cloud layer known locally as the "Tablecloth".',
          "hintHelp": "Table Mountain overlooking Table Bay.",
          "searchKeywords": [
            "Table Mountain Tablecloth cloud False Bay"
          ]
        },
        {
          "id": "cpt_clue_2",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner had logs from Jan van Riebeeck’s 1652 arrival on behalf of the Dutch East India Company (VOC) to establish a refreshment station for spice ships.",
          "hintHelp": "The European settlement established at the Cape of Good Hope.",
          "searchKeywords": [
            "Jan van Riebeeck 1652 VOC refreshment station Cape"
          ]
        },
        {
          "id": "cpt_clue_3",
          "category": "architecture",
          "difficulty": "scholar",
          "text": "Witnesses spotted the fugitive examining the pentagonal star bastion of the Castle of Good Hope, built between 1666 and 1679.",
          "hintHelp": "The oldest surviving colonial building in South Africa.",
          "searchKeywords": [
            "Castle of Good Hope pentagonal star fortress 1666"
          ]
        },
        {
          "id": "cpt_clue_4",
          "category": "numismatics_culture",
          "difficulty": "rookie",
          "text": "Informants overheard the runner mention boarding a ferry toward the prison island where Nelson Mandela was held for 18 of his 27 years.",
          "hintHelp": "Robben Island in Table Bay.",
          "searchKeywords": [
            "Robben Island Nelson Mandela Table Bay ferry"
          ]
        }
      ]
    },
    {
      "id": "bangkok",
      "name": "Bangkok",
      "country": "Thailand",
      "continent": "Asia",
      "lat": 13.7563,
      "lng": 100.5018,
      "flag": "🇹🇭",
      "historicalEraName": "Rattanakosin Kingdom",
      "shortDescription": "Krung Thep Maha Nakhon on the Chao Phraya River, founded by King Rama I in 1782.",
      "landmarks": [
        "The Grand Palace",
        "Wat Phra Kaew (Emerald Buddha)",
        "Wat Arun (Temple of Dawn)",
        "Wat Pho"
      ],
      "climateNote": "Hot tropical humidity scented with jasmine garlands and street food woks.",
      "clues": [
        {
          "id": "bkk_clue_1",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive admiring the tall central spire (prang) of Wat Arun, covered in colorful porcelain and seashells, on the west bank of the Chao Phraya.",
          "hintHelp": "The Temple of Dawn along the River of Kings.",
          "searchKeywords": [
            "Wat Arun prang porcelain Chao Phraya Temple of Dawn"
          ]
        },
        {
          "id": "bkk_clue_2",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner studied the royal ritual of King Rama I moving the capital across the river from Thonburi to establish the Chakri dynasty on Rattanakosin Island in 1782.",
          "hintHelp": "The founder of the current Thai royal dynasty.",
          "searchKeywords": [
            "King Rama I 1782 Rattanakosin Island Chakri dynasty Chao Phraya"
          ]
        },
        {
          "id": "bkk_clue_3",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect attempted to acquire royal miniature robes that are changed three times a year by the reigning monarch to dress the Emerald Buddha for hot, rainy, and cool seasons.",
          "hintHelp": "The sacred palladium of Thailand inside Wat Phra Kaew.",
          "searchKeywords": [
            "Emerald Buddha robes changed seasons monarch Wat Phra Kaew"
          ]
        },
        {
          "id": "bkk_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants reported the suspect speeding away on a long-tail boat through the canal network (khlongs) of the Chao Phraya River.",
          "hintHelp": 'The "Venice of the East" capital.',
          "searchKeywords": [
            "Chao Phraya khlongs long-tail boat canal network"
          ]
        }
      ]
    }
  ];

  // src/engine/data/suspects.ts
  var SUSPECTS = [
    {
      "id": "vespera",
      "name": "Madame Vespera Sinclair",
      "alias": "The Shadow Archon",
      "gender": "Female",
      "hair": "Jet Black",
      "vehicle": "Armored Yacht",
      "hobby": "Opera",
      "accessory": "Pearl Brooch",
      "mark": "Snake Tattoo",
      "bio": "Once the chief archivist of a great Roman library, now a shadowy mastermind. Hums opera arias while slipping away across the sea.",
      "avatarSeed": "Vespera",
      "accentColor": "#9333ea"
    },
    {
      "id": "felix",
      "name": "Lord Felix Dubois",
      "alias": "The Falcon",
      "gender": "Male",
      "hair": "Silver Gray",
      "vehicle": "Seaplane",
      "hobby": "Falconry",
      "accessory": "Gold Signet Ring",
      "mark": "Eyebrow Scar",
      "bio": "A disgraced aristocrat who trains white gyrfalcons and escapes in a vintage flying boat.",
      "avatarSeed": "Felix",
      "accentColor": "#eab308"
    },
    {
      "id": "svetlana",
      "name": "Dr. Svetlana Morozova",
      "alias": "The Ice Queen",
      "gender": "Female",
      "hair": "Platinum Blonde",
      "vehicle": "Bullet Train",
      "hobby": "Chess",
      "accessory": "Brass Monocle",
      "mark": "Clockwork Cuff",
      "bio": "Renowned theoretical cryptographer and grandmaster who can calculate flight trajectories ten moves in advance.",
      "avatarSeed": "Svetlana",
      "accentColor": "#06b6d4"
    },
    {
      "id": "kaito",
      "name": "Kaito Tanaka",
      "alias": "The Phantom Crane",
      "gender": "Male",
      "hair": "Jet Black",
      "vehicle": "Vintage Sports Car",
      "hobby": "Coin Collecting",
      "accessory": "Leather Coat",
      "mark": "Silver Earring",
      "bio": "A master burglar who leaves an old copper coin at every crime scene. Drives a customized 1960s sports coupe.",
      "avatarSeed": "Kaito",
      "accentColor": "#ef4444"
    },
    {
      "id": "genevieve",
      "name": "Lady Genevieve Sterling",
      "alias": "The Gilded Cobra",
      "gender": "Female",
      "hair": "Auburn Red",
      "vehicle": "Vintage Sports Car",
      "hobby": "Fencing",
      "accessory": "Silk Ascot",
      "mark": "Lavender Scent",
      "bio": "A national sabre champion and high-society star who fences with an antique rapier and leaves a trace of French lavender.",
      "avatarSeed": "Genevieve",
      "accentColor": "#f97316"
    },
    {
      "id": "bassem",
      "name": "Bassem Al-Masri",
      "alias": "The Dune Wanderer",
      "gender": "Male",
      "hair": "Chestnut Brown",
      "vehicle": "Helicopter",
      "hobby": "Star Navigation",
      "accessory": "Black Cane",
      "mark": "Brass Compass",
      "bio": "Former desert cartographer who navigates by astrolabe and stellar azimuths without ever relying on GPS.",
      "avatarSeed": "Bassem",
      "accentColor": "#d97706"
    },
    {
      "id": "marisol_vega",
      "name": "Marisol Vega",
      "alias": "The Eclipse",
      "gender": "Female",
      "hair": "Jet Black",
      "vehicle": "Helicopter",
      "hobby": "Code Breaking",
      "accessory": "Leather Coat",
      "mark": "Eyebrow Scar",
      "bio": "Legendary cat burglar who steals exclusively during solar and lunar alignments. Solves undeciphered historical ciphers in her sleep.",
      "avatarSeed": "Marisol",
      "accentColor": "#dc2626"
    },
    {
      "id": "archibald",
      "name": "Archibald Vance",
      "alias": "The Clockwork Bishop",
      "gender": "Male",
      "hair": "Silver Gray",
      "vehicle": "Cargo Steamer",
      "hobby": "Antique Clocks",
      "accessory": "Silver Pocket Watch",
      "mark": "Clockwork Cuff",
      "bio": "Master watchmaker obsessed with 16th-century astronomical clocks and perpetual motion escapements.",
      "avatarSeed": "Archibald",
      "accentColor": "#64748b"
    },
    {
      "id": "nyala",
      "name": "Nyala Okoye",
      "alias": "The Sun Hawk",
      "gender": "Female",
      "hair": "Jet Black",
      "vehicle": "Seaplane",
      "hobby": "Falconry",
      "accessory": "Gold Signet Ring",
      "mark": "Lavender Scent",
      "bio": "Paleo-archaeologist and aviator specializing in Sahelian trade routes and Great Rift geological surveys.",
      "avatarSeed": "Nyala",
      "accentColor": "#10b981"
    },
    {
      "id": "mateo",
      "name": "Mateo Cruz",
      "alias": "El Silencioso",
      "gender": "Male",
      "hair": "Chestnut Brown",
      "vehicle": "Vintage Sports Car",
      "hobby": "Fencing",
      "accessory": "Silk Ascot",
      "mark": "Snake Tattoo",
      "bio": "Trained in classical sword fighting at the Royal Andalusian academy, he maneuvers in bespoke velvet and vintage motors.",
      "avatarSeed": "Mateo",
      "accentColor": "#8b5cf6"
    },
    {
      "id": "ingrid",
      "name": "Ingrid Lindholm",
      "alias": "Valkyrie",
      "gender": "Female",
      "hair": "Platinum Blonde",
      "vehicle": "Armored Yacht",
      "hobby": "Star Navigation",
      "accessory": "Brass Monocle",
      "mark": "Silver Earring",
      "bio": "Maritime historian and deep-sea salvage captain who navigates treacherous fjords and Arctic ice sheets with ancient sunstones.",
      "avatarSeed": "Ingrid",
      "accentColor": "#38bdf8"
    },
    {
      "id": "darius",
      "name": "Darius Shah",
      "alias": "The Alchemist",
      "gender": "Male",
      "hair": "Auburn Red",
      "vehicle": "Cargo Steamer",
      "hobby": "Coin Collecting",
      "accessory": "Black Cane",
      "mark": "Brass Compass",
      "bio": "Antiquities dealer specializing in Hellenistic and Achaemenid coins, wielding an obsidian cane inlaid with lapis lazuli.",
      "avatarSeed": "Darius",
      "accentColor": "#14b8a6"
    },
    {
      "id": "xiao_lin",
      "name": "Professor Xiao Lin",
      "alias": "The Jade Serpent",
      "gender": "Male",
      "hair": "Jet Black",
      "vehicle": "Bullet Train",
      "hobby": "Chess",
      "accessory": "Pearl Brooch",
      "mark": "Clockwork Cuff",
      "bio": "A former professor of ancient languages in Beijing who reads oracle bone script and beats chess masters blindfolded.",
      "avatarSeed": "Xiao",
      "accentColor": "#059669"
    },
    {
      "id": "zara",
      "name": "Zara Novak",
      "alias": "The Siren of the Danube",
      "gender": "Female",
      "hair": "Auburn Red",
      "vehicle": "Armored Yacht",
      "hobby": "Opera",
      "accessory": "Gold Signet Ring",
      "mark": "Lavender Scent",
      "bio": "An opera singer who performs in Milan and Vienna between daring museum heists.",
      "avatarSeed": "Zara",
      "accentColor": "#e11d48"
    },
    {
      "id": "hugo",
      "name": "Hugo Fontaine",
      "alias": "The Chronos Phantom",
      "gender": "Male",
      "hair": "Silver Gray",
      "vehicle": "Bullet Train",
      "hobby": "Antique Clocks",
      "accessory": "Silver Pocket Watch",
      "mark": "Eyebrow Scar",
      "bio": "A Swiss watch master who carries a pocket watch said to have belonged to a royal clockmaker of old Versailles.",
      "avatarSeed": "Hugo",
      "accentColor": "#475569"
    },
    {
      "id": "amina",
      "name": "Amina Touré",
      "alias": "The Saharan Djinn",
      "gender": "Female",
      "hair": "Chestnut Brown",
      "vehicle": "Seaplane",
      "hobby": "Code Breaking",
      "accessory": "Silk Ascot",
      "mark": "Snake Tattoo",
      "bio": "Polyglot codebreaker and pilot who traverses the Sahara desert and Sahel tracking forgotten trans-Saharan caravan treaties.",
      "avatarSeed": "Amina",
      "accentColor": "#f59e0b"
    }
  ];

  // src/engine/data/artifacts.ts
  var ARTIFACTS = [
    {
      "id": "rosetta_stone",
      "name": "The Rosetta Stone",
      "era": "Ptolemaic Kingdom",
      "estimatedYear": "196 BCE",
      "originCity": "Rashid (Rosetta)",
      "originCountry": "Egypt",
      "currentHome": "British Museum, London",
      "category": "Relic",
      "description": "A granodiorite stele inscribed with three versions of a decree issued in Memphis on behalf of King Ptolemy V Epiphanes.",
      "historicalSignificance": "Provided the critical key to deciphering ancient Egyptian hieroglyphic script through its parallel texts in Greek, Demotic, and Ancient Hieroglyphic.",
      "mysteryFact": "Found in July 1799 by French soldiers rebuilding a fort near Rashid (Rosetta) during Napoleon's campaign in Egypt.",
      "start": "cairo"
    },
    {
      "id": "antikythera_mechanism",
      "name": "The Antikythera Mechanism",
      "era": "Hellenistic Greece",
      "estimatedYear": "c. 150–100 BCE",
      "originCity": "Antikythera wreck",
      "originCountry": "Greece",
      "currentHome": "National Archaeological Museum, Athens",
      "category": "Scientific",
      "description": "An ancient Greek hand-powered orrery, described as the world’s oldest known analogue computer.",
      "historicalSignificance": "Predicted astronomical positions and eclipses decades in advance, tracking the four-year cycle of athletic games including the ancient Olympic Games.",
      "mysteryFact": "Sponge divers found it in a Roman-era shipwreck off the Greek island of Antikythera in 1900–1901.",
      "start": "athens"
    },
    {
      "id": "cyrus_cylinder",
      "name": "The Cyrus Cylinder",
      "era": "Achaemenid Empire",
      "estimatedYear": "c. 539 BCE",
      "originCity": "Babylon",
      "originCountry": "Iraq",
      "currentHome": "British Museum, London",
      "category": "Relic",
      "description": "A baked-clay cylinder inscribed in Akkadian cuneiform script in the name of the Persian king Cyrus the Great.",
      "historicalSignificance": "Praises Cyrus, sets out his genealogy, and portrays him as a king from a line of kings who restored cult sanctuaries and repatriated displaced peoples after the conquest of Babylon.",
      "mysteryFact": "Found in 1879 by Hormuzd Rassam in the ruins of the Esagila temple of Marduk in ancient Babylon.",
      "start": "baghdad",
      "art": "Cylinder"
    },
    {
      "id": "tutankhamun_dagger",
      "name": "Meteoritic Dagger of Tutankhamun",
      "era": "New Kingdom Egypt",
      "estimatedYear": "c. 1323 BCE",
      "originCity": "Cairo",
      "originCountry": "Egypt",
      "currentHome": "Grand Egyptian Museum, near Cairo",
      "category": "Weapon",
      "description": "An ornate gold-pommeled iron blade discovered wrapped around the right thigh of Pharaoh Tutankhamun’s mummy.",
      "historicalSignificance": "Made long before Egypt worked iron from the ground. A 2016 X-ray study showed its nickel and cobalt came from an iron meteorite.",
      "mysteryFact": 'Ancient Egyptian texts speak of "iron from the sky".',
      "start": "cairo"
    },
    {
      "id": "sword_of_goujian",
      "name": "The Sword of Goujian",
      "era": "Spring and Autumn Period",
      "estimatedYear": "c. 510–496 BCE",
      "originCity": "Wuhan",
      "originCountry": "China",
      "currentHome": "Hubei Provincial Museum, Wuhan",
      "category": "Weapon",
      "description": "A bronze sword with a repeating rhombus pattern, turquoise and blue crystal inlays, and an eight-character bird-worm seal script.",
      "historicalSignificance": "Still sharp and barely tarnished after more than 2,400 years in a damp tomb.",
      "mysteryFact": 'Found in 1965 in Hubei. Its inscription reads: "King of Yue, Goujian, made this sword for his personal use".',
      "start": "xian"
    },
    {
      "id": "amber_room_panels",
      "name": "The Lost Amber Room Mosaic Panel",
      "era": "Prussian / Tsarist Russia",
      "estimatedYear": "1701–1709 CE",
      "originCity": "St. Petersburg",
      "originCountry": "Russia",
      "currentHome": "Catherine Palace, Tsarskoye Selo",
      "category": "Relic",
      "description": "Baroque wall panels of carved amber backed with gold leaf and mirrors, with Florentine stone mosaics.",
      "historicalSignificance": 'Called the "Eighth Wonder of the World". The King of Prussia gave it to Peter the Great in 1716.',
      "mysteryFact": "German troops took it in 1941 to Königsberg Castle. It vanished in 1944–1945 and has never been found; a copy now fills the room.",
      "start": "st_petersburg",
      "art": "Panel"
    },
    {
      "id": "dead_sea_copper_scroll",
      "name": "The Copper Scroll of Qumran",
      "era": "Second Temple Period",
      "estimatedYear": "c. 50–100 CE",
      "originCity": "Jerusalem",
      "originCountry": "Israel",
      "currentHome": "Jordan Museum, Amman",
      "category": "Manuscript",
      "description": "A scroll made not of parchment but of thin copper, listing 64 hiding places of gold and silver.",
      "historicalSignificance": "Unlike the other Dead Sea Scrolls, it is a list of hidden treasure, not a book.",
      "mysteryFact": "Too brittle to unroll, it was cut into 23 strips in Manchester, England, in 1956 so it could be read.",
      "start": "jerusalem"
    },
    {
      "id": "sutton_hoo_helmet",
      "name": "The Sutton Hoo Royal Helmet",
      "era": "Early Anglo-Saxon",
      "estimatedYear": "c. 625 CE",
      "originCity": "Sutton Hoo, Suffolk",
      "originCountry": "United Kingdom",
      "currentHome": "British Museum, London",
      "category": "Regalia",
      "description": "An iron and tinned-bronze helmet featuring a face-mask, dragon motifs, and copper-alloy foils depicting dancing warriors.",
      "historicalSignificance": "The pre-eminent symbol of early Anglo-Saxon England, believed to have belonged to King Rædwald of East Anglia.",
      "mysteryFact": "Excavated in 1939 from an undisturbed 27-meter ship burial inside a burial mound at Sutton Hoo near the River Deben.",
      "start": "london",
      "art": "Helmet"
    },
    {
      "id": "mask_of_agamemnon",
      "name": "The Gold Death Mask of Agamemnon",
      "era": "Mycenaean Civilization",
      "estimatedYear": "c. 1550–1500 BCE",
      "originCity": "Mycenae",
      "originCountry": "Greece",
      "currentHome": "National Archaeological Museum, Athens",
      "category": "Sculpture",
      "description": "A funerary mask made of hammered sheet gold, depicting a bearded nobleman with aristocratic features.",
      "historicalSignificance": "Found by Heinrich Schliemann at Mycenae in 1876. He believed it was the face of Homer's King Agamemnon.",
      "mysteryFact": "Modern archaeology dates the mask to roughly 300 years before the conventional era of the Trojan War.",
      "start": "athens"
    },
    {
      "id": "aztec_sun_stone",
      "name": "The Aztec Sun Stone (Piedra del Sol)",
      "era": "Aztec Empire (Mexica)",
      "estimatedYear": "c. 1502–1520 CE",
      "originCity": "Mexico City",
      "originCountry": "Mexico",
      "currentHome": "National Museum of Anthropology, Mexico City",
      "category": "Sculpture",
      "description": "A 24-tonne basalt disc carved with the Aztec calendar and the story of the Five Suns.",
      "historicalSignificance": "At its center is a face often identified as the sun god Tonatiuh, with clawed hands holding human hearts.",
      "mysteryFact": "Buried under the main square in the 1500s and found again in 1790 when the Zócalo was being repaved.",
      "start": "mexico_city"
    },
    {
      "id": "jade_burial_suit",
      "name": "Jade Burial Suit of Liu Sheng",
      "era": "Western Han Dynasty",
      "estimatedYear": "113 BCE",
      "originCity": "Mancheng, Hebei",
      "originCountry": "China",
      "currentHome": "Hebei Museum, Shijiazhuang",
      "category": "Regalia",
      "description": "A ceremonial burial armor fashioned from 2,498 jade plates sewn together with 1.1 kilograms of solid gold wire.",
      "historicalSignificance": "Believed by the Han aristocracy to preserve the physical body and Qi life force throughout eternity.",
      "mysteryFact": "Found in 1968. Cutting and polishing every jade plate would have taken skilled craftsmen years.",
      "start": "beijing"
    },
    {
      "id": "golden_rhinoceros",
      "name": "Golden Rhinoceros of Mapungubwe",
      "era": "Kingdom of Mapungubwe",
      "estimatedYear": "c. 1220–1290 CE",
      "originCity": "Mapungubwe",
      "originCountry": "South Africa",
      "currentHome": "University of Pretoria Museums",
      "category": "Sculpture",
      "description": "A gold foil statuette molded over a carved wooden core with minute gold tacks, portraying a one-horned rhinoceros.",
      "historicalSignificance": "Unearthed evidence of an advanced southern African trading empire connected to Indian Ocean gold networks centuries before European arrival.",
      "mysteryFact": "Excavated from a royal hill burial in 1932 overlooking the confluence of the Limpopo and Shashe rivers.",
      "start": "cape_town"
    },
    {
      "id": "archimedes_palimpsest",
      "name": "The Archimedes Palimpsest",
      "era": "Byzantine / Classical Antiquity",
      "estimatedYear": "10th Century CE",
      "originCity": "Constantinople",
      "originCountry": "Turkey",
      "currentHome": "Walters Art Museum, Baltimore",
      "category": "Manuscript",
      "description": "A 13th-century prayer book written over the scraped-off pages of a 10th-century copy of works by Archimedes.",
      "historicalSignificance": `It holds the only known copy of Archimedes' "The Method", which comes close to ideas of calculus.`,
      "mysteryFact": "Scientists read the hidden text with special light and X-rays at the Stanford Linear Accelerator.",
      "start": "istanbul"
    },
    {
      "id": "kusanagi_no_tsurugi",
      "name": "Replica of the Kusanagi Sword",
      "era": "Japanese legend",
      "estimatedYear": "Ancient Japan",
      "originCity": "Nagoya",
      "originCountry": "Japan",
      "currentHome": "A shrine museum in Japan",
      "category": "Weapon",
      "description": "A copy of Kusanagi, one of the Three Sacred Treasures of Japan, which stands for courage.",
      "historicalSignificance": "In legend, the storm god Susanoo found the sword inside the tail of the eight-headed serpent Yamata no Orochi.",
      "mysteryFact": "The real sword is said to be kept at Atsuta Shrine in Nagoya, where no one is allowed to see it.",
      "start": "kyoto"
    },
    {
      "id": "benin_bronze_oba",
      "name": "Commemorative Head of a Benin Oba",
      "era": "Kingdom of Benin",
      "estimatedYear": "c. 1550 CE",
      "originCity": "Benin City",
      "originCountry": "Nigeria",
      "currentHome": "National Museum, Lagos",
      "category": "Sculpture",
      "description": "A cast brass commemorative head depicting the King (Oba) with high coral bead collars and intricate scarification markings.",
      "historicalSignificance": "Showcases the metallurgical mastery of the Igun Eronmwon guild using the lost-wax casting technique.",
      "mysteryFact": "Seized during the British Punitive Expedition of 1897 and dispersed across European private collections and museums.",
      "start": "timbuktu"
    },
    {
      "id": "voynich_manuscript",
      "name": "The Illustrated Voynich Folio",
      "era": "Late Middle Ages",
      "estimatedYear": "c. 1404–1438 CE",
      "originCity": "Central Europe (unknown)",
      "originCountry": "Italy",
      "currentHome": "Beinecke Rare Book Library, Yale",
      "category": "Manuscript",
      "description": "An illustrated vellum codex written in an unidentified writing system and unknown natural language or cipher.",
      "historicalSignificance": "Contains hundreds of baffling illustrations of fantastical plants, astronomical charts, and balneological nymphs.",
      "mysteryFact": "Carbon dating places its vellum in the early 1400s. Emperor Rudolf II of Prague may once have owned it, and no one has ever read a word.",
      "start": "prague"
    },
    {
      "id": "koh_i_noor_facsimile",
      "name": "The Historic Koh-i-Noor Diamond",
      "era": "Indian, Mughal and Persian courts",
      "estimatedYear": "Known since at least the 1300s",
      "originCity": "Delhi",
      "originCountry": "India",
      "currentHome": "Tower of London, United Kingdom",
      "category": "Jewel",
      "description": "A 105.6-carat oval brilliant diamond that once sat on the Mughal Peacock Throne.",
      "historicalSignificance": 'Its name means "Mountain of Light" in Persian, celebrated and fought over by Rajas, Mughals, Persians, and Afghans.',
      "mysteryFact": "Legend says the diamond brings bad luck to any man who wears it.",
      "start": "delhi"
    },
    {
      "id": "phaistos_disc",
      "name": "The Phaistos Disc",
      "era": "Minoan Civilization",
      "estimatedYear": "c. 1700 BCE",
      "originCity": "Heraklion",
      "originCountry": "Greece",
      "currentHome": "Heraklion Archaeological Museum, Crete",
      "category": "Relic",
      "description": "A fired clay disc inscribed on both sides with a clockwise spiral of 241 stamped hieroglyphic signs.",
      "historicalSignificance": 'Its signs were pressed in with stamps, so it is often called the oldest known "printed" text.',
      "mysteryFact": "Unearthed in 1908 by Italian archaeologist Luigi Pernier in the basement of the Minoan palace of Phaistos.",
      "start": "athens"
    },
    {
      "id": "tipus_tiger",
      "name": "Tipu’s Mechanical Tiger Automaton",
      "era": "Kingdom of Mysore",
      "estimatedYear": "c. 1795 CE",
      "originCity": "Seringapatam, Mysore",
      "originCountry": "India",
      "currentHome": "Victoria and Albert Museum, London",
      "category": "Scientific",
      "description": "A life-sized carved and painted wooden automaton of a tiger mauling a European soldier, featuring a hidden pipe organ.",
      "historicalSignificance": 'Commissioned by Tipu Sultan, the "Tiger of Mysore", to symbolize his defiance against the British East India Company.',
      "mysteryFact": "When the crank handle is turned, bellows simulate the frantic cries of the soldier and the guttural roars of the tiger.",
      "start": "delhi"
    },
    {
      "id": "iron_crown_of_lombardy",
      "name": "The Iron Crown of Lombardy",
      "era": "Early Medieval",
      "estimatedYear": "c. 5th–9th Century CE",
      "originCity": "Monza (near Milan)",
      "originCountry": "Italy",
      "currentHome": "Cathedral of Monza, Italy",
      "category": "Regalia",
      "description": "A circlet of gold plates adorned with gemstones and enamels, enclosing an internal one-centimeter iron band.",
      "historicalSignificance": "Used to crown Kings of Italy. Napoleon crowned himself with it in Milan in 1805.",
      "mysteryFact": "Tradition claims the inner iron band was beaten from one of the True Cross nails brought from Jerusalem by Saint Helena.",
      "start": "venice"
    },
    {
      "id": "codex_gigas",
      "name": "The Codex Gigas (Devil's Bible)",
      "era": "Medieval Bohemia",
      "estimatedYear": "c. 1229 CE",
      "originCity": "Prague",
      "originCountry": "Czechia",
      "currentHome": "National Library of Sweden, Stockholm",
      "category": "Manuscript",
      "description": "The largest medieval manuscript in the world, made from the skins of about 160 animals.",
      "historicalSignificance": "Contains the complete Latin Vulgate Bible, Isidore of Seville's Etymologiae, medical treatises, and a famous full-page color portrait of Satan.",
      "mysteryFact": "Legend says a monk wrote the whole 75-kilogram book in one night with the Devil's help.",
      "start": "prague"
    },
    {
      "id": "lycurgus_cup",
      "name": "The Nanotechnology Lycurgus Cup",
      "era": "Late Roman Empire",
      "estimatedYear": "c. 4th Century CE",
      "originCity": "Rome",
      "originCountry": "Italy",
      "currentHome": "British Museum, London",
      "category": "Relic",
      "description": "A Roman cage cup made of dichroic glass that shifts color from pea-green to ruby-red when light passes through it.",
      "historicalSignificance": 'Tiny bits of gold and silver in the glass (nanoparticles) make it change color: an early "nanotechnology".',
      "mysteryFact": "Depicts the mythical King Lycurgus of Thrace being entangled in a grapevine for insulting the wine god Dionysus.",
      "start": "rome",
      "art": "Cup"
    },
    {
      "id": "faberge_coronation_egg",
      "name": "The Fabergé Imperial Coronation Egg",
      "era": "Imperial Russia (Romanov)",
      "estimatedYear": "1897 CE",
      "originCity": "St. Petersburg",
      "originCountry": "Russia",
      "currentHome": "Fabergé Museum, St. Petersburg",
      "category": "Jewel",
      "description": "A gold jewel-encrusted imperial Easter egg with translucent lime-yellow enamel, containing a minute 18th-century coronation coach replica.",
      "historicalSignificance": "Tsar Nicholas II gave it to Empress Alexandra in 1897, to remember their coronation in Moscow.",
      "mysteryFact": "The tiny gold coach inside, under 10 cm long, has doors that open and wheels that turn.",
      "start": "st_petersburg"
    },
    {
      "id": "moai_coral_eye",
      "name": "The Sacred Coral Eye of the Moai",
      "era": "Rapa Nui (Easter Island)",
      "estimatedYear": "c. 1250–1500 CE",
      "originCity": "Hanga Roa, Rapa Nui",
      "originCountry": "Chile",
      "currentHome": "Father Sebastian Englert Anthropological Museum, Hanga Roa",
      "category": "Relic",
      "description": "A carved white coral inlaid eye with a red scoria pupil fitted into the ocular socket of a monolithic Moai statue.",
      "historicalSignificance": "The Rapa Nui people believed the eyes awoke the statue's mana (spiritual power).",
      "mysteryFact": "For centuries scholars assumed Moai were sculpted blind until archaeological digs at Anakena uncovered the white coral eye fragments in 1978.",
      "start": "cusco",
      "art": "Eye"
    },
    {
      "id": "seikilos_epitaph",
      "name": "The Stele of Seikilos",
      "era": "Hellenistic / Roman Greece",
      "estimatedYear": "c. 1st or 2nd Century CE",
      "originCity": "Tralles (near Aydın)",
      "originCountry": "Turkey",
      "currentHome": "National Museum of Denmark, Copenhagen",
      "category": "Relic",
      "description": "A marble stele bearing the oldest surviving complete musical composition, including lyrics and musical pitch notation.",
      "historicalSignificance": 'Contains a poetic song on the fleeting nature of human existence set to a Phrygian musical mode: "While you live, shine..."',
      "mysteryFact": "Found in 1883 near Aydın in Turkey; someone had sawn off its base so it could hold a flowerpot.",
      "start": "istanbul"
    },
    {
      "id": "book_of_kells_page",
      "name": "The Chi Rho Page of Kells",
      "era": "Insular Celtic Art",
      "estimatedYear": "c. 800 CE",
      "originCity": "Dublin",
      "originCountry": "Ireland",
      "currentHome": "Trinity College Library, Dublin",
      "category": "Manuscript",
      "description": "A masterwork manuscript illumination of the Greek letters Chi and Rho, inaugurating the Gospel of Matthew with swirling knotwork and hidden cats.",
      "historicalSignificance": "Widely regarded as the pinnacle of Western calligraphy and Insular monastic manuscript illumination.",
      "mysteryFact": "The book was stolen in 1007 and found months later buried under sod, its gold cover torn away.",
      "start": "london"
    },
    {
      "id": "astrolabe_of_al_sahli",
      "name": "The Toledo Astrolabe of Ibrahim ibn Said",
      "era": "Al-Andalus (Islamic Iberia)",
      "estimatedYear": "1067 CE",
      "originCity": "Toledo",
      "originCountry": "Spain",
      "currentHome": "Archaeological Museum of Madrid",
      "category": "Scientific",
      "description": "A brass astrolabe for finding the sun's height and the time, with Arabic writing and later Hebrew and Latin additions.",
      "historicalSignificance": "Testifies to the intercultural scientific collaboration of the Convivencia in medieval Toledo and al-Andalus.",
      "mysteryFact": "Its plates are engraved for several latitudes, so it could be used in more than one city.",
      "start": "seville"
    },
    {
      "id": "olmec_colossal_mask",
      "name": "The Olmec Blue Jade Were-Jaguar Mask",
      "era": "Olmec Civilization",
      "estimatedYear": "c. 900–400 BCE",
      "originCity": "Olmec heartland, Gulf Coast",
      "originCountry": "Mexico",
      "currentHome": "Dumbarton Oaks, Washington D.C.",
      "category": "Sculpture",
      "description": "A translucent jadeite ceremonial mask portraying a snarling supernatural being with down-turned feline mouth and cleft forehead.",
      "historicalSignificance": 'From the "Mother Culture" of Mesoamerica, reflecting elite shamanic transformation rites connecting humans to rain spirits.',
      "mysteryFact": "Much Olmec blue jade has been traced to the Motagua River valley in Guatemala.",
      "start": "mexico_city"
    },
    {
      "id": "borgia_map",
      "name": "The Borgia Mappa Mundi",
      "era": "Late Middle Ages",
      "estimatedYear": "c. 1430 CE",
      "originCity": "Rome",
      "originCountry": "Italy",
      "currentHome": "Vatican Apostolic Library, Vatican City",
      "category": "Scientific",
      "description": "A round world map engraved on a metal plate, showing strange peoples, Bible lands and trade cities.",
      "historicalSignificance": "One of the most elaborate non-Ptolemaic medieval world maps, reflecting the fusion of classical cosmography and travelers' tales.",
      "mysteryFact": "Cardinal Stefano Borgia found it in 1794. It shows Gog and Magog walled in behind mountains.",
      "start": "rome"
    },
    {
      "id": "shroud_of_turin_fragment",
      "name": "The Linen Weave of Turin",
      "era": "Medieval / Ancient Levant",
      "estimatedYear": "c. 1260–1390 CE",
      "originCity": "Turin",
      "originCountry": "Italy",
      "currentHome": "Cathedral of Saint John the Baptist, Turin",
      "category": "Relic",
      "description": "A herringbone linen cloth bearing negative faint full-body impressions of a man bearing wounds consistent with Roman crucifixion.",
      "historicalSignificance": "One of the most scientifically examined artifacts in human history, triggering decades of radiocarbon and optical forensic debate.",
      "mysteryFact": "First historically documented in 1354 in the hands of the French knight Geoffroi de Charny in Lirey, Champagne.",
      "start": "venice",
      "art": "Cloth"
    },
    {
      "id": "baghdad_battery",
      "name": "The Parthian Baghdad Battery",
      "era": "Parthian / Sasanian Empire",
      "estimatedYear": "c. 250 BCE–224 CE",
      "originCity": "Baghdad",
      "originCountry": "Iraq",
      "currentHome": "National Museum of Iraq, Baghdad",
      "category": "Scientific",
      "description": "A terracotta jar containing an asphalt stopper, a cylinder of rolled copper sheet, and a suspended iron rod.",
      "historicalSignificance": "In the 1930s Wilhelm König suggested it was a battery. Copies filled with vinegar give a little electricity, but most experts think it held scrolls.",
      "mysteryFact": "It was reported missing after the National Museum was looted in April 2003.",
      "start": "baghdad",
      "art": "Jar"
    },
    {
      "id": "great_bell_of_dhammazedi",
      "name": "The Great Bell of King Dhammazedi",
      "era": "Kingdom of Hanthawaddy",
      "estimatedYear": "1484 CE",
      "originCity": "Yangon",
      "originCountry": "Myanmar",
      "currentHome": "Lost in the river mud at Yangon",
      "category": "Relic",
      "description": "A giant bronze bell, said to weigh about 300 tonnes, that King Dhammazedi gave to the Shwedagon Pagoda.",
      "historicalSignificance": "Said to weigh about 300 tonnes. If so, it would be the largest bell ever made, heavier than Moscow's Tsar Bell.",
      "mysteryFact": "Plundered in 1608 by Portuguese mercenary Filipe de Brito e Nicote to melt down into cannons, but his raft sank into deep river mud.",
      "start": "bangkok",
      "art": "Bell"
    },
    {
      "id": "peacock_throne_fragment",
      "name": "The Plumed Golden Peacock of Shah Jahan",
      "era": "Mughal Empire",
      "estimatedYear": "1635 CE",
      "originCity": "Delhi",
      "originCountry": "India",
      "currentHome": "Lost after 1747 (pieces may survive)",
      "category": "Regalia",
      "description": "A gold pavilion encrusted with rubies, emeralds, and diamonds depicting two iridescent peacocks spreading enameled tails.",
      "historicalSignificance": "Built for Mughal Emperor Shah Jahan; it is said to have cost twice as much as the Taj Mahal.",
      "mysteryFact": "Nader Shah carried it off to Persia in 1739. It was lost after he was killed in 1747.",
      "start": "delhi"
    }
  ];

  // src/engine/index.ts
  var VERSION = 1;
  var TRAITS = ["gender", "hair", "vehicle", "hobby", "accessory", "mark"];
  var TRAIT_LABEL = { gender: "Gender", hair: "Hair", vehicle: "Vehicle", hobby: "Hobby", accessory: "Accessory", mark: "Mark" };
  var DIFF = {
    Rookie: { legs: 4, hours: 32, skill: 0.4, bonus: 1e3 },
    Detective: { legs: 5, hours: 30, skill: 0.6, bonus: 2e3 },
    Scholar: { legs: 6, hours: 30, skill: 0.8, bonus: 3e3 }
  };
  var INTERVIEW_HOURS = 2;
  var INTERVIEWS_PER_CITY = 2;
  var WRONG_FLIGHT_TRIPS = 2;
  var START_HOUR = 9;
  var DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  var CITY = {};
  for (const c of CITIES) CITY[c.id] = c;
  var CLUE = {};
  var CLUE_CITY = {};
  for (const c of CITIES) for (const k of c.clues) {
    CLUE[k.id] = k;
    CLUE_CITY[k.id] = c.id;
  }
  var cityById = (id) => CITY[id];
  var clueById = (id) => CLUE[id];
  var cityOfClue = (id) => CLUE_CITY[id] || null;
  var suspectById = (id) => SUSPECTS.find((s) => s.id === id);
  var artifactById = (id) => ARTIFACTS.find((a) => a.id === id);
  function rand(st) {
    let t = st.rng = st.rng + 1831565813 | 0;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  var pick = (st, a) => a[Math.floor(rand(st) * a.length)];
  function shuffle(st, a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(rand(st) * (i + 1));
      const t = b[i];
      b[i] = b[j];
      b[j] = t;
    }
    return b;
  }
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function distanceKm(a, b) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLon = (b.lng - a.lng) * rad;
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)));
  }
  function flightHours(fromId, toId) {
    const d = distanceKm(CITY[fromId], CITY[toId]);
    return Math.min(14, Math.max(3, Math.round(d / 850) + 1));
  }
  function clock(used) {
    const t = START_HOUR + used, day = DAYS[(1 + Math.floor(t / 24)) % 7], h = t % 24;
    const hour = `${h % 12 === 0 ? 12 : h % 12} ${h >= 12 ? "PM" : "AM"}`;
    return { day, hour, text: `${day}, ${hour}` };
  }
  var SITE_KINDS = [
    { type: "museum", name: (c) => `${c} Heritage Museum`, role: "Museum Curator" },
    { type: "harbor", name: (c) => `${c} Harbor and Airfield`, role: "Customs Inspector" },
    { type: "market", name: (c) => `${c} Grand Bazaar`, role: "Antiques Dealer" },
    { type: "archive", name: (c) => `${c} Map Society`, role: "Map Keeper" }
  ];
  var siteName = (type, cityId) => SITE_KINDS.find((k) => k.type === type).name(CITY[cityId].name);
  var WITNESSES = [
    "Elena Varga",
    "Jean Renard",
    "Ahmed Bilal",
    "Sophie Chen",
    "Ronald Ashby",
    "Thomas Finch",
    "Amara Diallo",
    "Diego Navarro",
    "Arthur Pendleton",
    "Kenji Takahashi",
    "Fatima Zahra",
    "Henrik Lind",
    "Priya Raman",
    "Tomas Novak",
    "Leila Haddad",
    "Kwame Mensah",
    "Lucia Romero",
    "Oskar Berg",
    "Mei Lin Ong",
    "Yusuf Kaya"
  ];
  var PREF = { Rookie: ["rookie", "detective", "scholar"], Detective: [], Scholar: ["scholar", "detective", "rookie"] };
  function matchSuspects(known) {
    return SUSPECTS.filter((s) => TRAITS.every((k) => !known[k] || s[k] === known[k]));
  }
  function knownTraits(p) {
    const o = {};
    for (const n of p.notes) if (n.trait && n.value) o[n.trait] = n.value;
    return o;
  }
  function nearest(fromId, ids, n) {
    const f = CITY[fromId];
    return ids.slice().sort((a, b) => distanceKm(f, CITY[a]) - distanceKm(f, CITY[b]) || (a < b ? -1 : 1)).slice(0, n);
  }
  function newGame(arg) {
    const o = typeof arg === "number" ? { seed: arg } : arg;
    const seed = o.seed | 0, difficulty = o.difficulty || "Detective", mode = o.mode || "solo";
    const st0 = { rng: Math.imul(seed ^ 2654435769, 2246822507) ^ 1540483477 | 0 };
    const D = DIFF[difficulty];
    const avoid = o.avoid || [];
    const fresh = (list) => {
      const f = list.filter((x) => !avoid.includes(x.id) && !(x.start && avoid.includes(x.start)));
      return f.length ? f : list;
    };
    const artifact = o.artifact && artifactById(o.artifact) || pick(st0, fresh(ARTIFACTS));
    const culprit = pick(st0, fresh(SUSPECTS));
    const trail = [CITY[artifact.start] ? artifact.start : pick(st0, CITIES).id];
    while (trail.length < D.legs) {
      const left = CITIES.map((c) => c.id).filter((id) => !trail.includes(id));
      trail.push(pick(st0, nearest(trail[trail.length - 1], left, 6)));
    }
    let order = shuffle(st0, TRAITS);
    for (let tries = 0; tries < 60 && !traitsAlwaysEnough(order, culprit, D.legs); tries++) order = shuffle(st0, TRAITS);
    const witnesses = shuffle(st0, WITNESSES);
    let w = 0;
    const legs = trail.map((cityId, i) => {
      const final = i === trail.length - 1, next = final ? null : trail[i + 1];
      const kinds = shuffle(st0, SITE_KINDS).slice(0, 3);
      let clues = [];
      if (next) {
        const pool = shuffle(st0, CITY[next].clues);
        const pref = PREF[difficulty];
        if (pref.length) pool.sort((a, b) => pref.indexOf(a.difficulty) - pref.indexOf(b.difficulty));
        clues = shuffle(st0, pool.slice(0, 3).map((k) => k.id));
      }
      const sites = kinds.map((k, s) => ({
        type: k.type,
        witness: witnesses[w++ % witnesses.length],
        role: k.role,
        clue: final ? `final:${s}` : clues[s],
        trait: final ? order[(2 * (trail.length - 1) + s) % 6] : s === 0 ? null : order[(2 * i + s - 1) % 6]
      }));
      let options = [];
      if (next) {
        const others = CITIES.map((c) => c.id).filter((id) => !trail.includes(id));
        options = shuffle(st0, [next, ...shuffle(st0, nearest(next, others, 7)).slice(0, 3)]);
      }
      return { city: cityId, sites, options };
    });
    let total = D.hours + INTERVIEWS_PER_CITY * INTERVIEW_HOURS * trail.length;
    for (let i = 1; i < trail.length; i++) total += flightHours(trail[i - 1], trail[i]);
    const specs = o.players && o.players.length ? o.players.slice(0, 4) : [{ name: "Detective", bot: false }];
    const players = specs.map((s) => ({
      name: s.name || "Detective",
      bot: !!s.bot,
      skill: typeof s.skill === "number" ? s.skill : D.skill,
      cid: s.cid || "",
      city: trail[0],
      at: 0,
      hours: total,
      visits: [],
      notes: [],
      flights: [],
      dead: [],
      warrant: null,
      status: "play",
      score: 0
    }));
    return {
      v: VERSION,
      seed,
      rng: st0.rng,
      botSeed: hash(`bot:${seed}`),
      seq: 0,
      mode: players.length > 1 ? mode === "solo" ? "pass" : mode : "solo",
      difficulty,
      caseNumber: o.caseNumber || 1,
      artifact: artifact.id,
      culprit: culprit.id,
      legs,
      total,
      // in a race, who goes first is drawn by lot (whoever has used the fewest hours moves next after that)
      players,
      turn: players.length > 1 ? Math.floor(rand(st0) * players.length) : 0,
      over: false,
      winner: -1,
      fx: []
    };
  }
  function traitsAlwaysEnough(order, culprit, nLegs) {
    const per = [];
    for (let i = 0; i < nLegs; i++) {
      const final = i === nLegs - 1;
      const t = (s) => final ? order[(2 * (nLegs - 1) + s) % 6] : s === 0 ? null : order[(2 * i + s - 1) % 6];
      per.push([[0, 1], [0, 2], [1, 2]].map((pair) => pair.map(t).filter(Boolean)));
    }
    const ok = (keys) => matchSuspects(Object.fromEntries([...keys].map((k) => [k, culprit[k]]))).length === 1;
    const walk = (i, keys) => {
      if (i === per.length) return ok(keys);
      return per[i].every((choice) => walk(i + 1, /* @__PURE__ */ new Set([...keys, ...choice])));
    };
    return walk(0, /* @__PURE__ */ new Set());
  }
  var actor = (st) => st.turn;
  var isOver = (st) => st.over;
  var isFinal = (st, p) => p.at === st.legs.length - 1;
  function check(st, pid, a) {
    if (st.over) return "The case is closed.";
    const p = st.players[pid];
    if (!p) return "No such detective.";
    if (p.status !== "play") return "This detective is out of the chase.";
    if (pid !== st.turn) return `It is ${st.players[st.turn].name}'s turn.`;
    if (!a || typeof a !== "object") return "No action.";
    const leg = st.legs[p.at];
    switch (a.t) {
      case "interview":
        if (!leg.sites[a.site]) return "No such witness.";
        if (p.visits.includes(a.site)) return "You already questioned this witness.";
        if (p.visits.length >= INTERVIEWS_PER_CITY) return `You can question only ${INTERVIEWS_PER_CITY} witnesses in each city.`;
        return null;
      case "fly":
        if (isFinal(st, p)) return "The thief is hiding in this city: raid the hideout.";
        if (!leg.options.includes(a.to)) return "There is no flight to that city from here.";
        if (p.dead.includes(a.to)) return "You already know the thief did not go there.";
        return null;
      case "warrant":
        if (a.suspect !== null && !suspectById(a.suspect)) return "No such suspect.";
        return null;
      case "raid":
        if (!isFinal(st, p)) return "The hideout is not in this city.";
        return null;
    }
    return "Unknown action.";
  }
  function legalActions(st, pid) {
    const p = st.players[pid];
    if (!p || st.over || p.status !== "play" || pid !== st.turn) return [];
    const leg = st.legs[p.at], out = [];
    leg.sites.forEach((_, s) => {
      const a = { t: "interview", site: s };
      if (!check(st, pid, a)) out.push(a);
    });
    for (const to of leg.options) {
      const a = { t: "fly", to };
      if (!check(st, pid, a)) out.push(a);
    }
    if (isFinal(st, p)) out.push({ t: "raid" });
    return out;
  }
  function spend(st, pid, h) {
    const p = st.players[pid];
    p.hours = Math.max(0, p.hours - h);
    if (p.hours <= 0 && p.status === "play") {
      p.status = "time";
      st.fx.push({ k: "timeout", p: pid });
    }
  }
  function finish(st) {
    const live = st.players.filter((p) => p.status === "play");
    const won = st.players.findIndex((p) => p.status === "won");
    if (won >= 0 || !live.length) {
      st.over = true;
      st.winner = won;
      st.fx.push({ k: "over", winner: won });
      return;
    }
    let best = -1;
    for (let k = 1; k <= st.players.length; k++) {
      const i = (st.turn + k) % st.players.length, p = st.players[i];
      if (p.status !== "play") continue;
      if (best < 0 || p.hours > st.players[best].hours) best = i;
    }
    st.turn = best;
  }
  function apply(st0, pid, a) {
    const why = check(st0, pid, a);
    if (why) throw new Error(why);
    const st = JSON.parse(JSON.stringify(st0));
    st.fx = [];
    st.seq++;
    const p = st.players[pid], leg = st.legs[p.at];
    switch (a.t) {
      case "interview": {
        const site = leg.sites[a.site];
        p.visits.push(a.site);
        const value = site.trait ? String(suspectById(st.culprit)[site.trait]) : null;
        p.notes.push({ leg: p.at, city: p.city, site: a.site, clue: site.clue, trait: site.trait, value });
        st.fx.push({ k: "interview", p: pid, site: a.site, clue: site.clue, trait: site.trait, value, h: INTERVIEW_HOURS });
        spend(st, pid, INTERVIEW_HOURS);
        finish(st);
        break;
      }
      case "fly": {
        const ok = st.legs[p.at + 1].city === a.to, h = flightHours(p.city, a.to) * (ok ? 1 : WRONG_FLIGHT_TRIPS);
        p.flights.push({ from: p.city, to: a.to, h, ok });
        st.fx.push({ k: "fly", p: pid, from: p.city, to: a.to, h, ok });
        if (ok) {
          p.at++;
          p.city = a.to;
          p.visits = [];
        } else p.dead.push(a.to);
        spend(st, pid, h);
        finish(st);
        break;
      }
      case "warrant":
        p.warrant = a.suspect;
        st.fx.push({ k: "warrant", p: pid, suspect: a.suspect });
        break;
      case "raid": {
        const result2 = !p.warrant ? "nowarrant" : p.warrant === st.culprit ? "won" : "wrong";
        p.status = result2;
        if (result2 === "won") p.score = p.hours * 100 + p.notes.length * 50 + DIFF[st.difficulty].bonus;
        st.fx.push({ k: "raid", p: pid, result: result2 });
        finish(st);
        break;
      }
    }
    return st;
  }
  function result(st) {
    return {
      over: st.over,
      winner: st.winner,
      culprit: st.culprit,
      artifact: st.artifact,
      players: st.players.map((p) => ({ name: p.name, bot: p.bot, status: p.status, hours: p.hours, score: p.score, stops: p.at + 1 }))
    };
  }
  function view(st, pid) {
    const v = JSON.parse(JSON.stringify(st));
    const me = v.players[pid];
    v.culprit = "";
    v.rng = 0;
    v.seed = 0;
    v.legs = v.legs.map((leg, i) => {
      if (i > me.at) return { city: "", sites: [], options: [] };
      return {
        city: leg.city,
        options: leg.options,
        sites: leg.sites.map((s, k) => {
          const seen = i < me.at ? me.notes.some((n) => n.leg === i && n.site === k) : me.visits.includes(k);
          return { type: s.type, witness: s.witness, role: s.role, clue: seen ? s.clue : "", trait: seen ? s.trait : null };
        })
      };
    });
    v.players.forEach((p, i) => {
      if (i !== pid) {
        p.notes = [];
        p.warrant = p.warrant ? "?" : null;
      }
    });
    v.fx = v.fx.filter((f) => f.k !== "interview" || f.p === pid);
    return v;
  }
  function botRand(v, pid, salt) {
    const st = { rng: hash(`${v.botSeed}:${v.seq}:${pid}:${salt}`) | 0 };
    return rand(st);
  }
  function botAction(st, pid) {
    const v = view(st, pid), me = v.players[pid], leg = v.legs[me.at];
    const final = me.at === v.legs.length - 1;
    const cands = matchSuspects(knownTraits(me));
    const free = leg.sites.map((_, s) => s).filter((s) => !me.visits.includes(s));
    const canAsk = me.visits.length < INTERVIEWS_PER_CITY && free.length > 0;
    if (cands.length === 1 && me.warrant !== cands[0].id) return { t: "warrant", suspect: cands[0].id };
    if (final) {
      if (cands.length > 1 && canAsk) return { t: "interview", site: free[Math.floor(botRand(v, pid, 1) * free.length)] };
      if (!me.warrant || !cands.some((c) => c.id === me.warrant)) {
        const guess = cands.length ? cands[Math.floor(botRand(v, pid, 2) * cands.length)] : SUSPECTS[0];
        return { t: "warrant", suspect: guess.id };
      }
      return { t: "raid" };
    }
    if (canAsk) return { t: "interview", site: free[Math.floor(botRand(v, pid, 3) * free.length)] };
    const open = leg.options.filter((c) => !me.dead.includes(c));
    const votes = {};
    me.notes.filter((n) => n.leg === me.at).forEach((n, i) => {
      const truth = cityOfClue(n.clue);
      const read = truth && open.includes(truth) && botRand(v, pid, 10 + i) < me.skill ? truth : open[Math.floor(botRand(v, pid, 20 + i) * open.length)];
      votes[read] = (votes[read] || 0) + 1;
    });
    let to = open[0], best = -1;
    for (const c of open) if ((votes[c] || 0) > best) {
      best = votes[c] || 0;
      to = c;
    }
    if (best <= 0) to = open[Math.floor(botRand(v, pid, 4) * open.length)];
    return { t: "fly", to };
  }
  return __toCommonJS(index_exports);
})();
