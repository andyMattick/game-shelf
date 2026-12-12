var TreasureChase = (() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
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
    BOT_HINT_MAX: () => BOT_HINT_MAX,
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
    hintCost: () => hintCost,
    hintKey: () => hintKey,
    hintPaid: () => hintPaid,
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
      "altNames": [
        "Al-Qahirah",
        "Qahira",
        "Le Caire"
      ],
      "clues": [
        {
          "id": "cairo_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was studying the 1260 Battle of Ain Jalut, won by the Mamluk sultans who ruled from a great capital at the head of the Nile delta.",
          "hints": [
            "Look in North Africa, on a great river that flows north through the desert to the Mediterranean Sea.",
            "The country is Egypt. The city stands where the Nile fans out into its delta, and it is the largest city in the Arab world.",
            "Ain Jalut was fought in Palestine, but the winners ruled from home: the Mamluk sultans governed Egypt and Syria from their capital at the head of the delta until 1517."
          ],
          "topics": [
            "ain-jalut",
            "nile-delta"
          ]
        },
        {
          "id": "cairo_clue_2",
          "category": "dynasty",
          "difficulty": "detective",
          "text": "The fugitive booked passage with an itinerary referencing the Fatimid general Jawhar al-Siqilli who founded the walled royal enclosure in 969 CE.",
          "hints": [
            "Look in North Africa, on the banks of the Nile, with desert on both sides.",
            "The country is Egypt. The Fatimids, a dynasty from what is now Tunisia, conquered Egypt in 969 and built a new walled capital beside the Nile.",
            'Jawhar named the new city "The Victorious". Its old Fatimid gates, like Bab Zuweila, still stand.'
          ],
          "topics": [
            "fatimids"
          ]
        },
        {
          "id": "cairo_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "The informant saw the suspect boarding an express train with sketches of the spiral minaret of the Mosque of Ibn Tulun.",
          "hints": [
            "Look in North Africa, near where a great river meets its delta.",
            "The country is Egypt. This is its capital, a short ride from the pyramids of Giza.",
            "Ahmad ibn Tulun, governor of Egypt, built the mosque in the 870s. You can climb the stair that spirals round the outside of its minaret."
          ],
          "topics": [
            "ibn-tulun"
          ]
        },
        {
          "id": "cairo_clue_4",
          "category": "astronomy_coordinates",
          "difficulty": "scholar",
          "text": `A scribbled navigational note noted: "Destination coordinates: 30° 02' N latitude, at the historic head of the Nile river bifurcation."`,
          "hints": [
            "Look in Africa at 30° North, about the same latitude as New Orleans and Shanghai.",
            "The country is Egypt. Just north of this city the Nile splits into two main branches, Rosetta and Damietta, that run to the Mediterranean.",
            "The city grew at the point where the river splits: from there one ruler could control both the long Nile valley and the delta."
          ],
          "topics": [
            "nile-delta"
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
      "altNames": [
        "Athenai",
        "Athina",
        "Athenian",
        "Athena"
      ],
      "clues": [
        {
          "id": "athens_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner purchased a rare facsimile of Thucydides detailing the 415 BCE Sicilian Expedition launched during the Peloponnesian War.",
          "hints": [
            "Look in southern Europe, on a rocky peninsula near the Aegean Sea.",
            "The country is Greece. In the 400s BCE this city was the leading sea power of the Greeks, and it fought a long war against Sparta.",
            "In 415 BCE this city sent a great fleet against Syracuse in Sicily. By 413 BCE the whole force was lost, a turning point of the Peloponnesian War."
          ],
          "topics": [
            "sicilian-expedition",
            "peloponnesian-war"
          ]
        },
        {
          "id": "athens_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The suspect was heard asking about the Porch of the Caryatids on the Erechtheion, where carved women hold up the roof instead of columns.",
          "hints": [
            "Look in southern Europe, near the Aegean Sea, where summers are hot and dry.",
            "The country is Greece. This is its capital, below a flat-topped rock crowned by ancient temples.",
            "The Erechtheion stands on the Acropolis hill, beside the Parthenon. The six caryatids on it today are copies; the originals are kept safe in museums."
          ],
          "topics": [
            "caryatids",
            "acropolis"
          ]
        },
        {
          "id": "athens_clue_3",
          "category": "numismatics_culture",
          "difficulty": "rookie",
          "text": "Witnesses observed the fugitive exchanging currency while examining an ancient silver tetradrachm stamped with an owl, the bird of the goddess of wisdom.",
          "hints": [
            "Look in southern Europe, on the shores of the Aegean Sea.",
            'The country is Greece. Its capital is named after the goddess of wisdom, and its silver "owls" were used all over the ancient Mediterranean.',
            "The owl was the symbol of the city's patron goddess. Myth says she won the city from Poseidon by giving it an olive tree."
          ],
          "topics": [
            "owl-coins"
          ]
        },
        {
          "id": "athens_clue_4",
          "category": "geography",
          "difficulty": "scholar",
          "text": "A shipping receipt indicated travel toward the Saronic Gulf harbor of Piraeus, connected to the inland citadel by ancient Long Walls.",
          "hints": [
            "Look in southern Europe, near a gulf of the Aegean Sea.",
            "The country is Greece. Its capital lies a few kilometres inland from Piraeus, still the country's busiest port.",
            "In the 400s BCE the Long Walls joined the city to Piraeus, so food could reach it by sea even when an enemy army stood outside."
          ],
          "topics": [
            "long-walls"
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
      "altNames": [
        "Roma",
        "Roman",
        "Romans"
      ],
      "clues": [
        {
          "id": "rome_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was tracing troop movements for the Battle of the Milvian Bridge in 312 CE, where Emperor Constantine is said to have seen a vision of the Chi-Rho sign.",
          "hints": [
            "Look in southern Europe, on a boot-shaped peninsula, beside a river that winds to the Tyrrhenian Sea.",
            "The country is Italy. This is its capital, on the Tiber River.",
            "The Milvian Bridge crosses the Tiber just north of the old city walls. Constantine's win there in 312 made him master of the western half of the empire."
          ],
          "topics": [
            "milvian-bridge",
            "tiber"
          ]
        },
        {
          "id": "rome_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": 'Informants spotted the fugitive studying the Pantheon, still the largest unreinforced concrete dome in the world, with an open round "eye" (oculus) at the top.',
          "hints": [
            "Look in southern Europe, in the middle of a long, boot-shaped peninsula, about 25 km from the sea.",
            "The country is Italy. Its capital grew from villages on seven hills beside the Tiber.",
            "The Pantheon was rebuilt under Emperor Hadrian in the 120s CE, and it has been used as a church since 609."
          ],
          "topics": [
            "pantheon"
          ]
        },
        {
          "id": "rome_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "A clerk overheard the suspect muttering about crossing the River Tiber to find an escape safehouse near the Aventine Hill.",
          "hints": [
            "Look in southern Europe, on a river in the middle of a boot-shaped peninsula.",
            "The country is Italy. This is its capital, on the Tiber, with a tiny country, Vatican City, inside it.",
            "The Aventine is one of the famous Seven Hills, on the east bank of the Tiber."
          ],
          "topics": [
            "seven-hills"
          ]
        },
        {
          "id": "rome_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "A courier dropped a pouch of brass sesterces minted during the reign of the Flavian emperors who erected the Flavian Amphitheatre.",
          "hints": [
            "Look in southern Europe, on a peninsula shaped like a boot.",
            "The country is Italy. This is its capital on the Tiber, once the heart of an empire around the whole Mediterranean.",
            "The Flavian Amphitheatre, opened in 80 CE under Emperor Titus, is better known as the Colosseum. It held about 50,000 people."
          ],
          "topics": [
            "flavian-amphitheatre"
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
      "altNames": [
        "Constantinople",
        "Byzantium",
        "Stamboul",
        "Konstantiniyye"
      ],
      "clues": [
        {
          "id": "ist_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive was researching the 53-day siege of 1453 CE, specifically the overland transport of Ottoman galleys into the Golden Horn by Mehmed II.",
          "hints": [
            "Look where Europe meets Asia, on a narrow strait between the Black Sea and the Sea of Marmara.",
            "The country is Turkey. This is its largest city, and for over 1,000 years it was the capital of the Byzantine (Eastern Roman) Empire.",
            "In 1453 Sultan Mehmed II had ships dragged overland into the Golden Horn, the city's harbour, then took the city. It became the Ottoman capital."
          ],
          "topics": [
            "siege-1453",
            "golden-horn"
          ]
        },
        {
          "id": "ist_clue_2",
          "category": "geography",
          "difficulty": "detective",
          "text": "The suspect booked a private ferry across the Bosphorus, claiming they had to cross from Thrace into Anatolia before dawn.",
          "hints": [
            "Look where Europe meets Asia, on a strait that joins the Black Sea to the Mediterranean side.",
            "The country is Turkey. Its largest city sits on both banks of the Bosphorus, part in Europe and part in Asia.",
            "Thrace is the European side and Anatolia the Asian side. Today bridges, and tunnels under the water, join the two halves of the city."
          ],
          "topics": [
            "bosphorus"
          ]
        },
        {
          "id": "ist_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "A witness saw the suspect inspecting pendentive vaulting supporting a 31-meter dome completed under Emperor Justinian in 537 CE.",
          "hints": [
            "Look where Europe meets Asia, on a narrow sea strait.",
            "The country is Turkey. Its largest city was the Byzantine capital for over 1,000 years.",
            "That dome belongs to Hagia Sophia, finished in 537. It was a church, then a mosque, then a museum, and since 2020 it is a mosque again."
          ],
          "topics": [
            "hagia-sophia"
          ]
        },
        {
          "id": "ist_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect paid an informant with a gold hyperpyron, the Byzantine coin first struck under Emperor Alexios I Komnenos in 1092.",
          "hints": [
            "Look where Europe meets Asia, between the Black Sea and the Sea of Marmara.",
            "The country is Turkey. Its largest city was the capital of the Byzantine Empire, which struck the hyperpyron.",
            'Byzantine emperors minted their gold in their capital on the Bosphorus. "Hyperpyron" means "highly refined", because of its gold.'
          ],
          "topics": [
            "hyperpyron"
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
      "altNames": [
        "Heian-kyō",
        "Heian-kyo",
        "Heiankyo",
        "Heian"
      ],
      "clues": [
        {
          "id": "kyo_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect left notes on the 1467–1477 Ōnin War, which left much of the imperial capital in ashes.",
          "hints": [
            "Look in East Asia, on an island chain in the Pacific, in a basin ringed by low mountains.",
            "The country is Japan. This inland city was the emperor's home for over 1,000 years, until the court moved to Tokyo in 1869.",
            "The Ōnin War (1467 to 1477) was fought in the streets of the capital itself, and it began a century of warring states."
          ],
          "topics": [
            "onin-war"
          ]
        },
        {
          "id": "kyo_clue_2",
          "category": "dynasty",
          "difficulty": "detective",
          "text": 'A ticket stub mentioned the "Capital of Peace and Tranquility", laid out on a grid along the Kamo River in 794 CE.',
          "hints": [
            "Look in East Asia, on the largest island of a Pacific island country.",
            "The country is Japan. Its old imperial capital was laid out like a chessboard, copying the grid plan of Chinese capitals.",
            "Emperor Kanmu moved his court here in 794. The city stayed the emperor's home until 1869."
          ],
          "topics": [
            "emperor-kanmu"
          ]
        },
        {
          "id": "kyo_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "The suspect was seen sketching the dry landscape rock garden (karesansui) of Ryōan-ji temple, counting its 15 stones.",
          "hints": [
            "Look in East Asia, in an island country in the Pacific Ocean.",
            "The country is Japan. Its old imperial capital has about 1,600 Buddhist temples.",
            "Ryōan-ji's Zen garden is raked gravel and 15 stones. From any one spot on the veranda you can see only 14 of them."
          ],
          "topics": [
            "zen-gardens"
          ]
        },
        {
          "id": "kyo_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The fugitive was examining hand-painted waka scrolls quoting Murasaki Shikibu, who wrote The Tale of Genji at this imperial court.",
          "hints": [
            "Look in East Asia, in an island country where the emperor's court wrote poetry.",
            "The country is Japan. Its imperial capital from 794 to 1869 sits inland on the main island, Honshu.",
            "Lady Murasaki wrote The Tale of Genji around 1000 CE while serving the empress at the imperial court in the capital."
          ],
          "topics": [
            "tale-of-genji"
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
      "altNames": [
        "Cuzco",
        "Qosqo",
        "Qusqu"
      ],
      "clues": [
        {
          "id": "cusco_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner had maps of the 1536 siege of the Inca capital, when Manco Inca's army fought the Pizarro brothers at the fortress of Sacsayhuamán.",
          "hints": [
            "Look in South America, high in the Andes mountains.",
            "The country is Peru. The city was the capital of the Inca Empire, about 3,400 metres up.",
            "Manco Inca rose against the Spanish in 1536 and besieged the city for about ten months, but he could not take it back."
          ],
          "topics": [
            "manco-inca",
            "sacsayhuaman"
          ]
        },
        {
          "id": "cusco_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The suspect was marveling at ashlar masonry where huge green diorite blocks fit together with no mortar, including the famous Twelve-Angled Stone.",
          "hints": [
            "Look in South America, in a valley high in the Andes.",
            "The country is Peru. Its old Inca capital is famous for stone walls so tight that a knife blade will not fit between the blocks.",
            "The Twelve-Angled Stone is in a wall on Hatun Rumiyoc street, part of an old Inca palace."
          ],
          "topics": [
            "inca-stonework"
          ]
        },
        {
          "id": "cusco_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Witnesses said the fugitive bought coca-leaf tea for altitude sickness after landing in a city 3,400 meters up in the Andes.",
          "hints": [
            "Look in South America, in the Andes, about 13° south of the equator.",
            "The country is Peru. This high city was the Inca capital and is the gateway to Machu Picchu.",
            "At about 3,400 metres the air is thin, so visitors drink coca-leaf tea. The Sacred Valley of the Urubamba lies below the city."
          ],
          "topics": [
            "sacred-valley"
          ]
        },
        {
          "id": "cusco_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect carried knotted cords called quipu, used by royal chaski messengers along the Qhapaq Ñan road network radiating from the central plaza.",
          "hints": [
            "Look in South America, in the high Andes.",
            'The country is Peru. This was the Inca capital; its name is often said to mean "navel" in Quechua.',
            "The Inca roads, the Qhapaq Ñan, ran for tens of thousands of kilometres, and the main roads began at the great square of the capital."
          ],
          "topics": [
            "quipu",
            "qhapaq-nan"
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
      "altNames": [
        "Samarqand",
        "Maracanda",
        "Afrasiab"
      ],
      "clues": [
        {
          "id": "sam_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive carried rubbings of the dark green jade slab on the tomb of Timur (Tamerlane) in the Gur-e-Amir. Legend says opening his tomb brings war.",
          "hints": [
            "Look in Central Asia, in a river oasis on the old Silk Road, far from any sea.",
            "The country is Uzbekistan. Timur (Tamerlane) made this city the capital of his empire in the 1300s.",
            "Timur lies in the Gur-e-Amir. Soviet scientists opened the tomb on June 19 to 20, 1941, and Germany invaded the Soviet Union two days later."
          ],
          "topics": [
            "timur"
          ]
        },
        {
          "id": "sam_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The suspect toured the Registan square, admiring the tile picture on the Sher-Dor Madrasah of striped beasts chasing deer under a sun with a human face.",
          "hints": [
            "Look in Central Asia, on the Silk Road, between deserts and mountains.",
            "The country is Uzbekistan. Its great Silk Road city has a square framed by three tiled madrasahs, the Registan.",
            'Sher-Dor ("with tigers") was finished in the 1630s. Its tiger-and-sun picture breaks the usual rule against showing animals on religious buildings.'
          ],
          "topics": [
            "registan"
          ]
        },
        {
          "id": "sam_clue_3",
          "category": "astronomy_coordinates",
          "difficulty": "scholar",
          "text": "A notebook described a giant curved sextant, with a radius of about 40 meters, built in the 1420s by astronomer-king Ulugh Beg.",
          "hints": [
            "Look in Central Asia, on the Silk Road, about 40° North.",
            "The country is Uzbekistan. Ulugh Beg, Timur's grandson, ruled from this city and built his observatory on a hill there.",
            "His star catalogue listed about 1,000 stars, and his length of the year was off by only about a minute."
          ],
          "topics": [
            "ulugh-beg"
          ]
        },
        {
          "id": "sam_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "A telegram mentioned an escape along the fertile Zeravshan River valley, upstream from Bukhara.",
          "hints": [
            "Look in Central Asia, in a green river valley between desert and mountains.",
            "The country is Uzbekistan. This Silk Road city, home of the Registan square, is over 2,500 years old.",
            "The Zeravshan flows west out of the mountains of Tajikistan and waters this city's oasis first, then Bukhara's, downstream."
          ],
          "topics": [
            "zeravshan",
            "silk-road"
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
      "altNames": [
        "Tenochtitlan",
        "Tenochtitlán",
        "Ciudad de México",
        "CDMX"
      ],
      "clues": [
        {
          "id": "cdmx_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": 'The suspect possessed a chronicle describing "La Noche Triste" (June 30, 1520), when Hernán Cortés wept under an ahuehuete tree in Tacuba.',
          "hints": [
            "Look in North America, in a high valley ringed by volcanoes, about 2,200 metres up.",
            "The country is Mexico. Its capital stands where the Aztec capital stood, on an island in a lake.",
            "On La Noche Triste (June 30, 1520) Cortés's army fled the Aztec island city at night along a causeway across Lake Texcoco and lost many men."
          ],
          "topics": [
            "noche-triste",
            "lake-texcoco"
          ]
        },
        {
          "id": "cdmx_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive tracing the twin staircases of the excavated Templo Mayor dedicated to Tlaloc and Huitzilopochtli.",
          "hints": [
            "Look in North America, in a high valley surrounded by mountains and volcanoes.",
            "The country is Mexico. Its capital, one of the biggest cities in the Americas, is built on top of the Aztec capital.",
            "The Templo Mayor had two shrines on top: one for the rain god Tlaloc and one for the war god Huitzilopochtli. Its ruins were dug up from 1978, beside the main square."
          ],
          "topics": [
            "templo-mayor"
          ]
        },
        {
          "id": "cdmx_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The informant heard the suspect say they were heading to a giant capital built over the bed of old Lake Texcoco.",
          "hints": [
            "Look in North America, in a valley high above sea level.",
            "The country is Mexico. Its capital is sinking several centimetres a year into the soft mud of an old lake.",
            "The Aztecs built their capital on an island in Lake Texcoco around 1325. The Spanish later drained most of the lake."
          ],
          "topics": [
            "lake-texcoco"
          ]
        },
        {
          "id": "cdmx_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect left behind a bag of cacao beans and obsidian blades, the primary currency and tribute items recorded in the Codex Mendoza.",
          "hints": [
            "Look in North America, in a high valley ringed by volcanoes.",
            "The country is Mexico. The Spanish built its capital on the ruins of the Aztec capital after 1521.",
            "The Codex Mendoza was painted around 1541 for the first viceroy of New Spain. It lists the tribute the Aztec capital took from its towns: cacao, cotton cloth, feathers."
          ],
          "topics": [
            "codex-mendoza"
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
      "altNames": [
        "Madinat al-Salam"
      ],
      "clues": [
        {
          "id": "bag_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was investigating documents from the House of Wisdom (Bayt al-Hikma), founded during the reign of Harun al-Rashid and al-Ma'mun.",
          "hints": [
            "Look in the Middle East, between two great rivers, in the land once called Mesopotamia.",
            "The country is Iraq. Its capital, on the Tigris, was the seat of the Abbasid caliphs.",
            "The House of Wisdom was a library where scholars translated Greek, Persian and Indian books into Arabic in the 800s."
          ],
          "topics": [
            "house-of-wisdom"
          ]
        },
        {
          "id": "bag_clue_2",
          "category": "battle",
          "difficulty": "scholar",
          "text": "A marked timeline highlighted the 1258 siege by Hulagu Khan. Legend says the Mongols threw so many books into the Tigris that the river ran black with ink.",
          "hints": [
            'Look in the Middle East, in Mesopotamia, the "land between the rivers".',
            "The country is Iraq. Its capital stands on the Tigris River, where it runs close to the Euphrates.",
            "In 1258 the Mongols under Hulagu took the Abbasid capital and killed the last caliph there, ending about 500 years of Abbasid rule."
          ],
          "topics": [
            "siege-1258"
          ]
        },
        {
          "id": "bag_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect hired a riverboat on the Tigris to reach the old book market of Mutanabbi Street, near the riverbank.",
          "hints": [
            "Look in the Middle East, beside one of the two great rivers of Mesopotamia.",
            "The country is Iraq. This is its capital, on the Tigris River.",
            "Mutanabbi Street is named after al-Mutanabbi, a famous Arab poet of the 900s. Its Friday book market is a city tradition."
          ],
          "topics": [
            "al-mutanabbi"
          ]
        },
        {
          "id": "bag_clue_4",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The runner carried sketches of the circular city wall plan designed with four equidistant gates: Kufa, Basra, Khurasan, and Damascus.",
          "hints": [
            "Look in the Middle East, in the flat land between the Tigris and the Euphrates.",
            "The country is Iraq. Its capital was founded in 762 by the Abbasid caliph al-Mansur.",
            "Al-Mansur's Round City had four gates named after where their roads led. Nothing of it stands above ground today."
          ],
          "topics": [
            "round-city"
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
      "altNames": [
        "Londinium",
        "Londoner"
      ],
      "clues": [
        {
          "id": "lon_clue_1",
          "category": "astronomy_coordinates",
          "difficulty": "detective",
          "text": "The suspect was spotted standing with one foot in the Eastern Hemisphere and one in the Western Hemisphere along the Royal Observatory meridian line.",
          "hints": [
            "Look in north-west Europe, on a large island, beside a river that flows east into the North Sea.",
            "The country is the United Kingdom. Its capital, in England, has the Royal Observatory, where 0° longitude runs.",
            "Since 1884 most of the world has measured longitude east and west from the line at Greenwich, on the River Thames."
          ],
          "topics": [
            "prime-meridian"
          ]
        },
        {
          "id": "lon_clue_2",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive left notes referencing the 1666 Great Fire that began in Thomas Farriner’s bakery on Pudding Lane after the Great Plague of 1665.",
          "hints": [
            "Look in north-west Europe, on a large island, on a tidal river.",
            "The country is the United Kingdom. This is its capital, in England, on the River Thames.",
            "The fire of 1666 burned for four days and destroyed about 13,200 houses and old St Paul's. Christopher Wren built the new cathedral."
          ],
          "topics": [
            "great-fire"
          ]
        },
        {
          "id": "lon_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "A customs agent noticed the suspect booking a hotel near the White Tower, the fortress William the Conqueror began around 1078.",
          "hints": [
            "Look in north-west Europe, on an island, beside a river that flows to the North Sea.",
            "The country is the United Kingdom. Its capital, in south-east England, grew from a town that Roman soldiers built on the Thames.",
            "The White Tower is the oldest part of the great royal fortress on the north bank of the Thames, where the Crown Jewels are kept."
          ],
          "topics": [
            "william-conqueror"
          ]
        },
        {
          "id": "lon_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect traded for gold guineas struck while Isaac Newton ran the Royal Mint.",
          "hints": [
            "Look in north-west Europe, on an island off the mainland.",
            "The country is the United Kingdom. For centuries the Royal Mint made the country's coins in its capital, in England.",
            "Isaac Newton ran the Royal Mint from 1696 (as Warden, then Master from 1699) until 1727. The Mint was then inside the royal fortress beside the Thames."
          ],
          "topics": [
            "newton-mint"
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
      "altNames": [
        "Parisian",
        "Lutetia",
        "Lutèce"
      ],
      "clues": [
        {
          "id": "par_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive was researching the 1572 St. Bartholomew's Day Massacre, which (the story goes) began when the bells of Saint-Germain-l'Auxerrois rang.",
          "hints": [
            "Look in western Europe, on a river that winds north-west to the English Channel.",
            "The country is France. This is its capital, on the Seine.",
            "The massacre began in the capital on August 24, 1572 (St Bartholomew's Day) and spread to other towns. Thousands of Protestants (Huguenots) were killed."
          ],
          "topics": [
            "st-bartholomew"
          ]
        },
        {
          "id": "par_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The runner was admiring the Rayonnant Gothic stained-glass walls of the Sainte-Chapelle built by King Louis IX to house the Crown of Thorns.",
          "hints": [
            "Look in western Europe, on an island in a river.",
            "The country is France. Its capital grew from a settlement on the Île de la Cité, an island in the Seine.",
            "Louis IX finished the Sainte-Chapelle in 1248 to hold the Crown of Thorns he had bought. Its walls are almost all stained glass."
          ],
          "topics": [
            "sainte-chapelle"
          ]
        },
        {
          "id": "par_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Witnesses overheard the suspect arranging a rendezvous at a café situated on the Left Bank (Rive Gauche) of the Seine River near the Sorbonne.",
          "hints": [
            "Look in western Europe, on a river that flows to the English Channel.",
            "The country is France. Its capital is split by the Seine into the Right Bank (north) and the Left Bank (south).",
            "The Latin Quarter, on the Left Bank, got its name because students at the Sorbonne once spoke Latin."
          ],
          "topics": [
            "latin-quarter"
          ]
        },
        {
          "id": "par_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": `The suspect carried gold louis d'or coins showing King Louis XIV, the "Sun King".`,
          "hints": [
            "Look in western Europe, in a wide river basin about 150 km from the English Channel.",
            'The country is France. Louis XIV, the "Sun King", ruled from its capital on the Seine until he moved his court to nearby Versailles in 1682.',
            `The louis d'or ("gold louis") was first struck in 1640 and carried the king's portrait.`
          ],
          "topics": [
            "louis-xiv"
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
      "altNames": [
        "Venezia",
        "Venetian",
        "Venetians"
      ],
      "clues": [
        {
          "id": "ven_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was studying the 1571 Battle of Lepanto, where the galleasses of a great sea-trading republic led the Holy League against the Ottoman fleet.",
          "hints": [
            "Look in southern Europe, at the top of the Adriatic Sea, in a shallow lagoon.",
            "The country is Italy. This city in the north-east is built on more than 100 small islands in a lagoon.",
            "This republic's Arsenale was one of the biggest shipyards in the world. Its galleasses, heavy gun-galleys, helped win at Lepanto."
          ],
          "topics": [
            "lepanto",
            "arsenale"
          ]
        },
        {
          "id": "ven_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The runner crossed the Bridge of Sighs connecting the New Prisons to the interrogation rooms of the Doge's Palace.",
          "hints": [
            "Look in southern Europe, in a lagoon at the top of the Adriatic Sea.",
            "The country is Italy. This lagoon city in the north-east has canals instead of streets, and boats instead of cars.",
            "The Bridge of Sighs led prisoners from the Doge's Palace to the prison. The poet Lord Byron made the name famous."
          ],
          "topics": [
            "bridge-of-sighs"
          ]
        },
        {
          "id": "ven_clue_3",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The fugitive attempted to exchange gold ducats (zecchini) stamped with Saint Mark handing a banner to a kneeling Doge.",
          "hints": [
            "Look in southern Europe, on the Adriatic Sea.",
            "The country is Italy. This lagoon city was a rich trading republic, ruled by an elected Doge for about 1,000 years.",
            "Saint Mark is the city's patron saint, and his winged lion is its symbol. Its gold ducat was trusted across the Mediterranean for centuries."
          ],
          "topics": [
            "ducat"
          ]
        },
        {
          "id": "ven_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "An informant spotted the suspect boarding a black gondola along the Grand Canal near the Rialto Bridge.",
          "hints": [
            "Look in southern Europe, at the northern end of the Adriatic Sea.",
            "The country is Italy. This city in the north-east is built on islands in a lagoon, joined by about 400 bridges.",
            "The Grand Canal is the city's main street, shaped like a backwards S. The Rialto is the oldest bridge across it."
          ],
          "topics": [
            "gondolas"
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
      "altNames": [
        "Wien",
        "Viennese",
        "Vindobona"
      ],
      "clues": [
        {
          "id": "vie_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was analyzing the 1683 battle where King Jan III Sobieski led the Polish Winged Hussars in one of history's largest cavalry charges to break an Ottoman siege.",
          "hints": [
            "Look in central Europe, on the Danube River, at the eastern edge of the Alps.",
            "The country is Austria. This is its capital, for centuries the home of the Habsburg emperors.",
            "In 1683 an Ottoman army besieged the Habsburg capital for two months. Sobieski's relief army broke the siege on September 12."
          ],
          "topics": [
            "siege-1683",
            "winged-hussars"
          ]
        },
        {
          "id": "vie_clue_2",
          "category": "dynasty",
          "difficulty": "detective",
          "text": "Informants traced the runner to the Imperial Crypt (Kaisergruft) under the Capuchin Church, where 145 members of the Habsburg family are buried.",
          "hints": [
            "Look in central Europe, on the Danube, near the foothills of the Alps.",
            "The country is Austria. Its capital was the seat of the Habsburg family, who ruled a huge empire until 1918.",
            "The Imperial Crypt, under the Capuchin Church, has been the Habsburg burial place since 1633. Maria Theresa and Franz Joseph lie there."
          ],
          "topics": [
            "habsburgs"
          ]
        },
        {
          "id": "vie_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "The suspect was seen pacing the Ringstraße, the grand boulevard built where the old city walls stood after Emperor Franz Joseph ordered them torn down in 1857.",
          "hints": [
            "Look in central Europe, on the Danube River.",
            "The country is Austria. Its capital was the Habsburg emperors' home and is famous for music: Mozart and Beethoven both worked there.",
            "The Ringstraße is a boulevard about 5 km long, built in a ring where the old walls stood, lined by the opera house, parliament and city hall."
          ],
          "topics": [
            "ringstrasse"
          ]
        },
        {
          "id": "vie_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": 'The fugitive carried Maria Theresa thalers, silver coins with the Latin motto "Justitia et Clementia", first struck in 1741.',
          "hints": [
            "Look in central Europe, on the Danube.",
            "The country is Austria. Empress Maria Theresa ruled the Habsburg lands from this capital from 1740 to 1780.",
            "Her thaler kept being minted long after she died, always dated 1780, and it was used as money far beyond Europe."
          ],
          "topics": [
            "mt-thaler"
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
      "altNames": [
        "Dilli",
        "Shahjahanabad",
        "Indraprastha"
      ],
      "clues": [
        {
          "id": "del_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect possessed a treatise on the 1526 First Battle of Panipat, where Babur’s field artillery and matchlocks defeated Ibrahim Lodi to inaugurate the Mughal Empire.",
          "hints": [
            "Look in South Asia, on a river in the plains south of the Himalayas.",
            "The country is India. Its capital on the Yamuna River was the seat of sultans and then of the Mughal emperors.",
            "Panipat lies about 90 km to the north. Babur's win there in 1526 opened the road to the capital and began the Mughal Empire."
          ],
          "topics": [
            "panipat",
            "mughals"
          ]
        },
        {
          "id": "del_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive standing beneath the 73-meter fluted red sandstone minaret commissioned by Qutb-ud-din Aibak in 1199 CE.",
          "hints": [
            "Look in South Asia, in the plains below the Himalayas.",
            "The country is India. Its capital on the Yamuna was the seat of the sultans who ruled north India from 1206.",
            "Qutb-ud-din Aibak began the tower around 1199; it is about 73 m tall. Beside it stands an iron pillar that has barely rusted in over 1,500 years."
          ],
          "topics": [
            "qutb-minar"
          ]
        },
        {
          "id": "del_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The fugitive booked a passage crossing the sacred Yamuna River adjacent to the massive red sandstone walls of the Lal Qila fortress.",
          "hints": [
            "Look in South Asia, on a river that later flows into the Ganges.",
            "The country is India. This is its capital, on the Yamuna, where the prime minister speaks from the Red Fort every Independence Day.",
            "Shah Jahan, who also built the Taj Mahal, built the Red Fort in the 1640s for his new walled city."
          ],
          "topics": [
            "red-fort"
          ]
        },
        {
          "id": "del_clue_4",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner was carrying an architectural survey of Humayun's Tomb, the Persian charbagh garden tomb that served as the stylistic blueprint for the Taj Mahal.",
          "hints": [
            "Look in South Asia, in the plains south of the Himalayas.",
            "The country is India. Its capital on the Yamuna was the Mughal emperors' main seat from 1648.",
            "Humayun's widow, Bega Begum, had his tomb built in the 1560s. Its garden, split into four parts (a charbagh), inspired the Taj Mahal."
          ],
          "topics": [
            "charbagh"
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
      "altNames": [
        "Chang'an",
        "Changan",
        "Xian",
        "Xi’an"
      ],
      "clues": [
        {
          "id": "xian_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was researching the subterranean necropolis of Qin Shi Huang, containing rivers of liquid mercury beneath Mount Li.",
          "hints": [
            "Look in East Asia, inland, in a river valley far from the sea.",
            "The country is China. This old capital in Shaanxi province guards the tomb of the First Emperor.",
            "Qin Shi Huang united China in 221 BCE. In 1974 farmers digging a well near his tomb found the Terracotta Army."
          ],
          "topics": [
            "first-emperor"
          ]
        },
        {
          "id": "xian_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "A witness saw the runner visiting the Giant Wild Goose Pagoda, erected in 652 CE to house Buddhist sutras brought back from India by monk Xuanzang.",
          "hints": [
            "Look in East Asia, inland, on the Wei River, a branch of the Yellow River.",
            "The country is China. This city in Shaanxi was the Tang dynasty capital, one of the biggest cities in the world around 700 CE.",
            "The monk Xuanzang walked to India and back (629 to 645) and brought home Buddhist books. The pagoda was built to keep them."
          ],
          "topics": [
            "xuanzang"
          ]
        },
        {
          "id": "xian_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants traced the suspect to the eastern starting milestone of the ancient overland Silk Road in the Wei River valley.",
          "hints": [
            "Look in East Asia, at the eastern end of the old Silk Road.",
            "The country is China. This inland city in Shaanxi province is still circled by its old Ming city wall.",
            "Camel caravans left this city heading west toward Central Asia. Its Wei River valley was the heart of China's first empires."
          ],
          "topics": [
            "wei-river",
            "silk-road"
          ]
        },
        {
          "id": "xian_clue_4",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner carried an account of the 755 CE An Lushan Rebellion that forced Tang Emperor Xuanzong to abandon this imperial capital for Sichuan.",
          "hints": [
            "Look in East Asia, inland, in the Wei River valley.",
            "The country is China. This city in Shaanxi was the main capital of the Tang dynasty (618 to 907).",
            "In 755 the general An Lushan rebelled. The next year Emperor Xuanzong fled the capital toward Sichuan, and the war lasted until 763."
          ],
          "topics": [
            "an-lushan"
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
      "altNames": [
        "Tombouctou",
        "Timbuctoo",
        "Tumbutu"
      ],
      "clues": [
        {
          "id": "tim_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was reading about Mansa Musa's famous 1324 pilgrimage to Mecca, when he gave away so much gold that its price fell for years in the lands he passed through.",
          "hints": [
            "Look in West Africa, where the Niger River bends north toward the Sahara.",
            "The country is Mali. This desert-edge city was a centre of trade and Islamic learning in the Mali and Songhai empires.",
            "Mansa Musa ruled the Mali Empire. Back from Mecca, he had a great mosque built in this city."
          ],
          "topics": [
            "mansa-musa"
          ]
        },
        {
          "id": "tim_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses spotted the suspect near the Djinguereber Mosque, engineered from banco mud, earth, and timber beams by Andalusian architect Abu Ishaq al-Sahili in 1327.",
          "hints": [
            "Look in West Africa, at the southern edge of the Sahara.",
            "The country is Mali. This city near the Niger is famous for mosques built of sun-dried mud.",
            "Mud mosques must be replastered after the rains, and the townspeople do it together, like a festival."
          ],
          "topics": [
            "djinguereber"
          ]
        },
        {
          "id": "tim_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "An informant reported the suspect taking a traditional wooden pirogue along the northernmost apex of the great Niger River bend.",
          "hints": [
            "Look in West Africa, where a great river loops north into the desert.",
            "The country is Mali. This old caravan city sits near the northernmost point of the Niger River.",
            "Camel caravans brought salt from the Sahara and met boats bringing gold and grain up the Niger here."
          ],
          "topics": [
            "niger-bend"
          ]
        },
        {
          "id": "tim_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The runner tried to acquire illuminated manuscripts on astronomy and Islamic jurisprudence preserved in leather pouches by the Ahmed Baba Institute.",
          "hints": [
            "Look in West Africa, on the edge of the Sahara Desert.",
            "The country is Mali. Families in this desert city kept hundreds of thousands of old manuscripts in their homes.",
            "The institute is named after Ahmed Baba, a great scholar of the 1500s. In 2012 and 2013 librarians smuggled most of the manuscripts to safety."
          ],
          "topics": [
            "ahmed-baba"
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
      "altNames": [
        "Dùn Èideann",
        "Edina",
        "Auld Reekie"
      ],
      "clues": [
        {
          "id": "edi_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": `The suspect left behind documents detailing the 1573 "Lang Siege", when English artillery pulverized the David's Tower of the fortress on Castle Rock.`,
          "hints": [
            "Look in north-west Europe, on a large island, beside a wide inlet of the North Sea.",
            "The country is the United Kingdom. This is the capital of Scotland, with a castle on an old volcanic rock.",
            "In the Lang Siege (1571 to 1573) supporters of Mary, Queen of Scots held the castle. English guns finally brought down David's Tower."
          ],
          "topics": [
            "lang-siege"
          ]
        },
        {
          "id": "edi_clue_2",
          "category": "geography",
          "difficulty": "detective",
          "text": "A ticket was stamped for a harbor overlooking the Firth of Forth, beneath the ancient volcanic crag of Arthur’s Seat.",
          "hints": [
            "Look in north-west Europe, on the south shore of a wide firth (sea inlet).",
            "The country is the United Kingdom. This is the capital of Scotland, built among extinct volcanoes.",
            "Arthur's Seat, an extinct volcano about 350 million years old, rises 251 m inside a park in the city."
          ],
          "topics": [
            "firth-of-forth"
          ]
        },
        {
          "id": "edi_clue_3",
          "category": "numismatics_culture",
          "difficulty": "rookie",
          "text": "The runner was spotted reading David Hume and Adam Smith in an 18th-century tavern along the cobbled Royal Mile.",
          "hints": [
            "Look in north-west Europe, near the east coast of a large island.",
            "The country is the United Kingdom. This is the capital of Scotland; its Old Town and New Town are a World Heritage Site.",
            "In the 1700s thinkers like David Hume and Adam Smith made the city a centre of the Scottish Enlightenment."
          ],
          "topics": [
            "scottish-enlightenment"
          ]
        },
        {
          "id": "edi_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The fugitive carried sketches of the Honours of Scotland, the oldest crown jewels in the British Isles, kept in the Crown Room of a castle on a volcanic rock.",
          "hints": [
            "Look in north-west Europe, in the north of a large island.",
            "The country is the United Kingdom. This is the capital of Scotland; its castle sits on a volcanic rock above the Royal Mile.",
            "The crown, sceptre and sword of state were first used together to crown Mary, Queen of Scots, in 1543."
          ],
          "topics": [
            "honours-of-scotland"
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
      "altNames": [
        "Marrakesh",
        "Marrakush"
      ],
      "clues": [
        {
          "id": "mar_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": 'The runner had notes on Sultan Ahmad al-Mansur "the Golden", who built the grand El Badi Palace, paid for partly with gold from the Songhai lands.',
          "hints": [
            "Look in North Africa, on a dry plain below snowy mountains, the High Atlas.",
            'The country is Morocco. This inland "Red City" was the capital of several dynasties, including the Saadians.',
            "Ahmad al-Mansur's army crossed the Sahara and beat the Songhai Empire in 1591, and its gold helped pay for his palace."
          ],
          "topics": [
            "saadians"
          ]
        },
        {
          "id": "mar_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive gazing up at the 77-meter minaret of the Koutoubia Mosque, topped with shining copper globes.",
          "hints": [
            "Look in North Africa, at the foot of the Atlas Mountains.",
            "The country is Morocco. This inland city's walls and houses are built of red earth, so it is called the Red City.",
            "The Almohads built the Koutoubia in the 1100s. Its tower became a model for other great Almohad minarets."
          ],
          "topics": [
            "koutoubia"
          ]
        },
        {
          "id": "mar_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants spotted the suspect navigating snake charmers, acrobats, and storyteller rings in the bustling open-air market square of Jemaa el-Fnaa.",
          "hints": [
            "Look in North Africa, between the Atlas Mountains and the Atlantic coast.",
            'The country is Morocco. This is its "Red City", at the foot of the High Atlas.',
            "Jemaa el-Fnaa square fills with storytellers, musicians and food stalls every evening; UNESCO protects its living culture."
          ],
          "topics": [
            "jemaa-el-fnaa"
          ]
        },
        {
          "id": "mar_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect attempted to purchase rare saffron with square silver dirhams minted by the Almohad Caliphate during the 12th century.",
          "hints": [
            "Look in North Africa, on a plain near the Atlas Mountains.",
            "The country is Morocco. Its Red City was the capital of the Almoravid and then the Almohad empires in the 1100s.",
            "The Almohads, who ruled from the Atlantic to Libya, made their silver dirhams square, unlike the round coins of their neighbours."
          ],
          "topics": [
            "almohads"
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
      "altNames": [
        "Siemreab"
      ],
      "clues": [
        {
          "id": "ang_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The suspect was studying temple bas-reliefs commissioned by King Suryavarman II in the early 12th century, portraying the Churning of the Ocean of Milk (Samudra Manthan).",
          "hints": [
            "Look in South-East Asia, near a great lake that swells in the rainy season.",
            "The country is Cambodia. This town is the gateway to the ruins of Angkor, the old Khmer capital.",
            "Suryavarman II built Angkor Wat in the early 1100s for the god Vishnu. Its long walls show gods and demons churning the ocean of milk."
          ],
          "topics": [
            "churning-ocean"
          ]
        },
        {
          "id": "ang_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the runner admiring the more than 200 giant smiling stone faces on the towers of the Bayon Temple.",
          "hints": [
            "Look in South-East Asia, on a flat plain north of a huge lake.",
            "The country is Cambodia. This town sits next to Angkor, the capital of the Khmer Empire.",
            "Jayavarman VII built the Bayon around 1200, at the centre of his walled city, Angkor Thom."
          ],
          "topics": [
            "jayavarman-vii"
          ]
        },
        {
          "id": "ang_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect boarded a long-tail boat toward the Tonlé Sap lake, whose river reverses its flow every rainy season.",
          "hints": [
            "Look in South-East Asia, near the great lake of the Mekong basin.",
            "The country is Cambodia. This town is near the north shore of the Tonlé Sap, beside the temples of Angkor.",
            "In the rainy season the Mekong rises so high that the Tonlé Sap River runs backwards and fills the lake to several times its size."
          ],
          "topics": [
            "tonle-sap"
          ]
        },
        {
          "id": "ang_clue_4",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive was translating inscriptions about 1177, when a Cham fleet sailed up to the Great Lake and sacked the Khmer capital.",
          "hints": [
            "Look in South-East Asia, near a great lake fed by the Mekong.",
            "The country is Cambodia. This town is the gateway to Angkor, the Khmer capital the Cham sacked in 1177.",
            "The Cham came from what is now central Vietnam. After driving them out, Jayavarman VII built strong stone walls around Angkor Thom."
          ],
          "topics": [
            "cham-1177"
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
      "altNames": [
        "Sevilla",
        "Ishbiliya",
        "Hispalis",
        "Sevillian"
      ],
      "clues": [
        {
          "id": "sev_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner was examining shipping manifests of the Casa de la Contratación, which held the crown monopoly on all trade with the New World from 1503 to 1717.",
          "hints": [
            "Look in south-western Europe, on a river that runs to the Atlantic Ocean.",
            "The country is Spain. This inland port in Andalusia, on the Guadalquivir, once controlled all of Spain's trade with the Americas.",
            "The Casa de la Contratación (1503) checked every ship, cargo and passenger going to the New World. Ocean ships sailed up the river to the city."
          ],
          "topics": [
            "casa-contratacion"
          ]
        },
        {
          "id": "sev_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Informants spotted the fugitive climbing the 35 ramps of the Giralda bell tower, designed for the muezzin to ride up on horseback.",
          "hints": [
            "Look in south-western Europe, in a hot river valley near the Atlantic.",
            "The country is Spain. This is the capital of Andalusia, on the Guadalquivir, in the hot south.",
            "The Giralda was the minaret of the Almohad great mosque, built in the 1100s. When a cathedral replaced the mosque, a bell tower was added on top."
          ],
          "topics": [
            "giralda"
          ]
        },
        {
          "id": "sev_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect chartered a caravel slipping down the historic Guadalquivir River toward Sanlúcar de Barrameda and the Atlantic Ocean.",
          "hints": [
            "Look in south-western Europe, on a wide river less than 100 km from the Atlantic.",
            "The country is Spain. This river port in Andalusia, on the Guadalquivir, was the base for Spain's trade with the Americas.",
            "Magellan's ships left the city's river docks in August 1519, then reached the open sea at Sanlúcar in September."
          ],
          "topics": [
            "magellan"
          ]
        },
        {
          "id": "sev_clue_4",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect dropped notes on the 1248 Siege by Ferdinand III of Castile, who used a flotilla of river warships under Ramón de Bonifaz to break the Puente de Barcas.",
          "hints": [
            "Look in south-western Europe, on a river that ships could sail up from the Atlantic.",
            "The country is Spain. This city in Andalusia, on the Guadalquivir, was a great Muslim city for over 500 years, until 1248.",
            "Ramón de Bonifaz's ships broke the bridge of boats across the Guadalquivir, cutting the city off. It surrendered to Ferdinand III later in 1248."
          ],
          "topics": [
            "siege-1248"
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
      "altNames": [
        "Al-Quds",
        "Yerushalayim",
        "Aelia Capitolina"
      ],
      "clues": [
        {
          "id": "jer_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect left annotations regarding the 1099 Siege during the First Crusade led by Godfrey of Bouillon and Raymond of Saint-Gilles.",
          "hints": [
            "Look in the Middle East, in hills between the Mediterranean Sea and the Dead Sea.",
            "The flight list shows it under Israel. This ancient walled city is holy to Jews, Christians and Muslims.",
            "The First Crusade set out in 1096 to capture this city. The crusaders took it on July 15, 1099, and made it the capital of a crusader kingdom."
          ],
          "topics": [
            "first-crusade"
          ]
        },
        {
          "id": "jer_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses spotted the runner inspecting the octagonal plan and Byzantine mosaics of the Dome of the Rock built by Umayyad Caliph Abd al-Malik in 691 CE.",
          "hints": [
            "Look in the Middle East, in hills about 60 km from the Mediterranean.",
            "The flight list shows it under Israel. This hill city has been fought over and rebuilt many times in 3,000 years.",
            "The Dome of the Rock stands on the Temple Mount: sacred to Jews as the site of the ancient Temple, and to Muslims as the Noble Sanctuary."
          ],
          "topics": [
            "dome-of-the-rock"
          ]
        },
        {
          "id": "jer_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect was seen walking the Via Dolorosa near the Damascus Gate in the Ottoman stone walls of the Old City.",
          "hints": [
            "Look in the Middle East, in hills west of the Dead Sea.",
            "The flight list shows it under Israel. Its walled Old City is split into Jewish, Christian, Muslim and Armenian Quarters.",
            "The Via Dolorosa is the path Christians believe Jesus walked to his crucifixion. The Ottoman sultan Suleiman built the walls in the 1530s."
          ],
          "topics": [
            "via-dolorosa"
          ]
        },
        {
          "id": "jer_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": 'The fugitive carried a silver shekel stamped with a chalice and the paleo-Hebrew words "the Holy", struck by rebels in the First Jewish Revolt (66–73 CE).',
          "hints": [
            "Look in the Middle East, in the hills between the Mediterranean and the Dead Sea.",
            "The flight list shows it under Israel. In 70 CE a Roman army under Titus captured this city and destroyed its Temple.",
            "The rebels struck these shekels in the city they held. The full words on the coin named the city and called it holy."
          ],
          "topics": [
            "jewish-revolt"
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
      "altNames": [
        "Leningrad",
        "Petrograd",
        "Sankt-Peterburg",
        "Saint Petersburg",
        "St Petersburg",
        "Petersburg"
      ],
      "clues": [
        {
          "id": "stp_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The suspect was researching Peter the Great's 1703 foundation of the Peter and Paul Fortress on Zayachy Island during the Great Northern War against Sweden.",
          "hints": [
            "Look in northern Europe, at the eastern end of the Gulf of Finland, on the Baltic Sea.",
            "The country is Russia. Peter the Great founded this city in 1703, and it was the capital until 1918.",
            "Peter took the Neva delta from Sweden in the Great Northern War and built a fortress on Hare Island (Zayachy) to guard it."
          ],
          "topics": [
            "peter-the-great"
          ]
        },
        {
          "id": "stp_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Informants saw the fugitive photographing the green-and-white baroque front of the Winter Palace, designed by Bartolomeo Rastrelli.",
          "hints": [
            "Look in northern Europe, on a river delta by the Baltic Sea.",
            'The country is Russia. Its former capital on the Neva is famous for "white nights" in June, when it never gets fully dark.',
            "Rastrelli built the Winter Palace for the tsars in the 1750s. Today it is part of the Hermitage, one of the world's largest museums."
          ],
          "topics": [
            "rastrelli"
          ]
        },
        {
          "id": "stp_clue_3",
          "category": "battle",
          "difficulty": "scholar",
          "text": 'The runner possessed military journals from the 872-day WWII siege, tracking rations distributed across the frozen Lake Ladoga "Road of Life".',
          "hints": [
            "Look in northern Europe, between a huge lake and the Gulf of Finland.",
            "The country is Russia. Its second-largest city had a different name in Soviet times and was besieged for 872 days in World War II.",
            'From 1941 to 1944 the city was cut off. In winter, trucks drove food across frozen Lake Ladoga on the "Road of Life".'
          ],
          "topics": [
            "road-of-life"
          ]
        },
        {
          "id": "stp_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect booked a hydrofoil along the Neva River heading to the fountain cascades of Peterhof on the Gulf of Finland.",
          "hints": [
            "Look in northern Europe, where a short, wide river flows into the Gulf of Finland.",
            "The country is Russia. Its second-largest city, built on the islands of the Neva delta, was the tsars' capital for about 200 years.",
            "Peterhof, the tsars' summer residence on the Gulf of Finland, has more than 150 fountains, and fast hydrofoil boats run there from the city."
          ],
          "topics": [
            "neva",
            "peterhof"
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
      "altNames": [
        "Habana",
        "La Habana"
      ],
      "clues": [
        {
          "id": "hav_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive left notes on the 1762 siege, when British forces under Admiral George Pocock and the Earl of Albemarle stormed Morro Castle.",
          "hints": [
            "Look in the Caribbean, off North America, on the north coast of the region's largest island.",
            "The country is Cuba. This is its capital, a port facing the Straits of Florida.",
            "Britain held this Spanish port for about eleven months, then gave it back to Spain in 1763 in exchange for Florida."
          ],
          "topics": [
            "siege-1762"
          ]
        },
        {
          "id": "hav_clue_2",
          "category": "geography",
          "difficulty": "detective",
          "text": "The runner asked about the Flota de Indias (the Spanish treasure fleet) gathering in a bottle-shaped bay before catching the Gulf Stream.",
          "hints": [
            "Look in the Caribbean, off North America, near where the Gulf Stream flows out to the Atlantic.",
            "The country is Cuba. Its capital has a deep bay with a narrow mouth, guarded by forts on both sides.",
            "Each year the treasure fleets met in this bay, then rode the Gulf Stream through the Straits of Florida toward Spain."
          ],
          "topics": [
            "treasure-fleets"
          ]
        },
        {
          "id": "hav_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "Witnesses saw the suspect walking along the seawall of the Malecón toward the 16th-century Castillo de la Real Fuerza.",
          "hints": [
            "Look in the Caribbean, off North America, on a large island.",
            "The country is Cuba. Its capital's old town, full of colourful colonial buildings, is a World Heritage Site.",
            "The Castillo de la Real Fuerza was finished in the 1570s. The Malecón seawall runs about 8 km along the shore."
          ],
          "topics": [
            "real-fuerza"
          ]
        },
        {
          "id": "hav_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The runner visited El Templete, built where (tradition says) the city's first Mass was held under a ceiba tree in 1519.",
          "hints": [
            "Look in the Caribbean, off North America, less than 200 km from Florida.",
            "The country is Cuba. The Spanish founded its capital at its present spot in 1519.",
            "El Templete (1828) marks the ceiba tree where, tradition says, the town's first Mass and first council were held in 1519."
          ],
          "topics": [
            "el-templete"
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
      "altNames": [
        "Peking",
        "Peiping",
        "Beiping",
        "Khanbaliq",
        "Dadu"
      ],
      "clues": [
        {
          "id": "bei_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The suspect was studying imperial edicts of the Yongle Emperor, who moved the Ming capital north from Nanjing and oversaw the construction of the Forbidden City between 1406 and 1420.",
          "hints": [
            "Look in East Asia, at the northern edge of a great plain, with mountains to the north and west.",
            "The country is China. This is its capital today, in the north of the country.",
            "The Yongle Emperor moved the Ming capital north from Nanjing. His palace, the Forbidden City, was finished in 1420."
          ],
          "topics": [
            "yongle"
          ]
        },
        {
          "id": "bei_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Informants spotted the fugitive at the Hall of Prayer for Good Harvests in the Temple of Heaven, famous for being built without nails.",
          "hints": [
            "Look in East Asia, on a plain ringed by mountains to the north and west.",
            "The country is China. This is its capital today, where Ming and Qing emperors ruled for about 500 years.",
            "The emperors came to the Temple of Heaven every year to pray for good harvests."
          ],
          "topics": [
            "temple-of-heaven"
          ]
        },
        {
          "id": "bei_clue_3",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner was reading about the 1900 Siege of the International Legations during the Boxer Rebellion, defended for 55 days.",
          "hints": [
            "Look in East Asia, on a wide, flat northern plain, with mountains to the north and west.",
            "The country is China. This is its capital today, with Tiananmen Square and the old imperial palace at its heart.",
            "In 1900 Boxer fighters besieged the foreign embassies' quarter of the capital for 55 days, until an army from eight nations arrived."
          ],
          "topics": [
            "boxer-rebellion"
          ]
        },
        {
          "id": "bei_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "The suspect hired a vehicle heading north toward Juyongguan pass, an ancient fortified gatehouse along the mountain spine of the Great Wall.",
          "hints": [
            "Look in East Asia, on a plain just south of the mountains where the Great Wall runs.",
            "The country is China. This is its capital today, about an hour's drive from the Great Wall.",
            "Juyongguan Pass, about 50 km north-west of the capital, guarded the road from the Mongolian plateau."
          ],
          "topics": [
            "juyongguan"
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
      "altNames": [
        "Praha",
        "Prag"
      ],
      "clues": [
        {
          "id": "pra_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The fugitive was researching the Second Defenestration of May 23, 1618, when Protestant nobles threw Catholic regents out of a castle window into a dung heap, starting the Thirty Years' War.",
          "hints": [
            "Look in central Europe, on a river that flows north into the Elbe.",
            "The country is Czechia (the Czech Republic). This is its capital, once the capital of the Kingdom of Bohemia.",
            "The regents survived the fall. The revolt of the Bohemian nobles grew into the Thirty Years' War (1618 to 1648)."
          ],
          "topics": [
            "defenestrations",
            "thirty-years-war"
          ]
        },
        {
          "id": "pra_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "A witness saw the runner waiting for the mechanical hourly show of the Apostles on the 1410 Astronomical Clock (Orloj) on the Old Town Hall.",
          "hints": [
            "Look in central Europe, in the heart of the old Kingdom of Bohemia.",
            'The country is Czechia. Its capital is called the "City of a Hundred Spires".',
            "The astronomical clock on the Old Town Hall dates from 1410. Every hour, figures of the twelve Apostles parade past two little windows."
          ],
          "topics": [
            "orloj"
          ]
        },
        {
          "id": "pra_clue_3",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect left alchemy notes linked to Edward Kelley and John Dee, who worked at the court of Emperor Rudolf II.",
          "hints": [
            "Look in central Europe, on a river in the old Kingdom of Bohemia.",
            "The country is Czechia. Emperor Rudolf II moved his court to its capital in 1583.",
            "Rudolf loved art and science: the astronomers Tycho Brahe and Johannes Kepler worked at his court."
          ],
          "topics": [
            "rudolf-ii"
          ]
        },
        {
          "id": "pra_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants spotted the suspect crossing the 14th-century Gothic stone bridge flanked by 30 statues of saints over the River Vltava.",
          "hints": [
            "Look in central Europe, on a river that winds through the old Kingdom of Bohemia.",
            "The country is Czechia. Its capital is on the Vltava River, with a huge castle on a hill.",
            "Emperor Charles IV began the stone bridge in 1357. The statues of saints were added from the late 1600s on."
          ],
          "topics": [
            "charles-iv"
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
      "altNames": [
        "Unguja",
        "Zanzibari"
      ],
      "clues": [
        {
          "id": "zan_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was reading about Sultan Said bin Sultan of Oman, who in 1840 permanently relocated his imperial capital from Muscat to this Indian Ocean island to control clove plantations.",
          "hints": [
            "Look in East Africa, on an island in the Indian Ocean, just south of the equator.",
            "The country is Tanzania. This island town was the capital of the sultans of Oman, and later of their own sultanate.",
            "Said bin Sultan moved his court from Muscat in 1840 and filled the island with clove farms; it became the world's top clove grower."
          ],
          "topics": [
            "said-bin-sultan"
          ]
        },
        {
          "id": "zan_clue_2",
          "category": "battle",
          "difficulty": "detective",
          "text": "The runner possessed logs from the 38-minute war of August 27, 1896, between Britain and the island's sultan, often called the shortest war in history.",
          "hints": [
            "Look in East Africa, on an island in the Indian Ocean.",
            "The country is Tanzania. This island town was ruled by sultans until 1964.",
            "British warships shelled the sultan's palace on the waterfront. The war lasted between 38 and 45 minutes."
          ],
          "topics": [
            "shortest-war"
          ]
        },
        {
          "id": "zan_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "Witnesses spotted the suspect photographing the intricately carved coral-rag buildings and brass-studded wooden doors of Stone Town.",
          "hints": [
            "Look in East Africa, on an island off the coast, in the Indian Ocean.",
            "The country is Tanzania. The old Stone Town on this island is a World Heritage Site that mixes Swahili, Arab, Indian and European building styles.",
            "Its carved wooden doors showed a family's wealth. The brass studs are said to copy Indian doors made to stop elephants."
          ],
          "topics": [
            "swahili-towns"
          ]
        },
        {
          "id": "zan_clue_4",
          "category": "geography",
          "difficulty": "scholar",
          "text": "The runner booked a dhow passage across the strait to the mainland on the Kaskazi, the northeast monsoon wind.",
          "hints": [
            "Look in East Africa, on an island in the Indian Ocean, about 35 km off the coast.",
            "The country is Tanzania. In the 1800s this island was the busiest trading port of the Swahili coast.",
            "From about December to March the Kaskazi blows from the north-east, bringing dhows from Arabia and India. The Kusi blows them home later in the year."
          ],
          "topics": [
            "monsoon-winds"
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
      "altNames": [
        "Cartagena de Indias"
      ],
      "clues": [
        {
          "id": "car_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect was studying the 1741 siege where one-eyed, one-legged Spanish Admiral Blas de Lezo drove off Admiral Edward Vernon's huge British fleet.",
          "hints": [
            "Look in South America, on its Caribbean coast.",
            "The country is Colombia. This walled port was Spain's main fortress on the Caribbean coast of South America.",
            "Vernon had medals struck early to celebrate a victory, but the siege failed and his fleet sailed away."
          ],
          "topics": [
            "blas-de-lezo"
          ]
        },
        {
          "id": "car_clue_2",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive in the tunnels under the Castillo San Felipe de Barajas.",
          "hints": [
            "Look in South America, on the Caribbean Sea.",
            "The country is Colombia. Its old walled port city on the Caribbean is a World Heritage Site.",
            "The Castillo San Felipe de Barajas sits on a hill above the city, with tunnels beneath so soldiers could move unseen."
          ],
          "topics": [
            "san-felipe"
          ]
        },
        {
          "id": "car_clue_3",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The runner wanted diving charts for the sunken galleon San José, which sank in 1708 carrying gold, silver and emeralds.",
          "hints": [
            "Look in South America, on the Caribbean coast, about 10° north of the equator.",
            "The country is Colombia. Spanish treasure ships stopped at this walled Caribbean port on their way to Spain.",
            "The galleon San José sank in a battle with British ships in 1708, near the Rosario Islands. Its wreck was found in 2015."
          ],
          "topics": [
            "san-jose"
          ]
        },
        {
          "id": "car_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants traced the suspect through the Puerta del Reloj (Clock Tower Gate) into the colonial walled center facing the Caribbean Sea.",
          "hints": [
            "Look in South America, on the Caribbean Sea.",
            "The country is Colombia. This Caribbean port's old town is ringed by about 11 km of stone walls.",
            "The Clock Tower Gate was the main way into the walled city. Its clock was added in the 1800s."
          ],
          "topics": [
            "clock-tower-gate"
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
      "altNames": [
        "Addis",
        "Finfinne"
      ],
      "clues": [
        {
          "id": "add_clue_1",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner possessed maps of the March 1, 1896 Battle of Adwa, where Emperor Menelik II and Empress Taytu Betul decisively defeated Italian colonial armies.",
          "hints": [
            "Look in East Africa, on a high plateau in the Horn of Africa.",
            "The country is Ethiopia. This is its capital, one of the highest capitals in the world, at about 2,350 m.",
            "At Adwa (1896) Emperor Menelik II's army beat an Italian army, and the country stayed free. He ruled from this capital, which he had founded."
          ],
          "topics": [
            "adwa"
          ]
        },
        {
          "id": "add_clue_2",
          "category": "dynasty",
          "difficulty": "detective",
          "text": 'The suspect was reading the 14th-century national epic Kebra Nagast ("Glory of the Kings"), tracing the descent of the emperors from King Solomon and the Queen of Sheba (Makeda).',
          "hints": [
            "Look in East Africa, in the highlands of the Horn of Africa.",
            "The country is Ethiopia. Its capital is the home of the African Union.",
            "The Kebra Nagast tells how Menelik I, son of Solomon and the Queen of Sheba, began the line of emperors. The last, Haile Selassie, ruled until 1974."
          ],
          "topics": [
            "kebra-nagast"
          ]
        },
        {
          "id": "add_clue_3",
          "category": "geography",
          "difficulty": "rookie",
          "text": 'Witnesses saw the fugitive visiting the fossil cast of "Lucy" (Dinkinesh), the 3.2-million-year-old Australopithecus afarensis at the National Museum.',
          "hints": [
            "Look in East Africa, in highlands near the Great Rift Valley.",
            "The country is Ethiopia. This is its capital, about 2,350 m up in the central highlands.",
            "Lucy was found in 1974 in the Afar region. Her real bones are kept safe in the capital's National Museum, with a cast on show."
          ],
          "topics": [
            "lucy"
          ]
        },
        {
          "id": "add_clue_4",
          "category": "dynasty",
          "difficulty": "detective",
          "text": 'The suspect studied how Emperor Menelik II and Empress Taytu founded a new capital by hot springs in 1886; Taytu named it "New Flower".',
          "hints": [
            "Look in East Africa, on a high plateau near the middle of the Horn of Africa.",
            "The country is Ethiopia. Its capital, in the central highlands, is the home of the African Union.",
            "Taytu liked the hot springs below the Entoto hills. Eucalyptus trees from Australia were planted to give the new city firewood."
          ],
          "topics": [
            "menelik-taytu"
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
      "altNames": [
        "Reykjavík"
      ],
      "clues": [
        {
          "id": "rey_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was consulting the Landnámabók (Book of Settlement), detailing how Ingólfr Arnarson threw his high-seat pillars (öndvegissúlur) into the sea to determine his landing.",
          "hints": [
            "Look in northern Europe, on an island in the North Atlantic, just south of the Arctic Circle.",
            "The country is Iceland. This is its capital, the northernmost capital of a country in the world.",
            `Ingólfr Arnarson settled here around 874. The city's name means "smoky bay", from the steam of its hot springs.`
          ],
          "topics": [
            "landnamabok"
          ]
        },
        {
          "id": "rey_clue_2",
          "category": "geography",
          "difficulty": "detective",
          "text": "Informants spotted the runner visiting Þingvellir, where the Eurasian and North American tectonic plates drift apart and the Alþingi parliament was founded in 930 CE.",
          "hints": [
            "Look in northern Europe, on a volcanic island in the North Atlantic.",
            "The country is Iceland. Its capital heats most of its homes with water from hot springs.",
            "Þingvellir, about 40 km to the east, is where the Alþingi first met in 930, and where the North American and Eurasian plates pull apart."
          ],
          "topics": [
            "althing"
          ]
        },
        {
          "id": "rey_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "Witnesses saw the suspect gazing up at the 74-meter expressionist tower of Hallgrímskirkja, designed to mimic hexagonal basalt lava columns.",
          "hints": [
            "Look in northern Europe, on an island between Greenland and Norway.",
            "The country is Iceland. This is its small capital, home to about a third of the country's people.",
            "Hallgrímskirkja took 41 years to build (1945 to 1986). Its shape copies the columns that form when lava cools."
          ],
          "topics": [
            "basalt-columns"
          ]
        },
        {
          "id": "rey_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect sought a vellum folio of the Flateyjarbók containing the Grænlendinga saga, which chronicles Leif Erikson’s expedition to Vinland (North America) around 1000 CE.",
          "hints": [
            "Look in northern Europe, on an island in the North Atlantic.",
            "The country is Iceland. Its capital keeps the old saga manuscripts at the Árni Magnússon Institute.",
            "Flateyjarbók is the largest medieval Icelandic manuscript. Denmark returned it to the country in 1971."
          ],
          "topics": [
            "sagas"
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
      "altNames": [
        "Kashi",
        "Kasi",
        "Benares",
        "Banaras"
      ],
      "clues": [
        {
          "id": "var_clue_1",
          "category": "geography",
          "difficulty": "detective",
          "text": "The suspect took a wooden rowboat at dawn along the crescent-shaped western bank of the sacred Ganges River between the Varuna and Assi tributaries.",
          "hints": [
            "Look in South Asia, on the western bank of a great holy river, on the northern plains.",
            "The country is India. This holy city on the Ganges is one of the oldest lived-in cities in the world.",
            "The city's name is said to come from the Varuna and Assi streams, which meet the Ganges at its north and south ends."
          ],
          "topics": [
            "ganges"
          ]
        },
        {
          "id": "var_clue_2",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The runner visited the Deer Park at nearby Sarnath, where the Buddha is said to have given his first sermon.",
          "hints": [
            "Look in South Asia, on the plains of a great holy river.",
            "The country is India. This holy Hindu city on the Ganges is where many come to die and be cremated.",
            `Sarnath is about 10 km away. The Buddha's first sermon there is called "turning the wheel of the Dharma".`
          ],
          "topics": [
            "sarnath"
          ]
        },
        {
          "id": "var_clue_3",
          "category": "architecture",
          "difficulty": "rookie",
          "text": "Witnesses observed the fugitive observing the evening Ganga Aarti fire ceremony at Dashashwamedh Ghat.",
          "hints": [
            "Look in South Asia, on the banks of a holy river.",
            "The country is India. This holy city has more than 80 ghats (stone steps) down to the Ganges.",
            "Each evening priests at Dashashwamedh Ghat wave big brass lamps to honour the river goddess Ganga."
          ],
          "topics": [
            "ganga-aarti"
          ]
        },
        {
          "id": "var_clue_4",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect paid for rare books with punch-marked silver karshapana coins, some of the oldest coins of India, from an ancient kingdom on the middle Ganges.",
          "hints": [
            "Look in South Asia, on the plains of a great holy river.",
            "The country is India. This holy Ganges city was the capital of one of the sixteen great kingdoms (Mahajanapadas) around 600 BCE.",
            "Karshapanas were pieces of silver stamped with small symbols, one punch at a time, from about the 500s BCE."
          ],
          "topics": [
            "karshapanas"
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
      "altNames": [
        "Raqmu",
        "Petraea"
      ],
      "clues": [
        {
          "id": "pet_clue_1",
          "category": "architecture",
          "difficulty": "detective",
          "text": "The fugitive was seen entering the narrow 1.2-kilometer Siq fissure gorge leading straight to the Corinthian-style facade of Al-Khazneh (The Treasury).",
          "hints": [
            "Look in the Middle East, in desert mountains east of the long rift valley that runs south from the Dead Sea.",
            "The country is Jordan. This ruined city, carved into red sandstone cliffs, was the capital of the Nabataeans.",
            "The Siq is a narrow crack in the rock about 1.2 km long. At its end the Treasury's front is carved straight into the cliff."
          ],
          "topics": [
            "nabataeans"
          ]
        },
        {
          "id": "pet_clue_2",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner was studying records of King Aretas IV Philopatris (9 BCE–40 CE), under whose reign the Nabataeans perfected subterranean terracotta conduits for water conservation.",
          "hints": [
            "Look in the Middle East, in dry mountains between the Dead Sea and the Red Sea.",
            "The country is Jordan. This rose-red rock city was the capital of the Nabataean kingdom.",
            "Nabataean engineers cut channels and laid clay pipes to catch flash floods and bring spring water into the city. Under Aretas IV it was at its richest."
          ],
          "topics": [
            "aretas-iv"
          ]
        },
        {
          "id": "pet_clue_3",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The suspect left notes on the 106 CE annexation by Roman Emperor Trajan, who turned this kingdom into the province of Arabia.",
          "hints": [
            "Look in the Middle East, in the desert south of the Dead Sea.",
            "The country is Jordan. This city of tombs cut into rock was the Nabataean capital until the Roman Empire took it over.",
            "Trajan made the kingdom a province in 106 CE. A colonnaded street from Roman times still runs through the city."
          ],
          "topics": [
            "trajan-arabia"
          ]
        },
        {
          "id": "pet_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants spotted the suspect buying pure frankincense and myrrh along the ancient King's Highway route in Jordan.",
          "hints": [
            "Look in the Middle East, along an old trade road through desert mountains.",
            "The country is Jordan. This ancient city of the Nabataeans is cut into rose-red cliffs.",
            "Caravans carrying incense from southern Arabia passed through here, and the Nabataeans grew rich taxing them."
          ],
          "topics": [
            "kings-highway"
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
      "altNames": [
        "Berliner"
      ],
      "clues": [
        {
          "id": "ber_clue_1",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses spotted the suspect studying the reconstructed Ishtar Gate and the Processional Way of Babylon inside the Pergamon Museum.",
          "hints": [
            "Look in central Europe, beside a river on the flat North European Plain.",
            "The country is Germany. This is its capital, on the River Spree.",
            "The Pergamon Museum stands on Museum Island in the Spree, with the blue-tiled Ishtar Gate from ancient Babylon inside."
          ],
          "topics": [
            "ishtar-gate"
          ]
        },
        {
          "id": "ber_clue_2",
          "category": "battle",
          "difficulty": "scholar",
          "text": 'The runner had maps of the 1948–1949 Airlift (Operation Vittles), when Allied "Raisin Bombers" landed at Tempelhof Airport around the clock.',
          "hints": [
            "Look in central Europe, on the North European Plain.",
            "The country is Germany. Its capital was split in two by a wall from 1961 to 1989.",
            "In 1948 the Soviets blocked the roads into the western half of the city. For about 11 months, planes flew in food and coal instead."
          ],
          "topics": [
            "airlift"
          ]
        },
        {
          "id": "ber_clue_3",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The suspect had papers on Frederick the Great of Prussia (Old Fritz), who played flute concertos at Sanssouci and transformed his state into a European superpower.",
          "hints": [
            "Look in central Europe, on a river that flows into the Havel.",
            "The country is Germany. Its capital was once the capital of the Kingdom of Prussia.",
            "Frederick the Great (ruled 1740 to 1786) spent his summers at Sanssouci, his palace in Potsdam, next to the capital."
          ],
          "topics": [
            "frederick-great"
          ]
        },
        {
          "id": "ber_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants saw the fugitive walking through the neoclassical sandstone triumphal arch crowned by Schadow's bronze Quadriga.",
          "hints": [
            "Look in central Europe, on the River Spree.",
            "The country is Germany. This is its capital, where the Wall fell in 1989.",
            "The Brandenburg Gate (1791) stood right beside the Wall. Schadow's Quadriga on top is a chariot pulled by four horses."
          ],
          "topics": [
            "quadriga",
            "the-wall"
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
      "altNames": [
        "Hanyang",
        "Hanseong",
        "Keijo",
        "Gyeongseong"
      ],
      "clues": [
        {
          "id": "seo_clue_1",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The fugitive was examining the 1446 Hunminjeongeum manuscript, in which King Sejong the Great introduced the Hangul phonetic alphabet to liberate commoners from classical Chinese characters.",
          "hints": [
            "Look in East Asia, on a mountainous peninsula on the Pacific side of the continent.",
            "The country is South Korea. This is its capital, on the Han River, the capital of the Joseon kings from 1394.",
            "King Sejong had Hangul made so that ordinary people could learn to read and write. His statue sits in Gwanghwamun Plaza."
          ],
          "topics": [
            "hangul"
          ]
        },
        {
          "id": "seo_clue_2",
          "category": "battle",
          "difficulty": "scholar",
          "text": "The runner had books on Admiral Yi Sun-sin, whose armored Turtle Ships fought Hideyoshi's fleets in the 1592–1598 Imjin War. His statue stands in Gwanghwamun Plaza.",
          "hints": [
            "Look in East Asia, on a mountainous peninsula.",
            "The country is South Korea. Its capital on the Han River, with its suburbs, holds about half of the country's people.",
            "Admiral Yi's turtle ships won battle after battle in the Imjin War. His statue stands in Gwanghwamun Plaza, in front of Sejong's."
          ],
          "topics": [
            "yi-sun-sin"
          ]
        },
        {
          "id": "seo_clue_3",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the suspect walking the stone ramparts of an 18.6-kilometer fortress wall that links four mountains around an old royal capital.",
          "hints": [
            "Look in East Asia, on a peninsula, in a basin ringed by mountains.",
            "The country is South Korea. Its capital was the seat of the Joseon kings from 1394 to 1910.",
            "King Taejo, founder of the Joseon dynasty, built the wall in 1396 along four mountains around his new capital."
          ],
          "topics": [
            "joseon"
          ]
        },
        {
          "id": "seo_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants reported the runner crossing the wide bridges of the Han River heading towards the Cheonggyecheon stream promenade.",
          "hints": [
            "Look in East Asia, on a wide river near the west coast of a peninsula.",
            "The country is South Korea. This is its capital, split in two by the Han River.",
            "The Cheonggyecheon was a stream buried under a road and a highway. It was opened up again as a park in 2005."
          ],
          "topics": [
            "cheonggyecheon"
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
      "altNames": [
        "Kaapstad",
        "iKapa"
      ],
      "clues": [
        {
          "id": "cpt_clue_1",
          "category": "geography",
          "difficulty": "detective",
          "text": 'The suspect stood atop a flat-topped sandstone mountain shrouded by a dense orographic cloud layer known locally as the "Tablecloth".',
          "hints": [
            "Look at the far south-western tip of Africa, beside the Atlantic Ocean.",
            "The country is South Africa. This port city lies below a flat-topped mountain beside Table Bay.",
            "When the south-east wind blows, cloud spills over the flat top like a tablecloth."
          ],
          "topics": [
            "table-mountain"
          ]
        },
        {
          "id": "cpt_clue_2",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner had logs from Jan van Riebeeck’s 1652 arrival on behalf of the Dutch East India Company (VOC) to establish a refreshment station for spice ships.",
          "hints": [
            "Look at the southern tip of Africa, on the old sea route between Europe and Asia.",
            "The country is South Africa. This port city was the first European town in southern Africa.",
            "In 1652 Jan van Riebeeck set up a station for the Dutch East India Company to give passing ships fresh food and water."
          ],
          "topics": [
            "voc"
          ]
        },
        {
          "id": "cpt_clue_3",
          "category": "architecture",
          "difficulty": "scholar",
          "text": "Witnesses spotted the fugitive examining the pentagonal star bastion of the Castle of Good Hope, built between 1666 and 1679.",
          "hints": [
            "Look in the south-west corner of Africa, on a bay of the Atlantic.",
            'The country is South Africa. This port is called the "Mother City": it is the oldest city in the country.',
            "The Castle of Good Hope (1666 to 1679) is a five-pointed star fort, so guns on each point could cover the walls."
          ],
          "topics": [
            "star-forts"
          ]
        },
        {
          "id": "cpt_clue_4",
          "category": "numismatics_culture",
          "difficulty": "rookie",
          "text": "Informants overheard the runner mention boarding a ferry toward the prison island where Nelson Mandela was held for 18 of his 27 years.",
          "hints": [
            "Look at the southern tip of Africa, beside the Atlantic Ocean.",
            "The country is South Africa. This is the port city below Table Mountain.",
            "Nelson Mandela spent 18 of his 27 prison years on Robben Island. He became the country's president in 1994."
          ],
          "topics": [
            "mandela"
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
      "altNames": [
        "Krung Thep"
      ],
      "clues": [
        {
          "id": "bkk_clue_1",
          "category": "architecture",
          "difficulty": "detective",
          "text": "Witnesses saw the fugitive admiring the tall central spire (prang) of Wat Arun, covered in colorful porcelain and seashells, on the west bank of the Chao Phraya.",
          "hints": [
            "Look in South-East Asia, on a wide river near where it flows into the sea.",
            "The country is Thailand. This is its capital, on the Chao Phraya River.",
            "Wat Arun, the Temple of Dawn, stands on the west bank. Its spire is covered in bits of Chinese porcelain."
          ],
          "topics": [
            "wat-arun"
          ]
        },
        {
          "id": "bkk_clue_2",
          "category": "dynasty",
          "difficulty": "scholar",
          "text": "The runner studied the royal ritual of King Rama I moving the capital across the river from Thonburi to establish the Chakri dynasty on Rattanakosin Island in 1782.",
          "hints": [
            "Look in South-East Asia, on a river delta near the sea.",
            "The country is Thailand. Its capital has been the seat of the Chakri kings since 1782.",
            "Rama I moved the capital across the Chao Phraya from Thonburi to the east bank and built the royal palace there."
          ],
          "topics": [
            "chakri"
          ]
        },
        {
          "id": "bkk_clue_3",
          "category": "numismatics_culture",
          "difficulty": "scholar",
          "text": "The suspect attempted to acquire royal miniature robes that are changed three times a year by the reigning monarch to dress the Emerald Buddha for hot, rainy, and cool seasons.",
          "hints": [
            "Look in South-East Asia, on a low, flat river plain.",
            "The country is Thailand. Its capital is home to the country's most sacred statue, the Emerald Buddha.",
            "The king changes the statue's gold robes three times a year. It is carved from green stone (jade or jasper), not emerald."
          ],
          "topics": [
            "emerald-buddha"
          ]
        },
        {
          "id": "bkk_clue_4",
          "category": "geography",
          "difficulty": "rookie",
          "text": "Informants reported the suspect speeding away on a long-tail boat through the canal network (khlongs) of the Chao Phraya River.",
          "hints": [
            "Look in South-East Asia, on a river crossed by many canals.",
            "The country is Thailand. Its capital on the Chao Phraya was once a city of canals.",
            "The khlongs were dug for trade and travel. Floating markets still sell food from boats."
          ],
          "topics": [
            "khlongs"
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
  var hintCost = (p) => (p.hints || []).length + 1;
  var hintKey = (clue, tier) => `${clue}:${tier}`;
  var hintPaid = (p, clue, tier) => (p.hints || []).includes(hintKey(clue, tier));
  var BOT_HINT_MAX = 2;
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
      score: 0,
      hints: [],
      hintHours: 0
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
      case "hint": {
        const k = clueById(a.clue);
        if (!k || !p.notes.some((n) => n.clue === a.clue)) return "You have no such clue.";
        if (!Number.isInteger(a.tier) || a.tier < 0 || a.tier >= k.hints.length) return "No such hint.";
        if (hintPaid(p, a.clue, a.tier)) return "You already have this hint: reading it again is free.";
        if (a.tier > 0 && !hintPaid(p, a.clue, a.tier - 1)) return "Open the hints in order.";
        return null;
      }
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
    for (const n of p.notes.filter((n2) => n2.leg === p.at && !n2.clue.startsWith("final:"))) {
      const k = clueById(n.clue);
      if (!k) continue;
      const tier = k.hints.findIndex((_, t) => !hintPaid(p, n.clue, t));
      if (tier >= 0) out.push({ t: "hint", clue: n.clue, tier });
    }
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
      case "hint": {
        const h = hintCost(p);
        p.hints = [...p.hints || [], hintKey(a.clue, a.tier)];
        p.hintHours = (p.hintHours || 0) + h;
        st.fx.push({ k: "hint", p: pid, clue: a.clue, tier: a.tier, h, n: p.hints.length });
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
      players: st.players.map((p) => ({ name: p.name, bot: p.bot, status: p.status, hours: p.hours, score: p.score, stops: p.at + 1, hints: (p.hints || []).length, hintHours: p.hintHours || 0 }))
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
        p.hints = (p.hints || []).map(() => "?");
      }
    });
    v.fx = v.fx.filter((f) => f.k !== "interview" || f.p === pid).map((f) => f.k === "hint" && f.p !== pid ? __spreadProps(__spreadValues({}, f), { clue: "" }) : f);
    return v;
  }
  function readRoll(v, pid, clue) {
    return rand({ rng: hash(`${v.botSeed}:read:${pid}:${clue}`) | 0 });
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
    const here = me.notes.filter((n) => n.leg === me.at);
    const reads = here.map((n) => readRoll(v, pid, n.clue) < me.skill);
    if (here.length && !reads.some(Boolean)) {
      const n = here[0], k = clueById(n.clue);
      const next = k ? [0, 1].find((t) => t < k.hints.length && !hintPaid(me, n.clue, t)) : void 0;
      if (next !== void 0 && (me.hints || []).length < BOT_HINT_MAX && me.hours - hintCost(me) > 12) return { t: "hint", clue: n.clue, tier: next };
    }
    const votes = {};
    here.forEach((n, i) => {
      const truth = cityOfClue(n.clue);
      const hinted = hintPaid(me, n.clue, 1);
      const read = truth && open.includes(truth) && (reads[i] || hinted) ? truth : open[Math.floor(botRand(v, pid, 20 + i) * open.length)];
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
