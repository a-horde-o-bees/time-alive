package io.github.ahordeobees.timealive.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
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
 * The time circle on the home screen: today's hours and minutes as rings, with an hourglass, an
 * analog dial or the digital time in the middle.
 *
 * A widget is a still picture, so this redraws itself once a minute. Android only allows that on
 * the minute if the user has granted "Alarms and reminders" (asked for when the widget is placed);
 * without it the redraw can be up to ten minutes late. The parts in the middle that should not
 * wait for a redraw are views the home screen keeps moving itself: the current minute's box (twelve
 * pictures, one every five seconds), the digital time (a TextClock) and the hourglass (sixty pictures,
 * one a second). See widget_time_circle.xml.
 */
public class TimeCircleWidget extends AppWidgetProvider {
    static final String ACTION_TICK = "io.github.ahordeobees.timealive.widget.TICK";
    static final String PREFS = "time_circle";
    private static final int MINUTE_STEPS = 12;          // as MINUTE_STEPS in make-sand.cjs
    private static final String EXACT_ALARM_CHANGED = "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED";

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent.getAction();
        if (ACTION_TICK.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action) || EXACT_ALARM_CHANGED.equals(action)) {
            updateAll(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        updateAll(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        update(context, manager, id);
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        android.content.SharedPreferences.Editor e = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        for (int id : ids) e.remove("face_" + id);
        e.apply();
    }

    @Override
    public void onDisabled(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.cancel(tick(context));
    }

    static void updateAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, TimeCircleWidget.class));
        if (ids.length == 0) return;
        for (int id : ids) update(context, manager, id);
        schedule(context);
    }

    static void update(Context context, AppWidgetManager manager, int id) {
        int face = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("face_" + id, ClockRenderer.DIGITAL);
        Configuration config = context.getResources().getConfiguration();
        boolean dark = (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        Calendar now = Calendar.getInstance();
        int second = now.get(Calendar.SECOND);

        int size = pictureSize(context, manager.getAppWidgetOptions(id), config);
        Bitmap rings = ClockRenderer.draw(size, face, dark, now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE), second);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_time_circle);
        views.setImageViewBitmap(R.id.widget_rings, rings);
        views.setViewVisibility(R.id.widget_sand, face == ClockRenderer.HOURGLASS ? View.VISIBLE : View.GONE);
        // The sand's sixty pictures step on by themselves once a second; each redraw puts them back in step.
        if (face == ClockRenderer.HOURGLASS) views.setDisplayedChild(R.id.widget_sand, second);
        // The current minute's box drains through twelve pictures, one every five seconds. They are drawn
        // at the top of the ring and turned to this minute; each redraw puts them back in step.
        boolean glass = face == ClockRenderer.HOURGLASS;
        String ring = glass ? "glass" : "clock";
        views.setViewVisibility(R.id.widget_minute_glass, glass ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.widget_minute_clock, glass ? View.GONE : View.VISIBLE);
        int turn = Math.round(now.get(Calendar.MINUTE) * 10000f / 60);
        for (int k = 0; k < MINUTE_STEPS; k++) {
            int picture = context.getResources().getIdentifier(String.format(Locale.US, "widget_minute_%s_%02d", ring, k), "id", context.getPackageName());
            if (picture != 0) views.setInt(picture, "setImageLevel", turn);
        }
        views.setDisplayedChild(glass ? R.id.widget_minute_glass : R.id.widget_minute_clock, second * MINUTE_STEPS / 60);
        boolean digital = face == ClockRenderer.DIGITAL, twelve = !DateFormat.is24HourFormat(context);
        views.setViewVisibility(R.id.widget_digits, digital ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.widget_ampm, digital && twelve ? View.VISIBLE : View.GONE);
        if (digital) placeDigits(context, views, ClockRenderer.freeRadius(size));
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch != null) {
            views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, launch,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        manager.updateAppWidget(id, views);
    }

    /**
     * Sizes and places the digital time by the rule the app uses (digitBox in public/index.html): the
     * digits keep one ring gap clear of the minutes ring, which the free radius already allows for, and
     * are as large as lets the widest time there can be sit inside that circle, dead centre. The size
     * therefore never changes as the time does. AM or PM is tucked beneath.
     */
    private static void placeDigits(Context context, RemoteViews views, float free) {
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        if (Build.VERSION.SDK_INT >= 26) paint.setTypeface(context.getResources().getFont(R.font.widget_digits));
        paint.setTextSize(100);
        float widest = 0;
        for (char d = '0'; d <= '9'; d++) widest = Math.max(widest, paint.measureText(String.valueOf(d)));
        Rect zero = new Rect();
        paint.getTextBounds("0", 0, 1, zero);
        float boxW = (4 * widest + paint.measureText(":")) / 100, boxH = zero.height() / 100f;
        float big = free / (float) Math.hypot(boxW / 2, boxH / 2);
        float small = Math.max(7 * context.getResources().getDisplayMetrics().density, big * 0.34f);
        views.setTextViewTextSize(R.id.widget_digits, TypedValue.COMPLEX_UNIT_PX, big);
        views.setTextViewTextSize(R.id.widget_ampm, TypedValue.COMPLEX_UNIT_PX, small);
        // A line of text is centred on its whole line, and a digit sits a little off the middle of that
        // line. `drop` is how far below, per unit of text size. Padding one side of a centred view by
        // twice a distance moves its text that distance the other way.
        Paint.FontMetrics m = paint.getFontMetrics();
        float drop = (-m.ascent - m.descent - zero.height()) / 2 / 100;
        int lift = Math.round(2 * drop * big);
        views.setViewPadding(R.id.widget_digits, 0, Math.max(0, -lift), 0, Math.max(0, lift));
        float below = boxH * big / 2 + 0.2f * big + boxH * small / 2;      // from the centre to the middle of AM or PM
        views.setViewPadding(R.id.widget_ampm, 0, Math.max(0, Math.round(2 * (below - drop * small))), 0, 0);
    }

    /** The picture is drawn at the size the widget is shown at, so nothing in it is scaled afterwards. */
    private static int pictureSize(Context context, Bundle options, Configuration config) {
        boolean upright = config.orientation != Configuration.ORIENTATION_LANDSCAPE;
        int w = options.getInt(upright ? AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH);
        int h = options.getInt(upright ? AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT);
        int dp = Math.min(w, h);
        if (dp <= 0) dp = 150;
        float density = context.getResources().getDisplayMetrics().density;
        int padding = context.getResources().getDimensionPixelSize(R.dimen.widget_padding);
        return Math.max(120, Math.min(640, Math.round(dp * density) - 2 * padding));
    }

    /** Asks to be woken at the top of the next minute. Not a wake-up alarm: it waits while the phone sleeps. */
    static void schedule(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        long next = (System.currentTimeMillis() / 60000 + 1) * 60000;
        if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) alarms.setExact(AlarmManager.RTC, next, tick(context));
        else alarms.setWindow(AlarmManager.RTC, next, 60000, tick(context));   // Android stretches this to ten minutes
    }

    private static PendingIntent tick(Context context) {
        Intent intent = new Intent(context, TimeCircleWidget.class).setAction(ACTION_TICK);
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
