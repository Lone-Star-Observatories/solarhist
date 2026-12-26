# Solar X-ray History, mobile

The iOS and Android app (Expo SDK 58, Expo Router). It needs no server of its own: history comes from a static archive
on GitHub Pages, and live readings and images come straight from NOAA and Helioviewer.

```bash
npm install
npm start               # open in Expo Go or a simulator
npm test && npm run typecheck
```

## Data archive

`../.github/workflows/archive.yml` runs `python -m solarhist.archive` twice a day and publishes the result to the
`gh-pages` branch. File formats are described in `../solarhist/archive.py`.

To work against a local copy: `python -m solarhist.archive archive` in the parent folder, serve that folder on port 8790,
then `npm run start:local`.

## Release

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                     # once: creates the EAS project
npx eas-cli@latest build --platform all --profile production
npx eas-cli@latest submit --platform all
```

Listing text and privacy answers are in `store/listing.md`. The archive must be live before you release.

## Where things are

- `src/app`: screens. `(tabs)` holds Now, History, Flares and Learn; `flare/[id]`, `image`, `term/[key]` and `about` open on top.
- `src/lib/data.ts`: archive and live feeds. `src/lib/physics.ts`: light travel, energy and radio blackout.
- `src/components/flux-chart.tsx`: the pan and pinch chart.
