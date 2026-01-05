from flask import Flask, jsonify, request
from flask_cors import CORS
import os
from dotenv import load_dotenv

# Import modules
from api import routes
from ml_models.enhanced_rule_based import EnhancedRuleBasedEngine
from bot import get_chatbot_response

# Load environment variables from root directory
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(__file__)), '.env'))

app = Flask(__name__)
CORS(app, origins=['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5500', 'http://127.0.0.1:5500', 'http://localhost:8000', 'http://127.0.0.1:8000', 'http://localhost:*', 'http://127.0.0.1:*'], supports_credentials=True)

# Initialize Enhanced Rule-Based recommendation engine
rec_engine = EnhancedRuleBasedEngine()

# Store recommendation engine in app context
app.rec_engine = rec_engine

# Setup routes
routes.setup_routes(app)

@app.route('/api/chatbot', methods=['POST'])
def chatbot_endpoint():
    """AgriMate chatbot endpoint"""
    try:
        data = request.get_json()
        if not data or 'message' not in data:
            return jsonify({
                'success': False,
                'error': 'Message is required'
            }), 400
        
        user_message = data['message']
        user_id = data.get('user_id', 'anonymous')
        response = get_chatbot_response(user_message, user_id)
        
        return jsonify({
            'success': True,
            'response': response
        }), 200
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/chatbot/history/<user_id>', methods=['GET'])
def get_chat_history_endpoint(user_id):
    """Get chat history for a user"""
    try:
        history = get_chat_history(user_id)
        return jsonify({
            'success': True,
            'history': history
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/chatbot/history/<user_id>', methods=['DELETE'])
def clear_chat_history_endpoint(user_id):
    """Clear chat history for a user"""
    try:
        clear_chat_history(user_id)
        return jsonify({
            'success': True,
            'message': 'Chat history cleared successfully'
        }), 200
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/')
def health_check():
    return jsonify({
        'status': 'active',
        'service': 'Plant Recommendation System',
        'version': '1.0.0'
    })

@app.route('/favicon.ico')
def favicon():
    """Return favicon to avoid 404 errors"""
    return '', 204  # No content response

if __name__ == "__main__":
    print("Starting Plant Recommendation System...")
    print("\nAPI endpoint available at http://localhost:5000")
    app.run(host="0.0.0.0", port=5000, debug=True)
