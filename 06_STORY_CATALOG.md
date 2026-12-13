# PlayTalk — First-Launch Story Catalog & Content Authoring Guide

**Version 2.0 | Required launch content | Draft original story and lesson briefs**

**Version 2.2 scope contract (applies to all documents):** Six original stories, three chapters each, in German (de-DE), Spanish (es-ES), Japanese (ja-JP) and French (fr-FR): 24 language editions, 72 localized chapters, 24 free openings and 48 premium chapters. English narration/support; target-language character speech and bilingual answer cards; tap-to-pronounce, explicit speech submission, accessible fallback, animated people and story-specific painted settings. Demo, reviewed full catalog and production remain separate gates. All authored language is draft until fluent review. `07_ANIMATED_EXPERIENCE.md` supersedes older two-language/reference-only examples below and documents the current executable experience. Visible answer cards count as supported practice; independent review is separate.
This document expands the previous one-story plan. All six stories below are mandatory for the first-launch catalog; Spanish has all six and French has three localized adaptations (one per genre). No placeholders masquerading as playable content. These are original authoring blueprints with teaching objectives, dialogue seeds, progression, plot branches, and recap exercises. They are not finished game JSON, professionally reviewed translations, or evidence of a running application. Draft executable sequences now exist in `content/catalog.ts`; all 72 are structurally tested, and fluent review and learner validation are still pending. The briefs below remain the full narrative/learning acceptance target. Read the detailed reference graph in `04_BUILD_FLOW.md` and instructional requirements in `05_LEARNING_CURRICULUM.md`.

## 1. Catalog manifest and economics

| ID | Genre | Story | Setting (Spanish / French when supported) | Chapter count | Editions |
|---|---|---|---|---:|---|
| suitcase | Mystery | The Missing Suitcase | Barcelona / Lyon | 3 | es-ES, fr-FR |
| letter | Mystery | The Midnight Letter | Madrid | 3 | es-ES |
| coast | Adventure | One Ticket to the Coast | Valencia coast / French Mediterranean coast | 3 | es-ES, fr-FR |
| market | Adventure | The Market Treasure | Seville | 3 | es-ES |
| chef | Everyday life & comedy | Chef’s Disaster | Granada / Lyon | 3 | es-ES, fr-FR |
| firstday | Everyday life & comedy | The Worst First Day | Madrid | 3 | es-ES |

Totals: **3 genres, 2 original stories per genre, 6 story arcs, 18 canonical chapters, 9 story-language editions, 72 localized chapters.** Spanish: 18 playable chapters (6 free, 12 premium); French: 9 playable chapters (3 free, 6 premium). Total 24 free openings and 18 premium localized chapters. Standard first completion of a new premium locale edition consumes one shared monthly unit; replay, hints, review and free openings never meter. Titles in English interface; target-language title/subtitle optional and reviewed. All stories fictional; travel details and opening times are narrative inventions, not real instructions.

### Mandatory content authoring template

For each chapter, create a distinct stable `storyId:chapterId:targetLocale`; a versioned graph, original art refs and English support; 2–3 skill IDs; 4–6 newly introduced vocabulary/phrase IDs, 2+ recycled IDs, one concise usage note, 5–8 meaningful actions on every completed path (teach cards and narration extra), an in-story transfer action or an accessible supported variant, and three free recap tasks. Provide actual prompts, accepted replies and fallbacks for every interaction. Where seeds below include several nouns inside a phrase, select 4–6 target items and treat other familiar/context words as bridge/reference vocabulary. Recycled bridge phrases may be new to an absolute beginner, so explain them instead of testing blindly. The six numbered actions per chapter are a minimum story beat sequence; author real localized line banks around them. Both branch routes must have equivalent objective coverage, even if the characters differ. Author at least two endings per edition, with a satisfying resolution on both; no arbitrary language-score gate. Choices below are narrative branches, not right/wrong grammar tasks.

