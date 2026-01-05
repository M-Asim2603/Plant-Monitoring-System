import os
import json
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

class GrowthCycleManager:
    def __init__(self):
        self.gemini_api_key = os.getenv('GEMINI_API_KEY')
        if self.gemini_api_key:
            genai.configure(api_key=self.gemini_api_key)
            self.model = genai.GenerativeModel('gemini-2.5-flash-lite')
            print("Gemini API initialized for growth cycle data")
        else:
            print("Warning: GEMINI_API_KEY not found in environment variables")
            self.model = None
    
    def get_growth_cycle_data(self, plant_name, plant_category, field_size, field_unit, user_type):
        """
        Get comprehensive growth cycle data for selected plant
        
        Args:
            plant_name: Name of the selected plant
            plant_category: Category of the plant
            field_size: Size of the field
            field_unit: Unit of field size (acres, pots, square_meters)
            user_type: farmer or gardener
        
        Returns:
            Dictionary with growth cycle information
        """
        if not self.model:
            return self._get_fallback_data(plant_name, plant_category, field_size, field_unit, user_type)
        
        try:
            # Create prompt for Gemini API
            prompt = self._create_growth_prompt(plant_name, plant_category, field_size, field_unit, user_type)
            
            # Generate response
            response = self.model.generate_content(prompt)
            
            # Parse the response
            growth_data = self._parse_gemini_response(response.text, plant_name)
            
            return growth_data
            
        except Exception as e:
            print(f"Error getting growth data from Gemini: {e}")
            return self._get_fallback_data(plant_name, plant_category, field_size, field_unit, user_type)
    
    def _create_growth_prompt(self, plant_name, plant_category, field_size, field_unit, user_type):
        """Create optimized prompt for Gemini API"""
        
        field_description = f"{field_size} {field_unit}"
        if user_type == "farmer":
            field_description += " (agricultural farm)"
        else:
            field_description += " (home garden)"
        
        prompt = f"""
Provide detailed growth cycle information for {plant_name} ({plant_category}) for a {field_description}.

Return ONLY valid JSON with this exact structure and all the detail in hinglish or used simple roman urdu and location is pakistan  :
{{
    "growth_rate": {{
        "hinglish_description": "growth rate in Hinglish (Hindi written in English script)",
        "days_to_full_productivity": number,
        "stages": [
            {{"stage": "Germination", "days": "X-Y", "description": "brief description in Hinglish"}},
            {{"stage": "Seedling", "days": "X-Y", "description": "brief description in Hinglish"}},
            {{"stage": "Vegetative", "days": "X-Y", "description": "brief description in Hinglish"}},
            {{"stage": "Flowering", "days": "X-Y", "description": "brief description in Hinglish"}},
            {{"stage": "Harvest", "days": "X-Y", "description": "brief description in Hinglish"}}
        ]
    }},
    "water_requirements": {{
        "total_liters": number,
        "total_gallons": number,
        "frequency": "daily/weekly schedule",
        "method": "irrigation method",
        "notes": "important water notes"
    }},
    "seed_requirements": {{
        "quantity": "amount based on {field_size} {field_unit}",
        "variety_recommendation": "best seed varieties with specific names",
        "selection_tips": "how to choose best seeds",
        "planting_instructions": "step-by-step planting guide",
        "seasonal_timing": "best planting time"
    }},
    "fertilizer_requirements": {{
        "organic": [
            {{
                "name": "specific organic fertilizer name (e.g., Cow Dung, Vermicompost, Neem Cake)",
                "quantity": "amount for {field_size} {field_unit}",
                "application_method": "detailed how to apply steps",
                "timing": "when to apply",
                "benefits": "what this fertilizer provides"
            }}
        ],
        "inorganic": [
            {{
                "name": "specific inorganic fertilizer name (e.g., Urea, DAP, NPK 20-20-20)",
                "quantity": "amount for {field_size} {field_unit}",
                "application_method": "detailed how to apply steps",
                "timing": "when to apply",
                "benefits": "what this fertilizer provides"
            }}
        ],
        "schedule": "fertilization schedule"
    }},
    "pesticide_requirements": {{
        "organic": [
            {{
                "name": "specific organic pesticide name (e.g., Neem Oil, Garlic Spray, Tobacco Extract)",
                "quantity": "amount for {field_size} {field_unit}",
                "application_method": "detailed how to apply steps",
                "target_pests": "pests it controls",
                "safety_notes": "safety precautions",
                "preparation": "how to prepare if homemade"
            }}
        ],
        "inorganic": [
            {{
                "name": "specific inorganic pesticide name (e.g., Malathion, Carbaryl, Imidacloprid)",
                "quantity": "amount for {field_size} {field_unit}",
                "application_method": "detailed how to apply steps",
                "target_pests": "pests it controls",
                "safety_notes": "safety precautions",
                "precautions": "detailed safety measures"
            }}
        ],
        "prevention_tips": "pest prevention strategies"
    }}
}}

IMPORTANT:
- Use Hinglish (Hindi written in English script) for growth rate description
- Provide SPECIFIC product names for fertilizers and pesticides
-used simple roman urdu . not hinglish mena roman urdu mean like whatsapp chat. 
-used easy workd that illeterate person also understand. 
- Include detailed application steps
- Calculate quantities based on {field_size} {field_unit}
- Use realistic agricultural data
"""
        
        return prompt
    
    def _parse_gemini_response(self, response_text, plant_name):
        """Parse Gemini response into structured data"""
        try:
            # Try to extract JSON from response
            import re
            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
            
            if json_match:
                json_str = json_match.group(0)
                data = json.loads(json_str)
                
                # Add metadata
                data['plant_name'] = plant_name
                data['data_source'] = 'gemini_api'
                data['generated_at'] = str(datetime.now())
                
                return data
            else:
                raise ValueError("No JSON found in response")
                
        except Exception as e:
            print(f"Error parsing Gemini response: {e}")
            return self._get_fallback_data(plant_name, "", "", "", "")
    
    def _get_fallback_data(self, plant_name, plant_category, field_size, field_unit, user_type):
        """Provide fallback data when API is unavailable"""
        
        # Basic fallback data structure with Hinglish
        fallback_data = {
            'plant_name': plant_name,
            'plant_category': plant_category,
            'field_size': field_size,
            'field_unit': field_unit,
            'user_type': user_type,
            'data_source': 'fallback',
            'growth_rate': {
                'hinglish_description': f'{plant_name} ka growth rate bahut accha hai, yeh quickly badhta hai aur jaldi production deta hai',
                'days_to_full_productivity': 90,
                'stages': [
                    {'stage': 'Germination', 'days': '7-14', 'description': 'Beej se pauda nikalna, yeh starting stage hai'},
                    {'stage': 'Seedling', 'days': '15-30', 'description': 'Chhote paude, unhe dhyan se rakna zaroori hai'},
                    {'stage': 'Vegetative', 'days': '31-60', 'description': 'Paude lamb aur hote hain, patte badhte hain'},
                    {'stage': 'Flowering', 'days': '61-75', 'description': 'Phool aate hain, production ka time shuru hota hai'},
                    {'stage': 'Harvest', 'days': '76-90', 'description': 'Crop ready hai, cutting time aa gaya hai'}
                ]
            },
            'water_requirements': {
                'total_liters': field_size * 1000 if field_unit == 'acres' else field_size * 50,
                'total_gallons': field_size * 264 if field_unit == 'acres' else field_size * 13,
                'frequency': 'Daily watering recommended, subah aur shaam',
                'method': 'Drip irrigation best hai ya spray irrigation',
                'notes': 'Weather ke hisab se paani kam zyada karein'
            },
            'seed_requirements': {
                'quantity': f'{field_size * 2} kg' if field_unit == 'acres' else f'{field_size * 0.1} kg',
                'variety_recommendation': 'Hybrid varieties best hain, jaise modern improved seeds, local varieties bhi acchi hain',
                'selection_tips': 'Healthy mota mota seed chuniye, accha germination rate wala',
                'planting_instructions': 'Seed ko 2-3 inch gehai mein lagayein, proper distance rakhein',
                'seasonal_timing': 'Winter ya summer season mein plant karein, weather dekh kar'
            },
            'fertilizer_requirements': {
                'organic': [
                    {
                        'name': 'Cow Dung Compost (Gobar Khaad)',
                        'quantity': f'{field_size * 5} tons' if field_unit == 'acres' else f'{field_size * 10} kg',
                        'application_method': 'Soil mein mix karein planting se pehle, 15-20 days pehle',
                        'timing': 'Soil preparation time mein daalein aur baad mein bhi use karein',
                        'benefits': 'Soil fertility badhati hai, organic matter milta hai'
                    },
                    {
                        'name': 'Vermicompost (Keet Khaad)',
                        'quantity': f'{field_size * 2} tons' if field_unit == 'acres' else f'{field_size * 5} kg',
                        'application_method': 'Plant ke base mein daalein, light watering karein',
                        'timing': 'Har 30 days mein baar baar use karein',
                        'benefits': 'Micronutrients milte hain, soil structure accha hota hai'
                    }
                ],
                'inorganic': [
                    {
                        'name': 'Urea (Nitrogen Fertilizer)',
                        'quantity': f'{field_size * 50} kg' if field_unit == 'acres' else f'{field_size * 0.5} kg',
                        'application_method': 'Soil mein incorporate karein, irrigation ke baad',
                        'timing': 'Vegetative stage mein 2-3 weeks baad',
                        'benefits': 'Green growth ke liye zaroori, leaves banate hain'
                    },
                    {
                        'name': 'DAP (Diammonium Phosphate)',
                        'quantity': f'{field_size * 30} kg' if field_unit == 'acres' else f'{field_size * 0.3} kg',
                        'application_method': 'Basal application, soil preparation time mein',
                        'timing': 'Planting ke time pe hi use karein',
                        'benefits': 'Root development aur flowering ke liye accha hai'
                    }
                ],
                'schedule': 'Har 4-6 weeks mein fertilizer apply karein, crop stage ke hisab se'
            },
            'pesticide_requirements': {
                'organic': [
                    {
                        'name': 'Neem Oil',
                        'quantity': f'{field_size * 2} liters' if field_unit == 'acres' else f'{field_size * 0.1} liters',
                        'application_method': 'Water mein mix karke spray karein, 2-3% solution',
                        'target_pests': 'Aphids, mites, whiteflies, small insects',
                        'safety_notes': 'Subah ya shaam spray karein, direct sunlight se bachayein',
                        'preparation': 'Neem oil + water + few drops of soap, mix well before spray'
                    },
                    {
                        'name': 'Garlic Chili Spray',
                        'quantity': f'{field_size * 3} liters' if field_unit == 'acres' else f'{field_size * 0.2} liters',
                        'application_method': 'Fresh garlic aur chili paste banakar spray karein',
                        'target_pests': 'Chewing insects, caterpillars, beetles',
                        'safety_notes': 'Natural hai, lekin skin irritation ho sakti hai',
                        'preparation': 'Garlic 10 pods + 5 chilies, grind karke 1 liter water mein mix karein'
                    }
                ],
                'inorganic': [
                    {
                        'name': 'Malathion 50% EC',
                        'quantity': f'{field_size * 1} liters' if field_unit == 'acres' else f'{field_size * 0.05} liters',
                        'application_method': '2ml per liter water mein mix karke spray karein',
                        'target_pests': 'Broad spectrum insects, sucking pests',
                        'safety_notes': 'Gloves pehnein, mask zaroori hai, 15 days rehrai period',
                        'precautions': 'Children aur pets se door rakhein, proper ventilation zaroori'
                    },
                    {
                        'name': 'Carbaryl (Sevin) 4G',
                        'quantity': f'{field_size * 2} kg' if field_unit == 'acres' else f'{field_size * 0.1} kg',
                        'application_method': 'Soil mein broadcast karein ya plant base mein daalein',
                        'target_pests': 'Soil insects, cutworms, beetles',
                        'safety_notes': 'Protective clothing pehen, harvest se 21 days pehle stop karein',
                        'precautions': 'Water bodies se door rakhein, environmental safety important'
                    }
                ],
                'prevention_tips': 'Regular monitoring, crop rotation, resistant varieties use karein'
            }
        }
        
        return fallback_data

# Add datetime import
from datetime import datetime
