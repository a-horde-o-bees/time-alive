#!/bin/sh
# Copies the widget into the Android project. Run it after every `bubblewrap update`, which deletes
# and regenerates app/ and would otherwise leave the widget out. The release workflow refuses to build
# if the copy in app/ has fallen out of step with this folder.
set -e
cd "$(dirname "$0")"
cp -R src/. ../app/src/
echo "Widget copied into app/src."