The examples are draft, not exhaustive supported answers. Provide two natural alternatives per required intent when possible, locale-aware variants, feedback and safe fallback. Check formality and agreement. Every mandatory answer is introduced first, either in a new-item card or bridge. Review prompts must use new scenarios and previously introduced language; three recap tasks include one comprehension, one recall and one transfer. Free recap must not reveal future chapter solutions.

## 2. Mystery

### Story 1 — The Missing Suitcase (`suitcase`)

**Hook:** You land in Barcelona to find your red suitcase gone. The only trace is a name tag, a café receipt and a train ticket attached to another bag. Inside your own bag is a blue notebook that identifies it. Find the other traveler before your fictional evening departure.

Characters: Lucía (airport attendant), Mateo (traveler), café waiter, station worker, hotel receptionist. Locations: airport, Café Sol or station, Hotel Luna. Route choice café vs station changes encounters and clues, rejoining at Hotel Luna at 18:30. Final choice: speak to Mateo directly or ask reception to coordinate. Both endings recover the bag in different ways. Preserve route and notebook clues across chapters; alternate replay must not overwrite initial earned progress. French localized edition in §5.

| Ch / access | Goals & items (Spanish draft) | Teach / recycle |
|---|---|---|
| 1. The Wrong Suitcase — free | `find`, `describe`, `locate` (asking for help is a bridge phrase); maleta, buscar, roja, etiqueta, ¿dónde está…?, teléfono | Teach *busco + object*, possessive mi, feminine agreement roja; recycle Hola, gracias from bridge. |
| 2. Follow the Trail — premium | `order`, `time`, `locate`; quisiera, billete, a las seis y media, hotel, café, ¿a qué hora…? | Teach polite requests and *a las* for times; recycle buscar, ¿dónde está…? |
| 3. The Last Clue — premium | `possession`, `confirm`, `apologize`; cuaderno, azul, es mía, ¿es esta…?, lo siento, muchas gracias | Teach mi/mía and simple confirmation; recycle maleta roja, a las seis y media. |

**Chapter 1 beats:** (1) ask Lucía for help using “Busco mi maleta” or “No encuentro mi maleta”; (2) describe red bag, choose “Es roja” or “Mi maleta es roja”; (3) read blue name tag and identify Mateo; (4) choose café or station; (5) ask directions to selected place, “¿Dónde está el café/la estación?”; (6) transfer at another information desk: ask for a missing phone after the word *teléfono* was introduced. Record name, bag and route clues; end on decision to follow Mateo. Recap: identify a red object; recall “Busco mi maleta”; ask for missing phone at a different desk with no answer shown.

**Chapter 2 beats:** (1) order/request something at café or station kiosk (“Quisiera un café / un billete, por favor”); (2) ask for Mateo (“Busco a Mateo”); (3) hear/read the Hotel Luna time clue at 18:30; (4) ask/confirm location; (5) match time and place on a note/ticket; (6) transfer: ask a clerk the time of another fictional departure (“¿A qué hora sale?”), interpret a taught new number using the bridge. Both routes teach request, location and time, including an actual station kiosk request if the reference graph lacked it. Recap: choose 18:30 from a short schedule; recall polite request; ask departure time of a different bus.

**Chapter 3 beats:** (1) greet and explain which bag; (2) confirm appointment time; (3) describe blue notebook (“Hay un cuaderno azul”); (4) choose direct conversation or receptionist; (5) identify ownership (“Sí, es mi maleta” / “Sí, es mía”); (6) acknowledge apology and thank, then transfer: distinguish your own notebook from another person’s in a separate scene. Both endings resolve mix-up. Recap: pick the correct bag from descriptions; recall “Es mía”; identify a different item politely.

### Story 2 — The Midnight Letter (`letter`)

**Hook:** A sealed invitation slides under your apartment door. A local bookshop is hosting a small midnight reading, but the address is incomplete. A book, a handwritten note and two friendly neighbors reveal the missing location. Mystery without danger or graphic content.

