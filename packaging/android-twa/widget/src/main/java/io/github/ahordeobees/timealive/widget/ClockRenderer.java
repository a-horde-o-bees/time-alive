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

    private static final double TAU = Math.PI * 2, K24 = TAU / 24 * 0.7, K60 = TAU / 60 * 0.76;
    private static final float HOUR_CELL = 0.76f;   // an hour box's size as a share of the largest that fits
    static final float GLASS_ROOM = 0.585f;         // the hourglass's share of the circle's radius, as in the app

    /**
     * The widget's colours, worked out as the app works out its own (applyTheme in public/index.html).
     * With nothing picked they are the app's defaults. A picked main colour supplies hue and strength
     * only: background, boxes and text each keep their designed lightness, so they stay readable
     * whatever is picked. A picked now colour is used as it is, kept within a band of lightness so it
     * shows against the background. A widget cannot read colours picked in the app; these are its own.
     */
    static final class Palette {
        // lightness and chroma of each role, light then dark, in OKLCH
        private static final double[][] BG = {{0.952, 0.008}, {0.206, 0.042}}, INK = {{0.285, 0.066}, {0.933, 0.018}},
                MUTED = {{0.523, 0.055}, {0.7, 0.056}}, NOW_BAND = {{0.35, 0.72}, {0.55, 0.9}};
        static final int DEFAULT = -1;
        final int bg, ink, muted, now;

        /** base and accent are colours as 0xRRGGBB, or DEFAULT. Black is a colour (it gives greys), so the default cannot be 0. */
        Palette(boolean dark, int base, int accent) {
            int m = dark ? 1 : 0;
            if (base < 0) {
                bg = dark ? 0xFF13152A : 0xFFEDEFF5;
                ink = dark ? 0xFFE6E8F5 : 0xFF22264A;
                muted = dark ? 0xFF959CC2 : 0xFF62678A;
            } else {
                double[] c = toOklch(base);
                double strength = Math.min(2.5, c[1] / INK[0][1]);
                bg = fromOklch(BG[m][0], BG[m][1] * strength, c[2]);
                ink = fromOklch(INK[m][0], INK[m][1] * strength, c[2]);
                muted = fromOklch(MUTED[m][0], MUTED[m][1] * strength, c[2]);
            }
            if (accent < 0) now = dark ? 0xFFFF5470 : 0xFFD3304D;
            else {
                double[] c = toOklch(accent);
                now = fromOklch(Math.max(NOW_BAND[m][0], Math.min(NOW_BAND[m][1], c[0])), c[1], c[2]);
            }
        }

        /** An sRGB colour as OKLCH lightness, chroma and hue in degrees. */
        static double[] toOklch(int rgb) {
            double[] v = new double[3];
            for (int i = 0; i < 3; i++) {
                double x = ((rgb >> (16 - 8 * i)) & 0xFF) / 255.0;
                v[i] = x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
            }
            double l = Math.cbrt(0.4122214708 * v[0] + 0.5363325363 * v[1] + 0.0514459929 * v[2]);
            double m = Math.cbrt(0.2119034982 * v[0] + 0.6806995451 * v[1] + 0.1073969566 * v[2]);
            double q = Math.cbrt(0.0883024619 * v[0] + 0.2817188376 * v[1] + 0.6299787005 * v[2]);
            double a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q, b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q;
            return new double[]{0.2104542553 * l + 0.793617785 * m - 0.0040720468 * q, Math.hypot(a, b),
                    (Math.toDegrees(Math.atan2(b, a)) + 360) % 360};
        }

        /** OKLCH to an opaque sRGB colour, easing the chroma down until the colour can be shown. */
        static int fromOklch(double L, double chroma, double hue) {
            double h = Math.toRadians(hue), c = chroma;
            double[] v = linear(L, c, h);
            for (int i = 0; i < 24 && !(inRange(v[0]) && inRange(v[1]) && inRange(v[2])); i++) { c *= 0.92; v = linear(L, c, h); }
            int out = 0xFF;
            for (double x : v) {
                x = Math.max(0, Math.min(1, x));
                x = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
                out = (out << 8) | (int) Math.round(x * 255);
            }
            return out;
        }

        private static boolean inRange(double x) { return x >= -0.001 && x <= 1.001; }

        private static double[] linear(double L, double c, double h) {
            double a = c * Math.cos(h), b = c * Math.sin(h);
            double l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3),
                    q = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
            return new double[]{4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q,
                    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * q};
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

    static Bitmap draw(int size, int face, Palette p, int hour, int minute, int second) {
        Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        float c = size / 2f, d = radius(size), gp = d * 0.052f;
        float hair = Math.max(1f, size / 320f);           // the app's one-pixel line, at this picture's scale
        float mf = second / 60f, hf = (minute + mf) / 60f;

        float rh = (float) ((d - gp) / (1 + HOUR_CELL * K24 / 2)), sh = (float) (HOUR_CELL * K24 * rh);
        ring(canvas, p, c, rh, 24, sh, hour, hf, hair, false);

        if (face == HOURGLASS) {
            float r1 = rh - sh / 2 - gp, r2 = d * GLASS_ROOM;
            float rm = (r1 + r2) / 2, sm = (float) Math.min(K60 * rm, r1 - r2 - 2 * gp);
            ring(canvas, p, c, rm, 60, sm, minute, mf, hair, true);
            return bitmap;
        }
        float g = d * 0.062f;
        float rm = (float) ((rh - sh / 2 - g) / (1 + K60 / 2)), sm = (float) (K60 * rm);
        ring(canvas, p, c, rm, 60, sm, minute, mf, hair, true);
        if (face == ANALOG) dial(canvas, p, c, rm - sm / 2 - g, hour, minute, hair);
        return bitmap;
    }

    private static void ring(Canvas canvas, Palette p, float c, float r, int n, float s, int cur, float f, float hair, boolean skipCurrent) {
        for (int i = 0; i < n; i++) {
            if (skipCurrent && i == cur) continue;
            double a = -Math.PI / 2 + i / (double) n * TAU;
            box(canvas, p, c + r * (float) Math.cos(a), c + r * (float) Math.sin(a), s, (float) Math.toDegrees(a) + 90,
                    Integer.signum(i - cur), f, hair);
        }
    }

    /** One box, s across, turned to face along its ring. kind: -1 passed, 0 current, 1 still ahead. */
    private static void box(Canvas canvas, Palette p, float x, float y, float s, float degrees, int kind, float f, float hair) {
        float h = s / 2, corner = s * 0.1875f, line = Math.max(hair, s * 0.09375f);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        RectF r = new RectF(-h, -h, h, h);
        canvas.save();
        canvas.translate(x, y);
        canvas.rotate(degrees);
        paint.setColor(kind == 0 ? p.now : p.ink);
        if (kind > 0) {
            // a full box is one shape, the size of the box and its outline together
            paint.setStyle(Paint.Style.FILL);
            RectF full = new RectF(-h - line / 2, -h - line / 2, h + line / 2, h + line / 2);
            canvas.drawRoundRect(full, corner + line / 2, corner + line / 2, paint);
        } else {
            if (kind == 0 && f < 1) {
                // draining: what is left of the current box is the side time has not reached yet
                Path clip = new Path();
                clip.addRoundRect(r, corner, corner, Path.Direction.CW);
                canvas.save();
                canvas.clipPath(clip);
                paint.setStyle(Paint.Style.FILL);
                canvas.drawRect(-h + f * s, -h, h, h, paint);
                canvas.restore();
            }
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(line);
            paint.setStrokeJoin(Paint.Join.ROUND);
            if (kind < 0) paint.setAlpha(107);          // 0.42, as an emptied box is drawn in the app
            canvas.drawRoundRect(r, corner, corner, paint);
        }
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
