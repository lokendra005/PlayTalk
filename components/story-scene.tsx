"use client";
import { useState } from "react";
import VoxelStorySetting from "./voxel-story-setting";
import { VoxelPerson } from "./france-world";
import { project } from "@/lib/france-world";
import StoryWorld from "./story-world";
import { storyQuestStops } from "@/content/story-world";
export function StoryScene({
  title,
  number,
  art,
  speaker,
  character,
  lineTarget,
  lineEn,
  narration,
  discovery,
  caption,
  speaking,
  loading,
  role,
  onNarrate,
  onCharacter,
  onStop,
  storyMode,
  onStoryMode,
  locale,
  sceneKey,
  completed,
  storyId,
  node,
}: {
  title: string;
  number: number;
  art: string;
  speaker: string;
  character: string;
  lineTarget: string;
  lineEn: string;
  narration: string;
  discovery?: string;
  caption: string;
  speaking: boolean;
  loading: boolean;
  role: "narrator" | "character" | "answer";
  onNarrate: () => void;
  onCharacter: () => void;
  onStop: () => void;
  storyMode: boolean;
  onStoryMode: () => void;
  locale: string;
  sceneKey: string;
  completed: boolean;
  storyId: string;
  node: number;
}) {
  const [paused, setPaused] = useState(false);
  const quest = storyQuestStops[Math.max(0, Math.min(6, node))];
  return (
    <div className="story-scene">
      <div className="scene-heading">
        <span className="eyebrow">
          CHAPTER {String(number).padStart(2, "0")} · LIVE STORY
        </span>
        <h1>{title}</h1>
      </div>
      <div
        className={`cinematic-stage ${completed ? "is-complete" : ""} ${paused ? "motion-paused" : ""} ${speaking ? "is-speaking" : ""}`}
        data-speaking={speaking ? role : "none"}
        aria-label="Animated story scene"
      >
        <VoxelStorySetting art={art} />
        <div className="scene-light" aria-hidden />
        <StoryWorld
          storyId={storyId}
          node={node}
          completed={completed}
          paused={paused}
          speaker={speaker}
          onTalk={onCharacter}
        />
        <svg
          className="scene-cast"
          viewBox="200 40 1000 700"
          aria-label="Story characters"
        >
          <g
            transform={`translate(${project(quest.x, quest.y - 1).x} ${project(quest.x, quest.y - 1).y}) scale(.9)`}
          >
            <g
              key={sceneKey + "left"}
              className={`actor actor-left ${speaking && role === "character" ? "talking" : "listening"}`}
              aria-label={`${speaker}, animated character`}
            >
              <g
                className="actor-pose"
                data-character={character === "mateo" ? "noe" : "lucie"}
              >
                <VoxelPerson
                  person={character === "mateo" ? "noe" : "lucie"}
                  speaking={speaking && role === "character"}
                />
              </g>
            </g>
          </g>
          <g
            transform={`translate(${project(18, 15).x} ${project(18, 15).y}) scale(1.4)`}
          >
            <g
              key={sceneKey + "right"}
              className={`actor actor-right ${speaking && role !== "character" ? "talking" : "listening"}`}
              aria-label="Animated storyteller"
            >
              <g
                className="actor-pose"
                data-character={character === "mateo" ? "lucie" : "noe"}
              >
                <VoxelPerson
                  person={character === "mateo" ? "lucie" : "noe"}
                  speaking={speaking && role !== "character"}
                />
              </g>
            </g>
          </g>
        </svg>
        <div
          className={`scene-subtitles speech-bubble ${speaking && role !== "character" ? "bubble-right" : "bubble-left"}`}
          data-speaker={speaking && role !== "character" ? "right" : "left"}
          aria-live="polite"
        >
          <span className="eyebrow">
            {speaking
              ? role === "narrator"
                ? "NARRATOR · ENGLISH"
                : role === "character"
                  ? speaker.toUpperCase()
                  : "YOUR PRONUNCIATION PRACTICE"
              : speaker.toUpperCase()}
          </span>
          <p lang={speaking && role === "narrator" ? "en" : locale}>
            {speaking ? caption : lineTarget}
          </p>
          {(!speaking || role === "character") && (
            <small lang="en">{lineEn}</small>
          )}
        </div>
      </div>
      <div className="story-beat" aria-label="Current story beat">
        <span className="eyebrow">
          {completed ? "THE CHAPTER’S PAYOFF" : "IN THE STORY"}
        </span>
        <p key={sceneKey + narration}>{narration}</p>
      </div>
      {discovery && (
        <div className="latest-discovery" role="status">
          <strong>In your notebook</strong>
          <p>{discovery}</p>
        </div>
      )}
      <div className="narration-actions">
        <button aria-pressed={storyMode} onClick={onStoryMode}>
          {storyMode ? "Narrated story on" : "Start narrated story"}
        </button>
        <button onClick={onNarrate}>Narrate this scene</button>
        <button onClick={onCharacter}>Hear {speaker}</button>
        {(speaking || loading) && (
          <button onClick={onStop}>Stop narration</button>
        )}
        {loading && !speaking && <span role="status">Preparing voice…</span>}
        <button
          className="motion-control"
          onClick={() => setPaused(!paused)}
          aria-pressed={paused}
        >
          {paused ? "Resume animation" : "Pause animation"}
        </button>
      </div>
      <details className="narration-transcript">
        <summary>Story transcript & English subtitles</summary>
        <p>{narration}</p>
        <p lang={locale}>{lineTarget}</p>
        <p lang="en">{lineEn}</p>
      </details>
    </div>
  );
}
