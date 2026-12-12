// The Atlas reference pages ("topics"): the battles, rivers, rulers and buildings in the clues. A witness's name chips
// open one of these pages, never a city page, and no topic names a game city (tests/facts.js), so the Atlas teaches the
// topic and the player still makes the final link. Rewritten for the teaching hints, Dec 12, 2026.
export interface EncyclopediaEntry {
  id: string;
  title: string;
  category: 'Battle' | 'Dynasty' | 'Architecture' | 'Geography' | 'Numismatics' | 'Artifact' | 'Culture' | 'Astronomy';
  dateOrEra: string;
  summary: string;
}

export const FIELD_ENCYCLOPEDIA: EncyclopediaEntry[] = [
  {
    "id": "ain-jalut",
    "title": "Battle of Ain Jalut",
    "category": "Battle",
    "dateOrEra": "1260",
    "summary": "In 1260 the Mamluk army of Egypt, led by Sultan Qutuz and the general Baibars, beat a Mongol army at Ain Jalut (\"Goliath's Spring\") in the Jezreel Valley of Palestine. It was the first time the Mongols were stopped for good in the west. The Mamluks then ruled Egypt and Syria from their capital on the Nile until 1517."
  },
  {
    "id": "nile-delta",
    "title": "The Nile delta",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "The Nile flows north for about 6,650 km. Just before the Mediterranean it fans out into many channels: the delta, shaped like the Greek letter Δ. Today two main branches are left, Rosetta in the west and Damietta in the east. Egypt's capital stands at the point of the fan, where the narrow valley meets the delta."
  },
  {
    "id": "fatimids",
    "title": "Jawhar and the Fatimids",
    "category": "Dynasty",
    "dateOrEra": "909 to 1171",
    "summary": "The Fatimids were a Shia Muslim dynasty that began in North Africa (today's Tunisia) in 909. In 969 their general Jawhar al-Siqilli (\"the Sicilian\") conquered Egypt and built a walled palace city beside the Nile, which became their capital. They also founded al-Azhar, one of the oldest universities in the world."
  },
  {
    "id": "ibn-tulun",
    "title": "Mosque of Ibn Tulun",
    "category": "Architecture",
    "dateOrEra": "876 to 879",
    "summary": "Ahmad ibn Tulun was sent to govern Egypt for the Abbasid caliphs and made himself almost independent. His mosque, finished in 879, is one of the oldest and largest in Africa still standing as it was built. Its minaret has a stair that spirals round the outside, an idea from Mesopotamia."
  },
  {
    "id": "sicilian-expedition",
    "title": "The Sicilian Expedition",
    "category": "Battle",
    "dateOrEra": "415 to 413 BCE",
    "summary": "During the Peloponnesian War, the Greek city-state with the strongest navy sent a huge fleet to attack Syracuse in Sicily. Its generals argued, Alcibiades went over to Sparta, and by 413 BCE the whole army and fleet were lost. The historian Thucydides told the story."
  },
  {
    "id": "peloponnesian-war",
    "title": "The Peloponnesian War",
    "category": "Battle",
    "dateOrEra": "431 to 404 BCE",
    "summary": "A long war between two Greek powers: Sparta, with the best army on land, and its rival, the great sea power whose fleet sailed from the port of Piraeus. Sparta won in 404 BCE."
  },
  {
    "id": "caryatids",
    "title": "Porch of the Caryatids",
    "category": "Architecture",
    "dateOrEra": "late 400s BCE",
    "summary": "A caryatid is a column carved as a standing woman. Six of them hold up a porch of the Erechtheion, a marble temple on the Acropolis. The six on the temple today are copies; the originals are kept safe in museums."
  },
  {
    "id": "acropolis",
    "title": "The Acropolis",
    "category": "Architecture",
    "dateOrEra": "400s BCE",
    "summary": "An acropolis (\"high city\") is a fortified hilltop. The most famous is a flat limestone rock in the middle of Greece's capital, crowned by the Parthenon, the Erechtheion and other temples of the 400s BCE."
  },
  {
    "id": "owl-coins",
    "title": "Owl coins (tetradrachms)",
    "category": "Numismatics",
    "dateOrEra": "500s to 300s BCE",
    "summary": "A tetradrachm was a silver coin worth four drachmas. The most famous showed the goddess of wisdom on one side and her owl, with an olive sprig, on the other. Silver from the mines at Laurion paid for them, and people all round the Mediterranean trusted them."
  },
  {
    "id": "long-walls",
    "title": "The Long Walls",
    "category": "Geography",
    "dateOrEra": "400s BCE",
    "summary": "Two walls, about 6 km long, joined a Greek city to its harbour at Piraeus on the Saronic Gulf. With them the city could be fed by sea even when an enemy army stood outside. Sparta made the city pull them down in 404 BCE."
  },
  {
    "id": "milvian-bridge",
    "title": "Battle of the Milvian Bridge",
    "category": "Battle",
    "dateOrEra": "October 28, 312 CE",
    "summary": "Constantine beat his rival Maxentius at a stone bridge over the Tiber, just north of the imperial capital. Christian writers said he saw a sign in the sky before the battle (the Chi-Rho). Afterwards he favoured Christians across the empire."
  },
  {
    "id": "tiber",
    "title": "The Tiber River",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "Italy's third-longest river, about 400 km. It rises in the Apennine mountains and flows south through the country's capital to the Tyrrhenian Sea at Ostia, the ancient port."
  },
  {
    "id": "pantheon",
    "title": "The Pantheon",
    "category": "Architecture",
    "dateOrEra": "120s CE",
    "summary": "A round temple rebuilt under Emperor Hadrian. Its concrete dome, 43 metres across, is still the largest unreinforced concrete dome in the world, and the only light comes through the open \"eye\" (oculus) at the top. It has been a church since 609."
  },
  {
    "id": "seven-hills",
    "title": "The Seven Hills",
    "category": "Geography",
    "dateOrEra": "753 BCE (legend)",
    "summary": "Legend says Romulus founded a city on the Palatine Hill in 753 BCE. It grew over seven hills on the east bank of the Tiber: the Aventine, Caelian, Capitoline, Esquiline, Palatine, Quirinal and Viminal."
  },
  {
    "id": "flavian-amphitheatre",
    "title": "Flavian Amphitheatre",
    "category": "Architecture",
    "dateOrEra": "72 to 80 CE",
    "summary": "Emperor Vespasian, of the Flavian family, began this huge oval arena, and his son Titus opened it in 80 CE. It held about 50,000 people for gladiator fights and animal hunts. Today it is called the Colosseum."
  },
  {
    "id": "siege-1453",
    "title": "The siege of 1453",
    "category": "Battle",
    "dateOrEra": "April to May 1453",
    "summary": "Sultan Mehmed II besieged the Byzantine capital for 53 days with huge cannon. A chain blocked the harbour, the Golden Horn, so he had about 70 ships dragged overland on greased logs into it. The city fell on May 29, ending the Byzantine Empire, and became the Ottoman capital."
  },
  {
    "id": "golden-horn",
    "title": "The Golden Horn",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "A curved inlet about 7 km long that branches off the Bosphorus near the Sea of Marmara. It made a deep, sheltered harbour for the great city on the strait."
  },
  {
    "id": "bosphorus",
    "title": "The Bosphorus",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "A strait about 30 km long that joins the Black Sea to the Sea of Marmara, and so to the Mediterranean. Its west bank is in Europe (Thrace) and its east bank in Asia (Anatolia). Turkey's largest city lies on both banks."
  },
  {
    "id": "hagia-sophia",
    "title": "Hagia Sophia",
    "category": "Architecture",
    "dateOrEra": "532 to 537",
    "summary": "Emperor Justinian built this church in about five years. Its dome, about 31 m across, sits on four curved triangles called pendentives, which turn a square base into a circle. It became a mosque in 1453, a museum in 1934 and a mosque again in 2020."
  },
  {
    "id": "hyperpyron",
    "title": "The hyperpyron",
    "category": "Numismatics",
    "dateOrEra": "from 1092",
    "summary": "A gold coin of the Byzantine Empire, first struck under Emperor Alexios I Komnenos in 1092, after the old gold coin had lost its value. The name means \"highly refined\". Most were cup-shaped."
  },
  {
    "id": "onin-war",
    "title": "The Ōnin War",
    "category": "Battle",
    "dateOrEra": "1467 to 1477",
    "summary": "A war between two great samurai families over who would be the next shogun. It was fought street by street in Japan's imperial capital and burned much of it. Afterwards the shogun lost control, and Japan fell into the Sengoku (\"Warring States\") period."
  },
  {
    "id": "emperor-kanmu",
    "title": "Emperor Kanmu",
    "category": "Dynasty",
    "dateOrEra": "781 to 806",
    "summary": "Emperor Kanmu moved Japan's capital twice: to Nagaoka in 784, then in 794 to a new city laid out in a grid between the Kamo and Katsura rivers. It was called the \"Capital of Peace and Tranquility\", and it stayed the emperor's home until 1869."
  },
  {
    "id": "zen-gardens",
    "title": "Zen rock gardens",
    "category": "Architecture",
    "dateOrEra": "1400s",
    "summary": "A karesansui (\"dry landscape\") garden uses raked gravel for water and stones for islands or mountains. The most famous, at the temple of Ryōan-ji, has 15 stones placed so that from any one spot you can see only 14."
  },
  {
    "id": "tale-of-genji",
    "title": "The Tale of Genji",
    "category": "Culture",
    "dateOrEra": "about 1000 CE",
    "summary": "Often called the world's first novel. Murasaki Shikibu, a lady-in-waiting to Empress Shōshi, wrote it at Japan's imperial court around 1000 CE. It tells the life of Prince Genji and has nearly 800 poems."
  },
  {
    "id": "manco-inca",
    "title": "Manco Inca's siege",
    "category": "Battle",
    "dateOrEra": "1536 to 1537",
    "summary": "Manco Inca was made emperor by the Spanish, then rose against them. In 1536 his army besieged the old Inca capital for about ten months, fighting from the fortress of Sacsayhuamán above it. When the siege failed he moved his court to Vilcabamba, in the jungle."
  },
  {
    "id": "sacsayhuaman",
    "title": "Sacsayhuamán",
    "category": "Architecture",
    "dateOrEra": "1400s",
    "summary": "A huge Inca fortress and temple on a hill above the old capital. Its three zigzag walls are built of giant stones, some weighing over 100 tonnes, fitted together without mortar."
  },
  {
    "id": "inca-stonework",
    "title": "Inca stonework",
    "category": "Architecture",
    "dateOrEra": "1400s and 1500s",
    "summary": "Inca masons cut each stone to fit its neighbours so closely that a knife blade cannot slip between them, and they used no mortar. The walls shift a little in earthquakes and settle back. The best-known block, the Twelve-Angled Stone, is in a palace wall in the old Inca capital."
  },
  {
    "id": "sacred-valley",
    "title": "The Sacred Valley",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "The valley of the Urubamba River in Peru's Andes, below the old Inca capital, with farming terraces and towns like Ollantaytambo. Trains run along it to Machu Picchu."
  },
  {
    "id": "quipu",
    "title": "Quipu",
    "category": "Culture",
    "dateOrEra": "1400s",
    "summary": "A quipu is a bunch of knotted cords the Incas used to record numbers, and maybe stories. Runners called chaskis carried messages in relays along the roads."
  },
  {
    "id": "qhapaq-nan",
    "title": "Qhapaq Ñan (Inca roads)",
    "category": "Geography",
    "dateOrEra": "1400s",
    "summary": "The Inca road system: tens of thousands of kilometres of roads across the Andes, from today's Ecuador to Chile and Argentina. Its four main roads started at the great square of the Inca capital, at the centre of the empire's \"four parts\"."
  },
  {
    "id": "timur",
    "title": "Timur (Tamerlane)",
    "category": "Dynasty",
    "dateOrEra": "1336 to 1405",
    "summary": "A Turco-Mongol conqueror who built an empire from Anatolia to India. He made a Silk Road city in the Zeravshan valley his capital and filled it with blue-domed buildings. He lies under a dark green jade stone in the Gur-e-Amir mausoleum."
  },
  {
    "id": "registan",
    "title": "The Registan",
    "category": "Architecture",
    "dateOrEra": "1420s to 1660",
    "summary": "The name means \"sandy place\": a great square framed by three madrasahs (schools), Ulugh Beg's (1420s), Sher-Dor (1630s) and Tilya-Kori. The front of Sher-Dor shows tigers chasing deer under a sun with a human face."
  },
  {
    "id": "ulugh-beg",
    "title": "Ulugh Beg's observatory",
    "category": "Astronomy",
    "dateOrEra": "1420s",
    "summary": "Ulugh Beg, Timur's grandson, was a ruler and an astronomer. His observatory had a giant curved sextant, partly cut into a hill, with a radius of about 40 m. His catalogue of about 1,000 stars was the best since ancient times."
  },
  {
    "id": "zeravshan",
    "title": "The Zeravshan River",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "Its name means \"gold-spreading\". It flows west out of the mountains of Tajikistan into Uzbekistan, watering a long green valley of oasis cities before it fades into the desert beyond Bukhara."
  },
  {
    "id": "silk-road",
    "title": "The Silk Road",
    "category": "Geography",
    "dateOrEra": "100s BCE to 1400s CE",
    "summary": "A web of caravan routes linking China with Central Asia, Persia and the Mediterranean. Silk, paper and spices went west; horses, glass and silver went east, and so did ideas like Buddhism."
  },
  {
    "id": "noche-triste",
    "title": "La Noche Triste",
    "category": "Battle",
    "dateOrEra": "June 30, 1520",
    "summary": "\"The Sad Night\": Cortés and his Spanish soldiers, with their Tlaxcalan allies, fled the Aztec capital at night along a causeway across Lake Texcoco and lost many men. A year later they came back and took the city in 1521."
  },
  {
    "id": "lake-texcoco",
    "title": "Lake Texcoco",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "A shallow lake in the Valley of Mexico, a high basin ringed by volcanoes. The Aztecs founded their capital on an island in it around 1325 and joined it to the shore with causeways. The Spanish drained most of the lake, and the city on its old bed is slowly sinking."
  },
  {
    "id": "templo-mayor",
    "title": "Templo Mayor",
    "category": "Architecture",
    "dateOrEra": "1300s to 1521",
    "summary": "The great pyramid temple of the Aztecs, rebuilt bigger seven times. On top were twin shrines, to Tlaloc (rain) and Huitzilopochtli (war). The Spanish tore it down. In 1978 workers found a huge carved stone of the goddess Coyolxauhqui, and the ruins were dug up beside the main square."
  },
  {
    "id": "codex-mendoza",
    "title": "Codex Mendoza",
    "category": "Culture",
    "dateOrEra": "about 1541",
    "summary": "A book of pictures painted by Aztec artists around 1541 for Antonio de Mendoza, the first viceroy of New Spain. It shows the Aztec rulers' conquests, the tribute their towns paid (cacao beans, cotton cloaks, feathers) and daily life."
  },
  {
    "id": "house-of-wisdom",
    "title": "House of Wisdom",
    "category": "Dynasty",
    "dateOrEra": "800s",
    "summary": "A great library and translation centre of the Abbasid caliphs, at its height under al-Ma'mun (813 to 833). Scholars translated Greek, Persian and Indian books into Arabic. The mathematician al-Khwarizmi, whose name gives us the word \"algorithm\", worked there."
  },
  {
    "id": "siege-1258",
    "title": "The Mongol siege of 1258",
    "category": "Battle",
    "dateOrEra": "1258",
    "summary": "Hulagu Khan, a grandson of Genghis Khan, took the Abbasid capital on the Tigris after a short siege and killed the last caliph. Legend says so many books were thrown into the river that it ran black with ink."
  },
  {
    "id": "al-mutanabbi",
    "title": "Al-Mutanabbi",
    "category": "Culture",
    "dateOrEra": "915 to 965",
    "summary": "One of the most famous poets of the Arabic language. A street of booksellers beside the Tigris is named after him, with his statue at its end."
  },
  {
    "id": "round-city",
    "title": "The Round City",
    "category": "Architecture",
    "dateOrEra": "762 to 766",
    "summary": "Caliph al-Mansur founded a new Abbasid capital on the Tigris in 762, built as a circle about 2 km across, with his palace and mosque in the middle. Its four gates were named after where their roads led: Kufa, Basra, Khurasan and Syria. Nothing of it stands today."
  },
  {
    "id": "prime-meridian",
    "title": "The Prime Meridian (0°)",
    "category": "Astronomy",
    "dateOrEra": "1884",
    "summary": "The line of 0° longitude, from the North Pole to the South Pole. In 1884 most countries agreed to measure east and west from the line through the Royal Observatory at Greenwich, on the Thames. You can stand there with one foot in each hemisphere."
  },
  {
    "id": "great-fire",
    "title": "Great Fire of 1666",
    "category": "Battle",
    "dateOrEra": "September 2 to 6, 1666",
    "summary": "It began in a baker's shop on Pudding Lane and burned for four days in the English capital, destroying about 13,200 houses, 87 churches and the old St Paul's. Christopher Wren designed the new cathedral."
  },
  {
    "id": "william-conqueror",
    "title": "William the Conqueror",
    "category": "Dynasty",
    "dateOrEra": "1066 to 1087",
    "summary": "Duke of Normandy, he won the Battle of Hastings in 1066 and became king of England. To hold his new capital on the Thames he began a great stone keep around 1078, later whitewashed and called the White Tower."
  },
  {
    "id": "newton-mint",
    "title": "Newton at the Royal Mint",
    "category": "Numismatics",
    "dateOrEra": "1696 to 1727",
    "summary": "Isaac Newton, famous for gravity, ran the Royal Mint for about 30 years, first as Warden, then as Master. He chased forgers and fixed the gold guinea at 21 shillings. The Mint was then inside the old royal fortress on the Thames, in the English capital."
  },
  {
    "id": "st-bartholomew",
    "title": "St Bartholomew's Day Massacre",
    "category": "Battle",
    "dateOrEra": "August 24, 1572",
    "summary": "During France's Wars of Religion, Catholic mobs killed Protestants (Huguenots) in the capital, starting on St Bartholomew's Day, and the killing spread to other towns. Thousands died. The story goes that the bells of the church of Saint-Germain-l'Auxerrois gave the signal."
  },
  {
    "id": "sainte-chapelle",
    "title": "Sainte-Chapelle",
    "category": "Architecture",
    "dateOrEra": "1242 to 1248",
    "summary": "King Louis IX (Saint Louis) built this chapel inside his palace on the Île de la Cité to hold the Crown of Thorns he bought in 1239. Its walls are almost all stained glass, with over 1,000 Bible scenes."
  },
  {
    "id": "latin-quarter",
    "title": "The Latin Quarter",
    "category": "Geography",
    "dateOrEra": "1200s onward",
    "summary": "The student district on the Left Bank (the south side) of the Seine, around the Sorbonne, founded around 1257. It is called \"Latin\" because the students and teachers there once spoke Latin."
  },
  {
    "id": "louis-xiv",
    "title": "Louis XIV, the Sun King",
    "category": "Dynasty",
    "dateOrEra": "1643 to 1715",
    "summary": "King of France for 72 years, the longest reign of any European monarch. He ruled from his capital on the Seine until he moved the court to Versailles in 1682. The French kings' gold coin, the louis d'or, carried his portrait in his reign."
  },
  {
    "id": "lepanto",
    "title": "Battle of Lepanto",
    "category": "Battle",
    "dateOrEra": "October 7, 1571",
    "summary": "A great sea battle in the Gulf of Patras, where the Holy League (Spain, the Pope's states and a rich lagoon republic, among others) beat the Ottoman fleet. Six big gun-galleys called galleasses broke up the Ottoman line."
  },
  {
    "id": "arsenale",
    "title": "The Arsenale",
    "category": "Architecture",
    "dateOrEra": "from 1104",
    "summary": "The huge state shipyard of a lagoon republic on the Adriatic, one of the largest industrial sites in Europe before the 1800s. Its workers built galleys step by step, like a production line."
  },
  {
    "id": "bridge-of-sighs",
    "title": "Bridge of Sighs",
    "category": "Architecture",
    "dateOrEra": "1600 to 1603",
    "summary": "A covered white limestone bridge over a narrow canal, joining the Doge's Palace to the prisons. Prisoners crossing it saw the lagoon one last time, so the story goes. Lord Byron made the name famous in the 1800s."
  },
  {
    "id": "ducat",
    "title": "The gold ducat (zecchino)",
    "category": "Numismatics",
    "dateOrEra": "1284 to 1797",
    "summary": "First struck in 1284, the ducat held about 3.5 g of almost pure gold for over 500 years, so merchants everywhere trusted it. It shows Saint Mark handing a banner to the kneeling Doge, the republic's elected ruler."
  },
  {
    "id": "gondolas",
    "title": "Gondolas",
    "category": "Culture",
    "dateOrEra": "",
    "summary": "Long, flat-bottomed boats rowed by one standing oarsman. They are built a little lopsided so they go straight with a single oar. Old laws against showing off are why they are all painted black."
  },
  {
    "id": "siege-1683",
    "title": "The siege of 1683",
    "category": "Battle",
    "dateOrEra": "July to September 1683",
    "summary": "An Ottoman army under Grand Vizier Kara Mustafa besieged the Habsburg capital on the Danube for two months. On September 12 a relief army led by King Jan III Sobieski of Poland broke the siege. The Ottomans never got so far into Europe again."
  },
  {
    "id": "winged-hussars",
    "title": "Winged Hussars",
    "category": "Battle",
    "dateOrEra": "1500s to 1700s",
    "summary": "Poland's heavy cavalry, with long lances and feathered \"wings\" on their backs. The relief army's charge in 1683, about 18,000 horsemen, is called one of the biggest cavalry charges in history."
  },
  {
    "id": "habsburgs",
    "title": "The Habsburgs",
    "category": "Dynasty",
    "dateOrEra": "1273 to 1918",
    "summary": "A family that ruled Austria and at times Spain, Hungary, Bohemia and the Holy Roman Empire. Their emperors lived in the Hofburg Palace on the Danube and are buried in the Imperial Crypt. Their rule ended in 1918."
  },
  {
    "id": "ringstrasse",
    "title": "The Ringstraße",
    "category": "Architecture",
    "dateOrEra": "1857 to 1865",
    "summary": "In 1857 Emperor Franz Joseph ordered the old city walls torn down. In their place came a ring-shaped boulevard about 5 km long, lined by grand buildings: the opera house, parliament, city hall and museums."
  },
  {
    "id": "mt-thaler",
    "title": "The Maria Theresa thaler",
    "category": "Numismatics",
    "dateOrEra": "from 1741",
    "summary": "A big silver coin of Empress Maria Theresa. After she died in 1780 it kept being minted, always with the date 1780, and it was used as money across the Middle East and Africa into the 1900s."
  },
  {
    "id": "panipat",
    "title": "First Battle of Panipat",
    "category": "Battle",
    "dateOrEra": "April 21, 1526",
    "summary": "Babur, ruler of Kabul, used cannon and matchlock guns to beat Sultan Ibrahim Lodi on the plain at Panipat, about 90 km north of the sultans' capital on the Yamuna. He took the capital and founded the Mughal Empire."
  },
  {
    "id": "mughals",
    "title": "The Mughal Empire",
    "category": "Dynasty",
    "dateOrEra": "1526 to 1857",
    "summary": "Founded by Babur in 1526, it ruled most of South Asia at its height. Its emperors built in red sandstone and white marble: the Red Fort, Humayun's Tomb, and the Taj Mahal in Agra. The last emperor was sent into exile by the British in 1858."
  },
  {
    "id": "qutb-minar",
    "title": "Qutb Minar and the iron pillar",
    "category": "Architecture",
    "dateOrEra": "from 1199",
    "summary": "A fluted tower of red sandstone about 73 m tall, begun by Qutb-ud-din Aibak, the first of the sultans who ruled north India from 1206. In the same courtyard stands an iron pillar more than 1,500 years old that has barely rusted."
  },
  {
    "id": "red-fort",
    "title": "The Red Fort (Lal Qila)",
    "category": "Architecture",
    "dateOrEra": "1639 to 1648",
    "summary": "Emperor Shah Jahan's red sandstone palace-fort on the Yamuna, built for his new walled capital. Every Independence Day, India's prime minister raises the flag there and gives a speech."
  },
  {
    "id": "charbagh",
    "title": "Charbagh gardens",
    "category": "Architecture",
    "dateOrEra": "1500s",
    "summary": "A Persian garden split into four parts by water channels, a picture of paradise. Humayun's Tomb, begun in the 1560s by his widow Bega Begum, put a tomb in the middle of one, the plan later used for the Taj Mahal."
  },
  {
    "id": "first-emperor",
    "title": "Qin Shi Huang, the First Emperor",
    "category": "Dynasty",
    "dateOrEra": "221 to 210 BCE",
    "summary": "In 221 BCE the king of Qin conquered the other warring states and became China's first emperor. He set one way of writing, one money and one set of weights for everyone. His tomb mound at Mount Li is guarded by the Terracotta Army; old writings say the tomb holds rivers of mercury."
  },
  {
    "id": "xuanzang",
    "title": "Xuanzang's journey",
    "category": "Culture",
    "dateOrEra": "629 to 645",
    "summary": "A Chinese monk who walked across Central Asia to India to find Buddhist books, and came back 16 years later with over 600 texts. The Tang emperor gave him a pagoda to keep them in. His trip inspired the novel Journey to the West."
  },
  {
    "id": "wei-river",
    "title": "The Wei River",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "The biggest branch of the Yellow River. Its valley in Shaanxi is rich loess farmland, and for over 1,000 years the capitals of the Zhou, Qin, Han and Tang dynasties stood there. Caravans set out from it along the Silk Road."
  },
  {
    "id": "an-lushan",
    "title": "An Lushan Rebellion",
    "category": "Battle",
    "dateOrEra": "755 to 763",
    "summary": "A frontier general, An Lushan, turned against the Tang dynasty. His army took both Tang capitals, and Emperor Xuanzong fled toward Sichuan in 756. The war lasted until 763, and the Tang never fully recovered."
  },
  {
    "id": "mansa-musa",
    "title": "Mansa Musa and the Mali Empire",
    "category": "Dynasty",
    "dateOrEra": "1312 to 1337",
    "summary": "Mansa Musa ruled the Mali Empire of West Africa, rich in gold. On his pilgrimage to Mecca in 1324 he gave away so much gold that its price fell in the lands he passed through. He came home with scholars and an architect and built mosques in the cities on the Niger."
  },
  {
    "id": "djinguereber",
    "title": "Djinguereber Mosque",
    "category": "Architecture",
    "dateOrEra": "1327",
    "summary": "Built of mud brick, straw and wood for Mansa Musa by Abu Ishaq al-Sahili, a poet and architect from Granada. Wooden beams stick out of the walls as built-in scaffolding for the regular replastering."
  },
  {
    "id": "niger-bend",
    "title": "The Niger bend",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "The Niger River rises near the Atlantic in Guinea, flows north-east to the edge of the Sahara, then turns south-east to the sea. At the top of this great bend, camel caravans from the desert met the river boats."
  },
  {
    "id": "ahmed-baba",
    "title": "Ahmed Baba and the desert manuscripts",
    "category": "Culture",
    "dateOrEra": "1556 to 1627",
    "summary": "Ahmed Baba was a famous scholar of the Songhai Empire. Families in his city kept hundreds of thousands of old books on law, medicine and astronomy. In 2012 and 2013 librarians smuggled most of them to safety in the south of Mali."
  },
  {
    "id": "lang-siege",
    "title": "The Lang Siege",
    "category": "Battle",
    "dateOrEra": "1571 to 1573",
    "summary": "A long siege of a castle on a volcanic rock, held for Mary, Queen of Scots, after she fled to England. English cannon knocked down its great David's Tower in May 1573, and the castle surrendered."
  },
  {
    "id": "firth-of-forth",
    "title": "The Firth of Forth",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "A wide estuary on Scotland's east coast, where the River Forth meets the North Sea. Scotland's capital stands near its south shore, among old volcanic hills such as Arthur's Seat and Castle Rock."
  },
  {
    "id": "scottish-enlightenment",
    "title": "The Scottish Enlightenment",
    "category": "Culture",
    "dateOrEra": "1700s",
    "summary": "A time when Scotland's thinkers changed many subjects: David Hume in philosophy, Adam Smith in economics (The Wealth of Nations, 1776), James Hutton in geology. They met in the taverns and clubs of the capital's Old Town."
  },
  {
    "id": "honours-of-scotland",
    "title": "Honours of Scotland",
    "category": "Artifact",
    "dateOrEra": "1500s",
    "summary": "The crown, sceptre and sword of state, the oldest crown jewels in Britain. They were locked away in a chest for over 100 years until the writer Walter Scott found them in 1818. They are on show in the Crown Room of the capital's castle."
  },
  {
    "id": "saadians",
    "title": "The Saadian sultans",
    "category": "Dynasty",
    "dateOrEra": "1549 to 1659",
    "summary": "A Moroccan dynasty. Ahmad al-Mansur, called \"the Golden\", sent an army across the Sahara that beat the Songhai Empire in 1591 and brought back gold. He built the El Badi Palace (\"the Incomparable\"), now in ruins."
  },
  {
    "id": "koutoubia",
    "title": "The Koutoubia Mosque",
    "category": "Architecture",
    "dateOrEra": "1100s",
    "summary": "Built by the Almohads. Its minaret, about 77 m tall, has a ramp inside instead of stairs. The name comes from the booksellers (kutubiyyin) who once had stalls around it."
  },
  {
    "id": "jemaa-el-fnaa",
    "title": "Jemaa el-Fnaa",
    "category": "Culture",
    "dateOrEra": "1000s onward",
    "summary": "The great square of an old walled Moroccan city, alive every evening with storytellers, musicians, snake charmers and food stalls. In 2001 UNESCO named its living culture a masterpiece of world heritage."
  },
  {
    "id": "almohads",
    "title": "The Almohads",
    "category": "Dynasty",
    "dateOrEra": "1121 to 1269",
    "summary": "A Berber Muslim movement founded by Ibn Tumart in the Atlas Mountains. Their caliphs ruled from the Atlantic to Libya from a capital at the foot of the High Atlas, built great minarets, and struck square silver dirhams."
  },
  {
    "id": "churning-ocean",
    "title": "Churning of the Ocean of Milk",
    "category": "Culture",
    "dateOrEra": "1100s",
    "summary": "A Hindu story: gods and demons pull a giant serpent wrapped round a mountain to churn the ocean for the nectar of life. A carving of it, 49 m long, covers a wall of Angkor Wat, built by King Suryavarman II for the god Vishnu."
  },
  {
    "id": "jayavarman-vii",
    "title": "Jayavarman VII",
    "category": "Dynasty",
    "dateOrEra": "about 1181 to 1218",
    "summary": "The Khmer king who drove out the Cham invaders and rebuilt the capital as Angkor Thom, a walled city 3 km on each side. In its centre he built the Bayon temple, with towers of huge smiling stone faces."
  },
  {
    "id": "tonle-sap",
    "title": "Tonlé Sap",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "South-East Asia's biggest freshwater lake, in Cambodia. In the rainy season the Mekong rises so high that the Tonlé Sap River flows backwards into the lake, which swells to several times its dry-season size. Its fish fed the Khmer Empire."
  },
  {
    "id": "cham-1177",
    "title": "The Cham attack of 1177",
    "category": "Battle",
    "dateOrEra": "1177",
    "summary": "The Cham, from a kingdom in what is now central Vietnam, sailed up the Mekong and across the Great Lake and sacked the Khmer capital. Jayavarman VII drove them out and later rebuilt the city with strong stone walls."
  },
  {
    "id": "casa-contratacion",
    "title": "Casa de la Contratación",
    "category": "Dynasty",
    "dateOrEra": "1503 to 1717",
    "summary": "Spain's \"House of Trade\". Every ship, cargo and traveller going to or from the Americas had to pass through it, in a river port on the Guadalquivir. In 1717 it moved to Cádiz, on the coast, as ships grew too big for the river."
  },
  {
    "id": "giralda",
    "title": "The Giralda",
    "category": "Architecture",
    "dateOrEra": "1184 to 1568",
    "summary": "The tower began as the minaret of an Almohad great mosque. Inside, 35 ramps instead of stairs are wide enough for a rider on horseback. When the mosque became a cathedral, a bell tower and a bronze weathervane, the Giraldillo, were added on top."
  },
  {
    "id": "magellan",
    "title": "Magellan's voyage",
    "category": "Geography",
    "dateOrEra": "1519 to 1522",
    "summary": "Five ships under Ferdinand Magellan left a Spanish river port in August 1519 and reached the sea at Sanlúcar de Barrameda. Only one, the Victoria, came back in 1522, the first ship to sail all the way around the world. Magellan was killed in the Philippines."
  },
  {
    "id": "siege-1248",
    "title": "The siege of 1248",
    "category": "Battle",
    "dateOrEra": "1247 to 1248",
    "summary": "King Ferdinand III of Castile besieged a great Muslim river city in Andalusia. His admiral Ramón de Bonifaz sailed up the Guadalquivir and smashed the bridge of boats that linked the city to its suburb of Triana. The city surrendered in November 1248."
  },
  {
    "id": "first-crusade",
    "title": "The First Crusade",
    "category": "Battle",
    "dateOrEra": "1096 to 1099",
    "summary": "Knights from western Europe marched east to take a holy city of three faiths. After a siege they broke over its northern walls on July 15, 1099, and Godfrey of Bouillon became its ruler."
  },
  {
    "id": "dome-of-the-rock",
    "title": "Dome of the Rock",
    "category": "Architecture",
    "dateOrEra": "691",
    "summary": "An eight-sided shrine with a golden dome, built by the Umayyad caliph Abd al-Malik on the Temple Mount (the Noble Sanctuary). It is one of the oldest surviving works of Islamic architecture, decorated with Byzantine-style mosaics."
  },
  {
    "id": "via-dolorosa",
    "title": "The Via Dolorosa",
    "category": "Culture",
    "dateOrEra": "",
    "summary": "\"The Way of Sorrows\", a street in a walled Old City where Christians believe Jesus carried his cross. Pilgrims walk its 14 Stations of the Cross, ending at the Church of the Holy Sepulchre."
  },
  {
    "id": "jewish-revolt",
    "title": "The First Jewish Revolt",
    "category": "Battle",
    "dateOrEra": "66 to 73 CE",
    "summary": "Judea rose against Roman rule in 66 CE and struck its own silver shekels. In 70 CE a Roman army under Titus captured the holy city and burned the Temple. The last rebels held out at Masada until 73 or 74."
  },
  {
    "id": "peter-the-great",
    "title": "Peter the Great",
    "category": "Dynasty",
    "dateOrEra": "1682 to 1725",
    "summary": "The Russian tsar who wanted \"a window on Europe\". In 1703, during the Great Northern War with Sweden, he founded a fortress on Hare Island in the Neva delta and built a new capital around it."
  },
  {
    "id": "rastrelli",
    "title": "Bartolomeo Rastrelli",
    "category": "Architecture",
    "dateOrEra": "1700s",
    "summary": "The architect of palaces for the Russian empresses Elizabeth and Catherine. His Winter Palace (1754 to 1762), green and white with gold, was the tsars' main home and is now part of the Hermitage museum."
  },
  {
    "id": "road-of-life",
    "title": "The Road of Life",
    "category": "Battle",
    "dateOrEra": "1941 to 1944",
    "summary": "During World War II a great Russian city on the Neva was cut off for 872 days. The only way in was across Lake Ladoga: by boat in summer and by trucks on the ice in winter, carrying food in and people out."
  },
  {
    "id": "neva",
    "title": "The Neva River",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "A short, wide river, only 74 km long, that drains Lake Ladoga into the Gulf of Finland. Its delta has dozens of islands joined by hundreds of bridges, many of which open at night to let ships through."
  },
  {
    "id": "peterhof",
    "title": "Peterhof",
    "category": "Architecture",
    "dateOrEra": "1700s",
    "summary": "Peter the Great's summer residence on the Gulf of Finland, with the Grand Cascade and more than 150 fountains. They run by gravity alone, with no pumps."
  },
  {
    "id": "siege-1762",
    "title": "The British siege of 1762",
    "category": "Battle",
    "dateOrEra": "June to August 1762",
    "summary": "In the Seven Years' War a British fleet under Admiral George Pocock and an army under the Earl of Albemarle besieged Spain's main Caribbean port, stormed Morro Castle and held the city for eleven months. Spain got it back in 1763 by giving Florida to Britain."
  },
  {
    "id": "treasure-fleets",
    "title": "The treasure fleets",
    "category": "Numismatics",
    "dateOrEra": "1500s to 1700s",
    "summary": "Every year Spain's ships carried silver and gold from the Americas home in guarded convoys, the Flota de Indias. They met in a deep, bottle-shaped harbour on the north coast of a big Caribbean island, then rode the Gulf Stream through the Straits of Florida."
  },
  {
    "id": "real-fuerza",
    "title": "Castillo de la Real Fuerza",
    "category": "Architecture",
    "dateOrEra": "1558 to 1577",
    "summary": "One of the oldest stone forts in the Americas, on the north coast of a big Caribbean island. On its tower turns the Giraldilla, a bronze weathervane of a woman that became the city's symbol."
  },
  {
    "id": "el-templete",
    "title": "El Templete",
    "category": "Architecture",
    "dateOrEra": "1828",
    "summary": "A small temple-like building on a Plaza de Armas in the Caribbean, built where tradition says a town's first Mass and first council met under a ceiba tree in 1519. People still walk round the ceiba three times for luck."
  },
  {
    "id": "yongle",
    "title": "The Yongle Emperor",
    "category": "Dynasty",
    "dateOrEra": "1402 to 1424",
    "summary": "The third Ming emperor. He moved the capital north from Nanjing to his old base near the northern frontier and built the Forbidden City (1406 to 1420), the largest palace complex in the world. He also sent Zheng He's treasure fleets across the Indian Ocean."
  },
  {
    "id": "temple-of-heaven",
    "title": "Temple of Heaven",
    "category": "Architecture",
    "dateOrEra": "1420",
    "summary": "Where the Ming and Qing emperors prayed for good harvests. Its round Hall of Prayer for Good Harvests, with three blue-tiled roofs, is held up by wooden brackets (dougong) without nails."
  },
  {
    "id": "boxer-rebellion",
    "title": "The Boxer Rebellion",
    "category": "Battle",
    "dateOrEra": "1899 to 1901",
    "summary": "A movement called the Righteous and Harmonious Fists attacked foreigners and Chinese Christians. In 1900 they besieged the foreign legations (embassies) in China's capital for 55 days, until an army from eight nations broke through."
  },
  {
    "id": "juyongguan",
    "title": "Juyongguan Pass",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "One of the great passes of the Great Wall, about 50 km north-west of China's capital, in a narrow valley guarding the road from the Mongolian plateau. Its Cloud Platform (1340s) has carvings in six languages."
  },
  {
    "id": "defenestrations",
    "title": "The Defenestrations",
    "category": "Battle",
    "dateOrEra": "1419 and 1618",
    "summary": "\"Defenestration\" means throwing someone out of a window. Twice, angry Protestants in Bohemia's capital threw officials out of windows. In 1618 two Catholic regents and their secretary fell from the castle and survived, landing (it is said) on a dung heap. The revolt became the Thirty Years' War."
  },
  {
    "id": "thirty-years-war",
    "title": "The Thirty Years' War",
    "category": "Battle",
    "dateOrEra": "1618 to 1648",
    "summary": "One of Europe's deadliest wars, between Catholic and Protestant states. It began with a revolt in Bohemia and ended with the Peace of Westphalia in 1648."
  },
  {
    "id": "orloj",
    "title": "The Astronomical Clock (Orloj)",
    "category": "Astronomy",
    "dateOrEra": "1410",
    "summary": "Fixed to the wall of an Old Town Hall in Bohemia, it is the oldest astronomical clock still working. Its dials show where the sun and moon are in the sky, and on the hour the twelve Apostles appear at two little windows."
  },
  {
    "id": "rudolf-ii",
    "title": "Emperor Rudolf II",
    "category": "Dynasty",
    "dateOrEra": "1576 to 1612",
    "summary": "A Habsburg emperor who moved his court to Bohemia's capital in 1583. He collected paintings, clocks and curiosities and welcomed astronomers like Tycho Brahe and Johannes Kepler, and alchemists like John Dee and Edward Kelley."
  },
  {
    "id": "charles-iv",
    "title": "Charles IV",
    "category": "Dynasty",
    "dateOrEra": "1346 to 1378",
    "summary": "King of Bohemia and Holy Roman Emperor. He made his capital on the Vltava one of Europe's great cities, founding a university in 1348 and starting a stone bridge in 1357. Statues of saints were added to the bridge from the late 1600s."
  },
  {
    "id": "said-bin-sultan",
    "title": "Said bin Sultan",
    "category": "Dynasty",
    "dateOrEra": "1806 to 1856",
    "summary": "Sultan of Oman, who moved his court from Muscat to an island off East Africa in 1840. He had clove trees planted, and the island became the world's biggest clove grower."
  },
  {
    "id": "shortest-war",
    "title": "The 38-minute war",
    "category": "Battle",
    "dateOrEra": "August 27, 1896",
    "summary": "When a new sultan took power on an East African island without British approval, Royal Navy ships shelled his palace on the waterfront. He gave up after 38 to 45 minutes, which is often called the shortest war in history."
  },
  {
    "id": "swahili-towns",
    "title": "Swahili coast towns",
    "category": "Architecture",
    "dateOrEra": "1800s",
    "summary": "Along the East African coast, traders from Africa, Arabia, Persia and India built towns of coral stone and lime. Their heavy carved wooden doors, some with brass studs, showed a family's wealth."
  },
  {
    "id": "monsoon-winds",
    "title": "Monsoon winds",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "In the Indian Ocean the winds turn round with the seasons. The Kaskazi blows from the north-east from about December to March, bringing dhows from Arabia and India to East Africa. The Kusi blows from the south-west and takes them home."
  },
  {
    "id": "blas-de-lezo",
    "title": "Blas de Lezo and the siege of 1741",
    "category": "Battle",
    "dateOrEra": "March to May 1741",
    "summary": "A huge British fleet under Admiral Edward Vernon attacked Spain's strongest port on the Caribbean coast of South America. Admiral Blas de Lezo, who had lost a leg and an eye in earlier battles, held out; disease struck the British, and they sailed away. Vernon had already had victory medals made."
  },
  {
    "id": "san-felipe",
    "title": "Castillo San Felipe de Barajas",
    "category": "Architecture",
    "dateOrEra": "1536 to 1700s",
    "summary": "A huge Spanish fortress on San Lázaro hill, made stronger over 200 years. Tunnels run beneath it so soldiers could move unseen."
  },
  {
    "id": "san-jose",
    "title": "The galleon San José",
    "category": "Numismatics",
    "dateOrEra": "1708",
    "summary": "A Spanish treasure ship that blew up and sank in a battle with British warships in 1708 near the Rosario Islands, with gold, silver and emeralds aboard. Its wreck was found in 2015."
  },
  {
    "id": "clock-tower-gate",
    "title": "The Clock Tower Gate",
    "category": "Architecture",
    "dateOrEra": "1600s and 1800s",
    "summary": "The main gate of a walled Spanish port on the Caribbean coast of South America. A clock tower was added in the 1800s. The walls, about 11 km long, protected the city from pirates."
  },
  {
    "id": "adwa",
    "title": "Battle of Adwa",
    "category": "Battle",
    "dateOrEra": "March 1, 1896",
    "summary": "Emperor Menelik II and Empress Taytu Betul's army beat an invading Italian army in the northern highlands. Their country stayed free when almost all of Africa was being taken by European powers."
  },
  {
    "id": "kebra-nagast",
    "title": "Kebra Nagast",
    "category": "Culture",
    "dateOrEra": "1300s",
    "summary": "\"The Glory of the Kings\", a book in the old Ge'ez language. It tells how the Queen of Sheba (Makeda) visited King Solomon, and how their son Menelik I began the line of Ethiopian emperors, which ruled until 1974."
  },
  {
    "id": "lucy",
    "title": "Lucy (Dinkinesh)",
    "category": "Artifact",
    "dateOrEra": "3.2 million years ago",
    "summary": "A skeleton of an early human relative, Australopithecus afarensis, found in the Afar region of Ethiopia in 1974. She walked upright. Her real bones are kept safe in a national museum, with a cast on show."
  },
  {
    "id": "menelik-taytu",
    "title": "Menelik II and Taytu",
    "category": "Dynasty",
    "dateOrEra": "1886",
    "summary": "Emperor Menelik II and Empress Taytu Betul moved their court down from the Entoto hills to the hot springs below in 1886. Taytu gave the new town a name meaning \"new flower\". Fast-growing eucalyptus trees were planted to give it firewood."
  },
  {
    "id": "landnamabok",
    "title": "Landnámabók",
    "category": "Culture",
    "dateOrEra": "about 870 to 930",
    "summary": "The \"Book of Settlements\" lists the first settlers of Iceland. It says Ingólfr Arnarson threw his high-seat pillars into the sea and built his farm where they washed ashore, at a bay steaming with hot springs."
  },
  {
    "id": "althing",
    "title": "The Alþingi at Þingvellir",
    "category": "Geography",
    "dateOrEra": "930",
    "summary": "Iceland's parliament first met in 930 at Þingvellir, a valley where the North American and Eurasian plates pull apart a little every year. It is one of the oldest parliaments in the world."
  },
  {
    "id": "basalt-columns",
    "title": "Basalt columns",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "When thick lava cools slowly it shrinks and cracks into tall six-sided columns. A 74 m church by the architect Guðjón Samúelsson, finished in 1986, copies their shape."
  },
  {
    "id": "sagas",
    "title": "The Icelandic sagas",
    "category": "Culture",
    "dateOrEra": "1200s and 1300s",
    "summary": "Stories of Iceland's first settlers, written on calfskin. Flateyjarbók, the biggest saga book, includes the Saga of the Greenlanders, about Leif Erikson's voyage to Vinland (North America) around 1000 CE. Denmark returned it in 1971."
  },
  {
    "id": "ganges",
    "title": "The Ganges",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "India's holiest river, about 2,500 km long, from the Himalayas to the Bay of Bengal. On its western bank, between the Varuna and Assi streams, stands one of the oldest lived-in cities in the world."
  },
  {
    "id": "sarnath",
    "title": "Sarnath",
    "category": "Culture",
    "dateOrEra": "about 500s BCE",
    "summary": "A deer park about 10 km from a holy city on the Ganges, where the Buddha is said to have given his first sermon. The emperor Ashoka later raised a pillar there; its four-lion top is now India's national emblem."
  },
  {
    "id": "ganga-aarti",
    "title": "Ganga Aarti",
    "category": "Culture",
    "dateOrEra": "",
    "summary": "An evening ceremony on the river steps (ghats), where priests wave big brass fire lamps to honour the river goddess Ganga. The most famous is at Dashashwamedh Ghat, where, legend says, the god Brahma sacrificed ten horses."
  },
  {
    "id": "karshapanas",
    "title": "Karshapanas",
    "category": "Numismatics",
    "dateOrEra": "from the 500s BCE",
    "summary": "Some of the first coins of India: pieces of silver stamped with small symbols (sun, wheel, animals), one punch at a time. They were made by the Mahajanapadas, the sixteen great kingdoms of north India."
  },
  {
    "id": "nabataeans",
    "title": "The Nabataeans",
    "category": "Dynasty",
    "dateOrEra": "300s BCE to 106 CE",
    "summary": "Arab traders who grew rich from caravans carrying incense and spices. They carved the tombs and temples of their capital into the red sandstone cliffs of southern Jordan, reached through a narrow gorge, the Siq."
  },
  {
    "id": "aretas-iv",
    "title": "Aretas IV",
    "category": "Dynasty",
    "dateOrEra": "9 BCE to 40 CE",
    "summary": "The longest-reigning Nabataean king, mentioned by the apostle Paul (2 Corinthians 11:32). Under him the kingdom was at its richest. Its engineers built dams, cisterns and clay pipes to catch every drop of rain."
  },
  {
    "id": "trajan-arabia",
    "title": "Trajan's province of Arabia",
    "category": "Battle",
    "dateOrEra": "106 CE",
    "summary": "In 106 CE Emperor Trajan made the Nabataean kingdom part of the Roman Empire as the province of Arabia, apparently without a big battle. A new road, the Via Nova Traiana, ran from the Red Sea north to Bosra."
  },
  {
    "id": "kings-highway",
    "title": "The King's Highway",
    "category": "Geography",
    "dateOrEra": "ancient",
    "summary": "An ancient road along the hills east of the Dead Sea and the rift valley, from the Gulf of Aqaba north toward Damascus. Caravans of frankincense and myrrh from southern Arabia travelled it."
  },
  {
    "id": "ishtar-gate",
    "title": "The Ishtar Gate",
    "category": "Architecture",
    "dateOrEra": "about 575 BCE",
    "summary": "A gate of blue glazed bricks with dragons and bulls, built by King Nebuchadnezzar II at Babylon. Archaeologists rebuilt it inside the Pergamon Museum on Museum Island, in the River Spree."
  },
  {
    "id": "airlift",
    "title": "The 1948–49 Airlift",
    "category": "Battle",
    "dateOrEra": "June 1948 to May 1949",
    "summary": "The Soviet Union blocked the roads and railways into the western half of Germany's divided capital. American and British planes flew in food and coal, at times one every few minutes, for almost a year. Pilots who dropped sweets to children were called \"Raisin Bombers\"."
  },
  {
    "id": "frederick-great",
    "title": "Frederick the Great",
    "category": "Dynasty",
    "dateOrEra": "1740 to 1786",
    "summary": "King of Prussia: a soldier who also played the flute and wrote music. His summer home, Sanssouci (\"without worries\"), is in Potsdam, next to the Prussian capital on the Spree."
  },
  {
    "id": "quadriga",
    "title": "The Quadriga",
    "category": "Architecture",
    "dateOrEra": "1793",
    "summary": "A copper statue by Johann Gottfried Schadow of a goddess driving a chariot pulled by four horses, on top of a city gate finished in 1791. Napoleon carried it off in 1806; it came back in 1814."
  },
  {
    "id": "the-wall",
    "title": "The Wall (1961 to 1989)",
    "category": "Battle",
    "dateOrEra": "1961 to 1989",
    "summary": "East Germany built a wall right through Germany's biggest city to stop people leaving for the West. It fell on November 9, 1989, and Germany was reunited in 1990."
  },
  {
    "id": "hangul",
    "title": "King Sejong and Hangul",
    "category": "Dynasty",
    "dateOrEra": "1443 to 1446",
    "summary": "Sejong the Great, fourth king of the Joseon dynasty, made an alphabet of 28 letters so everyone could learn to read. It was published in 1446 as the Hunminjeongeum. South Korea celebrates Hangul Day every October 9."
  },
  {
    "id": "yi-sun-sin",
    "title": "Admiral Yi Sun-sin",
    "category": "Battle",
    "dateOrEra": "1592 to 1598",
    "summary": "Korea's great admiral, who won battle after battle against the invading fleets sent by Toyotomi Hideyoshi in the Imjin War. His turtle ships had roofs covered in iron spikes."
  },
  {
    "id": "joseon",
    "title": "The Joseon dynasty",
    "category": "Dynasty",
    "dateOrEra": "1392 to 1910",
    "summary": "Korea's last dynasty. Its founder, King Taejo, built a new capital on the Han River in the 1390s, with a stone wall about 18.6 km long over the four mountains around it, and the palace of Gyeongbokgung."
  },
  {
    "id": "cheonggyecheon",
    "title": "Cheonggyecheon",
    "category": "Geography",
    "dateOrEra": "2005",
    "summary": "A stream in the old centre of a big East Asian capital. It was covered by a road and a raised highway, then opened up again in 2005 as a park about 11 km long."
  },
  {
    "id": "table-mountain",
    "title": "Table Mountain",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "A flat-topped sandstone mountain about 1,085 m high, above Table Bay near Africa's south-western tip. When the south-east wind blows, cloud pours over its top like a tablecloth."
  },
  {
    "id": "voc",
    "title": "The Dutch East India Company (VOC)",
    "category": "Dynasty",
    "dateOrEra": "1602 to 1799",
    "summary": "A Dutch trading company with its own ships and soldiers. In 1652 it sent Jan van Riebeeck to set up a station at the Cape of Good Hope, so ships sailing between Europe and Asia could get fresh water, meat and vegetables."
  },
  {
    "id": "star-forts",
    "title": "Star forts",
    "category": "Architecture",
    "dateOrEra": "1500s and 1600s",
    "summary": "Forts with pointed corners (bastions), so defenders' guns could fire along every wall. The Castle of Good Hope, built from 1666 to 1679 with five bastions, is the oldest surviving colonial building in South Africa."
  },
  {
    "id": "mandela",
    "title": "Nelson Mandela",
    "category": "Culture",
    "dateOrEra": "1918 to 2013",
    "summary": "A leader of the fight against apartheid. He was in prison for 27 years, 18 of them on Robben Island in Table Bay. Freed in 1990, he became South Africa's first democratically elected president in 1994."
  },
  {
    "id": "wat-arun",
    "title": "Wat Arun (Temple of Dawn)",
    "category": "Architecture",
    "dateOrEra": "1800s",
    "summary": "A temple on the west bank of the Chao Phraya, with a central spire (prang) covered in pieces of coloured Chinese porcelain and seashells. It looks best from the river at sunrise and sunset."
  },
  {
    "id": "chakri",
    "title": "The Chakri kings",
    "category": "Dynasty",
    "dateOrEra": "from 1782",
    "summary": "Thailand's royal family. Rama I founded the dynasty in 1782 and moved the capital across the Chao Phraya River from Thonburi to Rattanakosin Island, on the east bank."
  },
  {
    "id": "emerald-buddha",
    "title": "The Emerald Buddha",
    "category": "Culture",
    "dateOrEra": "",
    "summary": "A small statue, 66 cm tall, carved from green jade or jasper: Thailand's most sacred image. The king changes its golden robes three times a year, for the hot, rainy and cool seasons."
  },
  {
    "id": "khlongs",
    "title": "Khlongs (canals)",
    "category": "Geography",
    "dateOrEra": "",
    "summary": "Canals dug off the Chao Phraya River for travel and trade. Long-tail boats, with the engine on a long pole, still race along them, and floating markets sell food from boats."
  }
];
