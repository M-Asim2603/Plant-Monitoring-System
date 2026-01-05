import os
import csv
import json
import google.generativeai as genai
from flask import Blueprint, request, current_app, jsonify, session
from growth_cycle import GrowthCycleManager
from weekly_schedule import WeeklyScheduleManager
from user_management import UserManager
from database import DatabaseManager
from bot import AgriMateBot

# Create blueprint
plant_bp = Blueprint('plants', __name__, url_prefix='/api/plants')

# Initialize growth cycle manager
growth_manager = GrowthCycleManager()

# Initialize weekly schedule manager
schedule_manager = WeeklyScheduleManager()

# Initialize database and user managers
db_manager = DatabaseManager()
user_manager = UserManager()
user_manager.db_manager = db_manager  # Inject database manager into user manager

# Initialize AgriMate bot - force reload
import importlib
import bot
importlib.reload(bot)
agri_bot = bot.AgriMateBot()

# Initialize Gemini AI
try:
    genai.configure(api_key=os.getenv('GEMINI_API_KEY'))
    gemini_model = genai.GenerativeModel('gemini-2.5-flash-lite')
    print("Gemini AI initialized successfully")
except Exception as e:
    print(f"Error initializing Gemini AI: {e}")
    gemini_model = None


def load_plant_data():
    """Load plant data from CSV"""
    csv_path = os.path.join(os.path.dirname(__file__), '../../Plant_Recommendation.csv')
    plants = []
    try:
        with open(csv_path, 'r', encoding='utf-8') as file:
            reader = csv.DictReader(file)
            plants = list(reader)
    except Exception as e:
        print(f"Error loading plant data: {e}")
    return plants

# ==================== PLANT ROUTES ====================

@plant_bp.route('/types', methods=['GET'])
def get_plant_types():
    """Get all plant types from Plant_Recommendation.csv"""
    plants = load_plant_data()
    
    # Group crops by categories
    categories = {}
    for plant in plants:
        category = plant['plant_type']
        if category not in categories:
            categories[category] = []
        categories[category].append(plant['english_name'])
    
    # Remove empty categories
    categories = {k: v for k, v in categories.items() if v}
    
    # Return in format expected by frontend
    return jsonify({
        'plant_types': list(categories.keys()),
        'categories': categories,
        'total_crops': len(plants),
        'all_crops': [p['english_name'] for p in plants]
    }), 200

