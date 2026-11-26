package io.github.ahordeobees.timealive.widget;

import android.app.Activity;
import android.app.AlarmManager;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.RectF;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.format.DateFormat;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.SeekBar;

import java.util.Locale;

import io.github.ahordeobees.timealive.R;

/**
 * Shown when a widget is placed, and again from its edit button: the widget's two colours, with a
 * picture of the result, and the request to keep exact time if Android needs one.
 *
 * The colours are the widget's own. A widget cannot read what was picked in the app, which is kept in
 * the browser's storage.
 */
public class TimeCircleConfigActivity extends Activity {
    // The first of each is the default colour. The rest are suggestions; the sliders reach any hue.
    private static final int[] MAIN = {ClockRenderer.Palette.DEFAULT, 0x000000, 0x5B2A4E, 0x0F4C5C, 0x4A3328, 0x23402F, 0x2B2D6E, 0x3A4048};
    private static final int[] NOW = {ClockRenderer.Palette.DEFAULT, 0x00FF00, 0xE9A23B, 0xFF6F59, 0x2FC8A0, 0xF0627E, 0x3B82F6, 0xF2A516};

    private int id = AppWidgetManager.INVALID_APPWIDGET_ID, face, base, now;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setResult(RESULT_CANCELED);        // backing out leaves no widget behind
        Bundle extras = getIntent().getExtras();
        if (extras != null) id = extras.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return; }
        face = TimeCircleWidget.faceOf(AppWidgetManager.getInstance(this), id);
        SharedPreferences prefs = getSharedPreferences(TimeCircleWidget.PREFS, MODE_PRIVATE);
        base = prefs.getInt("base_" + id, ClockRenderer.Palette.DEFAULT);
        now = prefs.getInt("now_" + id, ClockRenderer.Palette.DEFAULT);

        setContentView(R.layout.widget_time_circle_config);
        swatches((LinearLayout) findViewById(R.id.config_main_swatches), MAIN, true);
        swatches((LinearLayout) findViewById(R.id.config_now_swatches), NOW, false);
        slider((SeekBar) findViewById(R.id.config_main_hue), true);
        slider((SeekBar) findViewById(R.id.config_now_hue), false);
        findViewById(R.id.config_allow).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                if (Build.VERSION.SDK_INT >= 31) {
                    startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                }
            }
        });
        findViewById(R.id.config_done).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { done(); }
        });
        show();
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

    private void swatches(LinearLayout row, int[] colours, final boolean main) {
        float dp = getResources().getDisplayMetrics().density;
        ClockRenderer.Palette defaults = new ClockRenderer.Palette(false, ClockRenderer.Palette.DEFAULT, ClockRenderer.Palette.DEFAULT);
        for (final int colour : colours) {
            View dot = new View(this);
            GradientDrawable shape = new GradientDrawable();
            shape.setShape(GradientDrawable.OVAL);
            shape.setColor(colour < 0 ? (main ? defaults.ink : defaults.now) : 0xFF000000 | colour);
            shape.setStroke(Math.round(dp), 0x33808080);
            dot.setBackground(shape);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, Math.round(34 * dp), 1);
            lp.setMargins(Math.round(3 * dp), 0, Math.round(3 * dp), 0);
            row.addView(dot, lp);
            dot.setContentDescription(String.format(Locale.US, "#%06X", colour < 0 ? (main ? defaults.ink : defaults.now) & 0xFFFFFF : colour));
            dot.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { if (main) base = colour; else now = colour; show(); }
            });
        }
    }

    /** A slider across every hue. The main colour is taken deep and the now colour bright. */
    private void slider(SeekBar bar, final boolean main) {
        bar.setMax(359);
        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar s, int hue, boolean fromUser) {
                if (!fromUser) return;
                int c = Color.HSVToColor(new float[]{hue, main ? 0.65f : 0.85f, main ? 0.45f : 0.95f}) & 0xFFFFFF;
                if (main) base = c; else now = c;
                show();
            }
            @Override public void onStartTrackingTouch(SeekBar s) {}
            @Override public void onStopTrackingTouch(SeekBar s) {}
        });
    }

    private void show() {
        boolean dark = (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        ((ImageView) findViewById(R.id.config_preview)).setImageBitmap(picture(this, 480, face, new ClockRenderer.Palette(dark, base, now)));
    }

    private void done() {
        getSharedPreferences(TimeCircleWidget.PREFS, MODE_PRIVATE).edit().putInt("base_" + id, base).putInt("now_" + id, now).apply();
        TimeCircleWidget.update(this, AppWidgetManager.getInstance(this), id, true);
        WidgetClock.schedule(this);
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
        finish();
    }

    /** The widget as it will look at 6:41 and 20 seconds, drawn from the same pictures the widget itself shows. */
    static Bitmap picture(Context context, int size, int face, ClockRenderer.Palette p) {
        int hour = 18, minute = 41, second = 20, pad = size / 16, inner = size - 2 * pad;
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(p.bg);
        canvas.drawRoundRect(new RectF(0, 0, size, size), size * 0.14f, size * 0.14f, paint);
        canvas.drawBitmap(ClockRenderer.draw(inner, face, p, hour, minute, second), pad, pad, null);
        boolean glass = face == ClockRenderer.HOURGLASS;
        canvas.save();
        canvas.rotate(minute * 6f, size / 2f, size / 2f);
        layer(context, canvas, String.format(Locale.US, "widget_minute_%s_%02d", glass ? "glass" : "clock", second * TimeCircleWidget.MINUTE_STEPS / 60), p.now, pad, inner);
        canvas.restore();
        if (glass) {
            layer(context, canvas, String.format(Locale.US, "widget_sand_ink_%02d", second), p.ink, pad, inner);
            layer(context, canvas, String.format(Locale.US, "widget_sand_now_%02d", second), p.now, pad, inner);
        } else if (face == ClockRenderer.DIGITAL) {
            boolean twelve = !DateFormat.is24HourFormat(context);
            float[] box = TimeCircleWidget.digitBox(context, paint);
            float big = ClockRenderer.freeRadius(inner) / (float) Math.hypot(box[0] / 2, box[1] / 2), baseline = size / 2f + box[1] * big / 2;
            paint.setTextAlign(Paint.Align.CENTER);
            paint.setTextSize(big);
            paint.setColor(p.ink);
            canvas.drawText(twelve ? "6:41" : "18:41", size / 2f, baseline, paint);
            if (twelve) {
                paint.setTextSize(big * 0.34f);
                paint.setColor(p.muted);
                canvas.drawText("PM", size / 2f, baseline + big * 0.2f + box[1] * big * 0.34f, paint);
            }
        }
        return out;
    }

    private static void layer(Context context, Canvas canvas, String name, int colour, int pad, int inner) {
        int res = context.getResources().getIdentifier(name, "drawable", context.getPackageName());
        if (res == 0) return;
        Drawable d = context.getDrawable(res);
        if (d == null) return;
        d = d.mutate();
        d.setColorFilter(colour, PorterDuff.Mode.SRC_ATOP);
        d.setBounds(pad, pad, pad + inner, pad + inner);
        d.draw(canvas);
    }
}
