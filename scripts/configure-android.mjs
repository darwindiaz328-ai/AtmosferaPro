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

// 2. Copiar código fuente Java y recursos XML nativos del Widget desde native-android/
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

// 3. Permisos nativos y Receiver del Widget en AndroidManifest.xml (idempotente)
const manifestPath = path.join(androidDir, 'app/src/main/AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  const entries = [
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />',
    '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />',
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
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/weather_widget_info" />
        </receiver>
    </application>`;
    manifest = manifest.replace('</application>', receiverBlock);
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
}

// 4. Fondo oscuro #060d1a en styles.xml y ic_launcher_background.xml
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

// 5. Asegurar íconos personalizados en mipmap-* cuando corre en CI o faltan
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

console.log('Configuración nativa Android + Widget verificada correctamente.');
