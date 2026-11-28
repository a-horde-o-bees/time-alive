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
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import java.util.Calendar;
import java.util.Locale;

import io.github.ahordeobees.timealive.R;

/**
 * The time circle on the home screen: today's hours and minutes as rings, with a clock in the middle.
 * There are two widgets, one for each kind of clock (AnalogClockWidget, DigitalClockWidget); they
 * differ only in which they draw, and all the work is here.
 *
 * A widget is a still picture that the app sends. The rings are redrawn once a minute. What changes
 * between redraws:
 *   - the digital time is a TextClock, a view of Android's that reads the clock, so it is always right;
 *   - the current minute's box passes through six pictures, one every ten seconds. WidgetClock is
 *     called every ten seconds on the wall clock, and each call says which picture to show (step).
 *     The home screen could step through them by itself, but it does so by counting, not by the
 *     clock: it stops while it is covered or the screen is off, and begins at a moment of its own, so
 *     whatever it steps drifts. Up to 1.6.2 the box was twelve pictures stepped that way.
 * Android only calls on time if the user has granted "Alarms and reminders"; without it a call can be
 * up to ten minutes late, and the box and the rings are both redrawn for whenever it comes. See the
 * widget_time_circle layouts and make-pictures.cjs.
 *
 * There was a third widget, with the app's hourglass in the middle: sixty pictures of sand, one a
 * second, stepped by the home screen. It was taken out in 1.6.3; on a phone the sand fell visibly out
 * of step with the seconds.
 *
 * Every half hour, and whenever a widget is placed, resized or recoloured, the whole widget is sent
 * afresh: sizes, colours and all. The once-a-minute redraw sends only what a minute changes, and a
 * step only the box's picture.
 */
public abstract class TimeCircleWidget extends AppWidgetProvider {
    static final String PREFS = "time_circle";
    static final int MINUTE_STEPS = 6;           // as MINUTE_STEPS in make-pictures.cjs
    private static final Class<?>[] KINDS = {AnalogClockWidget.class, DigitalClockWidget.class};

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
        if (!anyPlaced(context)) WidgetClock.cancel(context);
    }

    static boolean anyPlaced(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (Class<?> kind : KINDS) if (manager.getAppWidgetIds(new ComponentName(context, kind)).length > 0) return true;
        return false;
    }

    /** Redraws every placed widget of every kind. full: send everything, not only what a minute changes. */
    static void updateAll(Context context, boolean full) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (Class<?> kind : KINDS) {
            for (int id : manager.getAppWidgetIds(new ComponentName(context, kind))) update(context, manager, id, full);
        }
    }

    /** Puts the current minute's box of every placed widget on the picture the clock calls for. */
    static void stepAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int step = stepOf(Calendar.getInstance());
        for (Class<?> kind : KINDS) {
            for (int id : manager.getAppWidgetIds(new ComponentName(context, kind))) manager.partiallyUpdateAppWidget(id, step(context, styleOf(context, id), step));
        }
    }

    /**
     * A step: only which of its pictures the current minute's box is on. It is sent for the layout the
     * widget already has (its box style), since a partial update must match the layout it is applied to.
     */
    static RemoteViews step(Context context, int style, int step) {
        RemoteViews views = new RemoteViews(context.getPackageName(), LAYOUTS[style]);
        views.setDisplayedChild(R.id.widget_minute_clock, step);
        return views;
    }

    /**
     * Which of the minute box's pictures belongs to this moment. A quarter of a second is added so that
     * a call that comes a moment before its ten seconds are up (the clock was nudged) still moves on.
     */
    static int stepOf(Calendar now) {
        int ms = now.get(Calendar.SECOND) * 1000 + now.get(Calendar.MILLISECOND) + 250;
        return Math.min(MINUTE_STEPS - 1, ms * MINUTE_STEPS / 60000);
    }

    /** Which clock a placed widget shows, from which of the two widgets it is. */
    static int faceOf(AppWidgetManager manager, int id) {
        AppWidgetProviderInfo info = manager.getAppWidgetInfo(id);
        String name = info == null || info.provider == null ? "" : info.provider.getClassName();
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

    // one layout for each box style, the same but for the pictures it shows (make-pictures.cjs)
    private static final int[] LAYOUTS = {R.layout.widget_time_circle_cross, R.layout.widget_time_circle_draining, R.layout.widget_time_circle_filling};

    static ClockRenderer.Palette paletteOf(Context context, int id) {
        Configuration config = context.getResources().getConfiguration();
        boolean dark = (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        return new ClockRenderer.Palette(dark, colourOf(context, id));
    }

    static void update(Context context, AppWidgetManager manager, int id, boolean full) {
        Resources res = context.getResources();
        int face = faceOf(manager, id);
        ClockRenderer.Palette p = paletteOf(context, id);
        Calendar now = Calendar.getInstance();
        int second = now.get(Calendar.SECOND);
        int size = pictureSize(context, manager.getAppWidgetOptions(id));

        int style = styleOf(context, id);
        RemoteViews views = new RemoteViews(context.getPackageName(), LAYOUTS[style]);
        views.setImageViewBitmap(R.id.widget_rings,
                ClockRenderer.draw(size, face, p, style, now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE), second));

        // The current minute's box passes through six pictures, one every ten seconds. They are drawn at
        // the top of the ring and turned to this minute; this shows the one the clock calls for, and the
        // steps in between (WidgetClock) move it on.
        int turn = Math.round(now.get(Calendar.MINUTE) * 10000f / 60);
        for (int k = 0; k < MINUTE_STEPS; k++) {
            int picture = idOf(context, "widget_minute_clock_%02d", k);
            if (picture == 0) continue;
            views.setInt(picture, "setImageLevel", turn);
            if (full) views.setInt(picture, "setColorFilter", p.now);
        }
        views.setDisplayedChild(R.id.widget_minute_clock, stepOf(now));
        if (!full) {
            manager.partiallyUpdateAppWidget(id, views);
            return;
        }

        views.setInt(R.id.widget_bg, "setColorFilter", p.bg);
        views.setViewVisibility(R.id.widget_minute_clock, View.VISIBLE);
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

    private static int idOf(Context context, String pattern, int k) {
        return context.getResources().getIdentifier(String.format(Locale.US, pattern, k), "id", context.getPackageName());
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
        Resources res = context.getResources();
        boolean upright = res.getConfiguration().orientation != Configuration.ORIENTATION_LANDSCAPE;
        int w = options.getInt(upright ? AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH);
        int h = options.getInt(upright ? AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT);
        int dp = Math.min(w, h);
        if (dp <= 0) dp = 150;
        int padding = res.getDimensionPixelSize(R.dimen.widget_padding);
        return Math.max(120, Math.min(640, Math.round(dp * res.getDisplayMetrics().density) - 2 * padding));
    }
}
