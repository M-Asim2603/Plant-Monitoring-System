import os
import google.generativeai as genai
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

class AgriMateBot:
    def __init__(self):
        """Initialize AgriMate chatbot with Gemini API"""
        # Initialize Gemini API
        api_key = os.getenv('GEMINI_API_KEY')
        if api_key:
            genai.configure(api_key=api_key)
            self.model = genai.GenerativeModel('gemini-2.5-flash-lite')
            self.gemini_available = True
        else:
            self.gemini_available = False
            print("Warning: Gemini API key not found. Using fallback responses.")
        
        # Agriculture keywords for filtering - more specific to avoid false positives
        self.agriculture_keywords = [
            'kheti', 'farming', 'fasal', 'crop', 'poudhary', 'gardening',
            'beej', 'seed', 'paudha', 'plant', 'phal', 'fruit', 'sabzi', 'vegetable',
            'gandum', 'wheat', 'chawal', 'rice', 'kapas', 'cotton', 'ganna', 'sugarcane',
            'makai', 'maize', 'jau', 'barley', 'dal', 'lentils', 'masoor', 'moong',
            'tamatar', 'tomato', 'aloo', 'potato', 'pyaz', 'onion', 'mirch', 'chilli',
            'bhindi', 'okra', 'baingan', 'brinjal', 'palak', 'spinach', 'dhania', 'coriander',
            'phool', 'flower', 'rose', 'gainda', 'marigold', 'chameli', 'jasmine',
            'khad', 'fertilizer', 'urea', 'dap', 'npk', 'compost', 'vermicompost',
            'pani', 'water', 'irrigation', 'sirki', 'drip', 'sprinkler', 'tube-well',
            'kisan', 'farmer', 'khetihar', 'agriculture', 'farm', 'nursery', 'greenhouse',
            'mausam', 'weather', 'baarish', 'rain', 'temperature', 'garmi', 'sardi',
            'season', 'spring', 'winter', 'summer', 'monsoon', 'climate',
            'dawai', 'medicine', 'pesticide', 'insecticide', 'herbicide', 'rog', 'disease',
            'boein', 'planting', 'katni', 'harvesting', 'ugana', 'growing', 'lagana',
            'soil', 'mitti', 'zameen', 'organic', 'natural', 'chemical',
            'trailer', 'tractor', 'machine', 'tool', 'equipment', 'technology',
            'pakistan', 'punjab', 'sindh', 'kpk', 'balochistan', 'islamabad', 'lahore',
            'karachi', 'faisalabad', 'multan', 'peshawar', 'quetta', 'hyderabad',
            'local', 'desi', 'hybrid', 'improved', 'quality', 'variety', 'breed'
        ]
        
                
            
    def is_agriculture_related(self, message: str) -> bool:
        """Check if message is related to agriculture"""
        message_lower = message.lower()
        return any(keyword in message_lower for keyword in self.agriculture_keywords)
    
    def get_gemini_response(self, message: str) -> Optional[str]:
        """Get response from Gemini API"""
        if not self.gemini_available:
            return None
        
        try:
            prompt = f"Pakistan agriculture question: {message}. Short Hinglish answer:"
            
            response = self.model.generate_content(prompt)
            return response.text.strip()
        except Exception as e:
            print(f"Gemini API error: {e}")
            return None
    
        
        
    def get_response(self, message: str, user_id: str = None) -> str:
        """Main method to get chatbot response"""
        # Check for developer question
        normalized_message = message.lower().strip()
        developer_keywords = [
            'who develop', 'who developed', 'who made you', 'who created you',
            'tujay kis', 'tujhe kis', 'kis ne banaya', 'kis nay banaya', 
            'kis na bnaya', 'kis ne bnaya'
        ]
        
        if any(keyword in normalized_message for keyword in developer_keywords):
            return 'Mujay ek group of agriculture enthusiasts ne mil kar banaya hai \uD83C\uDF31\nSab ne apna dimaag aur skills ek jagah laga kar mujhe develop kiya.\n\nAsim ne mera plant recommendation system aur weekly care schedule ka idea design kiya.\nRaheeb ne mera backend, user sessions aur APIs handle ki, taake main smoothly kaam kar sakoon.\nFahad ne mujhe ek khoobsurat, realistic aur user-friendly front-end design diya.\n\nin sab ne mil kar mujhe is liye banaya hai taake farming aur plant care ko smart aur asaan banaya ja sake \uD83C\uDF3F'
        
        # Check if message is agriculture-related
        if not self.is_agriculture_related(message):
            return "Uqat me raho, zyada free na ho. Sirf agriculture ka pooch"
        
        # Use only Gemini API - no fallback system
        if not self.gemini_available:
            return "API service unavailable. Please contact admin."
        
        gemini_response = self.get_gemini_response(message)
        if gemini_response:
            return gemini_response
        else:
            return "Service temporarily unavailable. Try again later."

# Global instance
agrimate_bot = AgriMateBot()

def get_chatbot_response(message: str, user_id: str = None) -> str:
    """Function to get chatbot response - can be imported in other modules"""
    return agrimate_bot.get_response(message, user_id)
