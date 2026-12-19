# Keep rules (minifyEnabled is false by default for easy MT Manager editing)
-keep class com.helium.liquidlauncher.** { *; }
-keepclassmembers class com.helium.liquidlauncher.AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
