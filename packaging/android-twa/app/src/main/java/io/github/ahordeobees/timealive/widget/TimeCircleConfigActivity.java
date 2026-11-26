package io.github.ahordeobees.timealive.widget;

import android.app.Activity;
import android.app.AlarmManager;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;

import io.github.ahordeobees.timealive.R;

/** Shown when a time circle is placed, and again from its edit button: which display, and the minute-update permission. */
public class TimeCircleConfigActivity extends Activity {
    private int id = AppWidgetManager.INVALID_APPWIDGET_ID;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setResult(RESULT_CANCELED);        // backing out leaves no widget behind
        Bundle extras = getIntent().getExtras();
        if (extras != null) id = extras.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return; }
        setContentView(R.layout.widget_time_circle_config);
        choose(R.id.config_hourglass, ClockRenderer.HOURGLASS);
        choose(R.id.config_analog, ClockRenderer.ANALOG);
        choose(R.id.config_digital, ClockRenderer.DIGITAL);
        findViewById(R.id.config_allow).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                if (Build.VERSION.SDK_INT >= 31) {
                    startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                }
            }
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Only offered where Android asks for it and it has not been granted yet
        AlarmManager alarms = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
        boolean ask = Build.VERSION.SDK_INT >= 31 && alarms != null && !alarms.canScheduleExactAlarms();
        View row = findViewById(R.id.config_exact);
        if (row != null) row.setVisibility(ask ? View.VISIBLE : View.GONE);
    }

    private void choose(int button, final int face) {
        findViewById(button).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                getSharedPreferences(TimeCircleWidget.PREFS, MODE_PRIVATE).edit().putInt("face_" + id, face).apply();
                TimeCircleWidget.update(TimeCircleConfigActivity.this, AppWidgetManager.getInstance(TimeCircleConfigActivity.this), id);
                TimeCircleWidget.schedule(TimeCircleConfigActivity.this);
                setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
                finish();
            }
        });
    }
}
