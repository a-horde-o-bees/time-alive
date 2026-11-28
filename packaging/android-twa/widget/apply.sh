#!/bin/sh
# Copies the widget into the Android project. Run it after every `bubblewrap update`, which deletes
# and regenerates app/ and would otherwise leave the widget out. The release workflow refuses to build
# if the copy in app/ has fallen out of step with this folder. It draws the widget's pictures first:
# they are made by make-pictures.cjs at build time and are not committed.
set -e
cd "$(dirname "$0")"
node make-pictures.cjs
# Clear the last copy first, so a picture or class that no longer exists here does not linger there.
# Everything of the widget's is named widget_* or lives in the widget package.
find ../app/src -name 'widget_*' -type f -delete 2>/dev/null || true
rm -rf ../app/src/main/java/io/github/ahordeobees/timealive/widget
cp -R src/. ../app/src/
echo "Widget copied into app/src."
