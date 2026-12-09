package com.atmosferapro.meteo;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WeatherWidgetPlugin.class);
        super.onCreate(savedInstanceState);
        WeatherAlertNotifier.clearAll(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        WeatherAlertNotifier.clearAll(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        WeatherAlertNotifier.clearAll(this);
    }
}