Characters: Elena (neighbor), Pablo (bookseller), Inés (librarian). Locations: apartment hall, bookshop or library, courtyard. Choose bookshop or library route; both reveal the reading time and courtyard. Final decision: deliver the note to the host or ask the librarian to introduce you. Two endings: join the reading as guest or help present the mysterious letter; no secret real-world location.

| Ch / access | Goals & new items | Teach / recycle |
|---|---|---|
| 1. The Letter at Your Door — free | `greet`, `find`, `locate`; carta, libro, dirección, puerta, ¿dónde está…?, cerca de (new variants only if not introduced in this edition) | *Hay* = there is; bridge Hola, gracias, busco. |
| 2. Two Possible Clues — premium | `time`, `repair`, `confirm`; medianoche, hoy, mañana, ¿puede repetir…?, a las doce, ¿es correcto? | Today/tomorrow and repeat politely; recycle carta, dirección. |
| 3. The Hidden Reading — premium | `introduce`, `invite`, `confirm`; me llamo, invitación, patio, ¿puedo entrar?, vamos, nos vemos | Teach *puedo + infinitive* for permission; recycle a las doce, libro. |

**Chapter 1 beats:** (1) greet Elena; (2) identify a letter on the floor (“Hay una carta”); (3) ask for its address (“¿Dónde está la librería?”); (4) read a simple location clue (“cerca de la biblioteca”); (5) choose bookshop or library lead; (6) transfer: ask where a different shop is. Recap: match letter/book; recall location question; locate a different door.

**Chapter 2 beats:** (1) greet the bookseller/librarian; (2) request the missing clue (“Busco la dirección”); (3) hear/read “hoy, a las doce de la noche”; (4) ask to repeat (“¿Puede repetir, por favor?”); (5) confirm today not tomorrow; (6) transfer: distinguish a different appointment time on a short note. Both branches reveal courtyard. Recap: identify today vs tomorrow; request repetition; confirm a new time.

**Chapter 3 beats:** (1) introduce yourself (“Me llamo…” with chosen fictional name); (2) read courtyard sign; (3) ask permission (“¿Puedo entrar?”); (4) choose present letter directly or ask librarian to introduce you; (5) confirm invitation and accept a plan (“Sí, vamos”); (6) transfer: ask to join a different small gathering. Recap: understand patio; introduce yourself; request permission in a new venue. Ending reveals a friendly literary surprise.

## 3. Adventure

### Story 3 — One Ticket to the Coast (`coast`)

**Hook:** You have a day to reach a coastal festival. A missed connection makes you choose between a train and a bus. Read timetables, request tickets and ask directions to arrive at the celebration. Fictional services and prices; no live travel claim.

Characters: ticket clerk Alba, friendly traveler Dani, festival volunteer. Locations: station, bus stop or train platform, seaside plaza. Choose train/bus with different signs and timing. End by joining the music event or visiting the food stalls with a friend; both arrive. French adaptation in §5.

| Ch / access | Goals & new items | Teach / recycle |
|---|---|---|
| 1. The Wrong Platform — free | `ask_help`, `locate`, `time`; tren, autobús, andén, salida, izquierda, derecha | Teach *¿dónde está…?* with direction; bridge Hola, gracias, ¿a qué hora…? |
| 2. The Last Ticket — premium | `numbers`, `order`, `choose`; billete, ida, dos, cinco euros, barato, prefiero | Teach quantities and polite ticket request; recycle tren/autobús, salida. |
| 3. The Seaside Festival — premium | `locate`, `invite`, `confirm`; plaza, festival, cerca de, lejos de, ¿vamos…?, de acuerdo | Teach *vamos a + place*; recycle izquierda/derecha, prefiero. |

