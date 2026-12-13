# Artwork prompts and provenance

Generated with the built-in ImageGen tool for this project, then optimized to WebP without changing the illustration. Originals remain in the Codex generated-images directory. Final bundled files live in `public/art/story/`. No runtime image service is required.

## Shared art direction

Original premium 2D animated adventure game art for adult beginner language learning, warm Mediterranean light, expressive hand painted storybook realism with sophisticated caricature proportions, clean readable silhouettes, painterly textures, rich terracotta cream teal and deep navy palette. Cohesive visual novel art direction, cinematic composition, not simplistic geometric SVG, not photorealistic, no text, no captions, no logos or watermark.

## Initial prompt set

### airport.webp

Wide 16:9 background scene only, no foreground people. A beautiful Barcelona airport arrivals hall with curved glass windows overlooking warm coastal city architecture and distant airplanes, polished terrazzo floor and lost-luggage desk; one clearly red wheeled suitcase beside a blue suitcase, a small blue notebook peeks from the red bag. Lots of open floor in lower half for character overlay, furniture and architecture provide layered depth. Bright friendly mystery atmosphere.

### city.webp

Wide 16:9 background scene only, no foreground people. Beautiful Mediterranean old town plaza at golden hour, stone arches, a cozy cafe with terracotta awning, bookshop window, colorful fruit and basket market stalls to one side, small public garden bench, festival bunting and distant glimpse of the blue coast. Open foreground plaza space for character overlays. Warm original adventurous world, architectural detail, welcoming adult story game.

### station.webp

Wide 16:9 background scene only, no foreground people. A gorgeous Mediterranean railway station, elegant old tiled concourse and an inviting teal-and-cream train waiting through an arch, ticket kiosk and vintage wall clock, soft blue coastal hills beyond the platforms, warm afternoon sun shafts. Open foreground for separate character overlays, welcoming travel adventure mood. No legible signage or text.

### cafe.webp

Wide 16:9 background scene only, no foreground people. An inviting Spanish/French neighborhood cafe interior, richly detailed warm wood counter, espresso cups and bread, teal tiled walls, hanging copper lights, large windows toward Mediterranean town, a small recipe note and tray at the counter, sunny cozy comic adventure atmosphere. Open foreground space for character overlays. No text.

### hotel.webp

Wide 16:9 background scene only, no foreground people. Beautiful small Mediterranean hotel reception at sunset, arched doorway, polished wood reception desk and brass bell, terracotta plants and teal upholstery. Two distinct red wheeled suitcases side by side in foreground, one has a blue notebook visible in an open front pocket. Spacious composition with open lower left/right for characters. Warm satisfying mystery finale. No text.

### lucia.webp

Single isolated FULL BODY transparent-background character asset for compositing in a visual novel. Lucía, an approachable young adult Spanish/French airport attendant with warm brown skin, dark wavy hair in a loose bun, teal uniform blazer over cream blouse, terracotta scarf, navy trousers and simple shoes. Sophisticated expressive caricature style, large lively eyes, gently exaggerated head, charming confident smile, one hand raised in a welcoming conversational gesture. 3/4 view facing slightly right; fully visible hands and shoes, no props obscuring face. Consistent premium hand-painted animated adventure game art. Truly transparent background, no ground, no shadow rectangle, no typography.

### mateo.webp

Single isolated FULL BODY transparent-background character asset for compositing in a visual novel. Mateo, a friendly young adult Mediterranean traveler with warm skin, soft dark curly hair, subtle stubble, navy casual jacket over warm cream t-shirt, rust trousers, simple shoes and a small teal cross-body satchel. Sophisticated expressive caricature style, large lively eyes and gently exaggerated head, apologetic warm smile, open conversational hand gesture. 3/4 view facing slightly left; hands and shoes entirely visible. Consistent premium hand-painted animated adventure game art. Truly transparent background, no ground, no shadow rectangle, no typography.

## Additional story settings

- `community.webp`: welcoming Mediterranean community-center interior with reception/name badges, art workshop and exhibition hall through arches, a schedule board without readable text, chairs arranged for an event, warm morning light, no foreground people.
- `picnic.webp`: Mediterranean park at golden hour, blanket and wicker basket with apples/bread/cheese, wrapped handmade gift and personal note without readable writing; open floor for characters, warm joyful surprise ending.
- `reading.webp`: old-town courtyard at midnight with lanterns/string lights, books/chairs, lectern and envelope, moon/deep navy sky, climbing flowers, welcoming literary mystery resolution; no foreground people.

These additional prompts share the initial painterly style, cinematic 16:9 composition, open foreground and no text/logos constraint.

## Character sprite-sheet prompt

Use the corresponding original character as strict identity, outfit and painterly-style reference. Generate one transparent PNG sprite sheet in an exact four-column, two-row grid: eight equally sized cells, no gutters or labels. Each frame shows the same full-body person at the same scale, centered, feet on the same baseline, complete head/hands/shoes with safe margins. Row one: relaxed listening; open-hand talking; walking right left leg forward; walking right right leg forward. Row two: pointing toward a clue; thinking/listening hand near ear; joyful celebration hands raised; second distinct talking gesture. Keep appearance/clothing/proportions consistent. True transparent background, no ground, glow rectangle or external shadow. Premium hand-painted 2D adventure style.

Final files: `lucia-sprites.webp`, `mateo-sprites.webp`. Each is 1600×800, eight 400×400 cells. Asset tests verify zero-alpha background, populated cells and distinct pose hashes. These pose sheets drive walking/gesturing/listening/celebration; panning backgrounds alone are not claimed as character animation.

## Transparency correction

Lucía’s initial atlas had a translucent white paper matte. It was replaced using ImageGen background extraction: retain all eight poses, identity, canvas aspect, size/baselines and grid exactly; remove all paper/background/grid pixels to zero alpha, preserve opaque character interiors, no white rectangle or haze. The corrected final atlas has alpha minimum zero in every cell. The discarded matte version is not used by the app.
