package io.github.ahordeobees.timealive.widget;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;

/**
 * Draws the time circle as the app draws it (drawClock and drawShape in public/index.html): the 24
 * hours round the outside and this hour's 60 minutes inside them, each a box that is empty once
 * passed, full while still ahead, and draining along the ring while it is the current one.
 *
 * The current minute's box is the one thing left out of the picture. It would only be right at the
 * moment of drawing, so a view laid over the picture shows it instead, stepping its level on through
 * the minute (see make-sand.cjs).
 *
 * What sits in the middle depends on the display. The analog dial and hands are drawn here. The
 * digital time and the hourglass are views laid over this picture, because the home screen keeps
 * those moving by itself between the widget's own updates.
 */
final class ClockRenderer {
    static final int HOURGLASS = 0, ANALOG = 1, DIGITAL = 2;
    // How boxes show time passing, the app's Shapes setting, in its order: empty boxes crossed off as
    // they pass (the default); passed empty and ahead full; or the reverse. The names are the ones the
    // widget's pictures and layouts are filed under (make-sand.cjs).
    static final int CROSS = 0, DRAINING = 1, FILLING = 2;
    static final String[] STYLES = {"cross", "draining", "filling"};

    private static final double TAU = Math.PI * 2, K24 = TAU / 24 * 0.7, K60 = TAU / 60 * 0.76;
    private static final float HOUR_CELL = 0.76f;   // an hour box's size as a share of the largest that fits
    static final float GLASS_ROOM = 0.585f;         // the hourglass's share of the circle's radius, as in the app

    /**
     * The colours a widget is drawn in. Everything is grey but the now colour, which is one of eight,
     * in spectrum order. Each has a version for light and one for dark: the most vivid colour of its hue
     * at a brightness that stands out from that background. The table is the app's (COLOURS in
     * public/index.html); keep the two the same.
     */
    static final class Palette {
        static final int[] LIGHT = {0xFA001C, 0xDC6700, 0xBB9700, 0x009C00, 0x0095A1, 0x0072F6, 0x8A38FF, 0xF50088};
        static final int[] DARK = {0xFF413C, 0xFF7800, 0xFECF00, 0x00FF00, 0x00E5F7, 0x4390FF, 0xA37AFF, 0xFF4298};
        private static final double[] HUE = {27, 50, 92, 142.5, 205, 258, 295, 358};   // OKLCH hues, only for nearest()
        static final int COUNT = 8, DEFAULT = 0;     // red is the default, as in the app
        final int bg, ink, muted, now;

        /** colour is a place in the table, 0 (red) to 7 (pink). */
        Palette(boolean dark, int colour) {
            bg = dark ? 0xFF171717 : 0xFFEFEFEF;
            ink = dark ? 0xFFE9E9E9 : 0xFF2A2A2A;
            muted = dark ? 0xFF9E9E9E : 0xFF6A6A6A;
            now = 0xFF000000 | (dark ? DARK : LIGHT)[colour >= 0 && colour < COUNT ? colour : DEFAULT];
        }

        /**
         * The colour in the table nearest in hue to an sRGB colour, 0xRRGGBB. For widgets placed when the
         * now colour was picked freely. A grey gives the default.
         */
        static int nearest(int rgb) {
            double[] v = new double[3];
            for (int i = 0; i < 3; i++) {
                double x = ((rgb >> (16 - 8 * i)) & 0xFF) / 255.0;
                v[i] = x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
            }
            double l = Math.cbrt(0.4122214708 * v[0] + 0.5363325363 * v[1] + 0.0514459929 * v[2]);
            double m = Math.cbrt(0.2119034982 * v[0] + 0.6806995451 * v[1] + 0.1073969566 * v[2]);
            double q = Math.cbrt(0.0883024619 * v[0] + 0.2817188376 * v[1] + 0.6299787005 * v[2]);
            double a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q, b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q;
            if (Math.hypot(a, b) < 0.04) return DEFAULT;
            double hue = (Math.toDegrees(Math.atan2(b, a)) + 360) % 360, least = 999;
            int best = DEFAULT;
            for (int i = 0; i < COUNT; i++) {
                double away = Math.abs(HUE[i] - hue);
                away = Math.min(away, 360 - away);
                if (away < least) { least = away; best = i; }
            }
            return best;
        }
    }

    private ClockRenderer() {}

    /** Radius of the circle the rings are drawn in, for a picture this many pixels square. */
    static float radius(int size) { return size / 2f - size * 0.012f; }

    /** Radius left free in the middle for the dial or the digits, on the two clock displays. */
    static float freeRadius(int size) {
        float d = radius(size), gp = d * 0.052f, g = d * 0.062f;
        float rh = (float) ((d - gp) / (1 + HOUR_CELL * K24 / 2)), sh = (float) (HOUR_CELL * K24 * rh);
        float rm = (float) ((rh - sh / 2 - g) / (1 + K60 / 2)), sm = (float) (K60 * rm);
        return rm - sm / 2 - g;
    }

    static Bitmap draw(int size, int face, Palette p, int style, int hour, int minute, int second) {
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        float c = size / 2f, d = radius(size), gp = d * 0.052f;
        float hair = Math.max(1f, size / 320f);           // the app's one-pixel line, at this picture's scale
        float mf = second / 60f, hf = (minute + mf) / 60f;

        float rh = (float) ((d - gp) / (1 + HOUR_CELL * K24 / 2)), sh = (float) (HOUR_CELL * K24 * rh);
        ring(canvas, p, style, c, rh, 24, sh, hour, hf, hair, false);

        if (face == HOURGLASS) {
            float r1 = rh - sh / 2 - gp, r2 = d * GLASS_ROOM;
            float rm = (r1 + r2) / 2, sm = (float) Math.min(K60 * rm, r1 - r2 - 2 * gp);
            ring(canvas, p, style, c, rm, 60, sm, minute, mf, hair, true);
            return bitmap;
        }
        float g = d * 0.062f;
        float rm = (float) ((rh - sh / 2 - g) / (1 + K60 / 2)), sm = (float) (K60 * rm);
        ring(canvas, p, style, c, rm, 60, sm, minute, mf, hair, true);
        if (face == ANALOG) dial(canvas, p, c, rm - sm / 2 - g, hour, minute, hair);
        return bitmap;
    }

