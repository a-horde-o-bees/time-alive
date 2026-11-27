package io.github.ahordeobees.timealive.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * Wakes once a minute to redraw the widgets, and redraws them at once when the clock, the time zone
 * or the permission to keep exact time changes. Only for widgets that are pictures: one drawn as text
 * (TimeCircleWidget.fontDrawn) keeps time by itself, and if those are the only widgets placed nothing
 * is scheduled at all.
 */
public class WidgetClock extends BroadcastReceiver {
    static final String ACTION_TICK = "io.github.ahordeobees.timealive.widget.TICK";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!TimeCircleWidget.anyRedrawn(context)) { cancel(context); return; }
        // the minute's own redraw sends only what a minute changes; anything else sends the widgets afresh
        TimeCircleWidget.updateRedrawn(context, !ACTION_TICK.equals(intent.getAction()));
        schedule(context);
    }

    /** Asks to be woken at the top of the next minute. Not a wake-up alarm: it waits while the phone sleeps. */
    static void schedule(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        if (!TimeCircleWidget.anyRedrawn(context)) { alarms.cancel(tick(context)); return; }
        long next = (System.currentTimeMillis() / 60000 + 1) * 60000;
        if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) alarms.setExact(AlarmManager.RTC, next, tick(context));
        else alarms.setWindow(AlarmManager.RTC, next, 60000, tick(context));   // Android stretches this to ten minutes
    }

    static void cancel(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.cancel(tick(context));
    }

    private static PendingIntent tick(Context context) {
        Intent intent = new Intent(context, WidgetClock.class).setAction(ACTION_TICK);
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
