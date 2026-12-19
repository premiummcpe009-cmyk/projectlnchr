package com.helium.liquidlauncher

import android.annotation.SuppressLint
import android.app.WallpaperManager
import android.graphics.BitmapFactory
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ImageView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import com.helium.liquidlauncher.glass.GlassDrawable
import com.helium.liquidlauncher.glass.GlassStyle
import com.helium.liquidlauncher.glass.LiquidGlass
import org.json.JSONArray
import kotlin.math.roundToInt

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var wallpaperView: ImageView
    private lateinit var glassLayer: FrameLayout
    private lateinit var webView: WebView
    private val glassViews = HashMap<String, View>()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Edge-to-edge transparent status & navigation bar
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        }

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#08080D"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        // Layer 1: Wallpaper backdrop (user's bundled wallpaper or system wallpaper)
        wallpaperView = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }
        rootContainer.addView(wallpaperView)

        // Layer 2: Native AGSL Liquid Glass surfaces (auto-synced with HTML element positions!)
        glassLayer = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }
        rootContainer.addView(glassLayer)

        // Layer 3: Transparent WebView loading editable assets/www/index.html
        webView = WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT)
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = true
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = true
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_NO_CACHE
            textZoom = 100
        }

        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                webView.postDelayed({ notifyGlassChanged() }, 120)
            }
        }
        webView.addJavascriptInterface(AndroidBridge(this), "AndroidBridge")
        rootContainer.addView(webView)

        setContentView(rootContainer)

        val useSys = getSharedPreferences("launcher_prefs", MODE_PRIVATE)
            .getString("use_system_wallpaper", "false") == "true"
        if (useSys && !applySystemWallpaper()) {
            applyBundledWallpaper()
        } else if (!useSys) {
            applyBundledWallpaper()
        }

        webView.loadUrl("file:///android_asset/www/index.html")
    }

    fun applyBundledWallpaper() {
        try {
            assets.open("wallpaper.jpg").use { stream ->
                val bmp = BitmapFactory.decodeStream(stream)
                if (bmp != null) {
                    wallpaperView.setImageBitmap(bmp)
                    LiquidGlass.setBackdrop(this, bmp)
                    getSharedPreferences("launcher_prefs", MODE_PRIVATE)
                        .edit().putString("use_system_wallpaper", "false").apply()
                }
            }
        } catch (_: Throwable) { }
    }

    fun applySystemWallpaper(): Boolean {
        return try {
            val d = WallpaperManager.getInstance(this).drawable ?: return false
            wallpaperView.setImageDrawable(d)
            val ok = LiquidGlass.useSystemWallpaper(this)
            if (ok) {
                getSharedPreferences("launcher_prefs", MODE_PRIVATE)
                    .edit().putString("use_system_wallpaper", "true").apply()
            }
            ok
        } catch (_: Throwable) {
            false
        }
    }

    fun updateNativeGlassRects(json: String) {
        try {
            val arr = JSONArray(json)
            val density = resources.displayMetrics.density
            val activeIds = HashSet<String>()

            for (i in 0 until arr.length()) {
                val item = arr.getJSONObject(i)
                val id = item.optString("id", "glass_$i")
                activeIds.add(id)

                val x = (item.optDouble("x", 0.0) * density).roundToInt()
                val y = (item.optDouble("y", 0.0) * density).roundToInt()
                val w = (item.optDouble("w", 0.0) * density).roundToInt()
                val h = (item.optDouble("h", 0.0) * density).roundToInt()
                val radiusPx = (item.optDouble("r", -1.0) * density).toFloat()
                val styleName = item.optString("style", "PANEL").uppercase()
                val style = when (styleName) {
                    "SEARCH" -> GlassStyle.SEARCH
                    "CHIP" -> GlassStyle.CHIP
                    "CIRCLE" -> GlassStyle.CIRCLE
                    "SQUIRCLE" -> GlassStyle.SQUIRCLE
                    else -> GlassStyle.PANEL
                }

                if (w < 4 || h < 4) {
                    glassViews[id]?.visibility = View.GONE
                    continue
                }

                val v = glassViews.getOrPut(id) {
                    View(this).also { newView ->
                        newView.background = GlassDrawable(newView, style, radiusPx)
                        glassLayer.addView(newView)
                    }
                }
                v.visibility = View.VISIBLE
                val bg = v.background as? GlassDrawable
                if (bg != null) {
                    bg.style = style
                    bg.customRadiusPx = radiusPx
                }

                val lp = (v.layoutParams as? FrameLayout.LayoutParams)
                    ?: FrameLayout.LayoutParams(w, h)
                if (lp.width != w || lp.height != h || lp.leftMargin != x || lp.topMargin != y) {
                    lp.width = w
                    lp.height = h
                    lp.leftMargin = x
                    lp.topMargin = y
                    v.layoutParams = lp
                }
                bg?.invalidateSelf()
                v.invalidate()
            }

            // Hide removed glass views
            for ((id, v) in glassViews) {
                if (!activeIds.contains(id)) v.visibility = View.GONE
            }
        } catch (_: Throwable) { }
    }

    fun notifyGlassChanged() {
        LiquidGlass.refresh()
        webView.evaluateJavascript("if (window.onNativeGlassConfigChanged) window.onNativeGlassConfigChanged();", null)
    }

    override fun onResume() {
        super.onResume()
        LiquidGlass.refresh()
        webView.evaluateJavascript("if (window.onLauncherResume) window.onLauncherResume();", null)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        webView.evaluateJavascript(
            "window.onLauncherBack ? window.onLauncherBack() : false;"
        ) { result ->
            if (result != "true") {
                // Stay on homescreen (standard Android launcher behavior)
            }
        }
    }
}
