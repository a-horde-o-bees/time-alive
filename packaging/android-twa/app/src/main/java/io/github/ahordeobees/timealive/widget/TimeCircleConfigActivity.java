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
import android.graphics.drawable.LayerDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.format.DateFormat;
import android.view.View;
import android.widget.ImageView;

import java.util.Locale;

import io.github.ahordeobees.timealive.R;

/**
 * Shown when a widget is placed, and again from its edit button: the widget's two colours, with a
 * picture of the result, and the request to keep exact time if Android needs one. The colours are set
 * as they are in the app's settings: two blocks, the one being edited ringed, and beneath them a square
 * for strength and brightness and a bar for hue (ColourPad).
 *
 * The colours are the widget's own. A widget cannot read what was picked in the app, which is kept in
 * the browser's storage.
 */
public class TimeCircleConfigActivity extends Activity {
    private int id = AppWidgetManager.INVALID_APPWIDGET_ID, face;
    private int base = ClockRenderer.Palette.DEFAULT, now = ClockRenderer.Palette.DEFAULT;
    private boolean editingMain = true;
    // Each colour is kept as hue, saturation and value while it is edited. Black and the greys have no hue
    // of their own, and the bar would jump as the square is dragged through them if it were worked out afresh.
    private final float[] mainHsv = new float[3], nowHsv = new float[3];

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

        Color.colorToHSV(0xFF000000 | (base < 0 ? ClockRenderer.Palette.DEFAULT_MAIN : base), mainHsv);
        Color.colorToHSV(0xFF000000 | (now < 0 ? ClockRenderer.Palette.DEFAULT_NOW : now), nowHsv);
        if (mainHsv[1] == 0 || mainHsv[2] == 0) mainHsv[0] = nowHsv[0];      // a grey starts the bar at the now colour's hue

        setContentView(R.layout.widget_time_circle_config);
        findViewById(R.id.config_main).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { editingMain = true; show(); }
        });
        findViewById(R.id.config_now).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { editingMain = false; show(); }
        });
        findViewById(R.id.config_reset).setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) {
                base = now = ClockRenderer.Palette.DEFAULT;
                Color.colorToHSV(0xFF000000 | ClockRenderer.Palette.DEFAULT_MAIN, mainHsv);
                Color.colorToHSV(0xFF000000 | ClockRenderer.Palette.DEFAULT_NOW, nowHsv);
                mainHsv[0] = nowHsv[0];
                show();
            }
        });
        ((ColourPad) findViewById(R.id.config_square)).onPick(new ColourPad.OnPick() {
            @Override public void picked(float x, float y) { float[] c = editing(); c[1] = x; c[2] = 1 - y; pickedColour(); }
        });
        ((ColourPad) findViewById(R.id.config_hue)).onPick(new ColourPad.OnPick() {
            @Override public void picked(float x, float y) { editing()[0] = Math.min(359.9f, x * 360); pickedColour(); }
        });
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

    private float[] editing() { return editingMain ? mainHsv : nowHsv; }

    private void pickedColour() {
        int c = Color.HSVToColor(editing()) & 0xFFFFFF;
        if (editingMain) base = c; else now = c;
        show();
    }

    /** Redraws everything from the two colours: the picture, the blocks with their ring, and the picker. */
    private void show() {
        boolean dark = (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        ClockRenderer.Palette p = new ClockRenderer.Palette(dark, base, now);
        ((ImageView) findViewById(R.id.config_preview)).setImageBitmap(picture(this, 480, face, p));
        block(findViewById(R.id.config_main), Color.HSVToColor(mainHsv), editingMain, dark);
        block(findViewById(R.id.config_now), Color.HSVToColor(nowHsv), !editingMain, dark);
        float[] c = editing();
        ((ColourPad) findViewById(R.id.config_square)).show(c[0], c[1], 1 - c[2]);
        ((ColourPad) findViewById(R.id.config_hue)).show(c[0], c[0] / 360, 0.5f);
    }

    /** A colour block. The one being edited has a ring round it, a little way off, as in the app. */
    private void block(View view, int colour, boolean ringed, boolean dark) {
        float dp = getResources().getDisplayMetrics().density;
        GradientDrawable ring = new GradientDrawable();
        ring.setCornerRadius(15 * dp);
        ring.setColor(Color.TRANSPARENT);
        if (ringed) ring.setStroke(Math.round(2.5f * dp), dark ? 0xFFE9E9E9 : 0xFF2A2A2A);
        GradientDrawable fill = new GradientDrawable();
        fill.setCornerRadius(10 * dp);
        fill.setColor(colour);
        fill.setStroke(Math.round(dp), 0x40808080);
        LayerDrawable both = new LayerDrawable(new android.graphics.drawable.Drawable[]{ring, fill});
        int inset = Math.round(6 * dp);
        both.setLayerInset(1, inset, inset, inset, inset);
        view.setBackground(both);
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
