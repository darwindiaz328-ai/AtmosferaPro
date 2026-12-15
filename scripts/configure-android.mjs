import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidDir = path.join(root, 'android');

if (!fs.existsSync(androidDir)) {
  console.error('No se encontró la carpeta android/. Ejecuta primero: npx cap add android');
  process.exit(1);
}

// 1. Normalizar android/gradlew a LF para Linux
const gradlewPath = path.join(androidDir, 'gradlew');
if (fs.existsSync(gradlewPath)) {
  const raw = fs.readFileSync(gradlewPath, 'utf8');
  const normalized = raw.replace(/\r\n/g, '\n');
  if (raw !== normalized) {
    fs.writeFileSync(gradlewPath, normalized, 'utf8');
  }
}

// 2. Copiar código fuente Java, reglas ProGuard y recursos XML nativos desde native-android/
const nativeJavaSrc = path.join(root, 'native-android/java');
const androidJavaDest = path.join(androidDir, 'app/src/main/java/com/atmosferapro/meteo');
if (fs.existsSync(nativeJavaSrc)) {
  fs.mkdirSync(androidJavaDest, { recursive: true });
  for (const file of fs.readdirSync(nativeJavaSrc)) {
    if (file.endsWith('.java')) {
      fs.copyFileSync(path.join(nativeJavaSrc, file), path.join(androidJavaDest, file));
    }
  }
}

const nativeProguard = path.join(root, 'native-android/proguard-rules.pro');
const androidProguardDest = path.join(androidDir, 'app/proguard-rules.pro');
if (fs.existsSync(nativeProguard)) {
  fs.copyFileSync(nativeProguard, androidProguardDest);
}

const nativeResSrc = path.join(root, 'native-android/res');
const androidResDest = path.join(androidDir, 'app/src/main/res');
if (fs.existsSync(nativeResSrc)) {
  for (const subDir of fs.readdirSync(nativeResSrc)) {
    const srcSub = path.join(nativeResSrc, subDir);
    if (!fs.statSync(srcSub).isDirectory()) continue;
    const destSub = path.join(androidResDest, subDir);
    fs.mkdirSync(destSub, { recursive: true });
    for (const file of fs.readdirSync(srcSub)) {
      fs.copyFileSync(path.join(srcSub, file), path.join(destSub, file));
    }
  }
}

// 3. Permisos nativos y Receiver del Widget + BOOT_COMPLETED en AndroidManifest.xml (idempotente)
const manifestPath = path.join(androidDir, 'app/src/main/AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const entries = [
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />',
    '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />',
    '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
    '<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />',
    '<uses-feature android:name="android.hardware.location.gps" android:required="false" />',
  ];

  const missing = entries.filter((line) => !manifest.includes(line));
  if (missing.length > 0) {
    manifest = manifest.replace(
      '</manifest>',
      `    ${missing.join('\n    ')}\n</manifest>`
    );
  }

  if (!manifest.includes('WeatherWidgetProvider')) {
    const receiverBlock = `
        <receiver
            android:name=".WeatherWidgetProvider"
            android:exported="true"
            android:label="AtmósferaPro Clima">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.atmosferapro.meteo.ACTION_WIDGET_REFRESH" />
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/weather_widget_info" />
        </receiver>
    </application>`;
    manifest = manifest.replace('</application>', receiverBlock);
  } else if (!manifest.includes('android.intent.action.BOOT_COMPLETED')) {
    manifest = manifest.replace(
      '<action android:name="com.atmosferapro.meteo.ACTION_WIDGET_REFRESH" />',
      `<action android:name="com.atmosferapro.meteo.ACTION_WIDGET_REFRESH" />\n                <action android:name="android.intent.action.BOOT_COMPLETED" />`
    );
  }

  if (!manifest.includes('WeatherWidgetCompactProvider')) {
    const compactReceiverBlock = `
        <receiver
            android:name=".WeatherWidgetCompactProvider"
            android:exported="true"
            android:label="AtmósferaPro Compacto (4x1)">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/weather_widget_compact_info" />
        </receiver>
    </application>`;
    manifest = manifest.replace('</application>', compactReceiverBlock);
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
}

