"use client";
import { useEffect, useRef, useState } from "react";
import { VoxelBox, VoxelPerson } from "./france-world";
import { project, WORLD } from "@/lib/france-world";
import {
  storyQuestStops,
  storyWalkable,
  storyWalkingPath,
  storyWorlds,
} from "@/content/story-world";
import type { Point } from "@/content/france";

export default function StoryWorld({
  storyId,
  node,
  completed,
  paused,
  speaker,
  onTalk,
}: {
  storyId: string;
  node: number;
  completed: boolean;
  paused: boolean;
  speaker: string;
  onTalk: () => void;
}) {
  const world = storyWorlds[storyId];
  const active = Math.max(0, Math.min(6, node));
  const earned = completed ? 7 : Math.max(0, Math.min(7, node));
  const stop = storyQuestStops[active];
  const [position, setPosition] = useState<Point>({ x: 14, y: 20 });
  const [target, setTarget] = useState<Point | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!target) return;
    const next = storyWalkingPath(position, target)[0];
    if (!next) return;
    const timer = setTimeout(() => setPosition(next), 100);
    return () => clearTimeout(timer);
  }, [target, position]);
  const walking =
    !!target && (position.x !== target.x || position.y !== target.y) && !paused;
  const near =
    Math.abs(position.x - stop.x) + Math.abs(position.y - stop.y) <= 1;
  const move = (dx: number, dy: number) => {
    setTarget(null);
    setPosition((p) => {
      const next = { x: p.x + dx, y: p.y + dy };
      return storyWalkable(next) ? next : p;
    });
  };
  if (!world) return null;
  return (
    <>
      <svg
        ref={svg}
        className="story-world-map"
        viewBox="200 40 1000 700"
        role="group"
        aria-label="Walkable story world"
        tabIndex={0}
        data-player-x={position.x}
        data-player-y={position.y}
        data-earned={earned}
        onKeyDown={(e) => {
          const direction: Record<string, [number, number]> = {
            ArrowUp: [0, -1],
            w: [0, -1],
            ArrowDown: [0, 1],
            s: [0, 1],
            ArrowLeft: [-1, 0],
            a: [-1, 0],
            ArrowRight: [1, 0],
            d: [1, 0],
          };
          if (direction[e.key]) {
            e.preventDefault();
            move(...direction[e.key]);
          }
        }}
        onClick={(e) => {
          const matrix = svg.current?.getScreenCTM();
          if (!matrix) return;
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
            matrix.inverse(),
          );
          const dx = (p.x - WORLD.ox) / WORLD.tw,
            dy = (p.y - WORLD.oy) / WORLD.th;
          const next = {
            x: Math.round((dx + dy) / 2),
            y: Math.round((dy - dx) / 2),
          };
          if (storyWalkable(next)) setTarget(next);
        }}
      >
        <title>
          Walk with arrow keys or WASD. Click the plaza or use Go to quest.
        </title>
        <path
          d={storyQuestStops
            .map(
              (p, i) =>
                `${i ? "L" : "M"}${project(p.x, p.y).x} ${project(p.x, p.y).y}`,
            )
            .join(" ")}
          fill="none"
          stroke="#f8edc7"
          strokeWidth="10"
          strokeDasharray="4 12"
          opacity=".8"
        />
        {storyQuestStops.map((p, i) => (
          <g
            key={i}
            data-quest-state={
              i < earned ? "built" : i === active ? "active" : "locked"
            }
          >
            <title>{world.stops[i]}</title>
            {i < earned ? (
              <>
                <VoxelBox
                  x={p.x}
                  y={p.y}
                  w={0.8}
                  d={0.8}
                  h={0.7}
                  z={0.5}
                  top="#e6bb71"
                  left="#9f7653"
                />
                <VoxelBox
                  x={p.x + 0.2}
                  y={p.y + 0.2}
                  w={0.4}
                  d={0.4}
                  h={1.2}
                  z={1.2}
                  top="#fbe6a6"
                  left="#84a47a"
                />
              </>
            ) : (
              <ellipse
                cx={project(p.x, p.y).x}
                cy={project(p.x, p.y).y}
                rx="19"
                ry="10"
                fill={i === active ? "#ffda78" : "#8d9f8c"}
                opacity={i === active ? 1 : 0.5}
              />
            )}
            <text
              x={project(p.x, p.y).x}
              y={project(p.x, p.y).y - 19}
              textAnchor="middle"
              fill="#254735"
              fontSize="17"
              fontWeight="700"
            >
              {i < earned ? "✓" : i + 1}
            </text>
          </g>
        ))}
        <g
          data-testid="story-player"
          transform={`translate(${project(position.x, position.y).x} ${project(position.x, position.y).y}) scale(.85)`}
        >
          <ellipse rx="19" ry="8" fill="#315247" opacity=".25" />
          <VoxelPerson player walking={walking} />
        </g>
      </svg>
      <div className="story-world-controls">
        <div>
          <strong>{world.project}</strong>
          <small>
            {earned}/7 quest stops ·{" "}
            {completed ? "Chapter complete" : world.stops[active]}
          </small>
        </div>
        <div className="story-walk-buttons" aria-label="Move your character">
          <button aria-label="Walk north" onClick={() => move(0, -1)}>
            ↑
          </button>
          <button aria-label="Walk west" onClick={() => move(-1, 0)}>
            ←
          </button>
          <button aria-label="Walk south" onClick={() => move(0, 1)}>
            ↓
          </button>
          <button aria-label="Walk east" onClick={() => move(1, 0)}>
            →
          </button>
        </div>
        {!completed && (
          <button
            className="story-quest-go"
            onClick={() => {
              if (near) onTalk();
              else {
                setTarget(stop);
                svg.current?.focus();
              }
            }}
          >
            {near ? `Talk to ${speaker}` : "Go to quest"}
          </button>
        )}
        <span className="story-world-tip" role="status">
          {walking
            ? "Walking to your destination…"
            : completed
              ? "Your answers brought this place to life."
              : near
                ? "Practise your reply below to advance the quest."
                : "Click the plaza, use arrows, or Go to quest."}
        </span>
      </div>
    </>
  );
}
