# Trip gallery: Google Drive → Supabase

Status: folder convention and operating steps are set; the sync script and
workflow ship in Step 4 (Drive-backed trip gallery). Use this structure now so
the first sync imports every trip cleanly.

## Folder naming: `<location> month year`

Each trip is one folder directly under the gallery root. The folder name is
the album title shown on the site.

```text
The Unbound Wolf — Trips/          ← gallery root (its Drive ID is DRIVE_GALLERY_ROOT_ID)
├── Spiti July 2026/
│   ├── cover.jpg
│   ├── 01-kaza-pass.jpg
│   ├── 02-chandratal.jpg
│   └── 03-rohtang.jpg
├── Goa December 2026/
│   └── 01-beach-ride.jpg
├── Coorg October 2026/
└── _drafts/                       ← leading underscore = ignored
```

### Naming rules

- Pattern: `<location> <Month> <YYYY>` — for example `Spiti July 2026`,
  `Goa December 2026`, `Coorg October 2026`.
- **Location:** title-case place or route name. No `/` or `\`; spaces, `&`,
  and apostrophes are allowed (for example `Spiti & Kinnaur July 2026`).
- **Month:** full English month name (`January` … `December`), not `07` or
  `Jul`.
- **Year:** four digits.
- **One folder per trip.** No nested folders inside an album; any subfolders
  are ignored by the sync.
- **Folders starting with `_` are ignored** (use them for drafts).

### Inside an album folder

- Put photos directly in the folder. Supported: `.jpg`, `.jpeg`, `.png`,
  `.webp`. Convert HEIC/RAW or other formats to JPEG/PNG/WebP before uploading.
- Optional `cover.jpg` (or `cover.png` / `cover.webp`) becomes the album cover
  and sorts first. Without it, the first image alphabetically is the cover.
- Photos sort alphabetically by filename. Prefix with `01-`, `02-`, … if order
  matters.
- Filenames become initial captions/alt text: hyphens and underscores are
  turned into spaces, extension dropped. Name files accordingly.
- Videos, PDFs, and other non-image files are ignored.
- Removing a file from Drive removes it from the site on the next sync.

## Drive → Supabase mapping

| Drive item | Supabase target | Notes |
| --- | --- | --- |
| Gallery root folder | GitHub Actions variable `DRIVE_GALLERY_ROOT_ID` | Copy the ID from the Drive folder URL: `/folders/<id>` |
| Album folder `Spiti July 2026` | `gallery_albums` row | `drive_folder_id` (unique, stable identity), `title` = folder name, `slug` = `spiti-july-2026`, `location` = `Spiti`, `trip_month` = `2026-07-01`, `cover_photo_id`, `is_published`, `synced_at` |
| `cover.jpg` | Album cover + first `gallery_photos` row | Also shown as a photo in the album |
| Any other image | `gallery_photos` row | `drive_file_id` (unique), `album_id`, `storage_path`, `caption`, `width`, `height`, `sort_order`, `is_published` |
| Image bytes | Supabase Storage `gallery` bucket | EXIF stripped, resized/optimized copy stored by the sync; public read, writes only by the sync's service role |
| Folder starting with `_`, nested folders, non-image files | Ignored | Never published |

The folder parse is:

```text
^(?<location>.+?) (?<month>January|February|March|April|May|June|July|August|September|October|November|December) (?<year>\d{4})$
```

Folder names that do not match are skipped (and reported in the sync log)
rather than creating a broken album. The slug is lowercase with `&` → `and`
and non-alphanumeric runs collapsed to `-` (`Spiti & Kinnaur July 2026` →
`spiti-and-kinnaur-july-2026`). The stable album key is `drive_folder_id`, so
renaming a folder later updates the title/slug instead of creating a duplicate.

## Steps to create and populate the Drive

1. **Choose the owning account.** Pick the Google account (or Shared Drive)
   that owns the club's trip photos. Create one root folder, for example
   `The Unbound Wolf — Trips`. Keep it private.
2. **Create one folder per trip** inside the root, using the naming pattern
   above (`<location> month year`). Do not add dates like `July 2026 - Spiti`
   or extra prefixes.
3. **Upload photos into each trip folder.**
   - Convert HEIC/RAW to JPEG/PNG/WebP first.
   - Add `cover.jpg` if you want a specific cover.
   - Prefix filenames with `01-`, `02-`, … to control order.
   - Keep the images directly in the trip folder (no nested folders).
4. **Share the root with the sync service account (when Step 4 is set up).**
   - In Google Cloud, enable the Drive API and create a service account.
   - Download its JSON key; store it in GitHub as the secret
     `GOOGLE_SERVICE_ACCOUNT_JSON` (in the `gallery-sync` environment).
   - Share the root folder with the service account's email as **Viewer**
     (or add it as a Viewer to the Shared Drive). The folder does not need to
     be public.
   - Copy the root folder ID from its URL and save it as the GitHub Actions
     variable `DRIVE_GALLERY_ROOT_ID`.
5. **Run the first sync (Step 4).** Add the Supabase URL and
   `SUPABASE_SERVICE_ROLE_KEY` to the `gallery-sync` environment, run the sync
   workflow manually once via `workflow_dispatch`, then let the schedule run
   it. Check the albums on the site and the sync log.
6. **Day-to-day changes happen in Drive only.** Add/move/rename/delete photos
   or folders in Drive; the next sync updates Supabase Storage and metadata.
   Do not hand-edit `gallery_albums` or `gallery_photos` in the dashboard.

## Day-to-day publishing rules

- **Add photos:** drop them into the existing trip folder.
- **Move a photo to another trip:** drag it into the other trip folder; the
  sync re-parents it.
- **Rename a trip:** rename its folder using the same pattern; the album
  keeps its identity through `drive_folder_id` and updates title/location/date.
- **Pause or hide a trip:** rename the folder with a leading `_` (for example
  `_Spiti July 2026`); the next sync unpublishes it. Rename it back (without
  `_`) to publish again.
- **Delete a trip or photo:** remove it from Drive; the next sync removes the
  Storage copies and metadata.
