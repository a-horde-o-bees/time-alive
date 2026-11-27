package io.github.ahordeobees.timealive.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.content.res.Resources;
import android.graphics.Paint;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.text.format.DateFormat;
import android.util.ArrayMap;
import android.util.SizeF;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Locale;
import java.util.Map;

import io.github.ahordeobees.timealive.R;

/**
 * The time circle on the home screen: today's hours and minutes as rings, with something in the
 * middle. There are three widgets, one for each thing that can sit there (HourglassWidget,
 * AnalogClockWidget, DigitalClockWidget); they differ only in which display they draw, and all the work
 * is here.
 *
 * A widget is a still picture, so the rings are redrawn once a minute (WidgetClock asks for that).
 * Android only allows it on the minute if the user has granted "Alarms and reminders"; without it the
 * redraw can be up to ten minutes late. The parts that should not wait for a redraw are views the home
 * screen keeps moving itself: the current minute's box (twelve pictures, one every five seconds), the
 * digital time (a TextClock) and the hourglass (sixty pictures, one a second). See
 * widget_time_circle.xml and make-sand.cjs.
 *
 * Every half hour, and whenever a widget is placed, resized or recoloured, the whole widget is sent
 * afresh: sizes, colours and all. The once-a-minute redraw sends only what a minute changes.
 *
 * One widget is on trial without any of that: the Hourglass widget in its crossing-off look is drawn
 * as text (fontDrawn, fontViews). Its rings, glass and sand are clock views in a font whose ligatures
 * turn a clock's digits into pictures, so the home screen keeps the whole of it moving and the app is
 * never woken for it. It is sent when it is placed, resized or its settings are saved, and with the
 * half-hourly refresh, which carries its colours and size but nothing about the time. If that holds
 * up on phones, the other widgets and looks follow and the minute's alarm goes. See
 * widget_time_circle_font.xml and make-rings-font.py.
 */
