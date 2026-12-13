# France pilot — The Lantern Promise

Updated December 11, 2026, following the [country journey validation report](../reports/PlayTalk%20country%20journey%20validation.md). Open **http://127.0.0.1:3000** with the local app running and choose **Visit France**, then **Story 01: The Lantern Promise**. Direct entry at **http://127.0.0.1:3000/france** also works.

## From opening the app to playing

1. **Country selection (`/`).** The default entry shows the animated France preview and a clear destination action. Countries lead into one Stories & genres selector. The French hub has the city adventure plus six three-chapter stories; other languages have the six chapter adventures. All use the updated block-style interface.
2. **Story selection, then your reason to go (`/france`).** A new player receives Noé’s festival invitation and chooses visiting or settling in. Both intentions share this pilot’s first evening. Returning players resume their owned France save instead of restarting.
3. **Level 1: first words.** Start with Bonjour, Merci and S’il vous plaît. Each word follows listen → meaning choice → spoken reply. English, hints, audio replay and an explicit accessible continuation remain available. Tapping a meaning/card alone never completes a speaking turn. The playable neighbourhood remains hidden until these words are completed.
4. **Enter France.** The explicit Level 2 entry opens arrivals. Story levels then introduce the tram, café, Jeanne’s house and helping Noé. Locations and tasks unlock with progress; a new player does not receive the entire game dashboard at once.
5. **Make a place for yourself.** Neighbour projects unlock at story milestones. Speak a construction choice, collect materials, then place the upgrade. Return to the main story at any time; projects, character memories and core progress are saved separately.
6. **Return and continue.** The brand/home and country controls return to the country selector. Selecting France resumes the existing run. Completion lights the festival lanterns; optional remaining projects can still be finished, and replay is explicit.

The six chapter adventures use `/stories` inside the same updated visual system. Genre filters, numbered stories, four target languages, chapter selection, speaking, review and saved play links remain available. Old root play URLs offer an explicit link to the owned save, which now opens in the updated block-style player. There is no separate “original library” product choice. The former landing/onboarding markup is removed. Old home/onboarding and unknown screen links resolve to the current selector; owned saved-play links take priority and keep their progress. Names remain editable in Settings and languages in story selection.

### Plot choices that change your next activity

After getting the festival map (story step 2), choose to meet Noé or help Lucie build a welcome sign first. After inviting Jeanne (step 6), choose to guide the last guests or prepare her garden first. Choosing help opens the actual city project, including its French conversation, collecting materials and placing the upgrade. The main speaking task stays saved. The route and construction are recorded separately; a route button never awards speaking evidence. Built upgrades drive the existing NPC memories, and the journal records the chosen path.

These two authored decisions appear for current journeys at their matching story moment, including after reload. Older advanced saves do not receive invented choices or get sent backwards. The server accepts older clients continuing core speech without the optional decisions. Replay clears the route choices with the rest of the evening.

The story centres on bringing a forgotten lantern festival back to life. Noé needs a teammate, Inès needs a reason to fill the café terrace again, and Jeanne thinks the neighbourhood has forgotten her. The player grows from saying hello to inviting her back and guiding the other guests. Nine animated lanterns light after Jeanne accepts the invitation; the opening prop is a lantern. Step positions remain stable so existing progress is preserved. Changed language goals have new task IDs; the journal only shows phrases actually practised under those IDs, rather than re-labelling older suitcase evidence.

## Beginner opening and levels

New journeys begin with **Level 1: Your first words**, before the map appears. Learn **Bonjour**, **Merci**, then **S’il vous plaît** one at a time. Each word has a listening card, a meaning check, a speaking turn, English help and a hint. Replay audio freely. A meaning choice prepares a reply; only a separate voice submission or explicit no-microphone continuation advances the word. There is no timer or lost-life penalty. Known conflicting words and silence do not pass.

After three words, **Enter France · Level 2** opens the neighbourhood. The next levels are arrival (two goals), tram (two), café, blue door and helping Noé. Later destinations/characters stay locked until their level; current-level task progress and completion rewards show the path forward. There are **six levels and ten core language tasks**, comprising three introductory words and the existing seven-goal story. The visit/live preference still shares this pilot; it does not unlock a second campaign.