**Chapter 1 beats:** (1) ask station worker for help; (2) read train/bus departure board; (3) ask location of platform; (4) follow left/right instruction; (5) choose train or bus route using timetable; (6) transfer: locate a different exit on a simple map. Recap: interpret platform/exit; recall location question; ask direction to another stop.

**Chapter 2 beats:** (1) request one ticket; (2) understand fictional price (“Cinco euros”); (3) ask for two if traveling with Dani; (4) compare two ticket prices; (5) choose route and confirm fare; (6) transfer: order a different quantity of an item at a kiosk. Both routes use numbers, requests and choice. Recap: identify price; recall “Quisiera un billete”; request two drinks.

**Chapter 3 beats:** (1) ask for plaza location; (2) interpret near/far or direction clue; (3) ask festival volunteer where music/food is; (4) choose first event; (5) invite Dani (“¿Vamos a la plaza?”) or accept invitation; (6) transfer: suggest meeting at a different location. Recap: interpret a location; recall invitation; agree to a new plan. Both endings deliver a joyful arrival.

### Story 4 — The Market Treasure (`market`)

**Hook:** A friend gives you a shopping list for a surprise picnic. At a colorful market, the items on the list point to a handmade gift hidden among the stalls. You have a fictional budget, and every clue involves finding, comparing and choosing things.

Characters: fruit seller Rosa, craft seller Iker, friend Noa. Locations: fruit stall, craft stall, picnic park. Choose which stall first; endings differ between gift choice and personal note, both meaningful. No real purchase or gambling, only fictional story choices.

| Ch / access | Goals & new items | Teach / recycle |
|---|---|---|
| 1. The Shopping List — free | `find`, `describe`, `numbers`; manzana, pan, queso, kilo, grande, pequeño | Teach plural/quantity with examples; bridge hola, busco, gracias. |
| 2. A Better Deal — premium | `numbers`, `order`, `choose`; ¿cuánto cuesta?, euro, caro, barato, quiero, medio kilo | Teach price question and *más barato*; recycle pan, manzana. |
| 3. The Picnic Surprise — premium | `preference`, `confirm`, `invite`; regalo, cesta, me gusta, no me gusta, parque, ¿vamos…? | Teach *me gusta* vs *me gustan* with limited examples; recycle barato, queso. |

**Chapter 1 beats:** (1) greet a vendor; (2) read picnic list; (3) request an apple or bread with quantity; (4) describe requested basket size; (5) choose fruit or craft stall first; (6) transfer: ask for a different item and size. Recap: match list items; recall quantity phrase; request small basket.

**Chapter 2 beats:** (1) ask price (“¿Cuánto cuesta?”); (2) understand two posted fictional prices; (3) request half a kilo; (4) compare which is cheaper; (5) select affordable gift within story budget; (6) transfer: ask price and quantity of an unrelated shop item. Recap: interpret price; recall price question; order half a kilo of another taught food.

**Chapter 3 beats:** (1) state preference (“Me gusta esta cesta”); (2) distinguish two possible gifts; (3) confirm selected gift; (4) choose attach personal note or arrange surprise basket; (5) invite Noa to park; (6) transfer: express preference about a different snack and suggest a meeting. Recap: choose correct like/dislike; recall preference; invite someone to a different place.

## 4. Everyday life & comedy

### Story 5 — Chef’s Disaster (`chef`)

**Hook:** You volunteer at a small café on its busiest day. The chef has mixed up orders and you must rescue lunch using the language of food, quantities and polite requests. Lighthearted, no actual cooking safety claims or medical/allergy advice.

Characters: chef Carmen, customer Leo, server Eva. Locations: kitchen counter, front counter or stockroom, café table. Choose help the server or check stock; both correct fictional order mix-up. End with a successful lunch or a funny apology and replacement served; no penalty for mistakes. French localized edition in §5.