    private static void ring(Canvas canvas, Palette p, int style, float c, float r, int n, float s, int cur, float f, float hair, boolean skipCurrent) {
        for (int i = 0; i < n; i++) {
            if (skipCurrent && i == cur) continue;
            double a = -Math.PI / 2 + i / (double) n * TAU;
            box(canvas, p, style, c + r * (float) Math.cos(a), c + r * (float) Math.sin(a), s, (float) Math.toDegrees(a) + 90,
                    Integer.signum(i - cur), f, hair);
        }
    }

    /** One box, s across, turned to face along its ring. kind: -1 passed, 0 current, 1 still ahead. */
    /**
     * One box. kind is -1 for time passed, 0 for the current unit, which is f of the way through, and 1
     * for time ahead. Follows drawShape in the app.
     */
    static void box(Canvas canvas, Palette p, int style, float x, float y, float s, float degrees, int kind, float f, float hair) {
        float h = s / 2, corner = s * 0.1875f, line = Math.max(hair, s * 0.09375f);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        RectF r = new RectF(-h, -h, h, h);
        canvas.save();
        canvas.translate(x, y);
        canvas.rotate(degrees);
        paint.setColor(kind == 0 ? p.now : p.ink);
        // how much of the box is filled: none of a crossed-off box, the part ahead when draining, the part passed when filling
        float done = kind < 0 ? 1 : kind > 0 ? 0 : f;
        float fill = style == CROSS ? 0 : style == DRAINING ? 1 - done : done;
        if (fill >= 1) {
            // a full box is one shape, the size of the box and its outline together
            paint.setStyle(Paint.Style.FILL);
            RectF full = new RectF(-h - line / 2, -h - line / 2, h + line / 2, h + line / 2);
            canvas.drawRoundRect(full, corner + line / 2, corner + line / 2, paint);
            canvas.restore();
            return;
        }
        if (fill > 0) {
            Path clip = new Path();
            clip.addRoundRect(r, corner, corner, Path.Direction.CW);
            canvas.save();
            canvas.clipPath(clip);
            paint.setStyle(Paint.Style.FILL);
            // along the box's own x axis, the way time moves: the side not yet reached, or the side passed
            if (style == DRAINING) canvas.drawRect(h - fill * s, -h, h, h, paint); else canvas.drawRect(-h, -h, -h + fill * s, h, paint);
            canvas.restore();
        }
        paint.setStyle(Paint.Style.STROKE);
        if (style == CROSS && done > 0) {
            // crossed off: one stroke, then the other, both from the side time comes from
            float q = s / 4, p1 = Math.min(1, done * 2), p2 = Math.max(0, done * 2 - 1);
            paint.setStrokeWidth(s * 0.2125f);
            paint.setStrokeCap(Paint.Cap.ROUND);
            canvas.drawLine(-q, -q, -q + 2 * q * p1, -q + 2 * q * p1, paint);
            if (p2 > 0) canvas.drawLine(-q, q, -q + 2 * q * p2, q - 2 * q * p2, paint);
            paint.setStrokeCap(Paint.Cap.BUTT);
        }
        paint.setStrokeWidth(line);
        paint.setStrokeJoin(Paint.Join.ROUND);
        if (kind != 0 && fill <= 0 && !(style == CROSS && done > 0)) paint.setAlpha(107);   // 0.42, as an empty box is drawn in the app
        canvas.drawRoundRect(r, corner, corner, paint);
        canvas.restore();
    }

    /** The twelve-hour dial: ticks, an hour hand that sweeps and a minute hand that points at its box. */
    private static void dial(Canvas canvas, Palette p, float c, float free, int hour, int minute, float hair) {
        if (free < 8) return;
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setColor(p.muted);
        for (int i = 0; i < 12; i++) {
            double a = i / 12.0 * TAU;
            float r0 = free * (i % 3 == 0 ? 0.82f : 0.9f), r1 = free * 0.97f;
            paint.setStrokeWidth(hair * (i % 3 == 0 ? 1.6f : 1f));
            canvas.drawLine(c + (float) Math.sin(a) * r0, c - (float) Math.cos(a) * r0,
                    c + (float) Math.sin(a) * r1, c - (float) Math.cos(a) * r1, paint);
        }
        paint.setColor(p.ink);
        hand(canvas, paint, c, (hour % 12 + minute / 60.0) / 12, -free * 0.08f, free * 0.5f, Math.max(2 * hair, free * 0.045f));
        hand(canvas, paint, c, minute / 60.0, -free * 0.08f, free * 0.78f, Math.max(1.5f * hair, free * 0.03f));
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(p.now);
        canvas.drawCircle(c, c, Math.max(2.2f * hair, free * 0.035f), paint);
    }

    private static void hand(Canvas canvas, Paint paint, float c, double turn, float from, float to, float width) {
        double a = turn * TAU;
        paint.setStrokeWidth(width);
        canvas.drawLine(c + (float) Math.sin(a) * from, c - (float) Math.cos(a) * from,
                c + (float) Math.sin(a) * to, c - (float) Math.cos(a) * to, paint);
    }
}
