# AgriMate - Smart Plant Recommendation System

## Project Overview

AgriMate is a comprehensive smart agriculture system that integrates IoT sensors, machine learning, and web technologies to provide personalized plant recommendations and monitoring solutions for farmers and gardeners.

---

## 🏗️ System Architecture

### 1. IoT Hardware Layer (ESP32)
**Location**: `Plant_Recommendation_Project/src/main.cpp`

**Components**:
- **ESP32 Microcontroller**: Main processing unit
- **DHT11 Sensor**: Temperature & Humidity monitoring
- **Soil Moisture Sensor**: Soil water content measurement
- **OLED Display (SSD1306)**: Real-time sensor data display
- **WiFi Module**: Internet connectivity and data transmission

**Key Features**:
- Real-time sensor data collection (Temperature, Humidity, Soil Moisture)
- Web server for API endpoints (`/sensor-data`, `/status`)
- JSON data transmission with CORS support
- Local display with WiFi status indicator
- 5-second sensor reading intervals

**Team Member**: Hardware/IoT Specialist

---

### 2. Backend API Layer (Python Flask)
**Location**: `backend/`

**Core Components**:
- **Flask Web Server**: RESTful API with CORS support
- **SQLite Database**: User management and data persistence
- **Enhanced Rule-Based Engine**: Plant recommendation logic
- **Chatbot Integration**: Agricultural assistance AI

**Key Modules**:
- `app.py`: Main Flask application entry point
- `api/routes.py`: API endpoint definitions
- `database.py`: SQLite database operations
- `user_management.py`: User data and session management
- `ml_models/enhanced_rule_based.py`: Recommendation engine
- `bot.py`: Chatbot functionality

**API Endpoints**:
- `/api/plants/signup`: User registration
- `/api/plants/login`: User authentication
- `/api/plants/user-data/{username}`: User progress retrieval
- `/api/plants/save-sensor-values`: Sensor data storage
- `/api/plants/save-plant-selection`: Plant choice storage
- `/api/plants/analyze-conditions`: Environmental analysis
- `/api/plants/recommend-by-category`: Category-based recommendations
- `/api/plants/chatbot`: Agricultural AI assistant

**Team Member**: Backend Developer

---

### 3. Frontend Web Application
**Location**: `frontend/`

**Technologies**:
- **HTML5/CSS3/JavaScript**: Modern responsive design
- **Bootstrap 5**: UI framework
- **Font Awesome**: Icon library
- **Session Management**: Local storage-based authentication

**Key Pages**:
- `index.html`: Main dashboard and authentication
- `growth_cycle.html`: Plant growth tracking
- `weekly_schedule.html`: Task scheduling
- `about.html`: System information and usage guide

**Features**:
- User authentication (Login/Signup)
- Real-time sensor data display
- Plant recommendation interface
- Growth cycle visualization
- Weekly schedule management
- Chatbot integration
- Responsive design for all devices

**Team Member**: Frontend Developer

---

### 4. Data Management Layer
**Components**:
- **SQLite Database**: Primary storage (`plant_recommendation.db`)
- **JSON Files**: Legacy data backup (`data/` folder)
- **CSV Data**: Plant information database (`Plant_Recommendation.csv`)

**Data Flow**:
1. ESP32 sensors → Backend API → Database
2. Database → Frontend → User Interface
3. User interactions → Backend → Database updates

**Team Member**: Data Analyst

---

## 🚀 Key Features

### 1. Smart Plant Recommendations
- **Environmental Analysis**: Temperature, humidity, soil moisture assessment
- **Rule-Based Engine**: Expert agricultural knowledge integration
- **Personalized Suggestions**: Based on user type (Farmer/Gardener)
- **Category Filtering**: Cereal, Vegetable, Fruit, Herb categories

