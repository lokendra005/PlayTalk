"use client";
import { memo, useMemo, useRef } from "react";
import {
  franceCharacters,
  franceDiscoveries,
  francePlaces,
  type FranceCharacter,
  type Place,
  type Point,
} from "@/content/france";
import {
  cityProjects,
  type CityChoice,
  type CityProgress,
} from "@/content/france-city";
import { buildings, project, WORLD } from "@/lib/france-world";

function pts(points: { x: number; y: number }[]) {
  return points.map((p) => `${p.x},${p.y}`).join(" ");
}
function Tile({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <polygon
      points={pts([
        project(x, y),
        project(x + 1, y),
        project(x + 1, y + 1),
        project(x, y + 1),
      ])}
      fill={color}
      stroke={color}
      strokeWidth="0.5"
    />
  );
}
export function VoxelBox({
  x,
  y,
  w = 1,
  d = 1,
  h = 1,
  z = 0,
  top,
  left,
  right,
}: {
  x: number;
  y: number;
  w?: number;
  d?: number;
  h?: number;
  z?: number;
  top: string;
  left?: string;
  right?: string;
}) {
  const a = project(x, y, z + h),
    b = project(x + w, y, z + h),
    c = project(x + w, y + d, z + h),
    e = project(x, y + d, z + h);
  return (
    <g>
      <polygon points={pts([a, b, c, e])} fill={top} />
      <polygon
        points={pts([e, c, project(x + w, y + d, z), project(x, y + d, z)])}
        fill={left || top}
      />
      <polygon
        points={pts([b, c, project(x + w, y + d, z), project(x + w, y, z)])}
        fill={right || left || top}
      />
    </g>
  );
}
const Box = VoxelBox;
function CityUpgrade({ at, choice }: { at: Point; choice: CityChoice }) {
  const p = project(at.x + 0.5, at.y + 0.5);
  if (choice.structure === "sign")
    return (
      <g>
        <Box
          x={at.x + 0.4}
          y={at.y + 0.4}
          w={0.13}
          d={0.13}
          h={1.8}
          top="#796649"
        />
        <g transform={`translate(${p.x} ${p.y - 36})`}>
          <path
            d="M-35-17h61l10 14-10 14h-61Z"
            fill={choice.color}
            stroke="#ede4c7"
            strokeWidth="2"
          />
          <text
            textAnchor="middle"
            y="1"
            fontSize="9"
            fill="#fff7df"
            fontFamily="sans-serif"
            fontWeight="700"
          >
            BONJOUR
          </text>
        </g>
      </g>
    );
  if (choice.structure === "flowers")
    return (
      <g>
        <Box
          x={at.x - 0.3}
          y={at.y}
          w={1.8}
          d={0.7}
          h={0.35}
          top="#69573b"
          left="#ae8055"
        />
        {[0, 0.6, 1.2].map((x, i) => {
          const q = project(at.x + x, at.y + 0.3, 0.8);
          return (
            <g key={x} className="fr-leaves">
              <path
                d={`M${q.x} ${q.y + 15}v-18`}
                stroke="#5d7e4b"
                strokeWidth="3"
              />
              <circle
                cx={q.x}
                cy={q.y - 5}
                r="6"
                fill={i === 1 ? "#e3c269" : choice.color}
              />
              <circle cx={q.x} cy={q.y - 5} r="2" fill="#f8e5a9" />
            </g>
          );
        })}
      </g>
    );
  if (choice.structure === "lamp")
    return (
      <g>
        <Box
          x={at.x + 0.4}
          y={at.y + 0.4}
          w={0.16}
          d={0.16}
          h={1.7}
          top="#6c7053"
        />
        <g transform={`translate(${p.x} ${p.y - 37})`}>
          <circle
            className="fr-city-glow"
            r="38"
            fill="#ffe2a2"
            opacity=".28"
          />
          <path
            d="M-8-12h16l4 18H-12Z"
            fill={choice.color}
            stroke="#6e654a"
            strokeWidth="2"
          />
          <path d="M-11-12h22l-11-8Z" fill="#75684d" />
        </g>
      </g>
    );
  if (choice.structure === "bench")
    return (
      <g>
        {[0, 1.5].map((x) => (
          <Box
            key={x}
            x={at.x + x}
            y={at.y}
            w={0.15}
            d={0.6}
            h={0.6}
            top="#66583f"
          />
        ))}
        <Box
          x={at.x - 0.1}
          y={at.y - 0.1}
          w={1.9}
          d={0.8}
          z={0.6}
          h={0.12}
          top={choice.color}
        />
        <Box
          x={at.x - 0.1}
          y={at.y - 0.1}
          w={1.9}
          d={0.12}
          z={0.8}
          h={0.5}
          top={choice.color}
        />
      </g>
    );
  return (
    <g>
      {[0, 1.5].flatMap((x) =>
        [0, 0.8].map((y) => (
          <Box
            key={`${x}:${y}`}
            x={at.x + x}
            y={at.y + y}
            w={0.13}
            d={0.13}
            h={0.7}
            top="#786446"
          />
        )),
      )}
      <Box
        x={at.x - 0.1}
        y={at.y - 0.1}
        w={1.9}
        d={1.1}
        z={0.7}
        h={0.12}
        top={choice.color}
        left="#a68154"
      />
      <Box
        x={at.x + 0.8}
        y={at.y + 0.35}
        w={0.2}
        d={0.2}
        z={0.82}
        h={0.25}
        top="#ece2c5"
      />
    </g>
  );
}
function Tree({
  x,
  y,
  small = false,
}: {
  x: number;
  y: number;
  small?: boolean;
}) {
  const p = project(x + 0.5, y + 0.5);
  return (
    <g>
      <ellipse
        cx={p.x + 8}
        cy={p.y + 3}
        rx="23"
        ry="10"
        fill="#2e493e"
        opacity=".14"
      />
      <Box
        x={x + 0.3}
        y={y + 0.3}
        w={0.26}
        d={0.26}
        h={1.3}
        top="#9b7652"
        left="#73543c"
        right="#634734"
      />
      <g
        className="fr-tree-crown"
        style={{ transformOrigin: `${p.x}px ${p.y}px` }}
      >
        <Box
          x={x - 0.4}
          y={y - 0.4}
          w={1.55}
          d={1.55}
          z={1.1}
          h={small ? 0.85 : 1.5}
          top="#7b9b61"
          left="#577c4b"
          right="#426a44"
        />
        <Box
          x={x - 0.1}
          y={y - 0.1}
          w={0.95}
          d={0.95}
          z={small ? 1.8 : 2.35}
          h={0.45}
          top="#97ad70"
          left="#6a8a52"
          right="#527947"
        />
      </g>
    </g>
  );
}
function Lamp({ x, y, evening }: { x: number; y: number; evening: boolean }) {
  const p = project(x, y);
  return (
    <g>
      <path
        d={`M${p.x} ${p.y}v-51h12`}
        stroke="#455850"
        strokeWidth="3"
        fill="none"
      />
      <path
        d={`M${p.x + 5} ${p.y - 51}h14l-3 8h-8z`}
        fill={evening ? "#ffdf96" : "#c0c8ad"}
        stroke="#455850"
        strokeWidth="2"
      />
      {evening && (
        <ellipse
          cx={p.x + 12}
          cy={p.y - 37}
          rx="20"
          ry="13"
          fill="#ffe2a5"
          opacity=".17"
        />
      )}
    </g>
  );
}
function Bench({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Box
        x={x}
        y={y}
        w={1.8}
        d={0.4}
        h={0.15}
        z={0.35}
        top="#b98b57"
        left="#8f6743"
        right="#7c593d"
      />
      <Box
        x={x}
        y={y + 0.32}
        w={1.8}
        d={0.12}
        z={0.4}
        h={0.6}
        top="#cc9f66"
        left="#a0784f"
      />
      <Box x={x + 0.2} y={y} w={0.14} d={0.4} h={0.4} top="#46574b" />
      <Box x={x + 1.4} y={y} w={0.14} d={0.4} h={0.4} top="#46574b" />
    </g>
  );
}
function Building({ id, x, y, w, d }: (typeof buildings)[number]) {
  const airport = id === "airport",
    cafe = id === "cafe",
    lodging = id === "lodging";
  const h = airport ? 2.5 : lodging ? 4.4 : cafe ? 3.8 : 3.3;
  const wall = airport
    ? "#d6d6b9"
    : cafe
      ? "#dbb393"
      : lodging
        ? "#e5c9a4"
        : "#b7c6b5";
  const roof = airport
    ? "#87a3a4"
    : lodging
      ? "#6d7f8d"
      : cafe
        ? "#b57863"
        : "#748c80";
  const front = (xx: number, zz: number) => project(x + xx, y + d + 0.02, zz);
  const label = front(w / 2, airport ? 2.7 : 2.7);
  const windowPath = (xx: number, zz: number, width = 0.75, height = 1) =>
    pts([
      front(xx, zz + height),
      front(xx + width, zz + height),
      front(xx + width, zz),
      front(xx, zz),
    ]);
  return (
    <g>
      <polygon
        points={pts([
          project(x, y + d),
          project(x + w + 1, y + d),
          project(x + w + 1.7, y + d + 1.2),
          project(x + 0.7, y + d + 1.2),
        ])}
        fill="#3e5848"
        opacity=".12"
      />
      <Box
        x={x}
        y={y}
        w={w}
        d={d}
        h={h}
        top="#f2dfbd"
        left={wall}
        right={airport ? "#bbc4b5" : "#baa48a"}
      />
      {Array.from({ length: airport ? 7 : 4 }, (_, i) => (
        <g key={i}>
          <polygon
            points={windowPath(
              0.55 + i * (airport ? 1.1 : 1.25),
              airport ? 0.65 : 2.8,
              airport ? 0.8 : 0.6,
              airport ? 1.45 : 0.85,
            )}
            fill="#6b959a"
            stroke="#f4e2bd"
            strokeWidth="2"
          />
          <path
            d={`M${front(0.95 + i * (airport ? 1.1 : 1.25), airport ? 0.65 : 2.8).x} ${front(0.95 + i * (airport ? 1.1 : 1.25), airport ? 0.65 : 2.8).y}l0-16`}
            stroke="#cad6c4"
            strokeWidth="1"
          />
        </g>
      ))}
      <Box
        x={x - 0.18}
        y={y - 0.18}
        w={w + 0.36}
        d={d + 0.36}
        z={h}
        h={0.25}
        top={roof}
        left={airport ? "#648b90" : "#526674"}
        right={airport ? "#5a7c82" : "#465969"}
      />
      {!airport && (
        <Box
          x={x + 0.4}
          y={y + 0.4}
          w={w - 0.8}
          d={d - 0.8}
          z={h + 0.25}
          h={0.6}
          top={roof}
          left={lodging ? "#8193a1" : "#c18b72"}
          right="#637585"
        />
      )}
      {lodging && (
        <Box
          x={x + 3.5}
          y={y + 0.9}
          w={0.55}
          d={0.55}
          z={h + 0.7}
          h={1.1}
          top="#c4a184"
          left="#aa8469"
          right="#8c6b59"
        />
      )}
      <polygon
        points={windowPath(
          lodging ? 2 : w / 2 - 0.55,
          0,
          1.1,
          airport ? 2 : 2.3,
        )}
        fill={lodging ? "#4e8194" : "#3e6267"}
        stroke="#e9dab9"
        strokeWidth="3"
      />
      {cafe && (
        <g>
          {Array.from({ length: 8 }, (_, i) => (
            <Box
              key={i}
              x={x + i * 0.75}
              y={y + d}
              w={0.75}
              d={1}
              z={1.9}
              h={0.12}
              top={i % 2 ? "#efdfb5" : "#729183"}
              left={i % 2 ? "#dfcda7" : "#55786c"}
            />
          ))}
        </g>
      )}
      <g transform={`translate(${label.x} ${label.y}) rotate(26.565)`}>
        <rect
          x={-(airport ? 66 : 55)}
          y="-11"
          width={airport ? 132 : 110}
          height="19"
          fill={airport ? "#3a666a" : cafe ? "#47675a" : "#496b79"}
          rx="2"
        />
        <text
          textAnchor="middle"
          y="2"
          fill="#fff4d6"
          fontSize={airport ? 10 : 9}
          letterSpacing="1.3"
          fontFamily="sans-serif"
        >
          {airport
            ? "LES ARRIVÉES"
            : cafe
              ? "CAFÉ DES AMIS"
              : lodging
                ? "CHEZ JEANNE"
                : "LA LIBRAIRIE"}
        </text>
      </g>
      {lodging && (
        <g>
          <path
            d={`M${front(0.5, 3).x} ${front(0.5, 3).y}v24`}
            stroke="#465764"
            strokeWidth="2"
          />
          <path
            d={`M${front(0.5, 2.8).x} ${front(0.5, 2.8).y}l-14-6v8l14 6z`}
            fill="#47678e"
          />
          <path
            d={`M${front(0.5, 2.8).x - 9} ${front(0.5, 2.8).y - 4}l5 2v8l-5-2z`}
            fill="#f4e5cd"
          />
          <path
            d={`M${front(0.5, 2.8).x - 4} ${front(0.5, 2.8).y - 2}l4 2v8l-4-2z`}
            fill="#b4685b"
          />
        </g>
      )}
    </g>
  );
}
const Ground = memo(function Ground() {
  const tiles = [];
  for (let x = 0; x < WORLD.width; x++)
    for (let y = 0; y < WORLD.height; y++) {
      const water = y >= 12 && y <= 13;
      const bridge = water && x >= 13 && x <= 15;
      const road =
        (x >= 13 && x <= 15) ||
        (y >= 7 && y <= 9) ||
        (y >= 16 && y <= 17) ||
        (x >= 10 && x <= 12 && y >= 18);
      const paved =
        (x >= 1 && x <= 12 && y <= 9) ||
        (x >= 17 && y <= 8) ||
        (x >= 18 && x <= 25 && y >= 14 && y <= 17);
      const color = bridge
        ? "#b49b72"
        : water
          ? ["#74aeb0", "#7bb9b8", "#84beb9"][(x + y) % 3]
          : road || paved
            ? ["#d8c7a3", "#d4c39f", "#dfceac", "#d6c7a8"][(x * 7 + y * 3) % 4]
            : ["#95aa78", "#9aaf7b", "#91a674", "#a0b481"][(x * 3 + y * 7) % 4];
      tiles.push(<Tile key={`${x}-${y}`} x={x} y={y} color={color} />);
    }
  return (
    <g>
      <Box
        x={0}
        y={0}
        w={WORLD.width}
        d={WORLD.height}
        h={1.05}
        z={-1.05}
        top="#96ad7e"
        left="#aa9673"
        right="#8c805f"
      />
      {tiles}
      {[...Array(18)].map((_, i) => {
        const p = project(i * 1.4 + 1, 12.5);
        return (
          <path
            key={i}
            className="fr-water"
            style={{ animationDelay: `${i * -0.4}s` }}
            d={`M${p.x} ${p.y}l12 6m6-7l10 5`}
            stroke="#c0d9cc"
            strokeWidth="1.4"
            opacity=".7"
          />
        );
      })}
      {[16.1, 17.5].map((y) => (
        <path
          key={y}
          d={`M${project(3, y).x} ${project(3, y).y}L${project(26, y).x} ${project(26, y).y}`}
          stroke="#bfb18f"
          strokeWidth="1"
        />
      ))}
      <path
        d={`M${project(16, 4.9).x} ${project(16, 4.9).y}L${project(26, 4.9).x} ${project(26, 4.9).y}M${project(16, 3.5).x} ${project(16, 3.5).y}L${project(26, 3.5).x} ${project(26, 3.5).y}`}
        stroke="#71817b"
        strokeWidth="2.5"
      />
      {[12.8, 16].map((x) => (
        <Box
          key={x}
          x={x}
          y={12}
          w={0.12}
          d={2}
          h={0.7}
          top="#d9d0b1"
          left="#c8bc9c"
          right="#a89d82"
        />
      ))}
    </g>
  );
});
export function VoxelPerson({
  person,
  player = false,
  walking = false,
  speaking = false,
}: {
  person?: FranceCharacter;
  player?: boolean;
  walking?: boolean;
  speaking?: boolean;
}) {
  const character = person
    ? franceCharacters[person]
    : { color: "#d3a343", hair: "#463d34", skin: "#ddb797" };
  return (
    <g
      className={`fr-person ${walking ? "is-walking" : ""} ${speaking ? "is-speaking" : ""}`}
    >
      <ellipse cy="3" rx="12" ry="5" fill="#2d4439" opacity=".2" />
      <g className="fr-person-body">
        <g className="fr-leg fr-leg-left">
          <path d="M-6-15h6v15h-7z" fill="#42566a" />
          <path d="M-7-3h8v4h-10z" fill="#34454d" />
        </g>
        <g className="fr-leg fr-leg-right">
          <path d="M2-15h6v15H2z" fill="#354958" />
          <path d="M2-3h8v4H2z" fill="#293c43" />
        </g>
        <path d="M-10-32h15l6 5-2 16H-8z" fill={character.color} />
        <path d="M5-32l6 5-2 16H5z" fill="#203b37" opacity=".17" />
        {player && <path d="M-9-30h8v17h-9z" fill="#aa7541" />}
        <g className="fr-arm fr-arm-left">
          <path d="M-10-30h-5l-1 16 5 2z" fill={character.color} />
          <path d="M-16-15h5v6h-5z" fill={character.skin} />
        </g>
        <g className="fr-arm fr-arm-right">
          <path d="M7-29h5l3 15-5 2z" fill={character.color} />
          <path d="M10-14h5v6h-5z" fill={character.skin} />
        </g>
        <g className="fr-head">
          <path d="M-10-49h17l6 5v16H-4l-6-5z" fill={character.skin} />
          <path d="M7-49l6 5v16H7z" fill="#6b4735" opacity=".16" />
          <path d="M-11-51H7l7 6v5H5v-5H-4v8h-7z" fill={character.hair} />
          <path d="M2-38h2v2H2zm7 2h2v2H9z" fill="#3c3832" />
          <path
            className="fr-mouth"
            d="M4-32l4 1"
            stroke="#785247"
            strokeWidth="1.5"
          />
          {person === "noe" && <path d="M-13-49H8l7 6H-4z" fill="#d7b173" />}
        </g>
      </g>
    </g>
  );
}
type Props = {
  position: Point;
  path: Point[];
  activePlace: Place;
  person: FranceCharacter;
  step: number;
  completed: boolean;
  paused: boolean;
  speaking: boolean;
  audioRole: string;
  caption: string;
  line: string;
  english: string;
  showEnglish: boolean;
  recording: boolean;
  open: boolean;
  zoom: number;
  discoveries: string[];
  projects: Record<string, CityProgress>;
  activeProject?: string;
  onProject: (id: string) => void;
  onProjectAction: (kind: "collect" | "build") => void;
  onWalk: (point: Point) => void;
  onVisit: (place: Place) => void;
  onDiscover: (id: string) => void;
};
export default function FranceWorld(props: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const evening = props.step >= 4;
  const festivalLit = props.step >= 6;
  const objects = useMemo(() => {
    const result: { depth: number; id: string; node: React.ReactNode }[] = [];
    for (const b of buildings)
      result.push({
        id: b.id,
        depth: b.x + b.y + b.d + 0.5,
        node: <Building {...b} />,
      });
    for (const [i, [x, y]] of [
      [2, 11],
      [5, 11],
      [9, 11],
      [2, 15],
      [5, 15],
      [8, 15],
      [17, 11],
      [26, 11],
      [24, 17],
      [26, 19],
      [20, 22],
      [17, 23],
      [12, 23],
      [3, 23],
      [2, 19],
      [25, 1],
      [14, 1],
      [3, 1],
    ].entries())
      result.push({
        id: `tree-${i}`,
        depth: x + y + 1.5,
        node: <Tree x={x} y={y} small={i % 3 === 0} />,
      });
    for (const [i, [x, y]] of [
      [12, 9],
      [16, 11],
      [16, 15],
      [18, 18],
      [12, 21],
      [4, 17],
    ].entries())
      result.push({
        id: `lamp-${i}`,
        depth: x + y,
        node: <Lamp x={x} y={y} evening={evening} />,
      });
    for (const [i, [x, y]] of [
      [16, 7],
      [17, 19],
      [23, 16],
    ].entries())
      result.push({
        id: `bench-${i}`,
        depth: x + y + 2,
        node: <Bench x={x} y={y} />,
      });
    result.push({
      id: "tram",
      depth: 27,
      node: (
        <g className="fr-tram">
          <Box
            x={17}
            y={3}
            w={6}
            d={1.7}
            h={1.8}
            top="#d6dcc4"
            left="#6e9a81"
            right="#426e61"
          />
          {[0, 1, 2, 3, 4].map((i) => (
            <Box
              key={i}
              x={17.35 + i * 1.08}
              y={4.7}
              w={0.7}
              d={0.035}
              h={0.75}
              z={0.7}
              top="#cfddcf"
              left="#a3c6c4"
            />
          ))}
          <Box
            x={17.2}
            y={3.1}
            w={5.6}
            d={1.5}
            z={1.8}
            h={0.18}
            top="#ecdfbe"
            left="#c6d1b7"
          />
        </g>
      ),
    });
    result.push({
      id: "cafe-tables",
      depth: 40,
      node: (
        <g>
          {[19.2, 23].map((x) => (
            <g key={x}>
              <Box
                x={x + 0.4}
                y={16}
                w={0.18}
                d={0.18}
                h={0.65}
                top="#655b44"
              />
              <Box
                x={x}
                y={15.6}
                w={1}
                d={1}
                z={0.65}
                h={0.1}
                top="#f5dfb5"
                left="#c7b18a"
                right="#bca781"
              />
              <Box
                x={x + 0.3}
                y={15.8}
                w={0.18}
                d={0.18}
                z={0.75}
                h={0.2}
                top="#f6edda"
                left="#d7d1c2"
              />
            </g>
          ))}
        </g>
      ),
    });
    result.push({
      id: "garden",
      depth: 38,
      node: (
        <g>
          <Box
            x={11}
            y={21}
            w={3.6}
            d={1.5}
            h={0.18}
            z={0.8}
            top="#e0bb87"
            left="#bc945f"
            right="#a58156"
          />
          {[11.4, 12.5, 13.6].map((x) => (
            <g key={x}>
              <Box
                x={x}
                y={21.35}
                w={0.55}
                d={0.55}
                h={0.06}
                z={1}
                top="#f6e7c8"
              />
              <Box
                x={x + 0.2}
                y={21.5}
                w={0.12}
                d={0.12}
                h={0.25}
                z={1.06}
                top="#ad7561"
              />
            </g>
          ))}
          <path
            d={`M${project(10, 19, 3).x} ${project(10, 19, 3).y}Q${project(12, 22, 2).x} ${project(12, 22, 2).y} ${project(16, 23, 3).x} ${project(16, 23, 3).y}`}
            stroke="#6b7056"
            fill="none"
            strokeWidth="1"
          />
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const p = project(
              10 + i * 1.1,
              19 + i * 0.75,
              2.6 - Math.sin((i / 5) * Math.PI) * 0.4,
            );
            return (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r="3"
                fill={evening ? "#ffdc88" : "#e7dcbb"}
              />
            );
          })}
        </g>
      ),
    });
    const lanterns = Array.from({ length: 9 }, (_, i) =>
      project(
        10 + i * 1.25,
        16 + i * 0.7,
        3.4 - Math.sin((i / 8) * Math.PI) * 0.5,
      ),
    );
    result.push({
      id: "festival-lanterns",
      depth: 70,
      node: (
        <g
          data-testid="festival-lanterns"
          data-lit={String(festivalLit)}
          aria-label={
            festivalLit
              ? "Jeanne’s festival lanterns are glowing"
              : "Festival lanterns waiting for Jeanne"
          }
        >
          <polyline
            points={lanterns.map((p) => `${p.x},${p.y}`).join(" ")}
            fill="none"
            stroke="#6f6651"
            strokeWidth="1.5"
          />
          {lanterns.map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y})`}>
              <g
                className="fr-festival-lantern"
                style={{ animationDelay: `${i * -0.3}s` }}
              >
                {festivalLit && (
                  <circle cy="9" r="18" fill="#ffdc83" opacity=".18" />
                )}
                <path d="M0 0v4" stroke="#6f6651" />
                <path
                  d="m-5 5 5-2 5 2v10l-5 3-5-3Z"
                  fill={festivalLit ? "#ffe39d" : "#b9ae8b"}
                  stroke="#ab783d"
                  strokeWidth=".8"
                />
                <path d="M0 4v13M-5 9l10 3" stroke="#cf9951" strokeWidth=".6" />
              </g>
            </g>
          ))}
        </g>
      ),
    });
    return result;
  }, [evening, festivalLit]);
  const people: { person: FranceCharacter; point: Point }[] = [
    { person: "lucie", point: { x: 8, y: 7 } },
    {
      person: "noe",
      point: props.completed
        ? { x: 14, y: 22 }
        : francePlaces.find((p) => p.id === "tram")!.point,
    },
    {
      person: "ines",
      point: props.completed ? { x: 14, y: 21 } : { x: 21, y: 14.5 },
    },
    { person: "jeanne", point: { x: 10, y: 19 } },
  ];
  const actorObjects = people
    .filter(
      (actor, i) =>
        props.completed ||
        actor.person === props.person ||
        props.step >= [0, 2, 4, 5][i],
    )
    .map(({ person, point }) => {
      const p = project(point.x, point.y);
      return {
        id: person,
        depth: point.x + point.y + 0.5,
        node: (
          <g transform={`translate(${p.x} ${p.y})`} data-character={person}>
            <VoxelPerson
              person={person}
              speaking={
                props.speaking &&
                props.audioRole === "character" &&
                person === props.person
              }
            />
          </g>
        ),
      };
    });
  const activeProject = cityProjects.find((p) => p.id === props.activeProject);
  const activeProgress = activeProject
    ? props.projects[activeProject.id]
    : undefined;
  const carried =
    activeProgress?.stage === 2
      ? activeProject?.choices.find((c) => c.id === activeProgress.choiceId)
      : undefined;
  const upgrades = cityProjects.flatMap((p) => {
    const state = props.projects[p.id];
    const choice = p.choices.find((c) => c.id === state?.choiceId);
    return state?.stage === 3 && choice
      ? [
          {
            id: `built-${p.id}`,
            depth: p.build.x + p.build.y + 1,
            node: (
              <g data-built-project={p.id} data-city-choice={choice.id}>
                <CityUpgrade at={p.build} choice={choice} />
              </g>
            ),
          },
        ]
      : [];
  });
  const pp = project(props.position.x, props.position.y);
  const playerObject = {
    id: "player",
    depth: props.position.x + props.position.y + 0.7,
    node: (
      <g
        transform={`translate(${pp.x} ${pp.y})`}
        data-testid="world-player"
        data-x={props.position.x}
        data-y={props.position.y}
      >
        <VoxelPerson
          player
          walking={props.path.length > 0}
          speaking={props.speaking && props.audioRole === "answer"}
        />
        {carried && (
          <g data-testid="carried-city-material" transform="translate(17 -19)">
            <path d="m0-12 12-6 13 6-13 7Z" fill={carried.color} />
            <path d="m0-12 12 7V9L0 2Z" fill="#a47d4f" />
            <path d="m12-5 13-7V2L12 9Z" fill="#c49b62" />
          </g>
        )}
        <path d="M-4 12l4 3 4-3" stroke="#faf0cc" strokeWidth="2" fill="none" />
      </g>
    ),
  };
  const wanderers = [
    {
      id: "wanderer-one",
      depth: 25.5,
      node: (
        <g transform={`translate(${project(16, 9).x} ${project(16, 9).y})`}>
          <g className="fr-wanderer fr-wanderer-one">
            <VoxelPerson person="noe" walking />
          </g>
        </g>
      ),
    },
    {
      id: "wanderer-two",
      depth: 36.5,
      node: (
        <g transform={`translate(${project(18, 18).x} ${project(18, 18).y})`}>
          <g className="fr-wanderer fr-wanderer-two">
            <VoxelPerson person="lucie" walking />
          </g>
        </g>
      ),
    },
  ];
  const activeActor = people.find((p) => p.person === props.person)!;
  const bubble = project(activeActor.point.x, activeActor.point.y);
  const vw = 1050 / props.zoom,
    vh = 690 / props.zoom;
  const activePoint = project(
    francePlaces.find(
      (p) => p.id === (props.completed ? "lodging" : props.activePlace),
    )!.point.x,
    francePlaces.find(
      (p) => p.id === (props.completed ? "lodging" : props.activePlace),
    )!.point.y,
  );
  const center = {
    x: activePoint.x * 0.65 + pp.x * 0.35,
    y: activePoint.y * 0.65 + pp.y * 0.35 - 35,
  };
  return (
    <svg
      ref={svg}
      className={`fr-world ${props.paused ? "fr-motion-paused" : ""} ${evening ? "fr-evening" : ""}`}
      viewBox={`${center.x - vw / 2} ${center.y - vh / 2} ${vw} ${vh}`}
      aria-label="Explorable block-style French neighbourhood. Use the location buttons or click a path to walk."
      role="group"
      onClick={(event) => {
        if ((event.target as Element).closest("[data-interactive]")) return;
        const matrix = svg.current?.getScreenCTM();
        if (!matrix) return;
        const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
          matrix.inverse(),
        );
        const x = Math.round(
          ((p.x - WORLD.ox) / WORLD.tw + (p.y - WORLD.oy) / WORLD.th) / 2,
        );
        const y = Math.round(
          ((p.y - WORLD.oy) / WORLD.th - (p.x - WORLD.ox) / WORLD.tw) / 2,
        );
        props.onWalk({ x, y });
      }}
    >
      <defs>
        <pattern
          id="fr-sky-dots"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r=".7" fill="#668878" opacity=".15" />
        </pattern>
      </defs>
      <rect
        x="-1000"
        y="-1000"
        width="4000"
        height="3000"
        fill={evening ? "#bfccbe" : "#d8e0d0"}
      />
      <rect
        x="-1000"
        y="-1000"
        width="4000"
        height="3000"
        fill="url(#fr-sky-dots)"
      />
      <g className="fr-clouds" opacity=".45">
        <path
          d="M260 75h95v-12h-15V49h-36V37h-26v14h-18zM1050 175h90v-12h-18v-18h-37v-9h-20v19h-15z"
          fill="#fbf7e8"
        />
      </g>
      <Ground />
      {props.path
        .filter((_, i) => i % 2 === 0)
        .map((p, i) => {
          const q = project(p.x + 0.5, p.y + 0.5);
          return (
            <ellipse
              key={i}
              cx={q.x}
              cy={q.y}
              rx="3"
              ry="1.7"
              fill="#f9f0d5"
              opacity=".8"
            />
          );
        })}
      {[...objects, ...upgrades, ...actorObjects, ...wanderers, playerObject]
        .sort((a, b) => a.depth - b.depth)
        .map((o) => (
          <g key={o.id}>{o.node}</g>
        ))}
      {francePlaces
        .filter(
          (place, i) =>
            props.completed ||
            place.id === props.activePlace ||
            props.step >= [0, 2, 4, 5][i],
        )
        .map((place) => {
          const p = project(place.point.x, place.point.y);
          const active = place.id === props.activePlace && !props.completed;
          return (
            <g
              key={place.id}
              data-interactive="true"
              className={`fr-world-label ${active ? "is-current" : ""}`}
              transform={`translate(${p.x} ${p.y + 24})`}
              onClick={() => props.onVisit(place.id)}
              style={{ cursor: "pointer" }}
            >
              <rect
                x="-55"
                y="-10"
                width="110"
                height="23"
                rx="4"
                fill={active ? "#314f46" : "#f4ead3"}
                stroke={active ? "#314f46" : "#b9b89c"}
                strokeWidth="1"
              />
              <text
                textAnchor="middle"
                y="5"
                fontSize="11"
                fill={active ? "#fff5db" : "#344c42"}
                fontFamily="sans-serif"
                fontWeight="600"
              >
                {place.name}
              </text>
              {active && !props.open && (
                <g transform="translate(0 -85)">
                  <g className="fr-quest-marker">
                    <path
                      d="M-13-11h26v23H4L0 18l-4-6h-9z"
                      fill="#f3d78f"
                      stroke="#786545"
                      strokeWidth="1.5"
                    />
                    <text
                      textAnchor="middle"
                      y="6"
                      fontSize="20"
                      fill="#51634c"
                      fontWeight="700"
                    >
                      !
                    </text>
                  </g>
                </g>
              )}
            </g>
          );
        })}
      {cityProjects
        .filter(
          (p) =>
            (props.step >= p.unlockStep || props.projects[p.id]) &&
            p.id !== props.activeProject,
        )
        .map((p) => {
          const point = project(
            p.dialogue.place === "airport"
              ? 9
              : p.dialogue.place === "cafe"
                ? 22
                : 11,
            p.dialogue.place === "airport"
              ? 7
              : p.dialogue.place === "cafe"
                ? 14
                : 19,
          );
          return (
            <g
              key={p.id}
              data-interactive="true"
              role="button"
              tabIndex={0}
              aria-label={`${props.projects[p.id]?.stage === 3 ? "Talk to" : "Help"} ${franceCharacters[p.dialogue.person].name}: ${p.title}`}
              transform={`translate(${point.x + 28} ${point.y - 65})`}
              onClick={() => props.onProject(p.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  props.onProject(p.id);
                }
              }}
              className="fr-city-marker"
            >
              <circle r="13" fill="#c89551" stroke="#fff1d2" strokeWidth="2" />
              <text textAnchor="middle" y="5" fontSize="18" fill="#fff9ea">
                {props.projects[p.id]?.stage === 3 ? "✓" : "+"}
              </text>
            </g>
          );
        })}
      {activeProject &&
        (activeProgress?.stage === 1 || activeProgress?.stage === 2) &&
        (() => {
          const collecting = activeProgress.stage === 1;
          const point = project(
            (collecting ? activeProject.collect : activeProject.build).x,
            (collecting ? activeProject.collect : activeProject.build).y,
          );
          return (
            <g
              data-interactive="true"
              role="button"
              tabIndex={0}
              aria-label={
                collecting ? "Collect project materials" : "Place city upgrade"
              }
              transform={`translate(${point.x} ${point.y})`}
              onClick={() =>
                props.onProjectAction(collecting ? "collect" : "build")
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  props.onProjectAction(collecting ? "collect" : "build");
                }
              }}
              className="fr-city-marker"
            >
              <ellipse rx="23" ry="12" fill="#d5b773" opacity=".45" />
              <path
                d="M-14-32H14V-9H3L0-3-3-9h-11Z"
                fill="#3d6951"
                stroke="#f8ebc8"
                strokeWidth="2"
              />
              <text textAnchor="middle" y="-16" fontSize="13" fill="#fff7e5">
                {collecting ? "↓" : "+"}
              </text>
            </g>
          );
        })()}
      {franceDiscoveries.map((d) => {
        const p = project(d.point.x, d.point.y);
        return (
          <g
            data-interactive="true"
            key={d.id}
            role="button"
            tabIndex={0}
            aria-label={`Inspect ${d.title}`}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                props.onDiscover(d.id);
              }
            }}
            className="fr-discovery-pin"
            transform={`translate(${p.x} ${p.y - 4})`}
            onClick={() => props.onDiscover(d.id)}
            style={{ cursor: "pointer" }}
          >
            <circle r="9" fill="#f5e4b2" stroke="#9b8958" />
            <path
              d={
                props.discoveries.includes(d.id)
                  ? "M-4 0l3 3 5-6"
                  : "M0-4v8M-4 0h8"
              }
              stroke="#6e724e"
              strokeWidth="1.4"
              fill="none"
            />
          </g>
        );
      })}
      {props.open &&
        !props.completed &&
        !props.recording &&
        !(props.speaking && props.audioRole === "answer") && (
          <foreignObject
            x={bubble.x - 150}
            y={bubble.y - (props.line.length > 65 ? 194 : 144)}
            width="300"
            height={props.line.length > 65 ? 138 : 88}
            pointerEvents="none"
          >
            <div
              className="fr-character-bubble"
              data-testid="character-bubble"
              data-speaking={props.speaking && props.audioRole === "character"}
            >
              <strong>{franceCharacters[props.person].name}</strong>
              <p lang="fr">
                {props.speaking && props.audioRole === "character"
                  ? props.caption
                  : props.line}
              </p>
              {props.showEnglish && <small>{props.english}</small>}
            </div>
          </foreignObject>
        )}
      {((props.speaking && props.audioRole === "answer") ||
        props.recording) && (
        <foreignObject
          x={pp.x - 125}
          y={pp.y - 136}
          width="250"
          height="80"
          pointerEvents="none"
        >
          <div className="fr-character-bubble fr-your-bubble">
            <strong>YOU</strong>
            <p lang={props.recording ? "en" : "fr"}>
              {props.recording ? "Listening… take your time." : props.caption}
            </p>
          </div>
        </foreignObject>
      )}
    </svg>
  );
}
