// Writes the pictures of the current minute's box, and the widget layouts that show them. Everything is
// written three times, once for each box style a widget can have (the app's Shapes setting): cross,
// draining and filling.
//   node packaging/android-twa/widget/make-pictures.cjs
// apply.sh runs it, so the pictures are drawn at build time; they are not committed, and .gitignore
// names each one it writes.
// A widget cannot animate, so what changes between the widget's redraws is shipped as pictures, and
// the widget is told which one to show. The home screen is never left to step through them by itself:
// it does that by counting, not by reading the clock, so it stops while it is covered or the screen is
// off, begins at a moment of its own, and drifts.
//
// (This script was make-sand.cjs, and also wrote sixty pictures of sand for an Hourglass widget. That
// widget was taken out in 1.6.3: a home screen steps through pictures by counting, not by the clock, so
// on a phone the sand fell visibly out of step with the seconds.)
const fs = require('fs'), path = require('path');
const res = path.join(__dirname, 'src', 'main', 'res');

// The picture is 1000 units square and the circle in it has ClockRenderer.radius(1000).
const C = 500, D = 500 - 1000 * 0.012;
const n = v => +v.toFixed(1);
// a rounded square centred on (x, y), w across
const square = ([x, y], w, r) => `M${n(x - w / 2 + r)},${n(y - w / 2)}h${n(w - 2 * r)}a${n(r)},${n(r)} 0 0 1 ${n(r)},${n(r)}v${n(w - 2 * r)}a${n(r)},${n(r)} 0 0 1 ${n(-r)},${n(r)}h${n(2 * r - w)}a${n(r)},${n(r)} 0 0 1 ${n(-r)},${n(-r)}v${n(2 * r - w)}a${n(r)},${n(r)} 0 0 1 ${n(r)},${n(-r)}z`;
// The X drawn across a box as it passes (drawX in the app): one stroke, then the other, both from the
// side time comes from. f is how much is drawn.
const cross = ([x, y], w, f = 1) => {
  const q = w / 4, p1 = Math.min(1, f * 2), p2 = Math.max(0, f * 2 - 1);
  return `M${n(x - q)},${n(y - q)}L${n(x - q + 2 * q * p1)},${n(y - q + 2 * q * p1)}` + (p2 > 0 ? `M${n(x - q)},${n(y + q)}L${n(x - q + 2 * q * p2)},${n(y + q - 2 * q * p2)}` : '');
};
const CROSS_LINE = 0.2125;                                // the X's thickness as a share of its box
const STYLES = ['cross', 'draining', 'filling'];          // ClockRenderer.STYLES, in the same order

fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
for (const f of fs.readdirSync(path.join(res, 'drawable'))) if (/^widget_(sand|minute)_/.test(f)) fs.unlinkSync(path.join(res, 'drawable', f));