| Ch / access | Goals & new items | Teach / recycle |
|---|---|---|
| 1. The Mixed-Up Order — free | `greet`, `order`, `preference`; agua, café, té, por favor, quisiera, sin azúcar | Teach polite request and *sin*; bridge Hola, gracias. |
| 2. Where Is the Bread? — premium | `find`, `numbers`, `sequence`; pan, leche, dos, una taza, primero, después | Teach sequence and un/una; recycle agua, café. |
| 3. Lunch Is Saved — premium | `repair`, `confirm`, `apologize`; lo siento, no entiendo, ¿puede repetir?, pedido, correcto, aquí tiene | Teach clarification and respectful apology; recycle quisiera, sin azúcar. |

**Chapter 1 beats:** (1) greet customer; (2) interpret a simple menu; (3) repeat/order drink (“Quisiera un café, por favor”); (4) clarify preference (tea/coffee, with/without sugar); (5) choose help Eva or check stock; (6) transfer: politely order water in a new café. Recap: match drinks; recall request; specify no sugar for a different drink.

**Chapter 2 beats:** (1) ask for bread location; (2) read a simple stock label; (3) request two cups or one cup; (4) follow “primero… después…” sequence; (5) deliver correct tray via chosen route; (6) transfer: request a different quantity of milk/water in a new setting. Recap: interpret order; recall quantity; follow different short sequence.

**Chapter 3 beats:** (1) notice wrong order; (2) apologize (“Lo siento”); (3) ask customer to repeat; (4) confirm correct request and bring replacement; (5) choose explain mistake or have chef help apologize; (6) transfer: clarify a misunderstanding at a different counter. Recap: identify correct order; recall repetition request; apologize and confirm new item. End with positive comic resolution.

### Story 6 — The Worst First Day (`firstday`)

**Hook:** On your first day volunteering at a community center, you walk into the wrong room, wear the wrong name badge and accidentally join an unfamiliar workshop. Meet new people, describe your needs and organize a small event. The comedy comes from situations, not mocking accent or mistakes.

Characters: coordinator Marta, volunteer Luis, workshop leader Sara. Locations: reception, art room or community hall, event room. Choose art workshop or welcome desk; both discover correct schedule. End by hosting welcome activity or helping the exhibition, depending on choice.

| Ch / access | Goals & new items | Teach / recycle |
|---|---|---|
| 1. The Wrong Name Badge — free | `introduce`, `greet`, `confirm`; me llamo, soy de, nombre, tarjeta, este/esta, ¿es mi…? | Teach simple introduction and *ser* for identity; bridge Hola, gracias. |
| 2. The Confusing Schedule — premium | `routine`, `time`, `repair`; trabajo aquí, taller, reunión, a las diez, hoy, no entiendo | Teach present-tense chunks and time; recycle nombre, me llamo. |
| 3. The Event That Almost Failed — premium | `invite`, `sequence`, `apologize`; ¿vamos…?, primero, después, ayuda, lo siento, hasta luego | Teach simple plans and ordering steps; recycle taller, reunión. |

**Chapter 1 beats:** (1) introduce yourself with chosen name; (2) say where you're from using a fictional profile; (3) identify correct badge; (4) ask whether a badge is yours; (5) choose art room or welcome desk; (6) transfer: introduce yourself to another new volunteer. Recap: match name; recall introduction; correct a different mistaken badge.

**Chapter 2 beats:** (1) ask workshop leader for schedule; (2) read “reunión a las diez”; (3) explain “Trabajo aquí” or “Soy voluntario/a”; (4) ask repetition/clarify “No entiendo”; (5) match room/time from chosen route; (6) transfer: ask when another meeting starts. Recap: interpret schedule; recall “No entiendo”; ask time of new event.

**Chapter 3 beats:** (1) ask for help arranging room; (2) follow first/next instruction; (3) invite someone to event; (4) apologize for initial mistake; (5) choose lead welcome or help exhibition; (6) transfer: propose a new simple plan to another participant. Recap: order two actions; recall invitation; ask for help politely. Both endings build confidence and resolve the comic mix-up.

