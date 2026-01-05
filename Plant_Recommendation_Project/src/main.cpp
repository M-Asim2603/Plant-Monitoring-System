/*
 * ESP32 Plant Monitoring System
 * Sensors: DHT11 (Temperature/Humidity), Soil Moisture
 * Display: OLED SSD1306
 * WiFi: Web server for sensor data API
 */

#include <WiFi.h>
#include <WebServer.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// DHT11 Sensor
#define DHTPIN 23
#define DHTTYPE DHT11
DHT dht(DHTPIN, DHTTYPE);

// Soil Moisture Sensor
#define SOIL_MOISTURE_PIN 34

// OLED Display
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);

// WiFi Configuration
const char* ssid = "Net 001";
const char* password = "Ssim786@#";

// Web Server
WebServer server(80);

// Sensor Data Structure
struct SensorData {
  float temperature;
  float humidity;
  int soilMoisture;
  unsigned long timestamp;
};

SensorData currentData;

// Function Declarations (Yeh add karna zaroori hai)
void setupServer();
void readSensors();
void updateDisplay();

void setup() {
  Serial.begin(115200);
  
  // Initialize DHT11
  dht.begin();
  
  // Initialize OLED
  Wire.begin(21, 22); // SDA=21, SCL=22
  if(!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("SSD1306 allocation failed");
  }
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  
  // Initialize WiFi
  WiFi.begin(ssid, password);
  Serial.println("Connecting to WiFi...");
  
  display.setCursor(0,0);
  display.println("Connecting to WiFi...");
  display.display();
  
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  
  Serial.println("\nWiFi connected!");
  Serial.print("IP address: ");
  Serial.println(WiFi.localIP());
  
  display.clearDisplay();
  display.setCursor(0,0);
  display.println("WiFi Connected!");
  display.print("IP: ");
  display.println(WiFi.localIP());
  display.display();
  delay(2000);
  
  // Setup web server routes
  setupServer();
  server.begin();
  
  Serial.println("HTTP server started");
}

void setupServer() {
  // CORS headers
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  
  // Main sensor data endpoint
  server.on("/sensor-data", HTTP_GET, []() {
    readSensors();
    
    // Create JSON response
    StaticJsonDocument<200> doc;
    doc["temperature"] = currentData.temperature;
    doc["humidity"] = currentData.humidity;
    doc["soilMoisture"] = currentData.soilMoisture;
    doc["timestamp"] = currentData.timestamp;
    
    String response;
    serializeJson(doc, response);
    
    server.send(200, "application/json", response);
  });
  
  // Root endpoint
  server.on("/", HTTP_GET, []() {
    String html = "<html><body>";
    html += "<h1>ESP32 Plant Monitor</h1>";
    html += "<p><a href='/sensor-data'>Get Sensor Data</a></p>";
    html += "<p><a href='/status'>Status</a></p>";
    html += "</body></html>";
    server.send(200, "text/html", html);
  });
  
  // Status endpoint
  server.on("/status", HTTP_GET, []() {
    readSensors();
    
    String html = "<html><body>";
    html += "<h1>ESP32 Status</h1>";
    html += "<p>Temperature: " + String(currentData.temperature) + "°C</p>";
    html += "<p>Humidity: " + String(currentData.humidity) + "%</p>";
    html += "<p>Soil Moisture: " + String(currentData.soilMoisture) + "%</p>";
    html += "<p>WiFi IP: " + WiFi.localIP().toString() + "</p>";
    html += "<p>Uptime: " + String(millis() / 1000) + "s</p>";
    html += "</body></html>";
    server.send(200, "text/html", html);
  });
  
  // Handle OPTIONS requests for CORS
  server.onNotFound([]() {
    server.send(404, "text/plain", "Not Found");
  });
}

void readSensors() {
  // Read DHT11
  currentData.temperature = dht.readTemperature();
  currentData.humidity = dht.readHumidity();
  
  // Read soil moisture (0-4095, convert to 0-100%)
  int rawValue = analogRead(SOIL_MOISTURE_PIN);
  currentData.soilMoisture = map(rawValue, 0, 4095, 100, 0); // Inverted: wet = high %
  
  currentData.timestamp = millis();
  
  // Update OLED display
  updateDisplay();
  
  // Serial output for debugging
  Serial.println("=== Sensor Reading ===");
  Serial.print("Temperature: ");
  Serial.print(currentData.temperature);
  Serial.println("°C");
  Serial.print("Humidity: ");
  Serial.print(currentData.humidity);
  Serial.println("%");
  Serial.print("Soil Moisture: ");
  Serial.print(currentData.soilMoisture);
  Serial.println("%");
  Serial.println("====================");
}

void updateDisplay() {
  display.clearDisplay();
  
  // Title
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println("Plant Monitor");
  
  // Temperature
  display.setCursor(0, 16);
  display.print("Temp: ");
  display.print(currentData.temperature);
  display.println("C");
  
  // Humidity
  display.setCursor(0, 32);
  display.print("Humidity: ");
  display.print(currentData.humidity);
  display.println("%");
  
  // Soil Moisture
  display.setCursor(0, 48);
  display.print("Soil: ");
  display.print(currentData.soilMoisture);
  display.println("%");
  
  // WiFi indicator
  display.setCursor(90, 0);
  if (WiFi.status() == WL_CONNECTED) {
    display.println("WiFi");
  } else {
    display.println("NoWiFi");
  }
  
  display.display();
}

void loop() {
  server.handleClient();
  
  // Read sensors every 5 seconds
  static unsigned long lastSensorRead = 0;
  if (millis() - lastSensorRead > 5000) {
    readSensors();
    lastSensorRead = millis();
  }
  
  delay(100);
}