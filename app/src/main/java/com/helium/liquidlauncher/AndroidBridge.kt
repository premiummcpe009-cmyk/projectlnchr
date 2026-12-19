package com.helium.liquidlauncher

import android.app.WallpaperManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.util.Base64
import android.webkit.JavascriptInterface
import android.widget.Toast
import com.helium.liquidlauncher.glass.GlassConfig
import com.helium.liquidlauncher.glass.GlassSettingsDialog
import com.helium.liquidlauncher.glass.LiquidGlass
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.concurrent.ConcurrentHashMap

class AndroidBridge(private val activity: MainActivity) {

    private val prefs by lazy {
        activity.getSharedPreferences("launcher_prefs", Context.MODE_PRIVATE)
    }
    private val iconCache = ConcurrentHashMap<String, String>()

    @JavascriptInterface
    fun getInstalledApps(): String {
        val pm = activity.packageManager
        val intent = Intent(Intent.ACTION_MAIN, null).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val list = pm.queryIntentActivities(intent, 0)
        val selfPkg = activity.packageName
        val seen = HashSet<String>()
        val items = mutableListOf<JSONObject>()

        for (ri in list) {
            val pkg = ri.activityInfo.packageName ?: continue
            if (pkg == selfPkg || !seen.add(pkg)) continue
            val label = try {
                ri.loadLabel(pm).toString()
            } catch (_: Throwable) {
                pkg
            }
            items.add(
                JSONObject()
                    .put("label", label)
                    .put("packageName", pkg)
                    .put("activityName", ri.activityInfo.name ?: "")
            )
        }
        items.sortBy { it.optString("label").lowercase() }
        val arr = JSONArray()
        items.forEach { arr.put(it) }
        return arr.toString()
    }

    @JavascriptInterface
    fun getAppIcon(packageName: String): String {
        iconCache[packageName]?.let { return it }
        return try {
            val pm = activity.packageManager
            val d = pm.getApplicationIcon(packageName)
            val bmp = drawableToBitmap(d, 128)
            val baos = ByteArrayOutputStream()
            bmp.compress(Bitmap.CompressFormat.PNG, 90, baos)
            val b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
            val uri = "data:image/png;base64,$b64"
            iconCache[packageName] = uri
            uri
        } catch (_: Throwable) {
            ""
        }
    }

    @JavascriptInterface
    fun launchApp(packageName: String): Boolean {
        return try {
            val intent = activity.packageManager.getLaunchIntentForPackage(packageName)
            if (intent != null) {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                activity.startActivity(intent)
                true
            } else {
                false
            }
        } catch (_: Throwable) {
            false
        }
    }

    @JavascriptInterface
    fun openAppInfo(packageName: String) {
        try {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", packageName, null)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(intent)
        } catch (_: Throwable) { }
    }

    @JavascriptInterface
    fun openSystemSettings() {
        try {
            activity.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Throwable) { }
    }

    @JavascriptInterface
    fun openWallpaperPicker() {
        try {
            val intent = Intent(Intent.ACTION_SET_WALLPAPER)
            activity.startActivity(Intent.createChooser(intent, "Pilih Wallpaper"))
        } catch (_: Throwable) { }
    }

    @JavascriptInterface
    fun openGlassSettings() {
        activity.runOnUiThread {
            GlassSettingsDialog.show(activity) {
                activity.notifyGlassChanged()
            }
        }
    }

    @JavascriptInterface
    fun getGlassConfig(): String {
        val c = GlassConfig.load(activity)
        return JSONObject()
            .put("t", c.rimThickness)
            .put("b", c.rimBrightness)
            .put("r", c.refraction)
            .put("blur", c.blurDock)
            .put("lib", c.blurLibrary)
            .put("dark", c.darkness)
            .put("mode", c.mode)
            .put("bstr", c.blurOnlyStrength)
            .toString()
    }

