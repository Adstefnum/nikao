package expo.modules.nikaolock

import android.accessibilityservice.AccessibilityService
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.Display
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.TextView
import org.tensorflow.lite.Interpreter
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel
import java.util.concurrent.Executors

/**
 * On-device image filter for Android (wired in LockService.checkContent).
 *
 * While a browser, a feed app, YouTube or Telegram is in front, it takes an
 * accessibility screenshot at most every [INTERVAL_MS] (API 30+), runs the NSFWJS
 * MobileNetV2 model as TFLite on it, and on an unsafe screen covers the display with
 * a blurred copy (TYPE_ACCESSIBILITY_OVERLAY), then goes Back. After [PAGE_COUNT]
 * unsafe screens within [WINDOW_MS], [onBlock] runs: LockService shows its block
 * screen and counts a try. The screenshot never leaves the phone and is not stored.
 *
 * Thresholds match shared/nsfw.js. Needs:
 *  - `android:canTakeScreenshot="true"` in res/xml/nikao_lock_service.xml,
 *  - the model asset `nsfw_mobilenet_v2.tflite` in src/main/assets (see docs/blocker.md),
 *  - `implementation 'com.google.ai.edge.litert:litert:1.4.2'` (build.gradle).
 * Without the asset or below API 30, [onScreen] does nothing.
 *
 * ponytail: LockService should call it in two places, and nothing else:
 *   onServiceConnected():  imageGuard = ImageGuard(this) { why -> block("img:$current", "Image filter", appLabel(current ?: ""), Hit("Image filter", why), back = true) }
 *   handle(event), after the app/URL checks pass:  if (pkg in browserPkgs || pkg in Policy.feedApps) imageGuard.onScreen(pkg)
 * and imageGuard.close() in onDestroy().
 */