### 2. Real-Time Monitoring
- **Live Sensor Data**: ESP32 → Web Dashboard
- **Historical Tracking**: Weekly progress monitoring
- **Visual Analytics**: Growth cycle visualization
- **Alert System**: Environmental condition warnings

### 3. User Management
- **Role-Based Access**: Farmer vs Gardener interfaces
- **Progress Tracking**: Complete journey monitoring
- **Session Management**: Secure authentication
- **Data Persistence**: Cross-session continuity

### 4. Agricultural AI Assistant
- **Domain-Specific Chatbot**: Agricultural expertise
- **Multilingual Support**: Hindi/English responses
- **Contextual Help**: Stage-specific guidance
- **Developer Information**: System transparency

---

## 🔧 Technical Specifications

### ESP32 Hardware Configuration
```cpp
// Pin Configuration
#define DHTPIN 23          // DHT11 Temperature/Humidity
#define SOIL_MOISTURE_PIN 34 // Soil Moisture Sensor

// Display Configuration
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1

// WiFi Configuration
const char* ssid = "Net 001";
const char* password = "Ssim786@#";
```

### Backend Dependencies
```
flask==2.3.3
flask-cors==4.0.0
python-dotenv==1.0.0
google-generativeai==0.3.2
numpy==1.24.3
scikit-learn==1.3.0
joblib==1.3.2
pandas==2.0.3
Pillow==10.0.0
```

### Frontend Technologies
- **Bootstrap 5.1.3**: Responsive UI framework
- **Font Awesome 6.0**: Icon library
- **Vanilla JavaScript**: No framework dependencies
- **Local Storage**: Client-side data persistence

---

## 📊 Database Schema

### Users Table
```sql
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    user_type TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_login TEXT
);
```

### User Progress Table
```sql
CREATE TABLE user_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    current_stage TEXT NOT NULL,
    sensor_values TEXT,
    selected_plant TEXT,
    field_size REAL,
    field_unit TEXT,
    growth_cycle_data TEXT,
    weekly_schedules TEXT,
    current_week INTEGER,
    last_activity TEXT,
    FOREIGN KEY (username) REFERENCES users(username)
);
```

### Weekly Schedules Table
```sql
CREATE TABLE weekly_schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    week_number INTEGER NOT NULL,
    schedule_data TEXT NOT NULL,
    photo_data TEXT,
    analysis TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (username) REFERENCES users(username)
);
```

---

## 🔄 User Workflow

### 1. Registration & Login
1. User selects role (Farmer/Gardener)
2. Creates account with email/password
3. System initializes user progress tracking
4. Login redirects to personalized dashboard

### 2. Environmental Data Input
1. Manual sensor value entry
2. OR automatic ESP32 sensor data fetch
3. System analyzes conditions
4. Provides suitability assessment

### 3. Plant Selection
1. Browse plant categories
2. View personalized recommendations
3. Select suitable plant
4. Specify field size (acres/square meters/pots)

### 4. Growth Monitoring
1. View complete growth cycle timeline
2. Track weekly progress
3. Upload photos for analysis
4. Receive AI-powered insights

### 5. Schedule Management
1. Get weekly task recommendations
2. Track completed activities
3. Monitor plant development
4. Plan future agricultural activities

---

## 🔌 Integration Points

### ESP32 ↔ Backend API
- **Endpoint**: `http://ESP32_IP/sensor-data`
- **Method**: HTTP GET with JSON response
- **Data Format**: Temperature, Humidity, Soil Moisture, Timestamp
- **CORS**: Enabled for cross-origin requests

### Frontend ↔ Backend API
- **Base URL**: `http://localhost:5000/api/plants`
- **Authentication**: Session-based with local storage
- **Data Format**: JSON requests/responses
- **Error Handling**: Comprehensive error messaging

### Database Integration
- **Primary Storage**: SQLite for user data
- **Backup System**: JSON files for legacy support
- **Migration Path**: JSON → SQLite conversion available

---

## 🛠️ Development Setup

