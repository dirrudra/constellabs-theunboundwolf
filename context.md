# The Unbound Wolf — Site Context

## Goal

Create a welcoming, editorial homepage for riders, art, culture, and travel,
rooted in the supplied black, grey, cream, and teal identity.

## This feature

- Add a Vite + vanilla JavaScript static site; do not add a backend, database,
  authentication, analytics, or payment integrations.
- Use a responsive banner navigation on desktop and a blade-inspired,
  keyboard-accessible menu button on mobile.
- Make hero details interactive on hover, keyboard focus, and tap.
- Embed the read-only Google Calendar associated with
  `fenrirswakeig@gmail.com`; visitors need public calendar access to see events.
- Use email links as a temporary contact/ride-interest flow until the owner
  provides a Google Form URL.
- Provide `./scripts/start.sh`, `./scripts/stop.sh`, and `./scripts/status.sh`
  for local app management.

## Later, not in this release

Membership tiers, payments, merchandise, reservations, partner rotation,
limited-time promotions, and administrative tools require a deliberate
backend design and are not represented as working features on this static site.

## Design and accessibility

- Brand colors: black `#0B0B0B`, grey `#8A8A8A`, cream `#F4EAD7`, teal
  `#2E8B7F`.
- Use a cinematic road-and-night visual, condensed headlines, readable body
  typography, visible focus, comfortable touch targets, and reduced-motion
  support.
- No essential information or action may depend on hover alone.
