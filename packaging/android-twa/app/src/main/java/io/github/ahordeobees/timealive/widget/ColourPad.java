package io.github.ahordeobees.timealive.widget;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;

/**
 * One half of the colour picker, the same picker the app's settings have. As a square it sets
 * strength (across) and brightness (up) for the hue it has been given; as a bar it sets the hue.
 * Which it is follows from its shape: anything much wider than it is tall is the bar.
 */
public class ColourPad extends View {
    interface OnPick { void picked(float x, float y); }

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF box = new RectF();
    private final Path clip = new Path();
    private float hue, x, y;                     // the knob's place, 0 to 1 each way
    private OnPick listener;

    public ColourPad(Context context, AttributeSet attrs) { super(context, attrs); }

    void onPick(OnPick l) { listener = l; }

    /** Shows this hue (for the square's colour) and puts the knob at these fractions across and down. */
    void show(float hue, float x, float y) { this.hue = hue; this.x = x; this.y = y; invalidate(); }

    // The picture is drawn this far inside the view, so a knob at an edge or corner is never cut off
    // (the layout pulls the view out by the same amount), and a finger has more to land on.
    static final int INSET_DP = 12;

    private float inset() { return INSET_DP * getResources().getDisplayMetrics().density; }

    private boolean bar() { return getWidth() - 2 * inset() > 4 * (getHeight() - 2 * inset()); }

    @Override
    protected void onDraw(Canvas canvas) {
        float dp = getResources().getDisplayMetrics().density, in = inset();
        float w = getWidth() - 2 * in, h = getHeight() - 2 * in;
        float r = bar() ? h / 2 : 12 * dp;
        canvas.save();
        canvas.translate(in, in);
        box.set(0, 0, w, h);
        clip.reset();
        clip.addRoundRect(box, r, r, Path.Direction.CW);
        canvas.save();
        canvas.clipPath(clip);
        paint.setStyle(Paint.Style.FILL);
        if (bar()) {
            int[] rainbow = {0xFFFF0000, 0xFFFFFF00, 0xFF00FF00, 0xFF00FFFF, 0xFF0000FF, 0xFFFF00FF, 0xFFFF0000};
            paint.setShader(new LinearGradient(0, 0, w, 0, rainbow, null, Shader.TileMode.CLAMP));
            canvas.drawRect(box, paint);
        } else {
            int full = Color.HSVToColor(new float[]{hue, 1, 1});
            paint.setShader(new LinearGradient(0, 0, w, 0, 0xFFFFFFFF, full, Shader.TileMode.CLAMP));
            canvas.drawRect(box, paint);
            paint.setShader(new LinearGradient(0, 0, 0, h, 0x00000000, 0xFF000000, Shader.TileMode.CLAMP));
            canvas.drawRect(box, paint);
        }
        paint.setShader(null);
        canvas.restore();
        // the knob: the colour at that point, ringed in white with a thin dark edge so it shows on anything
        float kx = x * w, ky = bar() ? h / 2 : y * h, kr = 11 * dp;
        paint.setColor(0x73000000);
        canvas.drawCircle(kx, ky, kr + dp, paint);
        paint.setColor(0xFFFFFFFF);
        canvas.drawCircle(kx, ky, kr, paint);
        paint.setColor(bar() ? Color.HSVToColor(new float[]{x * 360, 1, 1}) : Color.HSVToColor(new float[]{hue, x, 1 - y}));
        canvas.drawCircle(kx, ky, kr - 3 * dp, paint);
        canvas.restore();
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN && getParent() != null) getParent().requestDisallowInterceptTouchEvent(true);
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN || e.getActionMasked() == MotionEvent.ACTION_MOVE) {
            float in = inset();
            x = Math.max(0, Math.min(1, (e.getX() - in) / Math.max(1, getWidth() - 2 * in)));
            y = Math.max(0, Math.min(1, (e.getY() - in) / Math.max(1, getHeight() - 2 * in)));
            if (listener != null) listener.picked(x, y);
            invalidate();
        }
        return true;
    }
}
