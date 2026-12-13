# Walkable story worlds

All six catalog stories now open in a shared playable block world in French, Spanish, German and Japanese. Each story has three chapter levels and seven quest stops per chapter. The Lantern Promise keeps its larger France neighbourhood and its existing optional construction quests.

## Playing

From the homepage, choose a destination or story language, then a story. Every chapter includes an avatar, moving characters, a path and numbered quest stops. Click an open part of the plaza, use arrow keys/WASD while the map is focused, or use the four touch buttons. **Go to quest** walks to the current stop; **Talk to [character]** replays their dialogue. The existing narration, subtitles, hints, bilingual reply cards and voice input remain available. Dialogue controls also remain directly accessible so movement never blocks learning or keyboard access.

Correct learning responses advance the existing server-saved chapter state and turn quest markers into world upgrades. Walking alone cannot complete a task, skip a language check, grant a purchase or issue a reward. Story choices, chapter completion, Mission tracking and rewards continue through the existing game APIs. Reloading reconstructs world upgrades from saved chapter progress; the avatar's temporary walking position resets.

The stories have distinct project themes: the departure trail, midnight trail, coast festival, neighbourhood picnic, community kitchen and welcome square. Chapter scenery follows the existing story scenes and route branches. These are shared chapter worlds; the larger France side-quest construction campaign has not been copied into unrelated plots.

## Validation

`tests/story-world.test.ts` checks catalog coverage and paths from every accessible plaza tile to every quest, including a tree detour. `tests/e2e/story-world.spec.ts` covers all six stories in all four languages: walking, three chapter levels, seven responses per level, upgrades and reload persistence. Japanese runs use a narrow mobile viewport. Existing speech and France tests cover their respective systems; automated transcript checks do not certify human pronunciation or microphone quality.

Live releases remain isolated from the root build and test databases. Deploy through the existing immutable release script; retain the hosting supervisor and public database.