    @JavascriptInterface
    fun setGlassConfig(json: String) {
        try {
            val o = JSONObject(json)
            val sp = activity.getSharedPreferences(GlassConfig.PREFS, Context.MODE_PRIVATE).edit()
            listOf("t", "b", "r", "blur", "lib", "dark", "mode", "bstr").forEach { key ->
                if (o.has(key)) sp.putInt(key, o.getInt(key))
            }
            sp.apply()
            activity.runOnUiThread {
                LiquidGlass.refresh()
                activity.notifyGlassChanged()
            }
        } catch (_: Throwable) { }
    }

    @JavascriptInterface
    fun syncGlassRects(json: String) {
        activity.runOnUiThread {
            activity.updateNativeGlassRects(json)
        }
    }

    @JavascriptInterface
    fun listAssetIcons(): String {
        return try {
            val list = activity.assets.list("icons") ?: emptyArray()
            val arr = JSONArray()
            list.filter { it.endsWith(".png", true) || it.endsWith(".webp", true) }
                .forEach { arr.put(it) }
            arr.toString()
        } catch (_: Throwable) {
            "[]"
        }
    }

    @JavascriptInterface
    fun getAssetText(relativePath: String): String {
        return try {
            activity.assets.open(relativePath).bufferedReader().use { it.readText() }
        } catch (_: Throwable) {
            ""
        }
    }

    @JavascriptInterface
    fun savePref(key: String, value: String) {
        prefs.edit().putString(key, value).apply()
    }

    @JavascriptInterface
    fun getPref(key: String, defaultValue: String): String {
        return prefs.getString(key, defaultValue) ?: defaultValue
    }

    @JavascriptInterface
    fun useSystemWallpaper(): Boolean {
        var ok = false
        activity.runOnUiThread {
            ok = activity.applySystemWallpaper()
        }
        return ok
    }

    @JavascriptInterface
    fun useBundledWallpaper(): Boolean {
        activity.runOnUiThread {
            activity.applyBundledWallpaper()
        }
        return true
    }

    @JavascriptInterface
    fun openSearch(query: String) {
        try {
            val url = "https://www.google.com/search?q=" + Uri.encode(query)
            activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: Throwable) { }
    }

    @JavascriptInterface
    fun getStatusInfo(): String {
        val bmIntent = activity.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = bmIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = bmIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val batteryPct = if (level >= 0 && scale > 0) (level * 100) / scale else -1
        val status = bmIntent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL

        val density = activity.resources.displayMetrics.density
        val statusResId = activity.resources.getIdentifier("status_bar_height", "dimen", "android")
        val statusH = if (statusResId > 0) (activity.resources.getDimensionPixelSize(statusResId) / density).toInt() else 28
        val navResId = activity.resources.getIdentifier("navigation_bar_height", "dimen", "android")
        val navH = if (navResId > 0) (activity.resources.getDimensionPixelSize(navResId) / density).toInt() else 24

        return JSONObject()
            .put("battery", batteryPct)
            .put("charging", charging)
            .put("sdk", Build.VERSION.SDK_INT)
            .put("density", density.toDouble())
            .put("statusBarHeight", statusH)
            .put("navBarHeight", navH)
            .toString()
    }

    @JavascriptInterface
    fun vibrate(ms: Long) {
        try {
            @Suppress("DEPRECATION")
            val v = activity.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createOneShot(ms.coerceIn(5L, 80L), VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                v.vibrate(ms.coerceIn(5L, 80L))
            }
        } catch (_: Throwable) { }
    }

    @JavascriptInterface
    fun showToast(msg: String) {
        activity.runOnUiThread {
            Toast.makeText(activity, msg, Toast.LENGTH_SHORT).show()
        }
    }

    private fun drawableToBitmap(drawable: Drawable, size: Int): Bitmap {
        if (drawable is BitmapDrawable && drawable.bitmap != null) {
            return Bitmap.createScaledBitmap(drawable.bitmap, size, size, true)
        }
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        drawable.setBounds(0, 0, canvas.width, canvas.height)
        drawable.draw(canvas)
        return bmp
    }
}
