# Permissions and privacy

Short, for the add-on listing and the reviewer notes.

## Permissions

- **bookmarks**: Perch shows, creates, moves and deletes your Firefox bookmarks. It keeps no copy of them anywhere else.
- **storage**: saves spaces, collections, widgets and settings in this browser.
- **tabs**: reads the open tabs (title and address) for the toolbar quick-save, the Open tabs list, Sessions and "Open Perch".
- **tabGroups**: reads tab group names, so a group can be saved as a Session under its own name.
- **history** (optional): asked for only when you open the History tab.

## Data

- Perch collects nothing and sends nothing. No account, no tracking, no analytics. The manifest declares `data_collection_permissions: none`.
- Site icons load from each site itself by default. If you pick the DuckDuckGo or Google icon service in Settings › Icons, that service sees the site's address.
- Backups and bookmark exports are files you save yourself.

## Notes for the reviewer

- Built with WXT (Vite) and Svelte. Source zip and build steps come with the upload.
- Build: `npm ci`, then `npm run zip:firefox`. Output is in `.output/`.