## 5. French launch editions (three full localized arcs)

French is not a UI translation or automatically generated subtitles. Author all nine chapter graphs, accepted phrase banks, listening text, bridge cards, English glosses and transfer tasks in `fr-FR`. Reuse plot mechanics and scene art, adapt names/settings and signs. The six numbered beats in each corresponding Spanish chapter above are the required sequence; replace every target utterance and clue with French, maintain identical conceptual objective coverage and author the language-specific items below. Both routes and endings remain playable. French reviewers must approve these drafts and additional alternatives; use consistent polite *vous* with strangers, *tu* only when the story establishes familiarity. Do not expose Spanish phrases on French edition unless learner explicitly switches language.

### The Missing Suitcase — Lyon (`suitcase`, `fr-FR`)

Airport, Café du Soleil or gare, Hôtel Lune; Camille at information desk, Mathieu traveler. Fictional 18:30 meeting. Red suitcase contains blue notebook. Same two routes and endings.

| Chapter | New language (4–6 items) and recycle | Models and teaching | Recap / transfer |
|---|---|---|---|
| 1. La mauvaise valise — free | valise; chercher; rouge; étiquette; où est…; téléphone. Bridge bonjour, merci. | “Je cherche ma valise.” / “Je ne trouve pas ma valise.”; “Elle est rouge.”; “Où est le café/la gare ?” Explain *ma* vs *mon*, example *mon téléphone*. Read Mathieu name and choose route. | Match red bag; recall “Je cherche…”; ask for missing phone at new desk. |
| 2. Sur la piste — premium | je voudrais; billet; six heures et demie; hôtel; café; à quelle heure… . Recycle chercher, où est… . | “Je voudrais un café/un billet, s'il vous plaît.”; “Je cherche Mathieu.”; “À six heures et demie du soir” / “À dix-huit heures trente.” Teach times and polite requests; choose Hôtel Lune 18h30. | Identify time; recall polite request; ask when another train leaves. |
| 3. Le dernier indice — premium | carnet; bleu; c'est la mienne; c'est celle-ci ?; désolé(e); merci beaucoup. Recycle valise rouge, 18h30. | “Il y a un carnet bleu.”; “Oui, c'est ma valise.” / “Oui, c'est la mienne.”; “Merci beaucoup.” Teach possessive and agreement. Choose direct or receptionist resolution. | Match notebook clue; recall ownership; identify a different personal object. |

### One Ticket to the Coast — French Mediterranean coast (`coast`, `fr-FR`)

Ticket clerk Alice, traveler Rémi, volunteer Chloé. Fictional train/bus board, seaside festival. Both routes and endings as original.

| Chapter | New language and recycle | Models and teaching | Recap / transfer |
|---|---|---|---|
| 1. Le mauvais quai — free | train; bus; quai; sortie; gauche; droite. Bridge bonjour, merci, où est… . | “Où est le quai ?”; “À gauche.” / “À droite.”; “À quelle heure part le train ?” Teach question and directions; fictional board; choose train or bus. | Read quai/sortie; recall location question; locate another exit. |
| 2. Le dernier billet — premium | billet; aller simple; deux; cinq euros; moins cher; je préfère. Recycle train/bus, sortie. | “Je voudrais un billet, s'il vous plaît.”; “Ça coûte cinq euros.”; “J'en voudrais deux.”; “Je préfère le bus.” Teach quantity and preference. | Match price; recall ticket request; ask for two different items. |
| 3. La fête au bord de la mer — premium | place; festival; près de; loin de; on va…; d'accord. Recycle gauche/droite, je préfère. | “Où est la place ?”; “C'est près de la gare.”; “On va au festival ?”; “D'accord.” Teach *au/à la* via examples. | Understand a location; recall invitation; suggest different meeting place. |