@plant_bp.route('/all', methods=['GET'])
def get_all_plants():
    """Get all available plants from Plant_Recommendation.csv"""
    try:
        plants = load_plant_data()
        
        plant_list = []
        for plant in plants:
            plant_list.append({
                'name': plant['english_name'],
                'category': plant['plant_type'],
                'min_temp': float(plant['min_temp']),
                'max_temp': float(plant['max_temp']),
                'min_moisture': float(plant['min_moisture'])
            })
        
        return jsonify({
            'plants': plant_list,
            'total_plants': len(plant_list)
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@plant_bp.route('/<plant_name>', methods=['GET'])
def get_plant_details(plant_name):
    """Get detailed information about a specific plant"""
    try:
        plants = load_plant_data()
        
        # Find the plant by name (case-insensitive)
        plant_data = None
        for plant in plants:
            if plant['english_name'].lower() == plant_name.lower():
                plant_data = plant
                break
        
        if not plant_data:
            return jsonify({
                'success': False,
                'error': f'Plant "{plant_name}" not found'
            }), 404
        
        return jsonify({
            'success': True,
            'plant': {
                'name': plant_data['english_name'],
                'urdu_name': plant_data['urdu_name'],
                'scientific_name': plant_data['scientific_name'],
                'category': plant_data['plant_type'],
                'min_temp': float(plant_data['min_temp']),
                'max_temp': float(plant_data['max_temp']),
                'min_moisture': float(plant_data['min_moisture']),
                'soil_type': plant_data.get('soil_type', 'Not specified'),
                'season': plant_data.get('season', 'Not specified'),
                'region': plant_data.get('region', 'Not specified'),
                'sunlight_hours': plant_data.get('sunlight_hours', 'Not specified')
            }
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/analyze-conditions', methods=['POST'])
def analyze_conditions():
    """
    Analyze IoT sensor values and suggest best plant categories
    Required fields: temperature, humidity, moisture
    """
    data = request.json
    if not data or not all(key in data for key in ['temperature', 'humidity', 'moisture']):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide temperature, humidity, and moisture.'
        }), 400
    
    try:
        analysis = current_app.rec_engine.analyze_conditions(
            temp=data['temperature'],
            humidity=data['humidity'],
            moisture=data['moisture']
        )
        
        return jsonify({
            'success': True,
            'current_conditions': {
                'temperature': data['temperature'],
                'humidity': data['humidity'],
                'moisture': data['moisture']
            },
            'recommended_categories': analysis,
            'available_categories': current_app.rec_engine.get_available_categories()
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/recommend-by-category', methods=['POST'])
def recommend_by_category():
    """
    Get plant recommendations for specific category based on IoT values
    Required fields: temperature, humidity, moisture, plant_category
    """
    data = request.json
    required_fields = ['temperature', 'humidity', 'moisture', 'plant_category']
    
    if not data or not all(key in data for key in required_fields):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide temperature, humidity, moisture, and plant_category.'
        }), 400
    
    try:
        recommendations = current_app.rec_engine.recommend_by_category(
            temp=data['temperature'],
            humidity=data['humidity'],
            moisture=data['moisture'],
            plant_category=data['plant_category']
        )
        
        return jsonify({
            'success': True,
            'conditions': {
                'temperature': data['temperature'],
                'humidity': data['humidity'],
                'moisture': data['moisture']
            },
            'category': data['plant_category'],
            'recommendations': recommendations,
            'count': len(recommendations)
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/select-plant', methods=['POST'])
def select_plant():
    """
    Handle plant selection and prepare for field size input
    Required fields: plant_name, plant_category, user_type
    """
    data = request.json
    required_fields = ['plant_name', 'plant_category', 'user_type']
    
    if not data or not all(key in data for key in required_fields):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide plant_name, plant_category, and user_type.'
        }), 400
    
    try:
        # Get plant details
        plants = load_plant_data()
        plant_data = None
        for plant in plants:
            if plant['english_name'].lower() == data['plant_name'].lower():
                plant_data = plant
                break
        
        if not plant_data:
            return jsonify({
                'success': False,
                'error': f'Plant "{data["plant_name"]}" not found'
            }), 404
        
        return jsonify({
            'success': True,
            'plant': {
                'name': plant_data['english_name'],
                'urdu_name': plant_data['urdu_name'],
                'scientific_name': plant_data['scientific_name'],
                'category': plant_data['plant_type']
            },
            'user_type': data['user_type'],
            'next_step': 'field_size_input',
            'field_size_options': {
                'farmer': 'acres',
                'gardener': 'pots or square meters'
            }
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/growth-cycle', methods=['POST'])
def get_growth_cycle():
    """
    Get comprehensive growth cycle information for selected plant
    Required fields: plant_name, plant_category, field_size, field_unit, user_type
    """
    data = request.json
    required_fields = ['plant_name', 'plant_category', 'field_size', 'field_unit', 'user_type']
    
    if not data or not all(key in data for key in required_fields):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide plant_name, plant_category, field_size, field_unit, and user_type.'
        }), 400
    
    try:
        # Get growth cycle data
        growth_data = growth_manager.get_growth_cycle_data(
            plant_name=data['plant_name'],
            plant_category=data['plant_category'],
            field_size=data['field_size'],
            field_unit=data['field_unit'],
            user_type=data['user_type']
        )
        
        return jsonify({
            'success': True,
            'growth_cycle': growth_data,
            'plant_info': {
                'name': data['plant_name'],
                'category': data['plant_category'],
                'field_size': data['field_size'],
                'field_unit': data['field_unit'],
                'user_type': data['user_type']
            }
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/weekly-schedule', methods=['POST'])
def get_weekly_schedule():
    """
    Get weekly schedule for plant care
    Required fields: plant_name, plant_category, field_size, field_unit, user_type, week_number
    Optional: previous_week_analysis (for week 2+), sensor_values (for week 1)
    """
    try:
        data = request.get_json()
        print(f"Weekly schedule request data: {data}")
        
        # Validate required fields
        required_fields = ['plant_name', 'plant_category', 'field_size', 'field_unit', 'user_type', 'week_number']
        for field in required_fields:
            if field not in data:
                return jsonify({
                    'success': False,
                    'error': f'Missing required field: {field}'
                }), 400
        
        # Validate week-specific data
        week_number = data['week_number']
        if week_number == 1:
            if 'sensor_values' not in data:
                return jsonify({
                    'success': False,
                    'error': 'Week 1 requires sensor_values'
                }), 400
        else:
            if 'previous_week_analysis' not in data:
                return jsonify({
                    'success': False,
                    'error': f'Week {week_number} requires previous_week_analysis'
                }), 400
        
        # Get schedule data
        if week_number == 1:
            schedule_data = schedule_manager.generate_weekly_schedule(
                plant_name=data['plant_name'],
                plant_category=data['plant_category'],
                field_size=data['field_size'],
                field_unit=data['field_unit'],
                user_type=data['user_type'],
                week_number=week_number,
                sensor_values=data['sensor_values']
            )
        else:
            schedule_data = schedule_manager.generate_weekly_schedule(
                plant_name=data['plant_name'],
                plant_category=data['plant_category'],
                field_size=data['field_size'],
                field_unit=data['field_unit'],
                user_type=data['user_type'],
                week_number=week_number,
                previous_week_analysis=data['previous_week_analysis']
            )
        
        return jsonify({
            'success': True,
            'schedule': schedule_data,
            'plant_info': {
                'name': data['plant_name'],
                'category': data['plant_category'],
                'field_size': data['field_size'],
                'field_unit': data['field_unit'],
                'user_type': data['user_type'],
                'week_number': data['week_number']
            }
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

# Growth cycle endpoints
@plant_bp.route('/save-growth-cycle', methods=['POST'])
def save_growth_cycle():
    try:
        data = request.get_json()
        username = data.get('username')
        plant_name = data.get('plant_name')
        plant_category = data.get('plant_category')
        field_size = data.get('field_size')
        field_unit = data.get('field_unit')
        user_type = data.get('user_type')
        growth_cycle_data = data.get('growth_cycle_data')
        
        if not all([username, plant_name, plant_category, field_size, field_unit, user_type, growth_cycle_data]):
            return jsonify({'success': False, 'error': 'Missing required fields'}), 400
        
        result = db_manager.save_growth_cycle(
            username, plant_name, plant_category, 
            field_size, field_unit, user_type, growth_cycle_data
        )
        
        if result['success']:
            return jsonify({'success': True}), 200
        else:
            return jsonify({'success': False, 'error': result['error']}), 500
            
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@plant_bp.route('/get-growth-cycle', methods=['POST'])
def get_saved_growth_cycle():
    try:
        data = request.get_json()
        username = data.get('username')
        plant_name = data.get('plant_name')
        plant_category = data.get('plant_category')
        field_size = data.get('field_size')
        field_unit = data.get('field_unit')
        user_type = data.get('user_type')
        
        if not all([username, plant_name, plant_category, field_size, field_unit, user_type]):
            return jsonify({'success': False, 'error': 'Missing required fields'}), 400
        
        result = db_manager.get_growth_cycle(
            username, plant_name, plant_category,
            field_size, field_unit, user_type
        )
        
        if result['success']:
            return jsonify({
                'success': True,
                'growth_cycle_data': result['growth_cycle_data']
            }), 200
        else:
            return jsonify({'success': False, 'error': result['error']}), 404
            
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/analyze-plant-image', methods=['POST'])
def analyze_plant_image():
    """
    Analyze plant image for growth progress
    Required fields: image_data (base64), plant_name, week_number
    """
    data = request.json
    required_fields = ['image_data', 'plant_name', 'week_number']
    
    if not data or not all(key in data for key in required_fields):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide image_data, plant_name, and week_number.'
        }), 400
    
    try:
        analysis_data = schedule_manager.analyze_plant_image(
            image_data=data['image_data'],
            plant_name=data['plant_name'],
            week_number=data['week_number']
        )
        
        return jsonify({
            'success': True,
            'analysis': analysis_data,
            'plant_info': {
                'name': data['plant_name'],
                'week_number': data['week_number']
            }
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

# User Management Endpoints
@plant_bp.route('/signup', methods=['POST'])
def signup():
    """Register a new user"""
    data = request.json
    required_fields = ['username', 'email', 'password', 'user_type']
    
    if not data or not all(key in data for key in required_fields):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide username, email, password, and user_type.'
        }), 400
    
    try:
        result = user_manager.signup(
            username=data['username'],
            email=data['email'],
            password=data['password'],
            user_type=data['user_type']
        )
        
        if result['success']:
            return jsonify(result), 201
        else:
            return jsonify(result), 400
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/login', methods=['POST'])
def login():
    """Login user"""
    data = request.json
    required_fields = ['username', 'password']
    
    if not data or not all(key in data for key in required_fields):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide username and password.'
        }), 400
    
    try:
        result = user_manager.login(
            username=data['username'],
            password=data['password']
        )
        
        if result['success']:
            return jsonify(result), 200
        else:
            return jsonify(result), 401
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/chatbot', methods=['POST'])
def chatbot_response():
    """Chatbot endpoint for agriculture questions"""
    try:
        data = request.json
        if not data or 'message' not in data:
            return jsonify({
                'success': False,
                'error': 'Message is required'
            }), 400
        
        user_message = data['message']
        
        # Use AgriMate bot with Gemini API
        bot_response = agri_bot.get_response(user_message)
        
        return jsonify({
            'success': True,
            'response': bot_response
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/user-data/<username>', methods=['GET'])
def get_user_data(username):
    """Get user's progress data"""
    try:
        result = user_manager.get_user_data(username)
        
        if result['success']:
            return jsonify(result), 200
        else:
            return jsonify(result), 404
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/user-progress/<username>', methods=['GET'])
def get_user_progress(username):
    """Get complete user progress for resuming"""
    try:
        result = user_manager.get_user_data(username)
        
        if result['success']:
            return jsonify(result), 200
        else:
            return jsonify(result), 404
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/save-sensor-values', methods=['POST'])
def save_sensor_values():
    """Save sensor values for user"""
    data = request.json
    required_fields = ['username', 'sensor_values']
    
    if not data or not all(key in data for key in required_fields):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide username and sensor_values.'
        }), 400
    
    try:
        result = user_manager.save_sensor_values(
            username=data['username'],
            sensor_values=data['sensor_values']
        )
        
        if result['success']:
            return jsonify(result), 200
        else:
            return jsonify(result), 400
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/save-plant-selection', methods=['POST'])
def save_plant_selection():
    """Save plant selection for user"""
    data = request.json
    required_fields = ['username', 'plant_data']
    
    if not data or not all(key in data for key in required_fields):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide username and plant_data.'
        }), 400
    
    try:
        result = user_manager.save_plant_selection(
            username=data['username'],
            plant_data=data['plant_data']
        )
        
        if result['success']:
            return jsonify(result), 200
        else:
            return jsonify(result), 400
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/save-field-size', methods=['POST'])
def save_field_size():
    """Save field size for user"""
    data = request.json
    required_fields = ['username', 'field_size', 'field_unit']
    
    if not data or not all(key in data for key in required_fields):
        return jsonify({
            'success': False,
            'error': 'Missing required fields. Please provide username, field_size, and field_unit.'
        }), 400
    
    try:
        result = user_manager.save_field_size(
            username=data['username'],
            field_size=data['field_size'],
            field_unit=data['field_unit']
        )
        
        if result['success']:
            return jsonify(result), 200
        else:
            return jsonify(result), 400
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/reset-progress', methods=['POST'])
def reset_user_progress():
    """Reset user progress to start new plant cycle"""
    data = request.json
    
    if not data or 'username' not in data:
        return jsonify({
            'success': False,
            'error': 'Username is required'
        }), 400
    
    try:
        result = user_manager.reset_user_progress(data['username'])
        
        if result['success']:
            return jsonify(result), 200
        else:
            return jsonify(result), 400
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/save-weekly-schedule', methods=['POST'])
def save_weekly_schedule():
    """Save weekly schedule to database"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({'success': False, 'error': 'No data provided'}), 400
        
        username = data.get('username')
        week_number = data.get('week_number')
        schedule_data = data.get('schedule_data')
        
        if not username or not week_number or not schedule_data:
            return jsonify({'success': False, 'error': 'Missing required fields'}), 400
        
        # Save weekly schedule to database
        result = db_manager.save_weekly_schedule(username, week_number, schedule_data)
        
        if result['success']:
            return jsonify({'success': True})
        else:
            return jsonify({'success': False, 'error': result['error']}), 500
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/delete-user-progress/<username>', methods=['DELETE'])
def delete_user_progress(username):
    """Delete all user progress records"""
    try:
        result = db_manager.delete_user_progress(username)
        if result['success']:
            return jsonify({'success': True, 'message': 'User progress deleted successfully'})
        else:
            return jsonify({'success': False, 'error': result['error']}), 500
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@plant_bp.route('/delete-growth-cycles/<username>', methods=['DELETE'])
def delete_growth_cycles(username):
    """Delete all growth cycle records for user"""
    try:
        result = db_manager.delete_growth_cycles(username)
        if result['success']:
            return jsonify({'success': True, 'message': 'Growth cycles deleted successfully'})
        else:
            return jsonify({'success': False, 'error': result['error']}), 500
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@plant_bp.route('/delete-weekly-schedules/<username>', methods=['DELETE'])
def delete_weekly_schedules(username):
    """Delete all weekly schedule records for user"""
    try:
        result = db_manager.delete_weekly_schedules(username)
        if result['success']:
            return jsonify({'success': True, 'message': 'Weekly schedules deleted successfully'})
        else:
            return jsonify({'success': False, 'error': result['error']}), 500
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500

@plant_bp.route('/weekly-schedules/<username>/<plant_name>', methods=['GET'])
def get_weekly_schedules(username, plant_name):
    """Get all weekly schedules for a user and plant"""
    try:
        result = db_manager.get_weekly_schedules(username)
        
        if result['success']:
            # Convert dictionary to array format expected by frontend
            schedules_dict = result['schedules']
            schedules_array = []
            
            for week_number, schedule_data in schedules_dict.items():
                # Filter by plant name if needed
                if plant_name and schedule_data.get('plant_name') == plant_name:
                    schedules_array.append({
                        'week_number': int(week_number),
                        'schedule_data': schedule_data
                    })
                elif not plant_name:
                    schedules_array.append({
                        'week_number': int(week_number),
                        'schedule_data': schedule_data
                    })
            
            return jsonify({
                'success': True,
                'schedules': schedules_array
            }), 200
        else:
            return jsonify({'success': False, 'error': result['error']}), 404
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@plant_bp.route('/save-user-progress', methods=['POST'])
def save_user_progress():
    """Save user progress to database"""
    try:
        data = request.get_json()
        if not data:
            return jsonify({'success': False, 'error': 'No data provided'}), 400
        
        username = data.get('username')
        progress_data = data.get('progress_data', {})
        
        if not username:
            return jsonify({'success': False, 'error': 'Username is required'}), 400
        
        # Save progress to database
        result = db_manager.save_user_progress(username, progress_data)
        
        if result['success']:
            return jsonify({'success': True})
        else:
            return jsonify({'success': False, 'error': result['error']}), 500
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

def setup_routes(app):
    """Setup all API routes"""
    # Register blueprints
    app.register_blueprint(plant_bp)
