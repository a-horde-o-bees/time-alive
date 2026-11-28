package io.github.ahordeobees.timealive.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * Is called every ten seconds on the wall clock to keep the widgets in step, and redraws them at once
 * when the clock, the time zone or the permission to keep exact time changes.
 *
 * Most calls are a step, which only says which picture the current minute's box should be on. When a
 * whole minute has just begun the rings have changed, so the widgets are redrawn as well; and so they
 * are when a call comes late (the phone was asleep, or Android put the call off), since everything is
 * then out of date.
 */
public class WidgetClock extends BroadcastReceiver {
    static final String ACTION_TICK = "io.github.ahordeobees.timealive.widget.TICK";
    static final String EXTRA_AT = "at";                     // the wall-clock time the call was asked for
    static final long STEP = 10_000, MINUTE = 60_000, LATE = 1500;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!TimeCircleWidget.anyPlaced(context)) { cancel(context); return; }
        if (ACTION_TICK.equals(intent.getAction())) {
            long now = System.currentTimeMillis(), at = intent.getLongExtra(EXTRA_AT, 0);
            if (minuteBegun(now, at)) TimeCircleWidget.updateAll(context, false);   // sends only what a minute changes
            else TimeCircleWidget.stepAll(context);
        } else {
            TimeCircleWidget.updateAll(context, true);       // anything else sends the widgets afresh
        }
        schedule(context);
    }

    /**
     * Whether a call made at `now`, asked for at `at`, needs the minute's redraw rather than a step: a
     * whole minute has just begun, or the call is more than LATE away from the time it was asked for
     * (or that time is not known).
     */
    static boolean minuteBegun(long now, long at) {
        return now % MINUTE < LATE || at <= 0 || Math.abs(now - at) > LATE;
    }

    /** The next multiple of ten seconds on the wall clock after `now`. */
    static long nextStep(long now) {
        return (now / STEP + 1) * STEP;
    }

    /**
     * Asks to be called at the next multiple of ten seconds. Not a wake-up alarm: it waits while the
     * phone sleeps, when there is nothing to see. Without "Alarms and reminders" Android stretches the
     * call to as much as ten minutes; each call then arrives late and the widget is redrawn for
     * whenever it comes.
     */
    static void schedule(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        long next = nextStep(System.currentTimeMillis());
        if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) alarms.setExact(AlarmManager.RTC, next, tick(context, next));
        else alarms.setWindow(AlarmManager.RTC, next, STEP, tick(context, next));
    }

    static void cancel(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.cancel(tick(context, 0));
    }

    private static PendingIntent tick(Context context, long at) {
        Intent intent = new Intent(context, WidgetClock.class).setAction(ACTION_TICK).putExtra(EXTRA_AT, at);
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
