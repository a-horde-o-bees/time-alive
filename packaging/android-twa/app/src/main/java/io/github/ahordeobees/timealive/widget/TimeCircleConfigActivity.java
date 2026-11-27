package io.github.ahordeobees.timealive.widget;

import android.app.Activity;
import android.app.AlarmManager;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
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
import android.widget.LinearLayout;

import java.util.Locale;

import io.github.ahordeobees.timealive.R;

/**
 * Shown when a widget is placed, and again from its edit button: the widget's now colour and its box
 * style, with a picture of the result, and the request to keep exact time if Android needs one. The
 * colours are the app's eight, in the same order. The styles are the app's three Shapes, each shown
 * as the app's settings show it: a box passed, the current one, and one ahead. The chosen one of each
 * is ringed.
 *
 * Both are the widget's own. A widget cannot read what was chosen in the app, which is kept in the
 * browser's storage.
 */
public class TimeCircleConfigActivity extends Activity {
    private int id = AppWidgetManager.INVALID_APPWIDGET_ID, face, colour = ClockRenderer.Palette.DEFAULT, style = ClockRenderer.CROSS;
    private final View[] blocks = new View[ClockRenderer.Palette.COUNT];
    private final ImageView[] looks = new ImageView[ClockRenderer.STYLES.length];

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setResult(RESULT_CANCELED);        // backing out leaves no widget behind
        Bundle extras = getIntent().getExtras();
        if (extras != null) id = extras.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return; }
        face = TimeCircleWidget.faceOf(AppWidgetManager.getInstance(this), id);
        colour = TimeCircleWidget.colourOf(this, id);
        style = TimeCircleWidget.styleOf(this, id);

        setContentView(R.layout.widget_time_circle_config);
        float dp = getResources().getDisplayMetrics().density;
        LinearLayout row = (LinearLayout) findViewById(R.id.config_colours);
        String[] names = getResources().getStringArray(R.array.widget_colours);
        for (int i = 0; i < blocks.length; i++) {
            final int which = i;
            View block = new Square(this);
            block.setContentDescription(names[i]);
            block.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { colour = which; show(); }
            });
            row.addView(block, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
            blocks[i] = block;
        }
        LinearLayout shapes = (LinearLayout) findViewById(R.id.config_shapes);
        String[] shapeNames = getResources().getStringArray(R.array.widget_shapes);
        for (int i = 0; i < looks.length; i++) {
            final int which = i;
            ImageView look = new ImageView(this);
            look.setContentDescription(shapeNames[i]);
            int pad = Math.round(8 * dp);
            look.setPadding(pad, pad, pad, pad);            // the frame hugs the three boxes
            look.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { style = which; show(); }
            });
            LinearLayout.LayoutParams at = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            if (i > 0) at.setMarginStart(Math.round(10 * dp));
            shapes.addView(look, at);
            looks[i] = look;
        }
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
        exactRow();
    }

    /**
     * The request to keep exact time. Only offered where Android asks for it and it has not been granted
     * yet, and not for a widget drawn as text, which is never redrawn on the minute and needs nothing.
     */
    private void exactRow() {
        AlarmManager alarms = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
        boolean ask = Build.VERSION.SDK_INT >= 31 && alarms != null && !alarms.canScheduleExactAlarms()
                && !TimeCircleWidget.fontDrawn(face, style);
        View row = findViewById(R.id.config_exact);
        if (row != null) row.setVisibility(ask ? View.VISIBLE : View.GONE);
    }

    /** Redraws the picture and the blocks, each in its colour for the phone's appearance, the chosen one ringed. */
    private void show() {
        boolean dark = (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        ClockRenderer.Palette p = new ClockRenderer.Palette(dark, colour);
        ((ImageView) findViewById(R.id.config_preview)).setImageBitmap(picture(this, 480, face, p, style));
        exactRow();                                           // the look decides whether the widget is redrawn at all
        float dp = getResources().getDisplayMetrics().density;
        for (int i = 0; i < blocks.length; i++) {
            GradientDrawable ring = new GradientDrawable();
            ring.setCornerRadius(11 * dp);
            ring.setColor(Color.TRANSPARENT);
            if (i == colour) ring.setStroke(Math.round(2 * dp), dark ? 0xFFE9E9E9 : 0xFF2A2A2A);
            GradientDrawable fill = new GradientDrawable();
            fill.setCornerRadius(8 * dp);
            fill.setColor(new ClockRenderer.Palette(dark, i).now);
            LayerDrawable both = new LayerDrawable(new Drawable[]{ring, fill});
            int inset = Math.round(4 * dp);
            both.setLayerInset(1, inset, inset, inset, inset);
            blocks[i].setBackground(both);
            blocks[i].setSelected(i == colour);
        }
        // each style as three boxes: one passed, the current one half way through, and one ahead
        for (int i = 0; i < looks.length; i++) {
            int w = Math.round(68 * dp), h = Math.round(22 * dp);     // just the boxes and their outlines
            float box = 18 * dp, gap = 24 * dp;
            Bitmap sample = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(sample);
            for (int kind = -1; kind <= 1; kind++) ClockRenderer.box(canvas, p, i, w / 2f + kind * gap, h / 2f, box, 0, kind, 0.5f, dp);
            looks[i].setImageBitmap(sample);
            GradientDrawable frame = new GradientDrawable();
            frame.setCornerRadius(10 * dp);
            frame.setColor(p.bg);
            frame.setStroke(Math.round((i == style ? 2 : 1) * dp), i == style ? p.ink : 0x40808080);
            looks[i].setBackground(frame);
            looks[i].setSelected(i == style);
        }
    }

    /** A view as tall as it is wide, so the colours are squares whatever the width of the screen. */
    private static final class Square extends View {
        Square(Context context) { super(context); }

        @Override
        protected void onMeasure(int widthSpec, int heightSpec) { super.onMeasure(widthSpec, widthSpec); }
    }

    private void done() {
        getSharedPreferences(TimeCircleWidget.PREFS, MODE_PRIVATE).edit()
                .putInt("colour_" + id, colour).putInt("shape_" + id, style).remove("base_" + id).remove("now_" + id).apply();
        TimeCircleWidget.update(this, AppWidgetManager.getInstance(this), id, true);
        WidgetClock.schedule(this);
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
        finish();
    }

    /** The widget as it will look at 6:41 and 20 seconds, drawn from the same pictures the widget itself shows. */
    static Bitmap picture(Context context, int size, int face, ClockRenderer.Palette p, int style) {
        int hour = 18, minute = 41, second = 20, pad = size / 16, inner = size - 2 * pad;
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(p.bg);
        canvas.drawRoundRect(new RectF(0, 0, size, size), size * 0.14f, size * 0.14f, paint);
        canvas.drawBitmap(ClockRenderer.draw(inner, face, p, style, hour, minute, second), pad, pad, null);
        String name = ClockRenderer.STYLES[style];
        boolean glass = face == ClockRenderer.HOURGLASS;
        canvas.save();
        canvas.rotate(minute * 6f, size / 2f, size / 2f);
        layer(context, canvas, String.format(Locale.US, "widget_minute_%s_%s_%02d", glass ? "glass" : "clock", name, second * TimeCircleWidget.MINUTE_STEPS / 60), p.now, pad, inner);
        canvas.restore();
        if (glass) {
            layer(context, canvas, String.format(Locale.US, "widget_sand_ink_%s_%02d", name, second), p.ink, pad, inner);
            layer(context, canvas, String.format(Locale.US, "widget_sand_now_%s_%02d", style == ClockRenderer.CROSS ? "cross" : "box", second), p.now, pad, inner);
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
