# Beginner journey and NVIDIA speech trial

December 10, 2026. These are implementation research notes, not evidence of learning efficacy or representative accent accuracy.

## What informed the change

| Reference | What was checked | Useful design choice |
| --- | --- | --- |
| [Noun Town](https://noun.town/games/) | Official game description; hands-on with its free [French Who’s Hiding? game](https://noun.town/game/animals-hiding/): selected French, three animals, found “le gorille,” received +150 and advanced to round 2. The paid desktop/VR adventure was not tested. | One audible target, an action in the scene, immediate feedback; repeat audio without losing progress. |
| [Influent](https://playinfluent.com/about-influent-language-learning-game/) | Official description and [native pronunciation/language notes](https://playinfluent.com/languages/); not installed. | Tie useful vocabulary to visible objects and let learners replay a word. Exploration alone does not create a speaking curriculum. |
| [Lingo Legend](https://www.lingolegend.com/) | Official site and [developer App Store listing](https://apps.apple.com/us/app/lingo-legend-language-learning/id1559557734); not installed. | Keep the character/quest journey, introduce language in useful themes, make the next achievable goal visible. |

[Beginner immersion discussion on Reddit](https://www.reddit.com/r/languagelearning/comments/1ria28e/what_kind_of_game_is_best_for_beginner_language/) includes learners finding ordinary games’ dialogue and unfamiliar vocabulary too difficult. It also includes self-promotion; recommendations there are not independent validation. An older [Noun Town discussion](https://www.reddit.com/r/Games/comments/17oc8q4/noun_town_language_learning_noun_town_a_cozy_game/) includes a player unable to activate the microphone. These are individual reports, not estimates of current product quality. They support testing small comprehensible steps and a clear microphone/recovery flow, rather than assuming immersion fixes those problems.

## Applied to PlayTalk

The neighbourhood stays off screen until Level 1 is complete. Three words—Bonjour, Merci, S’il vous plaît—each follow **listen → understand → speak**. A meaning choice prepares the speaking scaffold; it does not submit a spoken response. The microphone sends directly after Stop, with no transcript editor. A clearly separate chosen-reply fallback remains available. Wrong meaning choices, silence and conflicting learned words do not pass.

Levels 2–6 reuse the connected missing-suitcase story: arrival, tram, café, blue door, then helping someone else. Destinations and characters unlock with the story. Progress shows the current level’s tasks; boundary rewards name the completed level. The map camera follows the active conversation/player. Hints, English, repeat listening, pause and reduced motion remain available. Existing advanced saves resume at the same story step without claiming that the new introductory words were practised.

This is still one small French pilot. It does not establish long-term retention, CEFR attainment, a complete beginner course, four country worlds or a Minecraft-style 3D sandbox. Next validation should involve real novices, their own microphones, delayed recall without cards, and observation of where they seek help.

## NVIDIA trial

[Parakeet TDT 0.6B v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) is **speech recognition**, not speech synthesis. It supports French/German/Spanish, but not Japanese. [Magpie multilingual v2607](https://huggingface.co/nvidia/magpie_tts_multilingual_357m) is the NVIDIA TTS model tested here. Both ran locally through the official [NeMo-Speech.cpp](https://github.com/NVIDIA/NeMo-Speech.cpp) v0.3.1 Mac Metal release, without a paid API or NVIDIA GPU.

Runtime archive SHA-256: `97f776f7dfb2c17c591105b1fab5125908ce7ac235d8d34fe0193e47595df326`. Parakeet q8 model SHA-256: `e3880d0aaaaf2c308ea2c35016b2b895c423eb3fda924c1b463d1c19b7f4d32e`. Magpie and NanoCodec downloads were checked against the runtime’s pinned model index.

Seven generated input clips were run through both recognizers: French hello/please/thanks, a hesitant suitcase phrase, English-voice “Bon joor,” and hesitant German/Spanish suitcase phrases. Both produced the expected words on six and the same extra-word error on the hesitant French suitcase clip. Parakeet took 0.33–0.90 seconds per invocation; Whisper took 1.84–2.53 seconds in this small run, excluding recording/upload and game actions. This is a local smoke comparison, not an accuracy benchmark. The app retains bounded meaning matching and distinguishes guided practice from matched speech.

The wider real-codec beginner suite then exposed two Parakeet regressions: French phonetic “Ell ay roozh” became “Ally Rose” (a different colour), and Spanish phonetic “Boos koh mee teh leh foh noh” became “Boozkome telephone no.” (a false negation). The existing meaning guards correctly refused those interpretations. German’s full hesitant and phonetic journeys passed. The app therefore enables Parakeet for German only and keeps Whisper for French/Spanish/Japanese. This is a deterministic, measured routing choice; it does not establish that either model is universally better. No expected reply was supplied to either recognizer, and the guards were not weakened to fit the model.

Magpie generated the French greeting; independent Whisper readback returned “Bonjour, bienvenue en France !”. German and Spanish greeting WAVs were also generated. **Japanese Magpie failed in this release binary** because it lacks the optional native Japanese tokenizer. The [runtime documentation](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/v0.3.1/docs/tts/models.md) requires a build with `NEMO_SPEECH_TTS_WITH_JA=ON`. Japanese therefore keeps the existing Kyoko recording pack and Whisper recognizer. The France pilot uses its own Magpie pack; the four-language story catalog keeps its existing recorded voices.

Local artifacts: `data/qa/nvidia-trial/` (ignored, generated non-personal audio). Browser test results and final counts are in [test results](TEST_RESULTS.md). Machine readback catches wrong words and locale mistakes; native French listening approval and representative human accent tests are still required.


All 31 generated French pilot segments were independently read back with Whisper. Three suspect renders were replaced with deterministic seed-7 renders and included in the pack fingerprint; after repair all 31 preserved the expected words under case/accent/punctuation normalization. The three first words were correct before and after repair. This is a wrong-word check, not native acoustic approval. That December 10 pack contained 92 French/English segments and a separate 1,844-segment catalog. The December 11 city expansion has 135 pilot segments and 1,887 catalog segments. All 18 added French segments passed independent word readback after clearer blue/bench wording and a seed-7 garden question repair; details are in [test results](TEST_RESULTS.md).


The final controlled France runs completed all ten language tasks on their first attempt in each profile. A stand-alone French left-direction approximation such as “A. Gush?” is normalized only for French location tasks that accept gauche; written grading and conflicting directions/objects/numbers/negation remain protected. Native-audio substitution was removed from the regression test, so a missed original utterance now fails the test. Guided replies remain separately counted; these results are not independent-recall or human pronunciation scores.

The unified Stories & genres update adds block-style chapter scenes and two France plot decisions. The richer English recipe/supper narrative is recorded in a 145-segment France pack; the shared catalog now has 1,897 segments. French model phrases and their repaired renders are unchanged. The fresh guest rehearsal uses localhost:3001 with a separate database; its browser origin was verified as secure-context/microphone-capable in Chrome. Physical human accent reliability remains unmeasured.
