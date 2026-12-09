package com.atmosferapro.meteo;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WeatherWidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
