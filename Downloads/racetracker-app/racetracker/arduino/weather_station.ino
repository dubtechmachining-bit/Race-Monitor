/*
  Trackside Weather Station -> Supabase

  Reads DHT11 (humidity), BMP085 (pressure/air temp), MLX90614 (IR track
  temp) and a wind speed/direction sensor, then POSTs a JSON reading
  straight to the `sensor_readings` table over Supabase's REST API.

  IMPORTANT — read before wiring up the cellular module:
  Supabase's REST API is HTTPS-only. A plain SIM800L (2G) module has
  very limited/unreliable SSL support in most firmware builds, so it's
  a poor fit here. Two solid options:

    1. Swap the cellular module for a SIM7000-series (2G/NB-IoT/LTE-M)
       module, which has proper AT-command TLS support (commands below
       are written for that family — check your exact module's AT
       command manual, firmware versions differ).

    2. If the car/garage has WiFi or a phone hotspot at the track,
       use an ESP32 instead of the Duinotech UNO + GSM module. ESP32's
       WiFiClientSecure handles HTTPS natively and this is meaningfully
       easier to get reliable than AT-command TLS. Jaycar stock the
       Duinotech ESP32 board (XC3800) if you want to go this route —
       happy to rewrite this sketch for ESP32/WiFi if that's simpler
       for your setup than cellular.

  Fill in the placeholders below before uploading.
*/

#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_BMP085.h>
#include <SimpleDHT.h>
#include <Adafruit_MLX90614.h>
#include <SoftwareSerial.h>

// ---- fill these in ----
const char* SUPABASE_HOST = "YOUR-PROJECT-REF.supabase.co";
const char* SUPABASE_ANON_KEY = "YOUR-ANON-PUBLIC-KEY";
const char* SUPABASE_PATH = "/rest/v1/sensor_readings";
const char* APN = "your.carrier.apn"; // check your SIM provider's APN

// ---- calibrate against a reference anemometer before trusting this ----
const float WIND_CAL_FACTOR = 2.4; // km/h per pulse/sec — placeholder, calibrate!

SimpleDHT11 dht11(2);
Adafruit_BMP085 bmp;
Adafruit_MLX90614 mlx = Adafruit_MLX90614();
SoftwareSerial gsm(10, 11); // RX, TX to the cellular module

const int WIND_PULSE_PIN = 3;
volatile unsigned long pulseCount = 0;
void countPulse() { pulseCount++; }

unsigned long lastSampleTime = 0;
const unsigned long SAMPLE_INTERVAL_MS = 5UL * 60UL * 1000UL; // every 5 minutes

void setup() {
  Serial.begin(9600);
  gsm.begin(9600);
  Wire.begin();
  bmp.begin();
  mlx.begin();
  pinMode(WIND_PULSE_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(WIND_PULSE_PIN), countPulse, FALLING);

  gsmCommand("AT", 1000);
  gsmCommand("AT+CPIN?", 1000);
  gsmCommand(String("AT+CGDCONT=1,\"IP\",\"") + APN + "\"", 1000);
  gsmCommand("AT+CGATT=1", 2000);
}

void loop() {
  if (millis() - lastSampleTime >= SAMPLE_INTERVAL_MS) {
    lastSampleTime = millis();
    sampleAndSend();
  }
}

void sampleAndSend() {
  byte temp = 0, humidity = 0;
  dht11.read(&temp, &humidity, NULL);

  float airTempBmp = bmp.readTemperature();
  float pressureHpa = bmp.readPressure() / 100.0;
  float trackTempC = mlx.readObjectTempC();

  noInterrupts();
  unsigned long pulses = pulseCount;
  pulseCount = 0;
  interrupts();
  float windSpeedKmh = pulses * WIND_CAL_FACTOR;

  int vaneRaw = analogRead(A0);
  int windDirDeg = map(vaneRaw, 0, 1023, 0, 359);

  String payload = "{";
  payload += "\"air_temp\":" + String(airTempBmp, 1) + ",";
  payload += "\"track_temp\":" + String(trackTempC, 1) + ",";
  payload += "\"humidity\":" + String(humidity) + ",";
  payload += "\"pressure\":" + String(pressureHpa, 1) + ",";
  payload += "\"wind_speed\":" + String(windSpeedKmh, 1) + ",";
  payload += "\"wind_dir\":" + String(windDirDeg);
  payload += "}";

  postToSupabase(payload);
}

// SIM7000-family HTTPS POST via AT commands. Verify each command
// against your module's AT command manual — this is a representative
// sequence, not a guaranteed-working one for every firmware revision.
void postToSupabase(String payload) {
  gsmCommand("AT+CNACT=1,\"" + String(APN) + "\"", 3000);   // activate PDP context
  gsmCommand("AT+SHSSL=1", 500);                             // enable TLS for the HTTP session
  gsmCommand(String("AT+SHCONF=\"URL\",\"https://") + SUPABASE_HOST + "\"", 500);
  gsmCommand("AT+SHCONF=\"BODYLEN\",1024", 500);
  gsmCommand("AT+SHCONF=\"HEADERLEN\",350", 500);
  gsmCommand("AT+SHCONN", 5000);                             // open the HTTPS connection
  gsmCommand(String("AT+SHAHEAD=\"apikey\",\"") + SUPABASE_ANON_KEY + "\"", 300);
  gsmCommand(String("AT+SHAHEAD=\"Authorization\",\"Bearer ") + SUPABASE_ANON_KEY + "\"", 300);
  gsmCommand("AT+SHAHEAD=\"Content-Type\",\"application/json\"", 300);
  gsmCommand("AT+SHAHEAD=\"Prefer\",\"return=minimal\"", 300);
  gsmCommand("AT+SHBOD=" + String(payload.length()) + ",10000", 300);
  gsm.print(payload);
  delay(500);
  gsmCommand(String("AT+SHREQ=\"") + SUPABASE_PATH + "\",3", 5000); // 3 = POST
  gsmCommand("AT+SHDISC", 1000);                             // close connection
}

String gsmCommand(String cmd, int waitMs) {
  gsm.println(cmd);
  long start = millis();
  String resp = "";
  while (millis() - start < waitMs) {
    while (gsm.available()) resp += (char)gsm.read();
  }
  Serial.println(resp);
  return resp;
}