class ImageGuard(
  private val service: AccessibilityService,
  private val onBlock: (why: String) -> Unit,
) {
  companion object {
    const val INTERVAL_MS = 2_000L
    const val PAGE_COUNT = 3 // NSFW.pageCount
    const val WINDOW_MS = 120_000L
    const val MODEL = "nsfw_mobilenet_v2.tflite"
    private const val SIZE = 224
    private const val HIDE_MS = 1_500L
    // NSFW in shared/nsfw.js. Model output order: Drawing, Hentai, Neutral, Porn, Sexy.
    private const val PORN = 0.35f
    private const val HENTAI = 0.4f
    private const val SEXY = 0.5f
    private const val SUM = 0.6f

    /** Why the scores are unsafe, or null. Same rules as verdict() in shared/nsfw.js. */
    fun verdict(s: FloatArray): String? = when {
      s[3] >= PORN -> "porn"
      s[1] >= HENTAI -> "hentai"
      s[4] >= SEXY -> "sexy"
      s[1] + s[3] + s[4] >= SUM -> "mixed"
      else -> null
    }
  }

  private val main = Handler(Looper.getMainLooper())
  private val worker = Executors.newSingleThreadExecutor()
  private val interpreter: Interpreter? = load(service)
  private val input = ByteBuffer.allocateDirect(4 * SIZE * SIZE * 3).order(ByteOrder.nativeOrder())
  private val output = Array(1) { FloatArray(5) }
  private val pixels = IntArray(SIZE * SIZE)
  @Volatile private var busy = false
  private var lastShot = 0L
  private val hits = ArrayDeque<Long>()
  private var overlay: FrameLayout? = null

  val available: Boolean get() = interpreter != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R

  /** The single entry point: the app [pkg] is in front and may show pictures. Cheap to call on every event. */
  fun onScreen(pkg: String) {
    if (!available || busy || overlay != null) return
    val now = System.currentTimeMillis()
    if (now - lastShot < INTERVAL_MS) return
    lastShot = now
    busy = true
    shoot(pkg)
  }

  fun close() {
    main.post { hide() }
    worker.shutdown()
    interpreter?.close()
  }

  @SuppressLint("NewApi")
  private fun shoot(pkg: String) {
    service.takeScreenshot(Display.DEFAULT_DISPLAY, worker, object : AccessibilityService.TakeScreenshotCallback {
      override fun onSuccess(shot: AccessibilityService.ScreenshotResult) {
        try {
          val hw = Bitmap.wrapHardwareBuffer(shot.hardwareBuffer, shot.colorSpace) ?: return
          val small = hw.copy(Bitmap.Config.ARGB_8888, false).let { Bitmap.createScaledBitmap(it, SIZE, SIZE, true).also { s -> if (s !== it) it.recycle() } }
          hw.recycle()
          shot.hardwareBuffer.close()
          val why = classify(small)
          if (why == null) small.recycle() else main.post { unsafe(pkg, why, small) }
        } catch (_: Throwable) {
        } finally {
          busy = false
        }
      }

      override fun onFailure(errorCode: Int) { busy = false } // too soon, secure window (FLAG_SECURE), …
    })
  }

  /** Runs on the worker thread. */
  private fun classify(bmp: Bitmap): String? {
    val tfl = interpreter ?: return null
    bmp.getPixels(pixels, 0, SIZE, 0, 0, SIZE, SIZE)
    input.rewind()
    for (p in pixels) {
      input.putFloat(Color.red(p) / 255f)
      input.putFloat(Color.green(p) / 255f)
      input.putFloat(Color.blue(p) / 255f)
    }
    tfl.run(input, output)
    return verdict(output[0])
  }

  private fun unsafe(pkg: String, why: String, small: Bitmap) {
    val now = System.currentTimeMillis()
    hits.addLast(now)
    while (hits.isNotEmpty() && now - hits.first() > WINDOW_MS) hits.removeFirst()
    if (hits.size >= PAGE_COUNT) {
      hits.clear()
      small.recycle()
      onBlock("${PAGE_COUNT} explicit pictures")
      return
    }
    show(small)
    // Leave the post or page, then uncover: the picture is gone when the cover lifts.
    main.postDelayed({
      service.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK)
      main.postDelayed({ hide() }, 300)
    }, HIDE_MS)
  }

  /** A full-screen cover: the 224 px screenshot stretched (that is the blur) under a dark tint. */
  @SuppressLint("ClickableViewAccessibility")
  private fun show(small: Bitmap) {
    if (overlay != null) return
    val ctx: Context = service
    val wm = ctx.getSystemService(WindowManager::class.java)
    val tiny = Bitmap.createScaledBitmap(small, 16, 16, true) // 16 px: nothing recognisable is left
    small.recycle()
    val root = FrameLayout(ctx).apply {
      addView(ImageView(ctx).apply { setImageBitmap(tiny); scaleType = ImageView.ScaleType.FIT_XY })
      addView(FrameLayout(ctx).apply { setBackgroundColor(0xCC0B0F14.toInt()) })
      addView(TextView(ctx).apply {
        text = "Nikao hid this picture."
        setTextColor(Color.WHITE)
        textSize = 18f
        gravity = Gravity.CENTER
      }, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
      setOnTouchListener { _, _: MotionEvent -> true } // no tap-through, no reveal
    }
    val lp = WindowManager.LayoutParams(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
      PixelFormat.OPAQUE,
    )
    try { wm.addView(root, lp); overlay = root } catch (_: Throwable) { tiny.recycle() }
  }

  private fun hide() {
    val v = overlay ?: return
    overlay = null
    try { service.getSystemService(WindowManager::class.java).removeView(v) } catch (_: Throwable) {}
  }

  private fun load(ctx: Context): Interpreter? = try {
    ctx.assets.openFd(MODEL).use { fd ->
      FileInputStream(fd.fileDescriptor).channel.use { ch ->
        Interpreter(ch.map(FileChannel.MapMode.READ_ONLY, fd.startOffset, fd.declaredLength), Interpreter.Options().setNumThreads(2))
      }
    }
  } catch (_: Throwable) {
    null // no model asset yet: the guard stays off
  }
}
