# Reglas ProGuard / R8 para AtmósferaPro v2.0

# Mantener clases propias, plugins de Capacitor y modelos
-keep class com.atmosferapro.meteo.** { *; }
-keep class com.getcapacitor.** { *; }

# Conservar anotaciones de Capacitor para descubrimiento de @PluginMethod y permisos
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
}

# Conservar Workers de AndroidX WorkManager instanciados por reflexión
-keep class * extends androidx.work.Worker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep class * extends androidx.work.ListenableWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}

# Conservar puente JavaScript <-> WebView
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