// 4. Actualizar android/app/build.gradle (version 2.0.0, WorkManager, firma release y R8)
const appGradlePath = path.join(androidDir, 'app/build.gradle');
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');

  gradle = gradle.replace(/versionCode\s+\d+/, 'versionCode 220');
  gradle = gradle.replace(/versionName\s+"[^"]+"/, 'versionName "2.2.0"');

  if (!gradle.includes('androidx.work:work-runtime')) {
    gradle = gradle.replace(
      'implementation "androidx.core:core-splashscreen:$coreSplashScreenVersion"',
      `implementation "androidx.core:core-splashscreen:$coreSplashScreenVersion"\n    implementation "androidx.work:work-runtime:2.9.0"`
    );
  }

  if (!gradle.includes('signingConfigs')) {
    const signingBlock = `    signingConfigs {
        release {
            def ksPath = System.getenv("RELEASE_STORE_FILE")
            if (ksPath != null && !ksPath.isEmpty()) {
                storeFile file(ksPath)
                storePassword System.getenv("RELEASE_STORE_PASSWORD")
                keyAlias System.getenv("RELEASE_KEY_ALIAS")
                keyPassword System.getenv("RELEASE_KEY_PASSWORD")
            }
        }
    }
    buildTypes {`;
    gradle = gradle.replace('    buildTypes {', signingBlock);
  }

  gradle = gradle.replace(
    /buildTypes\s*\{\s*release\s*\{[\s\S]*?\}\s*\}/,
    `buildTypes {
        release {
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
            if (System.getenv("RELEASE_STORE_FILE")) {
                signingConfig signingConfigs.release
            }
        }
    }`
  );

  fs.writeFileSync(appGradlePath, gradle, 'utf8');
}

// 5. Fondo oscuro #060d1a en styles.xml y ic_launcher_background.xml
const stylesPath = path.join(androidDir, 'app/src/main/res/values/styles.xml');
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf8');
  if (!styles.includes('#060d1a')) {
    styles = styles.replace(
      '<item name="android:background">@null</item>',
      `<item name="android:background">#060d1a</item>
        <item name="android:windowBackground">#060d1a</item>
        <item name="android:statusBarColor">#060d1a</item>
        <item name="android:navigationBarColor">#070f1f</item>`
    );
    styles = styles.replace(
      '<item name="android:background">@drawable/splash</item>',
      `<item name="android:background">#060d1a</item>
        <item name="android:windowBackground">#060d1a</item>`
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
  }
}

const icBgPath = path.join(androidDir, 'app/src/main/res/values/ic_launcher_background.xml');
if (fs.existsSync(icBgPath)) {
  let icBg = fs.readFileSync(icBgPath, 'utf8');
  if (icBg.includes('#FFFFFF')) {
    icBg = icBg.replace('#FFFFFF', '#060d1a');
    fs.writeFileSync(icBgPath, icBg, 'utf8');
  }
}

// 6. Asegurar íconos personalizados en mipmap-* cuando corre en CI o faltan
const icon192 = path.join(root, 'public/icon-192.png');
if (fs.existsSync(icon192)) {
  const iconData = fs.readFileSync(icon192);
  const mipmaps = ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi'];
  const isCi = process.env.CI === 'true';

  for (const folder of mipmaps) {
    const dir = path.join(androidDir, 'app/src/main/res', folder);
    if (!fs.existsSync(dir)) continue;
    for (const fileName of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      const target = path.join(dir, fileName);
      if (isCi || !fs.existsSync(target)) {
        fs.writeFileSync(target, iconData);
      }
    }
  }
}

console.log('Configuración nativa Android v2.0 (WorkManager + Alertas + R8) verificada correctamente.');
