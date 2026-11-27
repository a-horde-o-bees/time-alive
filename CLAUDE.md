# Working on Time Alive

Standing agreements for this repo. The READMEs explain how things work; this is how changes are made.

- **`main` is what people get.** Work on a branch and push to `main` only when the owner says to merge. Pushing to `main` deploys the site, sends the store listing to Play if it changed, and publishes the Android package if it changed.
- **A merge that changes the Android package is a new version, shipped in the same push.** If anything under `packaging/android-twa/` other than a README changed (widgets, icon, colours, manifest), raise `appVersion` and `appVersionCode` in `twa-manifest.json`, run `bubblewrap update` and `widget/apply.sh`, build once to check, and include it in the merge. Do not wait to be asked to ship. The release workflow fails if this is forgotten. Web-only changes need no version.
- **After a merge, check it landed:** the live site carries the change, and the Play workflows finished green.
- **Show before building.** For a change to how something looks or behaves, show a mockup or preview first and build once it is approved.
- **Say what was and was not checked.** Nothing here can run on a phone. Browser tests and the simulated-Android (Robolectric) runs are checks; the phone is the owner's to confirm.
- **Never commit the signing key or its password,** and keep personal details off public pages. The public developer name is A Horde O Bees.
