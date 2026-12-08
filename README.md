# AtmósferaPro — Estación Meteorológica Nativa en Tiempo Real

Aplicación meteorológica profesional **100 % en tiempo real** diseñada bajo criterios de ingeniería atmosférica y empaquetada como app nativa para **Android (Capacitor 6)** con diseño *mobile-first*.

## Capacidades principales

- **Consenso Multi-Modelo Numérico:** Contrasta simultáneamente **ECMWF IFS 0.25°**, **NOAA GFS Seamless** y **DWD ICON Seamless**, calculando dispersión térmica ($\sigma_T$), dispersión de lluvia en 24 h e **Índice de Confianza (%)**.
- **Radar Doppler en Vivo:** Reflectividad de precipitación en tiempo real mediante **RainViewer** sobre mapas Leaflet (Oscuro, Topográfico y Satélite) con línea temporal animada.
- **Física Atmosférica y Alertas WMO:** Tendencia barométrica a 3 h ($\Delta P_{3h}$), punto de rocío y confort higrotérmico, energía potencial convectiva (**CAPE**), isoterma de 0 °C, capas nubosas (baja/media/alta), radiación solar, índice UV, ciclo solar/lunar y alertas tempranas automáticas.
- **Calidad del Aire (CAMS):** US AQI, EU AQI, PM2.5, PM10, $\text{O}_3$, $\text{NO}_2$, $\text{SO}_2$, CO y polvo/aerosoles.
- **Boletín Técnico y METAR Sintético:** Generación de reporte sinóptico listo para copiar, descargar en `.txt` o compartir mediante hoja nativa del teléfono.
- **Integración Nativa Android:** GPS de alta precisión (`@capacitor/geolocation`), vibración háptica (`@capacitor/haptics`), compartir nativo (`@capacitor/share`), barra de estado y splash screen oscuro (`#060d1a`).

---

## Cómo compilar e instalar el APK en tu teléfono (vía GitHub Actions)

Este repositorio incluye el flujo automático [.github/workflows/build-apk.yml](.github/workflows/build-apk.yml), que genera el `.apk` instalable en la nube sin necesidad de instalar Android Studio ni Java en tu computadora:

1. **Crea un repositorio nuevo** en [GitHub](https://github.com/new) (por ejemplo, `AtmosferaPro`, vacío sin README ni `.gitignore`).
2. **Sube el contenido de `AtmosferaPro-GitHub.zip`** descomprimido a la rama `main` (asegúrate de que se suba también la carpeta `.github/workflows/build-apk.yml`).
3. En GitHub, abre la pestaña **Actions** y entra al workflow **Compilar APK de Android (AtmósferaPro)** (tarda ~2–3 minutos).
4. Al terminar con check verde, baja hasta **Artifacts** y descarga **`AtmosferaPro-APK-Debug`**.
5. Descomprime el archivo descargado para obtener **`AtmosferaPro-v1.0.apk`**, pásalo a tu teléfono Android, ábrelo e instálalo.

---

## Desarrollo local

```bash
npm install
npm run dev:mobile   # Servidor local con acceso en red Wi-Fi
npm run build        # Compilación de producción (dist/)
npm run cap:sync     # Compilar y sincronizar plataforma Android
```
