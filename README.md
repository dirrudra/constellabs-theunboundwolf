# The Unbound Wolf

A static, mobile-first community homepage for riders, art, culture, and travel.
Built with Vite and vanilla JavaScript; there is no application backend.

## Local development

```sh
npm install
./scripts/start.sh
./scripts/status.sh
./scripts/stop.sh
```

The scripts manage only processes they start and write logs/PIDs to the ignored
`.run/` directory. They expect Bash, Node.js, and npm. The dev server is
available at <http://127.0.0.1:5173>.

Run a production build with `npm run build`.

## Google Calendar

The homepage embeds the calendar for `fenrirswakeig@gmail.com` in read-only mode.
For visitors to see events, share that calendar publicly in Google Calendar's
settings. Do not put private event details in a public calendar.

Ride and contact links open an email to `fenrirswakeig@gmail.com` for now. Replace
those with a Google Form URL when the form has been created.

## Deployment

Configure the Vercel project to use this repository's root as its project
directory, with `npm run build` as the build command and `dist` as the output
directory. Connect the custom domain after verifying the Vercel project.
