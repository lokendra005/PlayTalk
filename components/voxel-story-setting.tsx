"use client";
import { VoxelBox as Box, VoxelPerson } from "./france-world";
import { project } from "@/lib/france-world";

export default function VoxelStorySetting({ art }: { art: string }) {
  const market = ["market", "festival"].includes(art),
    outside = ["street", "market", "festival", "picnic"].includes(art),
    transit = ["airport", "station"].includes(art),
    books = art === "reading" || art === "street",
    night = ["street", "reading", "festival"].includes(art);
  return (
    <svg
      className="scene-background voxel-setting"
      data-art={art}
      viewBox="200 40 1000 700"
      role="img"
      aria-label={`Block-world ${art} story setting`}
    >
      <rect
        x="150"
        width="1100"
        height="800"
        fill={night ? "#8faaa2" : outside ? "#d7e0ce" : "#dce3d5"}
      />
      <g className="fr-clouds" fill="#f8f5e5">
        <path d="M300 100h90v15h40v20H280v-20h20z" />
        <path d="M950 160h80v20h35v18H920v-18h30z" />
      </g>
      <Box
        x={3}
        y={3}
        w={21}
        d={18}
        h={0.45}
        top="#c2cfab"
        left="#a3b387"
        right="#b2c095"
      />
      <Box
        x={6}
        y={8}
        w={15}
        d={10}
        h={0.09}
        z={0.45}
        top="#e5d6b5"
        left="#c8b78f"
      />
      {art !== "picnic" && (
        <>
          <Box
            x={5}
            y={4}
            w={17}
            d={2.5}
            h={3.2}
            z={0.45}
            top="#dfd9c4"
            left="#c5bca3"
            right="#b2aa93"
          />
          <Box
            x={4.7}
            y={3.7}
            w={17.6}
            d={3.1}
            h={0.2}
            z={3.65}
            top={market ? "#b88369" : "#7f9697"}
            left="#647e80"
          />
          {[7, 11, 15, 19].map((x) => (
            <Box
              key={x}
              x={x}
              y={6.52}
              w={2}
              d={0.08}
              h={1.6}
              z={1.3}
              top="#f3ead4"
              left="#88b1b1"
              right="#d4ddc9"
            />
          ))}
        </>
      )}
      {transit && (
        <>
          <Box
            x={8}
            y={8}
            w={10}
            d={1.6}
            h={1}
            z={0.5}
            top="#a48c6a"
            left="#7f7961"
          />
          <Box
            x={6}
            y={14}
            w={1}
            d={0.6}
            h={1.4}
            z={0.5}
            top="#b96d58"
            left="#965642"
          />
          <Box
            x={20}
            y={11}
            w={1}
            d={0.6}
            h={1.3}
            z={0.5}
            top="#6c93a0"
            left="#466e7a"
          />
          {art === "station" && (
            <Box
              x={19}
              y={3}
              w={2.5}
              d={7}
              h={1.8}
              z={0.5}
              top="#78916f"
              left="#557b64"
            />
          )}
        </>
      )}
      {market && (
        <>
          {[7, 18].flatMap((x) =>
            [8, 10].map((y) => (
              <Box
                key={`${x}:${y}`}
                x={x}
                y={y}
                w={0.15}
                d={0.15}
                h={2.8}
                z={0.5}
                top="#786950"
              />
            )),
          )}
          {Array.from({ length: 11 }, (_, i) => (
            <Box
              key={i}
              x={7 + i}
              y={8}
              w={1}
              d={2.4}
              h={0.14}
              z={3.2}
              top={i % 2 ? "#f2ddb7" : "#a96e58"}
              left={i % 2 ? "#dac59e" : "#885e4f"}
            />
          ))}
          <Box
            x={7}
            y={9}
            w={11}
            d={1.5}
            h={0.9}
            z={0.5}
            top="#af956b"
            left="#8f7854"
          />
          {["#b86b52", "#cda65b", "#8fa467"].map((c, i) => (
            <Box
              key={c}
              x={8 + i * 3}
              y={9}
              w={2}
              d={1.2}
              h={0.4}
              z={1.4}
              top={c}
              left={c}
            />
          ))}
        </>
      )}
      {books && (
        <>
          {[7, 12, 17].map((x) => (
            <g key={x}>
              <Box
                x={x}
                y={7}
                w={3.5}
                d={0.6}
                h={2.5}
                z={0.5}
                top="#a28b68"
                left="#7b684d"
              />
              {[0, 1, 2, 3, 4].map((i) => (
                <Box
                  key={i}
                  x={x + 0.2 + i * 0.6}
                  y={7.58}
                  w={0.4}
                  d={0.1}
                  h={1.5}
                  z={1}
                  top={["#789594", "#ad7867", "#d2b578"][i % 3]}
                  left={["#789594", "#ad7867", "#d2b578"][i % 3]}
                />
              ))}
            </g>
          ))}
        </>
      )}
      {!transit && !market && !books && (
        <>
          {[9, 17].flatMap((x) =>
            [10, 12].map((y) => (
              <Box
                key={`${x}:${y}`}
                x={x}
                y={y}
                w={0.14}
                d={0.14}
                h={1.1}
                z={0.5}
                top="#897255"
              />
            )),
          )}
          <Box
            x={9}
            y={10}
            w={8.2}
            d={2.2}
            h={0.15}
            z={1.6}
            top={art === "picnic" ? "#bc8d75" : "#caa77b"}
            left="#a98c63"
          />
          {[10, 13, 16].map((x) => (
            <Box
              key={x}
              x={x}
              y={11}
              w={0.5}
              d={0.5}
              h={0.25}
              z={1.75}
              top="#f6e8ce"
              left="#d8c8a9"
            />
          ))}
        </>
      )}
      {[
        [4, 13],
        [23, 9],
        [20, 19],
      ].map(([x, y]) => (
        <g key={`${x}:${y}`}>
          <Box x={x} y={y} w={0.4} d={0.4} h={1.7} z={0.5} top="#877653" />
          <g className="fr-tree-crown">
            <Box
              x={x - 0.8}
              y={y - 0.8}
              w={2}
              d={2}
              h={1.2}
              z={2}
              top="#8ca56d"
              left="#6d8c56"
              right="#7c9860"
            />
          </g>
        </g>
      ))}
      <g
        transform={`translate(${project(8, 11).x} ${project(8, 11).y}) scale(.65)`}
        aria-hidden="true"
      >
        <g className="story-stroller">
          <VoxelPerson person="jeanne" walking />
        </g>
      </g>
      <g
        transform={`translate(${project(20, 12).x} ${project(20, 12).y}) scale(.65)`}
        aria-hidden="true"
      >
        <g className="story-stroller story-stroller-two">
          <VoxelPerson person="ines" walking />
        </g>
      </g>
    </svg>
  );
}
