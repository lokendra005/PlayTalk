"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import FranceWorld from "./france-world";
import { GoalOverview } from "./goal-journey";
import { languages, localeIds, type Locale } from "@/lib/locales";
import { sceneArt } from "@/lib/art";

const still = () => {};
const destinations = [
  { country: "Spain", language: "Spanish", flag: "es", locale: "es-ES" },
  { country: "Germany", language: "German", flag: "de", locale: "de-DE" },
  { country: "Japan", language: "Japanese", flag: "jp", locale: "ja-JP" },
];

export default function WorldHome({
  previousStory,
  stories,
}: {
  previousStory?: string;
  stories: {
    id: string;
    title: string;
    genre: string;
    hook: string;
    art: string;
  }[];
}) {
  const [paused, setPaused] = useState(false);
  const [language, setLanguage] = useState<Locale>("fr-FR");
  const [genre, setGenre] = useState("All genres");
  return (
    <div className="world-home">
      <a className="wh-skip" href="#destinations">
        Skip to destinations
      </a>
      <header className="wh-header">
        <Link href="/" className="wh-brand" aria-label="PlayTalk home">
          <span>p</span>playtalk<b>.</b>
        </Link>
        <nav aria-label="Main navigation">
          <a href="#destinations" aria-current="page">
            Your world
          </a>
          <Link href="/stories?view=stories">Stories & genres</Link>
          <Link href="/conversations">AI conversations</Link>
          <Link href="/stories?view=settings">Account</Link>
        </nav>
      </header>
      <main className="wh-main">
        <GoalOverview />
        <section className="wh-opening" aria-labelledby="welcome-title">
          <div className="wh-intro">
            <span className="wh-kicker">
              A LANGUAGE. A LIFE. A LITTLE ADVENTURE.
            </span>
            <h1 id="welcome-title">
              Where will your
              <br />
              story <em>begin?</em>
            </h1>
            <p>
              Become a newcomer in a place full of stories. Meet your
              neighbours, find your words and make a little corner of the world
              your own.
            </p>
            <a className="wh-choose" href="#destinations">
              Choose a destination <span aria-hidden="true">↓</span>
            </a>
            <div className="wh-invitation">
              <span className="wh-handwriting">Une place vous attend.</span>
              <p>A place is waiting for you.</p>
              <span>— Noé, your festival teammate</span>
            </div>
            <p className="wh-reassurance">
              Start with hello. English help, patient characters and
              beginner-friendly speaking are with you all the way.
            </p>
          </div>
          <div className="wh-preview">
            <div className="wh-preview-label">
              <span className="wh-country-flag wh-flag-fr" aria-hidden="true" />{" "}
              FRANCE <span>Le Petit Quartier · world preview</span>
            </div>
            <div className="wh-island" aria-hidden="true" inert>
              <FranceWorld
                position={{ x: 14, y: 16 }}
                path={[]}
                activePlace="cafe"
                person="ines"
                step={4}
                completed={false}
                paused={paused}
                speaking={false}
                audioRole="character"
                caption=""
                line=""
                english=""
                showEnglish={false}
                recording={false}
                open={false}
                zoom={0.8}
                discoveries={[]}
                projects={{}}
                onProject={still}
                onProjectAction={still}
                onWalk={still}
                onVisit={still}
                onDiscover={still}
              />
            </div>
            <button
              className="wh-motion"
              aria-label={paused ? "Play world preview" : "Pause world preview"}
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              {paused ? "▶" : "Ⅱ"}
            </button>
            <div className="wh-preview-note">
              <span>01</span> The Lantern Promise{" "}
              <small>Your first evening in France</small>
            </div>
          </div>
        </section>
        <section
          className="wh-destinations"
          id="destinations"
          aria-labelledby="destination-title"
        >
          <div className="wh-section-title">
            <h2 id="destination-title">Choose your destination</h2>
            <p>Choose a country, then find a story to live.</p>
          </div>
          <div className="wh-country-list">
            <Link
              className="wh-country wh-country-ready"
              href="#stories"
              onClick={() => setLanguage("fr-FR")}
              aria-label="Visit France · choose your story"
            >
              <span className="wh-country-flag wh-flag-fr" aria-hidden="true" />
              <div>
                <strong>France</strong>
                <span>French · Start with Bonjour</span>
              </div>
              <span className="wh-enter">
                Visit France <b aria-hidden="true">↗</b>
              </span>
            </Link>
            {destinations.map((d) => (
              <a
                href="#stories"
                onClick={() => setLanguage(d.locale as Locale)}
                className="wh-country wh-country-later"
                key={d.country}
              >
                <span
                  className={`wh-country-flag wh-flag-${d.flag}`}
                  aria-hidden="true"
                />
                <div>
                  <strong>{d.country}</strong>
                  <span>{d.language}</span>
                  <small>Six stories · city journey later</small>
                </div>
              </a>
            ))}
          </div>
        </section>
        <section
          className="wh-stories"
          id="stories"
          aria-labelledby="stories-title"
        >
          <div className="wh-section-title">
            <div>
              <span className="wh-kicker">CHOOSE WHO YOU BECOME</span>
              <h2 id="stories-title">Your next story.</h2>
            </div>
            <label>
              Story language
              <select
                aria-label="Story language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as Locale)}
              >
                {localeIds.map((id) => (
                  <option key={id} value={id}>
                    {languages[id].name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="wh-genres" role="group" aria-label="Story genres">
            {[
              "All genres",
              "Mystery",
              "Adventure",
              "Everyday life & comedy",
            ].map((g) => (
              <button
                key={g}
                aria-pressed={genre === g}
                onClick={() => setGenre(g)}
              >
                {g}
              </button>
            ))}
          </div>
          <div className="wh-story-grid">
            {language === "fr-FR" &&
              (genre === "All genres" || genre === "Adventure") && (
                <article
                  className="wh-story-card wh-feature-story"
                  data-story="france"
                >
                  <div className="wh-story-cover">
                    <Image
                      src={sceneArt("festival")}
                      alt="Lanterns above a neighbourhood festival"
                      width={900}
                      height={600}
                    />
                    <span>ADVENTURE · LIVING CITY</span>
                  </div>
                  <div className="wh-story-copy">
                    <span className="wh-kicker">STORY 01 · FRANCE</span>
                    <h3>The Lantern Promise</h3>
                    <p>
                      A forgotten festival. A lantern keeper who thinks nobody
                      needs her. Start with hello, make new allies and bring a
                      neighbourhood back together.
                    </p>
                    <small>Start with hello · 6 levels · 3 city projects</small>
                    <Link href="/france">
                      Begin The Lantern Promise{" "}
                      <span aria-hidden="true">↗</span>
                    </Link>
                  </div>
                </article>
              )}
            {stories
              .map((s, index) => ({
                ...s,
                number: index + (language === "fr-FR" ? 2 : 1),
              }))
              .filter((s) => genre === "All genres" || s.genre === genre)
              .map((s) => (
                <article className="wh-story-card" key={s.id} data-story={s.id}>
                  <div className="wh-story-cover">
                    <Image
                      src={sceneArt(s.art)}
                      alt={`The world of ${s.title}`}
                      width={900}
                      height={600}
                    />
                    <span>{s.genre}</span>
                  </div>
                  <div className="wh-story-copy">
                    <span className="wh-kicker">
                      STORY {String(s.number).padStart(2, "0")} ·{" "}
                      {languages[language].name.toUpperCase()}
                    </span>
                    <h3>{s.title}</h3>
                    <p>{s.hook}</p>
                    <small>
                      3 chapters · Beginner · All story chapters free
                    </small>
                    <Link
                      href={`/stories?edition=${encodeURIComponent(`${s.id}:c1:${language}`)}`}
                    >
                      Begin {s.title} <span aria-hidden="true">↗</span>
                    </Link>
                  </div>
                </article>
              ))}
          </div>
        </section>
        <section className="wh-journey" aria-label="How your journey begins">
          <h2>A few words can take you a long way.</h2>
          <ol>
            <li>
              <b>01</b>
              <div>
                <strong>Find your reason to go</strong>
                <p>
                  Visit France or settle in. Meet Lucie and discover Noé’s
                  festival invitation.
                </p>
              </div>
            </li>
            <li>
              <b>02</b>
              <div>
                <strong>Learn your first words</strong>
                <p>
                  Listen, understand and say hello, thank you and please.
                  Nothing is timed.
                </p>
              </div>
            </li>
            <li>
              <b>03</b>
              <div>
                <strong>Step into the story</strong>
                <p>
                  Explore the neighbourhood. Each story level introduces useful
                  French.
                </p>
              </div>
            </li>
            <li>
              <b>04</b>
              <div>
                <strong>Leave your mark</strong>
                <p>
                  Speak your choices, help your neighbours and build a city that
                  remembers you.
                </p>
              </div>
            </li>
          </ol>
        </section>
        {previousStory && (
          <aside className="wh-previous">
            <p>Your saved story is ready to continue.</p>
            <Link
              href={`/stories?view=play&play=${encodeURIComponent(previousStory)}`}
            >
              Continue that story ↗
            </Link>
          </aside>
        )}
      </main>
      <footer className="wh-footer">
        <span>Little words. Real beginnings.</span>
        <span>Your progress saves to your account as you go.</span>
      </footer>
    </div>
  );
}
