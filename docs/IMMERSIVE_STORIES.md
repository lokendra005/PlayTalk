# Immersive story learning — current local experience

The story must give every sentence a purpose. The learner sees a situation, hears a contextual character, chooses what they mean, practises saying it, then sees what that response changes. All six arcs use this flow in German, Spanish, Japanese and French; English remains the comfortable support language.

## The playable loop

1. Read the visible plot beat; open Story so far or the clue journal for the episode question and mission. Chapter one opens a phrase walkthrough; later acts offer an optional refresher.
2. Choose **Start narrated story** to opt into English plot narration followed by native character dialogue. New scenes continue automatically after responses. One-scene replay, Stop, mute and reduced motion remain available.
3. Tap a bilingual response to hear its pronunciation. The tap selects a practice card; it does not advance the plot.
4. Speak, then Stop to send the voice answer directly. Raw recognized text stays out of the interface. A live local input meter helps identify a flat microphone signal. Typing is under Type instead. Selecting a reply enables guided speaking: a non-conflicting voice attempt may continue using the chosen reply if recognition misses parts, labelled as recognition practice. Selected-card fallback also remains available.
5. A successful response advances the scene. Narrative reactions acknowledge what worked; discoveries unlock through progress and appear in the mission/journal. Unmatched typed responses preserve their draft; an unmatched voice attempt offers a retry without exposing its recognition text or revealing a new discovery.
6. Make a route choice, see its consequence and carry it into the next act's recap. Finish with a local resolution and a new question, or the final emotional payoff. Free recap and answer-hidden review follow.

No narration or microphone starts on initial page load. Opted-in story narration follows node advances, not hint/version updates, and Stop disables it. Capture cancels playback. Characters stay in place during a continuous conversation and re-enter when location/participants change. Explicit practice scenes distinguish a new learning context from a plot teleport.

## Six arcs (authoring spoilers)

| Story               | Build-up                                              | Escalation                                                                      | Payoff                                                                                          |
| ------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Missing Suitcase    | A first solo trip, an empty belt and the wrong case.  | A stranger's name becomes a confirmed hotel/time; two red bags remain.          | The blue notebook identifies the bag. Two nervous travellers understand each other.             |
| Midnight Letter     | A torn invitation draws a hesitant neighbour outside. | Missing address, day/time ambiguity and the courage to request repetition.      | Elena sent it; every guest once arrived as a newcomer. The next invitation is yours to pass on. |
| Ticket to the Coast | A missed train threatens a first independent outing.  | Compare routes/fares, make a plan for two and choose together.                  | Invite your companion into the celebration, then make room for another lost traveller.          |
| Market Treasure     | An ordinary picnic list hides a small welcome gift.   | Budget and quantities reveal that Noa is preparing for a new neighbour.         | A flower repeats Noa's own first welcome; the newcomer contributes to the next picnic.          |
| Chef's Disaster     | Two drink tickets expose the danger of guessing.      | Missing bread requires a shared sequence; a final wrong cup requires listening. | An apology, repetition and confirmation repair both an order and the team's trust.              |
| Worst First Day     | Ana's wrong badge makes belonging feel difficult.     | Conflicting schedules become a sequence once Ana asks for help.                 | Ana welcomes the next person holding a wrong badge—the role has reversed.                       |

## Learning progression and evidence

Chapter one begins with short requests, names, objects and directions, with explicit modelling. Chapter two adds quantities, times, comparisons and clarification, with optional phrase preparation. Chapter three asks learners to confirm, repair, invite and resolve a situation. Every act retains bilingual choices and free hints/English help; chapter responses are therefore supported practice, including speech. Independent recall is measured only in separate answer-hidden review. Completing a story does not establish fluency or accent accuracy.

There are 108 contextual task exchanges, each authored in all four target languages with an English meaning. The current voice pack covers the actual narrator/dialogue/card corpus. See SPEECH_AND_HELP.md and LOCAL_SPEECH.md for setup and privacy.

The compact engine retains six language interactions plus one route per chapter, stable progress/task IDs and sandbox billing. It does not claim a large branching RPG, fully dynamic NPC conversation, generated video or phoneme-level lip-sync. All language remains draft; native review, human engagement/learning tests and production/payment gates remain external evidence requirements.

## Direct beginner voice flow

Speak your answer starts explicit capture; Stop and send voice sends it through local recognition and gameplay automatically. There is no recognition-text review step. The visible response field is a typing fallback and is never filled with raw recognized speech. Capture also ends/sends at 20 seconds; Cancel recording discards an active capture or pending transcription. Finalized voice attempts are supported practice.

Small spelling/recognition differences and common Japanese readings can pass. Known competing nouns, ownership, numbers, colours, directions, preferences and negation are protected. This is lesson-scoped tolerance, not a general semantic engine or an accent score. Lost commits keep one request/payload and block fresh recording until retry or an authoritative reload reconciles them.