Old saves with story progress resume at their original step. Only successful introductory attempts add those words to the journal; legacy progression does not invent practice evidence. An old save still at story step zero receives the new introduction.

## Playable scope

An original isometric 2.5D block world with walking characters, buildings, trees, a canal and bridge, a tram, a café and Jeanne’s garden. Collision and pathfinding make this a navigable neighbourhood. SVG geometry and React provide the scene without a new renderer dependency. It is not a first-person 3D sandbox or Minecraft integration.

Noé invites a new volunteer to help revive the neighbourhood’s lantern festival. Lucie supplies a map, Noé becomes your teammate, Inès shares why the festival matters, and you invite Jeanne to return with her lanterns. At the end, you guide the last guests from the tram: your role changes from needing help to giving it. The café is visibly on the left. Light the first lantern returns the player to Jeanne’s garden.

| Beat | Place / character | French objective |
| --- | --- | --- |
| A friendly first word | Arrivals / Lucie | Bonjour |
| The festival map | Arrivals / Lucie | Je cherche le plan |
| Ask again | Tram stop / Noé | Plus lentement, s’il vous plaît |
| Follow the lead | Tram stop / Noé | Où est le café ? |
| A pause and a clue | Café / Inès | Un café, s’il vous plaît |
| Invite the lantern keeper | Jeanne’s house / Jeanne | Venez avec nous |
| Become someone’s guide | Tram stop / Noé | Le café est à gauche |

Visiting and settling in are saved intentions sharing this complete first evening. Separate travel/relocation campaigns and other countries’ world editions are later scope. The existing four-language story library remains available. Arrival is a fictional welcome-desk conversation; no universal entry fee, immigration language exam or legal eligibility is simulated.

## Controls and learning

### Grow the city through quests

The accepted direction is exploration and city growth through quests. There is no block-placement editor. **City quests** opens three neighbour projects, also accessible through keyboard-focusable markers in the world. Projects unlock with the main learning journey, and available projects can be tackled in either order or after the story ending. The garden opens after inviting Jeanne; older projects already in progress remain resumable.

| Project | Available from | Two valid spoken choices | Visible result |
| --- | --- | --- | --- |
| Lucie’s welcome sign | Level 2 / enter the world | Bleu / Vert | A blue or green welcome sign |
| Inès’s café terrace | Level 3 / reach Noé | Une table / Des fleurs | A café table or flower planter |
| Jeanne’s garden | Level 6 / invite Jeanne back | Une lampe / Le banc | A glowing lamp or garden bench |

Each project follows **talk → collect → build**. Listen to the bilingual choices, speak your preference, walk to the marked materials, then carry and place the upgrade. Tapping a card previews it; it does not select a permanent construction. An explicitly matched different valid spoken reply overrides the previewed card. Guided practice and no-microphone continuation remain available. Building changes the scene and saves that choice. Reload resumes the current stage without rebuilding or duplicating materials.

The owner later thanks you for your specific upgrade in French and English. Noé remembers the first neighbour you helped. The journal and ending show your actual constructions. These are authored state-dependent conversations, not unrestricted AI roleplay or a second campaign. The festival journey and learning prerequisites stay saved while completing projects.