public abstract class TimeCircleWidget extends AppWidgetProvider {
    static final String PREFS = "time_circle";
    static final int MINUTE_STEPS = 12;          // as MINUTE_STEPS in make-sand.cjs
    private static final Class<?>[] KINDS = {HourglassWidget.class, AnalogClockWidget.class, DigitalClockWidget.class};

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id, true);
        WidgetClock.schedule(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        update(context, manager, id, true);
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        SharedPreferences.Editor e = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        for (int id : ids) e.remove("colour_" + id).remove("shape_" + id).remove("base_" + id).remove("now_" + id);
        e.apply();
    }

    @Override
    public void onDisabled(Context context) {
        if (!anyRedrawn(context)) WidgetClock.cancel(context);
    }

    /** Whether any placed widget still needs the clock's redraws: any that is not drawn as text. */
    static boolean anyRedrawn(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (Class<?> kind : KINDS) {
            for (int id : manager.getAppWidgetIds(new ComponentName(context, kind))) {
                if (!fontDrawn(faceOf(manager, id), styleOf(context, id))) return true;
            }
        }
        return false;
    }

    /**
     * The clock's redraw of every placed widget that needs one. full: send everything, not only what a
     * minute changes. Widgets drawn as text are passed over: the home screen moves those by itself.
     */
    static void updateRedrawn(Context context, boolean full) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (Class<?> kind : KINDS) {
            for (int id : manager.getAppWidgetIds(new ComponentName(context, kind))) {
                if (!fontDrawn(faceOf(manager, id), styleOf(context, id))) update(context, manager, id, full);
            }
        }
    }

    /**
     * Whether a widget is drawn as text and so keeps time without being redrawn. For now only the
     * Hourglass widget in its crossing-off look, which is the font that exists (make-rings-font.py).
     */
    static boolean fontDrawn(int face, int style) {
        return face == ClockRenderer.HOURGLASS && style == ClockRenderer.CROSS;
    }

    /** Which display a placed widget shows, from which of the three widgets it is. */
    static int faceOf(AppWidgetManager manager, int id) {
        AppWidgetProviderInfo info = manager.getAppWidgetInfo(id);
        String name = info == null || info.provider == null ? "" : info.provider.getClassName();
        if (name.equals(HourglassWidget.class.getName())) return ClockRenderer.HOURGLASS;
        if (name.equals(AnalogClockWidget.class.getName())) return ClockRenderer.ANALOG;
        return ClockRenderer.DIGITAL;
    }

    /** A widget's now colour, as a place in ClockRenderer.Palette's table. */
    static int colourOf(Context context, int id) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (prefs.contains("colour_" + id)) return prefs.getInt("colour_" + id, ClockRenderer.Palette.DEFAULT);
        int old = prefs.getInt("now_" + id, -1);          // picked freely, before there were eight to choose from
        return old < 0 ? ClockRenderer.Palette.DEFAULT : ClockRenderer.Palette.nearest(old);
    }

    /** A widget's box style, one of ClockRenderer.CROSS, DRAINING and FILLING. Crossing off is the default, as in the app. */
    static int styleOf(Context context, int id) {
        int style = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("shape_" + id, ClockRenderer.CROSS);
        return style >= 0 && style < ClockRenderer.STYLES.length ? style : ClockRenderer.CROSS;
    }

    // one layout for each box style, the same but for the pictures it shows (make-sand.cjs)
    private static final int[] LAYOUTS = {R.layout.widget_time_circle_cross, R.layout.widget_time_circle_draining, R.layout.widget_time_circle_filling};

    static ClockRenderer.Palette paletteOf(Context context, int id) {
        Configuration config = context.getResources().getConfiguration();
        boolean dark = (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        return new ClockRenderer.Palette(dark, colourOf(context, id));
    }

    static void update(Context context, AppWidgetManager manager, int id, boolean full) {
        Resources res = context.getResources();
        int face = faceOf(manager, id), style = styleOf(context, id);
        if (fontDrawn(face, style)) {
            if (full) updateFont(context, manager, id);      // a minute changes nothing that has to be sent
            return;
        }
        boolean glass = face == ClockRenderer.HOURGLASS;
        ClockRenderer.Palette p = paletteOf(context, id);
        Calendar now = Calendar.getInstance();
        int second = now.get(Calendar.SECOND);
        int size = pictureSize(context, manager.getAppWidgetOptions(id));

        RemoteViews views = new RemoteViews(context.getPackageName(), LAYOUTS[style]);
        views.setImageViewBitmap(R.id.widget_rings,
                ClockRenderer.draw(size, face, p, style, now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE), second));

        // The current minute's box passes through twelve pictures, one every five seconds. They are drawn
        // at the top of the ring and turned to this minute; each redraw puts them back in step.
        String ring = glass ? "glass" : "clock";
        int turn = Math.round(now.get(Calendar.MINUTE) * 10000f / 60);
        for (int k = 0; k < MINUTE_STEPS; k++) {
            int picture = idOf(context, "widget_minute_%s_%02d", ring, k);
            if (picture == 0) continue;
            views.setInt(picture, "setImageLevel", turn);
            if (full) views.setInt(picture, "setColorFilter", p.now);
        }
        views.setDisplayedChild(glass ? R.id.widget_minute_glass : R.id.widget_minute_clock, second * MINUTE_STEPS / 60);
        // The sand's sixty pictures step on by themselves once a second; each redraw puts them back in step.
        if (glass) {
            views.setDisplayedChild(R.id.widget_sand_ink, second);
            views.setDisplayedChild(R.id.widget_sand_now, second);
        }
        if (!full) {
            manager.partiallyUpdateAppWidget(id, views);
            return;
        }

        views.setInt(R.id.widget_bg, "setColorFilter", p.bg);
        views.setViewVisibility(R.id.widget_minute_glass, glass ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.widget_minute_clock, glass ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.widget_sand_ink, glass ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.widget_sand_now, glass ? View.VISIBLE : View.GONE);
        if (glass) {
            // the pictures are drawn in one colour each and tinted here, so a widget can have its own colours
            for (int k = 0; k < 60; k++) {
                views.setInt(idOf(context, "widget_sand_%s_%02d", "ink", k), "setColorFilter", p.ink);
                views.setInt(idOf(context, "widget_sand_%s_%02d", "now", k), "setColorFilter", p.now);
            }
        }
        boolean digital = face == ClockRenderer.DIGITAL, twelve = !DateFormat.is24HourFormat(context);
        views.setViewVisibility(R.id.widget_digits, digital ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.widget_ampm, digital && twelve ? View.VISIBLE : View.GONE);
        if (digital) {
            views.setTextColor(R.id.widget_digits, p.ink);
            views.setTextColor(R.id.widget_ampm, p.muted);
            placeDigits(context, views, ClockRenderer.freeRadius(size));
        }
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch != null) {
            views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, launch,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        manager.updateAppWidget(id, views);
    }

    // The layers of the widget drawn as text, by the colour each is shown in
    private static final int[] FONT_INK = {R.id.widget_font_hours_passed, R.id.widget_font_minutes_passed, R.id.widget_font_sand_fallen};
    private static final int[] FONT_FAINT = {R.id.widget_font_hours_ahead, R.id.widget_font_minutes_ahead, R.id.widget_font_sand_ahead};
    private static final int[] FONT_NOW = {R.id.widget_font_hour_now, R.id.widget_font_minute_now, R.id.widget_font_sand_now};

    /**
     * Sends the widget drawn as text. Nothing here says what time it is: only the colours and the size.
     * From Android 12 the home screen is told its real sizes, upright and on its side, and is given the
     * widget at each, so turning the phone needs nothing from the app. Before that there is one size,
     * worked out from the rough figures the home screen reports.
     */
    private static void updateFont(Context context, AppWidgetManager manager, int id) {
        Bundle options = manager.getAppWidgetOptions(id);
        int colour = colourOf(context, id);
        ArrayList<SizeF> sizes = Build.VERSION.SDK_INT >= 31 ? options.<SizeF>getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES) : null;
        if (sizes == null || sizes.isEmpty()) {
            manager.updateAppWidget(id, fontViews(context, colour, pictureSize(context, options, Integer.MAX_VALUE)));
            return;
        }
        Map<SizeF, RemoteViews> bySize = new ArrayMap<>();
        for (SizeF size : sizes) bySize.put(size, fontViews(context, colour, pictureSize(context, Math.min(size.getWidth(), size.getHeight()), Integer.MAX_VALUE)));
        manager.updateAppWidget(id, new RemoteViews(bySize));
    }

    /**
     * The widget drawn as text, for a picture `size` pixels across. One line of the rings font is as
     * tall and as wide as its text size, so the text size is the picture's size. A faint box is the ink
     * at 0.42, as an empty box is drawn everywhere else.
     */
    static RemoteViews fontViews(Context context, int colour, int size) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_time_circle_font);
        ClockRenderer.Palette day = new ClockRenderer.Palette(false, colour), night = new ClockRenderer.Palette(true, colour);
        boolean dark = (context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        ClockRenderer.Palette p = dark ? night : day;
        int[][] layers = {FONT_INK, FONT_FAINT, FONT_NOW};
        int[] dayColours = {day.ink, faint(day.ink), day.now}, nightColours = {night.ink, faint(night.ink), night.now}, colours = dark ? nightColours : dayColours;
        for (int l = 0; l < layers.length; l++) {
            for (int view : layers[l]) {
                views.setTextViewTextSize(view, TypedValue.COMPLEX_UNIT_PX, size);
                // From Android 12 a widget can carry its light and its dark colours, and the home screen
                // changes between them itself. Before that it is recoloured the next time it is sent.
                if (Build.VERSION.SDK_INT >= 31) views.setColorInt(view, "setTextColor", dayColours[l], nightColours[l]);
                else views.setTextColor(view, colours[l]);
            }
        }
        if (Build.VERSION.SDK_INT >= 31) views.setColorInt(R.id.widget_bg, "setColorFilter", day.bg, night.bg);
        else views.setInt(R.id.widget_bg, "setColorFilter", p.bg);
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch != null) {
            views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, launch,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        return views;
    }

    private static int faint(int ink) { return (ink & 0x00FFFFFF) | (107 << 24); }

    private static int idOf(Context context, String pattern, String part, int k) {
        return context.getResources().getIdentifier(String.format(Locale.US, pattern, part, k), "id", context.getPackageName());
    }

    /** The widest a time can be and the height of a digit, for a text size of 1, in the widget's typeface. */
    static float[] digitBox(Context context, Paint paint) {
        if (Build.VERSION.SDK_INT >= 26) paint.setTypeface(context.getResources().getFont(R.font.widget_digits));
        paint.setTextSize(100);
        float widest = 0;
        for (char d = '0'; d <= '9'; d++) widest = Math.max(widest, paint.measureText(String.valueOf(d)));
        Rect zero = new Rect();
        paint.getTextBounds("0", 0, 1, zero);
        return new float[]{(4 * widest + paint.measureText(":")) / 100, zero.height() / 100f};
    }

    /**
     * Sizes and places the digital time by the rule the app uses (digitBox in public/index.html): the
     * digits keep one ring gap clear of the minutes ring, which the free radius already allows for, and
     * are as large as lets the widest time there can be sit inside that circle, dead centre. The size
     * therefore never changes as the time does. AM or PM is tucked beneath.
     */
    private static void placeDigits(Context context, RemoteViews views, float free) {
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        float[] box = digitBox(context, paint);
        float big = free / (float) Math.hypot(box[0] / 2, box[1] / 2);
        float small = Math.max(7 * context.getResources().getDisplayMetrics().density, big * 0.34f);
        views.setTextViewTextSize(R.id.widget_digits, TypedValue.COMPLEX_UNIT_PX, big);
        views.setTextViewTextSize(R.id.widget_ampm, TypedValue.COMPLEX_UNIT_PX, small);
        // A line of text is centred on its whole line, and a digit sits a little off the middle of that
        // line. `drop` is how far below, per unit of text size. Padding one side of a centred view by
        // twice a distance moves its text that distance the other way.
        Paint.FontMetrics m = paint.getFontMetrics();
        float drop = (-m.ascent - m.descent) / 2 / 100 - box[1] / 2;
        int lift = Math.round(2 * drop * big);
        views.setViewPadding(R.id.widget_digits, 0, Math.max(0, -lift), 0, Math.max(0, lift));
        float below = box[1] * big / 2 + 0.2f * big + box[1] * small / 2;      // from the centre to the middle of AM or PM
        views.setViewPadding(R.id.widget_ampm, 0, Math.max(0, Math.round(2 * (below - drop * small))), 0, 0);
    }

    /** The picture is drawn at the size the widget is shown at, so nothing in it is scaled afterwards. */
    private static int pictureSize(Context context, Bundle options) {
        return pictureSize(context, options, 640);           // a bitmap this large is as much as a widget should be sent
    }

    private static int pictureSize(Context context, Bundle options, int most) {
        boolean upright = context.getResources().getConfiguration().orientation != Configuration.ORIENTATION_LANDSCAPE;
        int w = options.getInt(upright ? AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH);
        int h = options.getInt(upright ? AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT);
        return pictureSize(context, Math.min(w, h), most);
    }

    /** The picture's size in pixels for a widget whose shorter side is `dp` (150 if the home screen does not say). */
    private static int pictureSize(Context context, float dp, int most) {
        Resources res = context.getResources();
        if (dp <= 0) dp = 150;
        int padding = res.getDimensionPixelSize(R.dimen.widget_padding);
        return Math.max(120, Math.min(most, Math.round(dp * res.getDisplayMetrics().density) - 2 * padding));
    }
}