### Chef’s Disaster — Lyon (`chef`, `fr-FR`)

Chef Claire, customer Léo, server Éva. Café/kitchen setting with fictional menu. Both service routes and endings as original.

| Chapter | New language and recycle | Models and teaching | Recap / transfer |
|---|---|---|---|
| 1. La commande mélangée — free | eau; café; thé; s'il vous plaît; je voudrais; sans sucre. Bridge bonjour, merci. | “Je voudrais un café, s'il vous plaît.” / “Un café, s'il vous plaît.”; “Sans sucre, s'il vous plaît.” Teach polite request and *sans*; introduce *de l'eau* as model. | Match drinks; recall request; order another drink without sugar. |
| 2. Où est le pain ? — premium | pain; lait; deux; une tasse; d'abord; puis. Recycle eau, café. | “Où est le pain ?”; “Deux tasses, s'il vous plaît.”; “D'abord le pain, puis le café.” Teach quantities and sequence; choose stockroom/server route. | Interpret order; recall quantity; follow new sequence. |
| 3. Le déjeuner est sauvé — premium | désolé(e); je ne comprends pas; vous pouvez répéter ?; commande; c'est bien ça ?; voilà. Recycle je voudrais, sans sucre. | “Je suis désolé(e).”; “Vous pouvez répéter, s'il vous plaît ?”; “Un thé sans sucre, c'est bien ça ?”; “Voilà.” Teach clarify and confirm without pretending speech scoring. | Match corrected order; recall repetition; apologize and confirm new item. |

## 6. Content production checklist per edition

1. Create catalog entry with genre, locale, title, three chapter IDs, real skills, original art and access flags (opening free, next two premium).
2. Freeze plot graph and route/ending flags. Keep required clues and teaching coverage across both branches. Set unique IDs, content version and locale-specific story-state snapshots; migrations preserve old completions.
3. Write actual line-by-line JSON with new/recycled item IDs and bridge cards; explicit teach node(s), 5–8 meaningful interactions per chapter path, transfer and 3 recap tasks; correct English support. Draft two phrase alternatives when sensible and contrast cases. Link curriculum skill registry. Never put answer keys in browser payload.
4. Check variants with fluent reviewer, native-style speech output where available, cultural details and readability. Mark `draft`, `structurally_validated`, `linguistically_reviewed`, `playtested`, `published` separately. Don't mark reviewed without evidence. Draft demo may run with explicit label; ordinary catalog must not advertise drafts as published.
5. Run graph/locale/curriculum validator and enumerate every reachable path; test chapter starts, resume, clue preservation, hint/fallback, language switching, no misleading skills, free review and replay, premium lock, first completion metering exactly once. Test at least one distinct edition in each locale for real billing authorization; all others require automated billing invariant tests.
6. Record actual review/test results per chapter; publish complete editions only. First-launch release report must show 6 distinct story concepts, 3 genres, 9 complete reviewed editions, 72 playable localized chapters; verify 9 free and 18 premium. If less, report actual count and remaining work rather than presenting a false launch.

## 7. Release and retention beyond first launch

A library alone does not sustain subscription renewal. Spanish-only launch has 12 premium chapters and French-only has 6, below eight new units per monthly period for a French-only user. Treat the $7.99/8 chapter plan as a sandbox/proposed offer, not a justified live subscription until fresh content is available in each offered language. Before accepting real subscriptions, expand French to all six stories (or offer transparent language-specific lower allowance/price with new billing configuration and user consent), and ensure enough upcoming episodes to make renewal valuable. Do not charge customers for unavailable content. Prioritize a rolling calendar: two 3-chapter mini-arcs per month plus additional standalone chapters or a smaller validated allowance, matched to actual editorial capacity. Reuse high-frequency phrases in new situations, add A2 when beginner path is solid, introduce Romance/Fantasy/Thriller and additional languages only after content QA. No paid runtime generation is necessary to launch.