The roleplay reference was Kavana’s [official site](https://heykavana.com/) and [official app listing](https://play.google.com/store/apps/details?hl=en&id=com.kavana.android), which describe playing a character, consequential choices and memory. We read those descriptions; we did not play or independently validate Kavana. This pilot uses original artwork and characters with bounded authored choices.

### Shared controls

- Click a path to walk. Arrow keys or W/A/S/D move in screen directions. Buildings and canal water block movement; the bridge is traversable.
- Click a location name or use the location buttons to follow a walking route and meet a character. Keyboard users can use these controls. Reduced-motion mode moves directly to the destination.
- Optional + discoveries work with pointer or keyboard focus and Enter/Space. Four discoveries save words and clues in the journal.
- English plot narration precedes French character speech. Sentence captions follow actual media playback, with bubbles above the active character/player and matching talking poses.
- Tap a bilingual reply to select and hear it; tapping does not submit. English meanings can be hidden/shown. **Give me a hint** exposes an authored key phrase and explanation. Final-task models are initially hidden; **Show reply ideas** restores them.
- **Speak my reply** starts capture. **Stop & send my voice** submits directly without a transcript editor. Capture also sends after 20 seconds; the input meter shows activity and Cancel discards capture/transcription.
- First use explains the current speech service and requests voice-practice consent; the browser controls microphone permission separately. See [local setup](LOCAL_SPEECH.md).
- **Continue with chosen reply** and written input make the complete story accessible without a microphone. Wrong choices remain on the current task. Successful replies reveal a story payoff before the next encounter.
- Journal entries, earned discoveries and lesson progress survive reload through the guest session. Replay starts a fresh evening only after completion.
- Header controls mute audio and pause ambient motion. Movement help exposes slower playback and English settings. System reduced-motion preferences are respected.

## Speech and evidence

The shared matcher accepts authored variants, small recognition differences and short meaningful French replies. Initial hesitations are tolerated. Typed matching remains stricter. Neither Parakeet nor Whisper receives an expected-answer prompt.

A selected model never makes unrelated speech correct. Guided voice requires both compatible meaning and bounded spelling similarity to the spoken phrase. Polite endings are removed for this comparison when the phrase has substantive content, so “please” alone cannot pass an order, map request or invitation. Close recognised beginner variants can still advance; random sentences and filler alone retry the current task. Recognised wrong answer cards are excluded from that fallback. Protected objects, quantities, ownership, colours, directions and negation still require clarification. Silence is rejected before recognition. A shorter retry, hint and explicit selected reply offer recovery from recognition problems.

Server outcomes `speech_matched`, `guided`, `recognition`, `written` and `unmatched` remain separate. A machine match is not a pronunciation score, human intelligibility judgment or proof of independent learning. Guided/card continuation never counts as a matched voice answer; the ending explains this.

The pilot has a dedicated 151-sentence NVIDIA Magpie v2607 recording pack: Sofia for French and John for English (US accent). Media playback drives sentence captions and speaking poses. It is separate from the existing five-locale catalog pack. Generation rejects missing/silent audio before atomically publishing the manifest. After the real speech trials, German uses Parakeet v3; French/Spanish/Japanese use Whisper. The French and Spanish phonetic probes exposed Parakeet regressions, so the protected meaning guards were preserved. Native pronunciation approval is still pending. See [research/trial notes](BEGINNER_JOURNEY_RESEARCH.md) and [local setup](LOCAL_SPEECH.md).

## Persistence and security

The existing guest session, same-origin checks, request bounds and transactional idempotency are reused. A `france_runs` row stores the owned evening, step/version, discoveries, support, journey intention and city project stages/choices/order. Existing story runs, user settings, completions and billing records remain intact.

Actions require the current run UUID and expected version. An old tab cannot advance a replay at the same version. Lost responses retain the original UUID and exact payload for retry; authoritative reload resolves changed-tab state. Hints/discoveries never advance the lesson. Attempts use the existing evidence table without stored raw audio/transcripts. Cosmetic world position and display preferences use browser storage; lesson progress uses the server. Operator deletion must include the owner’s `france_runs` row and corresponding attempts. Guest-cookie loss retains the existing recovery limitation.

See [API additions](API.md#france-world-pilot) and [security/retention policy](SECURITY.md).

## Pilot versus launch

This delivery is one complete French evening. It excludes crafting, terrain destruction, multiplayer, procedural geography, separate travel/living campaigns and German/Spanish/Japanese world editions.

A supervised public pilot still needs native French/audio review, real novices using their own microphones, target-device/accessibility checks and measured speech-host capacity. The current local recognizer allows one inference per server process and returns a recoverable busy error on overlap. It is not a scaled speech service. Expansion should follow a fair comparison with the current player, including delayed unseen speaking tasks, actual navigation time and return behaviour. Full launch additionally needs recoverable identity, operations/privacy, content maintenance, media rights and payment verification if charging.

Generated-audio browser probes use real MediaRecorder encoding, the configured local recognizer and versioned gameplay actions. They do not reproduce the user’s physical microphone or establish representative beginner-accent accuracy. Executed counts and retained artifacts are recorded in [test results](TEST_RESULTS.md).