// The current minute's box, as it passes. The rings are redrawn only once a minute, so this box is not in
// that picture: it is shown by a second set of still pictures, MINUTE_STEPS of them, one every
// 60 / MINUTE_STEPS seconds. WidgetClock is called at each step and TimeCircleWidget says which picture
// to show. Each picture draws the box at the top of the minutes ring; the widget turns the whole picture
// to the right minute by setting its level (a <rotate> drawable turns by its level). (Up to 1.6.2 there
// were twelve, and the home screen stepped through them every five seconds by itself.)
// (The pictures are filed under "clock", from when there was a second set for the Hourglass widget.)
const MINUTE_STEPS = 6;                                  // as MINUTE_STEPS in TimeCircleWidget
const TAU = Math.PI * 2, K24 = TAU / 24 * 0.7, K60 = TAU / 60 * 0.76, HOUR_CELL = 0.76;
const gp = D * 0.052, rh = (D - gp) / (1 + HOUR_CELL * K24 / 2), sh = HOUR_CELL * K24 * rh;
const minuteRing = {
  clock: (() => { const g = D * 0.062, rm = (rh - sh / 2 - g) / (1 + K60 / 2); return { rm, sm: K60 * rm }; })(),
};
for (const [kind, { rm, sm }] of Object.entries(minuteRing)) {
  const h = sm / 2, rc = sm * 0.1875, lw = Math.max(1000 / 320, sm * 0.09375), x = C, y = C - rm;
  const outline = square([x, y], sm, rc);
  for (let k = 0; k < MINUTE_STEPS; k++) {
    const f = (k + 0.5) / MINUTE_STEPS;                    // how much of the minute has gone, at the middle of this step
    // draining: what is left is the side time has not reached. filling: what is filled is the side it has.
    const rect = (x0, x1) => `M${n(x0)},${n(y - h)}H${n(x1)}V${n(y + h)}H${n(x0)}z`;
    const inside = d => `    <group>\n        <clip-path android:pathData="${outline}" />\n        <path android:pathData="${d}" android:fillColor="#FFFFFF" />\n    </group>\n`;
    const body = {
      cross: `    <path android:pathData="${cross([x, y], sm, f)}" android:strokeColor="#FFFFFF" android:strokeWidth="${n(sm * CROSS_LINE)}" android:strokeLineCap="round" />\n`,
      draining: inside(rect(x - h + f * sm, x + h)),
      filling: inside(rect(x - h, x - h + f * sm)),
    };
    for (const style of STYLES) {
      const name = `widget_minute_${kind}_${style}_${String(k).padStart(2, '0')}`;
      fs.writeFileSync(path.join(res, 'drawable', `${name}.xml`),
        `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by make-pictures.cjs: the current minute's box, ${style}, ${Math.round(f * 100)}% gone. -->\n` +
        `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="200dp" android:height="200dp" android:viewportWidth="1000" android:viewportHeight="1000">\n` + body[style] +
        `    <path android:pathData="${outline}" android:strokeColor="#FFFFFF" android:strokeWidth="${n(lw)}" android:strokeLineJoin="round" />\n</vector>\n`);
      fs.writeFileSync(path.join(res, 'drawable', `${name}_turn.xml`),
        `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by make-pictures.cjs. Its level, 0 to 10000, is how far round the ring it is turned. -->\n` +
        `<rotate xmlns:android="http://schemas.android.com/apk/res/android" android:drawable="@drawable/${name}"\n    android:fromDegrees="0" android:toDegrees="360" android:pivotX="50%" android:pivotY="50%" />\n`);
    }
  }
}
const minuteFlipper = (kind, style) => `    <ViewFlipper android:id="@+id/widget_minute_${kind}" android:layout_width="match_parent" android:layout_height="match_parent"
        android:autoStart="false" android:visibility="gone">
${Array.from({ length: MINUTE_STEPS }, (_, k) => `        <ImageView android:id="@+id/widget_minute_${kind}_${String(k).padStart(2, '0')}" android:layout_width="match_parent" android:layout_height="match_parent" android:scaleType="fitCenter" android:src="@drawable/widget_minute_${kind}_${style}_${String(k).padStart(2, '0')}_turn" android:importantForAccessibility="no" />`).join('\n')}
    </ViewFlipper>`;

for (const f of fs.readdirSync(path.join(res, 'layout'))) if (/^widget_time_circle(_(cross|draining|filling))?\.xml$/.test(f)) fs.unlinkSync(path.join(res, 'layout', f));
// One layout for each box style, the same but for the pictures it shows. TimeCircleWidget picks the layout.
for (const style of STYLES) fs.writeFileSync(path.join(res, 'layout', `widget_time_circle_${style}.xml`), `<?xml version="1.0" encoding="utf-8"?>
<!-- Made by make-pictures.cjs, for widgets whose boxes are ${style}. The rings are one picture, redrawn by TimeCircleWidget. Over it sit
     the current minute's box, ${MINUTE_STEPS} pictures of which the widget shows one every ${60 / MINUTE_STEPS} seconds by the
     clock (the home screen does not step them itself), and the digital time, a TextClock, which only the
     Digital clock shows. The pictures and the background are drawn in white and tinted to the widget's
     colours. -->
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root" android:layout_width="match_parent" android:layout_height="match_parent">
    <ImageView android:id="@+id/widget_bg" android:layout_width="match_parent" android:layout_height="match_parent"
        android:scaleType="fitXY" android:src="@drawable/widget_bg" android:importantForAccessibility="no" />
    <FrameLayout android:layout_width="match_parent" android:layout_height="match_parent" android:padding="@dimen/widget_padding">
        <ImageView android:id="@+id/widget_rings" android:layout_width="match_parent" android:layout_height="match_parent"
            android:scaleType="fitCenter" android:contentDescription="@string/widget_time_circle" />
${minuteFlipper('clock', style)}
        <!-- Each is centred by itself; TimeCircleWidget pads them into place, the digits dead centre and
             AM or PM beneath. -->
        <TextClock android:id="@+id/widget_digits" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:layout_gravity="center" android:format12Hour="h:mm" android:format24Hour="HH:mm"
            android:fontFamily="@font/widget_digits" android:includeFontPadding="false"
            android:textColor="@color/widget_ink" android:visibility="gone" />
        <TextClock android:id="@+id/widget_ampm" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:layout_gravity="center" android:format12Hour="a" android:format24Hour="a"
            android:fontFamily="@font/widget_digits" android:includeFontPadding="false"
            android:textColor="@color/widget_muted" android:visibility="gone" />
    </FrameLayout>
</FrameLayout>
`);
console.log('Wrote the minute box and a widget layout for each of ' + STYLES.join(', ') + '.');