### Backend Setup
```bash
cd backend
pip install -r requirements.txt
python app.py
```

### Frontend Setup
```bash
cd frontend
python -m http.server 8000
```

### ESP32 Setup
```bash
cd Plant_Recommendation_Project
pio run --target upload
```

### Environment Variables
```
# .env file in root directory
FLASK_ENV=development
DATABASE_URL=sqlite:///plant_recommendation.db
```

---

## 🔒 Security Features

### Authentication
- **Password Hashing**: SHA-256 encryption
- **Session Management**: 24-hour expiration
- **CORS Configuration**: Domain-specific access control
- **Input Validation**: Comprehensive data sanitization

### Data Protection
- **SQL Injection Prevention**: Parameterized queries
- **XSS Protection**: Input sanitization
- **CSRF Protection**: Token-based validation
- **Secure Headers**: HTTP security headers

---

## 📱 Responsive Design

### Mobile Optimization
- **Bootstrap Grid**: Responsive layout system
- **Touch Interface**: Mobile-friendly controls
- **Viewport Meta**: Proper mobile scaling
- **Performance**: Optimized loading times

### Cross-Device Support
- **Desktop**: Full-featured interface
- **Tablet**: Adaptive layout
- **Mobile**: Streamlined experience
- **Progressive Enhancement**: Core functionality everywhere

---

## 🚀 Deployment Architecture

### Development Environment
- **Frontend**: `http://localhost:8000`
- **Backend**: `http://localhost:5000`
- **ESP32**: Local WiFi network
- **Database**: Local SQLite file

### Production Considerations
- **Web Server**: Nginx/Apache frontend
- **API Server**: Gunicorn/WSGI backend
- **Database**: PostgreSQL/MySQL upgrade path
- **ESP32**: Static IP configuration

---

## 🔄 Future Enhancements

### Planned Features
1. **Machine Learning Integration**: Advanced predictive models
2. **Mobile Application**: React Native app
3. **Weather API Integration**: Real-time weather data
4. **Image Recognition**: Plant disease detection
5. **Multi-Language Support**: International expansion
6. **IoT Sensor Expansion**: pH, light, nutrients
7. **Automated Irrigation**: Smart watering systems
8. **Market Integration**: Price tracking and sales

### Scalability Plans
1. **Cloud Database**: AWS/Azure migration
2. **Microservices**: API decomposition
3. **Load Balancing**: High availability setup
4. **CDN Integration**: Global content delivery
5. **Monitoring**: Application performance tracking

---

## 👥 Team Contributions

### Project Management
- **Version Control**: Git-based development
- **Documentation**: Comprehensive README and code comments
- **Testing**: Unit and integration testing
- **Deployment**: Automated CI/CD pipeline

### Collaboration
- **Code Reviews**: Peer programming practices
- **Knowledge Sharing**: Technical documentation
- **Skill Development**: Cross-training opportunities
- **Innovation**: Continuous improvement mindset

---

## 📞 Support & Contact

### Technical Support
- **Documentation**: Inline code comments
- **Error Handling**: User-friendly messages
- **Debug Tools**: Console logging system
- **Help System**: Integrated chatbot assistance

### Developer Information
- **Project Repository**: Local Git repository
- **Issue Tracking**: Development task management
- **Knowledge Base**: Agricultural expertise integration
- **Community**: Open-source contribution welcome

---

## 📄 License & Legal

### Usage Rights
- **Educational Purpose**: Learning and development
- **Agricultural Focus**: Farming improvement technology
- **Open Source**: Community collaboration encouraged
- **Attribution**: Credit to original contributors

### Data Privacy
- **User Protection**: Personal data security
- **Local Storage**: No cloud data transmission
- **Transparency**: Clear data usage policies
- **Control**: User data deletion rights

---

*This documentation represents the complete AgriMate system as of December 2025. For the most current updates and contributions, please refer to the project repository.*
