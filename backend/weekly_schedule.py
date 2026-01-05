import os
import json
import google.generativeai as genai
from dotenv import load_dotenv
import base64
from datetime import datetime, timedelta

load_dotenv(os.path.join(os.path.dirname(os.path.dirname(__file__)), '.env'))

class WeeklyScheduleManager:
    def __init__(self):
        self.gemini_api_key = os.getenv('GEMINI_API_KEY')
        print(f"Gemini API Key found: {bool(self.gemini_api_key)}")
        print(f"API Key length: {len(self.gemini_api_key) if self.gemini_api_key else 0}")
        print(f"API Key starts with: {self.gemini_api_key[:10] if self.gemini_api_key else 'None'}")
        if self.gemini_api_key:
            genai.configure(api_key=self.gemini_api_key)
            self.model = genai.GenerativeModel('gemini-2.5-flash-lite')
            self.vision_model = genai.GenerativeModel('gemini-2.5-flash-lite')
            print("Gemini API initialized for weekly schedule")
        else:
            print("Warning: GEMINI_API_KEY not found in environment")
            self.model = None
            self.vision_model = None
    
    def get_pakistan_season(self):
        """Get current season in Pakistan"""
        month = datetime.now().month
        
        if month in [12, 1, 2]:
            return "winter"
        elif month in [3, 4, 5]:
            return "spring"
        elif month in [6, 7, 8]:
            return "summer"
        else:  # 9, 10, 11
            return "autumn"
    
    def generate_weekly_schedule(self, plant_name, plant_category, field_size, field_unit, user_type, week_number=1, previous_week_analysis=None, sensor_values=None):
        """
        Generate weekly schedule based on plant and user type
        
        Args:
            plant_name: Name of the plant
            plant_category: Category of the plant
            field_size: Size of field/garden
            field_unit: Unit of field size
            user_type: farmer or gardener
            week_number: Current week number
            previous_week_analysis: Analysis of previous week's image (for week 2+)
            sensor_values: User/ESP sensor values (for week 1)
        
        Returns:
            Dictionary with weekly schedule
        """
        if not self.model:
            raise Exception("Gemini AI model not initialized. Please check API key.")
        
        try:
            # Week 1: Use sensor values from user/ESP
            if week_number == 1 and sensor_values:
                prompt = self._create_week1_schedule_prompt(plant_name, plant_category, field_size, field_unit, user_type, sensor_values)
            # Week 2+: Use previous week photo analysis
            elif week_number > 1 and previous_week_analysis:
                prompt = self._create_week2plus_schedule_prompt(plant_name, plant_category, field_size, field_unit, user_type, week_number, previous_week_analysis)
            else:
                raise Exception(f"Missing required data for week {week_number}")
            
            response = self.model.generate_content(prompt)
            schedule_data = self._parse_schedule_response(response.text, plant_name, week_number)
            return schedule_data
        except Exception as e:
            print(f"Error generating schedule: {e}")
            raise Exception(f"Failed to generate AI schedule: {e}")
    
    def analyze_plant_image(self, image_data, plant_name, week_number):
        """
        Analyze plant image to determine growth progress
        
        Args:
            image_data: Base64 encoded image
            plant_name: Name of the plant
            week_number: Current week number
        
        Returns:
            Analysis result with growth stage and recommendations
        """
        if not self.vision_model:
            return self._get_fallback_image_analysis(plant_name, week_number)
        
        try:
            # Decode image
            image_bytes = base64.b64decode(image_data)
            
            # Create prompt for image analysis
            prompt = f"""
            Analyze this plant image. First verify if it's actually {plant_name} plant.
            
            Check if the photo belongs to {plant_name} plant:
            - If NOT {plant_name}: respond with {{"error": "This photo does not belong to {plant_name} plant", "is_valid_plant": false}}
            - If YES {plant_name}: continue with analysis
            
            If valid {plant_name} plant, analyze growth stage and detect actual growth week:
            
            Respond in JSON format:
            {{
                "is_valid_plant": true/false,
                "plant_match_confidence": "high/medium/low",
                "detected_growth_week": <number 1-12 based on plant appearance>,
                "growth_stage": "seedling/vegetative/flowering/harvest",
                "health_status": "healthy/needs_attention/poor",
                "plant_height_estimate": "height in inches",
                "leaf_condition": "good/yellowing/spots/dry",
                "water_needs": "low/medium/high",
                "next_week_focus": "focus for next week",
                "issues_detected": ["issues found"],
                "recommendations": ["specific recommendations"],
                "growth_mismatch": "none/advanced/delayed"
            }}
            
            Growth week detection:
            - Week 1-2: Small seedling, 2-4 inches
            - Week 3-4: Young plant, 4-8 inches, developing leaves
            - Week 5-8: Vegetative growth, 8-15 inches
            - Week 9-12: Flowering/mature, 15+ inches
            
            Be brief and accurate.
            """
            
            # Prepare image for Gemini
            import io
            from PIL import Image
            
            image = Image.open(io.BytesIO(image_bytes))
            
            # Generate analysis
            response = self.vision_model.generate_content([prompt, image])
            analysis_data = self._parse_image_analysis(response.text)
            
            return analysis_data
            
        except Exception as e:
            print(f"Error analyzing image: {e}")
            return self._get_fallback_image_analysis(plant_name, week_number)
    
    def _create_week1_schedule_prompt(self, plant_name, plant_category, field_size, field_unit, user_type, sensor_values):
        """Create prompt for Week 1 based on sensor values"""
        
        field_description = f"{field_size} {field_unit}"
        current_season = self.get_pakistan_season()
        
        if user_type.lower() == 'farmer':
            prompt = f"""
            Week 1 farming schedule for {plant_name} ({field_description}). Current Pakistan season: {current_season}. Use Roman Urdu only. Keep responses brief.
            
            Data: Temp {sensor_values.get('temperature', 'N/A')}°C, Humidity {sensor_values.get('humidity', 'N/A')}%, Soil {sensor_values.get('moisture', 'N/A')}%
            
            Season considerations for {current_season} in Pakistan:
            - Winter: Less water, protect from cold
            - Spring: Moderate water, good growth
            - Summer: More water, protect from heat
            - Autumn: Moderate water, prepare for winter
            
            Generate JSON:
            {{
                "plant_name": "{plant_name}",
                "week_number": 1,
                "season": "{current_season}",
                "schedule_type": "farming",
                "daily_tasks": [
                    {{
                        "day": "Monday",
                        "water_liters": <calc for {field_description} {current_season}>,
                        "water_gallons": <calc>,
                        "fertilizer": {{
                            "name": "<name ya None>",
                            "quantity": "<qty for {field_description} {current_season}>",
                            "method": "<method>"
                        }},
                        "pesticide": {{
                            "name": "<name ya None>",
                            "quantity": "<qty for {field_description} {current_season}>",
                            "method": "<method>"
                        }},
                        "other_tasks": ["<task1>", "<task2>", "<task3>"]
                    }}
                ],
                "weekly_summary": "<hafta summary {field_description} {current_season} ke liye>",
                "next_week_preparation": "<agle hafte ki taiyari {current_season}>"
            }}
            
            Instructions:
            - All text in Roman Urdu only
            - Keep sentences short
            - Use simple words
            - Calculate quantities for {field_description}
            - Consider {current_season} season in Pakistan
            - Be concise to save tokens
            """
        else:  # gardener
            prompt = f"""
            Week 1 gardening schedule for {plant_name} ({field_description}). Current Pakistan season: {current_season}. Use Roman Urdu only. Keep responses brief.
            
            Data: Temp {sensor_values.get('temperature', 'N/A')}°C, Humidity {sensor_values.get('humidity', 'N/A')}%, Soil {sensor_values.get('moisture', 'N/A')}%
            
            Season considerations for {current_season} in Pakistan:
            - Winter: Less water, protect from cold
            - Spring: Moderate water, good growth
            - Summer: More water, protect from heat
            - Autumn: Moderate water, prepare for winter
            
            Generate JSON:
            {{
                "plant_name": "{plant_name}",
                "week_number": 1,
                "season": "{current_season}",
                "schedule_type": "gardening",
                "daily_tasks": [
                    {{
                        "day": "Monday",
                        "water_liters": <calc for {field_description} {current_season}>,
                        "water_gallons": <calc>,
                        "fertilizer": {{
                            "name": "<name ya None>",
                            "quantity": "<qty for {field_description} {current_season}>",
                            "method": "<method>"
                        }},
                        "pesticide": {{
                            "name": "<name ya None>",
                            "quantity": "<qty for {field_description} {current_season}>",
                            "method": "<method>"
                        }},
                        "other_tasks": ["<task1>", "<task2>", "<task3>"]
                    }}
                ],
                "weekly_summary": "<hafta summary {field_description} {current_season} ke liye>",
                "next_week_preparation": "<agle hafte ki taiyari {current_season}>"
            }}
            
            Instructions:
            - All text in Roman Urdu only
            - Keep sentences short
            - Use simple words
            - Calculate quantities for {field_description}
            - Consider {current_season} season in Pakistan
            - Be concise to save tokens
            """
        
        return prompt
    
    def _create_week2plus_schedule_prompt(self, plant_name, plant_category, field_size, field_unit, user_type, week_number, previous_week_analysis):
        """Create prompt for Week 2+ based on previous week photo analysis"""
        
        field_description = f"{field_size} {field_unit}"
        current_season = self.get_pakistan_season()
        
        if user_type.lower() == 'farmer':
            prompt = f"""
            Week {week_number} farming schedule for {plant_name} ({field_description}). Current Pakistan season: {current_season}. Use Roman Urdu only. Keep responses brief.
            
            Field size: {field_description} (constant)
            Previous analysis: {previous_week_analysis}
            
            Season considerations for {current_season} in Pakistan:
            - Winter: Less water, protect from cold
            - Spring: Moderate water, good growth
            - Summer: More water, protect from heat
            - Autumn: Moderate water, prepare for winter
            
            Generate JSON:
            {{
                "plant_name": "{plant_name}",
                "week_number": {week_number},
                "season": "{current_season}",
                "schedule_type": "farming",
                "daily_tasks": [
                    {{
                        "day": "Monday",
                        "water_liters": <base calc {field_description} {current_season} adjusted>,
                        "water_gallons": <base calc {field_description} {current_season} adjusted>,
                        "fertilizer": {{
                            "name": "<name ya None>",
                            "quantity": "<qty for {field_description} {current_season} adjusted>",
                            "method": "<method>"
                        }},
                        "pesticide": {{
                            "name": "<name ya None>",
                            "quantity": "<qty for {field_description} {current_season} adjusted>",
                            "method": "<method>"
                        }},
                        "other_tasks": ["<task1>", "<task2>", "<task3>"]
                    }}
                ],
                "weekly_summary": "<hafta {week_number} summary {field_description} {current_season} ke liye>",
                "next_week_preparation": "< hafte {week_number + 1} ki taiyari {current_season}>"
            }}
            
            Instructions:
            - All text in Roman Urdu only
            - Keep sentences short
            - Base quantities for {field_description} {current_season}
            - Adjust according to plant analysis
            - Consider {current_season} season in Pakistan
            - Be concise to save tokens
            """
        else:  # gardener
            prompt = f"""
            Week {week_number} gardening schedule for {plant_name} ({field_description}). Current Pakistan season: {current_season}. Use Roman Urdu only. Keep responses brief.
            
            Garden size: {field_description} (constant)
            Previous analysis: {previous_week_analysis}
            
            Season considerations for {current_season} in Pakistan:
            - Winter: Less water, protect from cold
            - Spring: Moderate water, good growth
            - Summer: More water, protect from heat
            - Autumn: Moderate water, prepare for winter
            
            Generate JSON:
            {{
                "plant_name": "{plant_name}",
                "week_number": {week_number},
                "season": "{current_season}",
                "schedule_type": "gardening",
                "daily_tasks": [
                    {{
                        "day": "Monday",
                        "water_liters": <base calc {field_description} {current_season} adjusted>,
                        "water_gallons": <base calc {field_description} {current_season} adjusted>,
                        "fertilizer": {{
                            "name": "<name ya None>",
                            "quantity": "<qty for {field_description} {current_season} adjusted>",
                            "method": "<method>"
                        }},
                        "pesticide": {{
                            "name": "<name ya None>",
                            "quantity": "<qty for {field_description} {current_season} adjusted>",
                            "method": "<method>"
                        }},
                        "other_tasks": ["<task1>", "<task2>", "<task3>"]
                    }}
                ],
                "weekly_summary": "<hafta {week_number} summary {field_description} {current_season} ke liye>",
                "next_week_preparation": "< hafte {week_number + 1} ki taiyari {current_season}>"
            }}
            
            Instructions:
            - All text in Roman Urdu only
            - Keep sentences short
            - Base quantities for {field_description} {current_season}
            - Adjust according to plant analysis
            - Consider {current_season} season in Pakistan
            - Be concise to save tokens
            """
        
        return prompt

    def _create_schedule_prompt(self, plant_name, plant_category, field_size, field_unit, user_type, week_number, previous_week_analysis):
        """Create optimized prompt for weekly schedule"""
        
        field_description = f"{field_size} {field_unit}"
        
        if user_type == "farmer":
            prompt = f"""
            Create weekly roman urdu farming schedule for {plant_name} ({plant_category}) for {field_description}.
            
            Week {week_number} schedule needed.
            
            Previous week analysis: {previous_week_analysis or "No previous analysis - first week"}
            
            IMPORTANT: Generate ALL content in Roman Urdu EXCEPT day names. Day names should remain in English (Monday, Tuesday, etc).
            
            Return JSON:
            {{
                "week_number": {week_number},
                "schedule_type": "farming",
                "daily_tasks": [
                    {{
                        "day": "Monday",
                        "water_liters": number,
                        "water_gallons": number,
                        "fertilizer": {{
                            "name": "fertilizer name in roman urdu",
                            "quantity": "amount description in roman urdu for {field_size} {field_unit}",
                            "method": "application method in roman urdu"
                        }},
                        "pesticide": {{
                            "name": "pesticide name in roman urdu",
                            "quantity": "amount description in roman urdu for {field_size} {field_unit}",
                            "method": "application method in roman urdu"
                        }},
                        "other_tasks": ["other important tasks in roman urdu"]
                    }}
                ],
                "weekly_summary": "brief summary of week's focus in roman urdu",
                "next_week_preparation": "what to prepare for next week in roman urdu"
            }}
            
            Calculate quantities based on {field_size} {field_unit}.
            Use simple language and specific product names in roman urdu and tell according to pakistan.
            All descriptions, tasks, summaries, and preparations must be in Roman Urdu.
            Only day names should remain in English.
            """
        else:
            prompt = f"""
            Create daily gardening schedule for {plant_name} ({plant_category}) for {field_description}.
            
            Week {week_number} schedule needed.
            
            Previous week analysis: {previous_week_analysis or "No previous analysis - first week"}
            
            IMPORTANT: Generate ALL content in Roman Urdu EXCEPT day names. Day names should remain in English (Monday, Tuesday, etc).
            
            Return JSON:
            {{
                "week_number": {week_number},
                "schedule_type": "gardening",
                "daily_tasks": [
                    {{
                        "day": "Monday",
                        "water_liters": number,
                        "water_gallons": number,
                        "fertilizer": {{
                            "name": "fertilizer name in roman urdu",
                            "quantity": "amount description in roman urdu for {field_size} {field_unit}",
                            "method": "application method in roman urdu"
                        }},
                        "pesticide": {{
                            "name": "pesticide name in roman urdu",
                            "quantity": "amount description in roman urdu for {field_size} {field_unit}",
                            "method": "application method in roman urdu"
                        }},
                        "other_tasks": ["daily care tasks in roman urdu"]
                    }}
                ],
                "weekly_summary": "brief summary of week's focus in roman urdu",
                "next_week_preparation": "what to prepare for next week in roman urdu"
            }}
            
            Calculate quantities based on {field_size} {field_unit}.
            Use simple language and specific product names in roman urdu.
            All descriptions, tasks, summaries, and preparations must be in Roman Urdu.
            Only day names should remain in English.
            """
        
        return prompt
    
    def _parse_schedule_response(self, response_text, plant_name, week_number):
        """Parse schedule response"""
        try:
            import re
            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
            
            if json_match:
                json_str = json_match.group(0)
                data = json.loads(json_str)
                
                # Add metadata
                data['plant_name'] = plant_name
                data['generated_at'] = str(datetime.now())
                data['data_source'] = 'gemini_api'
                
                return data
            else:
                raise ValueError("No JSON found")
        except Exception as e:
            print(f"Error parsing schedule response: {e}")
            return self._get_fallback_schedule(plant_name, "", "", "", "", week_number)
    
    def _parse_image_analysis(self, response_text):
        """Parse image analysis response"""
        try:
            import re
            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
            
            if json_match:
                json_str = json_match.group(0)
                data = json.loads(json_str)
                data['analysis_time'] = str(datetime.now())
                data['data_source'] = 'gemini_vision'
                return data
            else:
                raise ValueError("No JSON found")
        except Exception as e:
            print(f"Error parsing image analysis: {e}")
            return {"error": "Failed to parse analysis"}
    
    def _get_fallback_schedule(self, plant_name, plant_category, field_size, field_unit, user_type, week_number):
        """Fallback schedule when API unavailable"""
        
        # Calculate base quantities
        daily_water = field_size * 100 if field_unit == 'acres' else field_size * 2
        weekly_fertilizer = f'{field_size * 0.5} kg' if field_unit == 'acres' else f'{field_size * 0.05} kg'
        weekly_pesticide = f'{field_size * 0.2} liters' if field_unit == 'acres' else f'{field_size * 0.02} liters'
        
        days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
        
        if user_type == "farmer":
            daily_tasks = []
            for day in days:
                tasks = {
                    "day": day,
                    "water_liters": daily_water,
                    "water_gallons": daily_water * 0.264,
                    "fertilizer": {
                        "name": "Urea" if day == "Monday" else "None",
                        "quantity": weekly_fertilizer if day == "Monday" else "None",
                        "method": "Soil application" if day == "Monday" else "None"
                    },
                    "pesticide": {
                        "name": "Neem Oil" if day == "Wednesday" else "None",
                        "quantity": weekly_pesticide if day == "Wednesday" else "None",
                        "method": "Spray application" if day == "Wednesday" else "None"
                    },
                    "other_tasks": [
                        "Check plant health",
                        "Remove weeds if needed",
                        "Monitor pest activity"
                    ]
                }
                daily_tasks.append(tasks)
        else:
            daily_tasks = []
            for day in days:
                tasks = {
                    "day": day,
                    "water_liters": daily_water,
                    "water_gallons": daily_water * 0.264,
                    "fertilizer": {
                        "name": "Compost" if day == "Sunday" else "None",
                        "quantity": weekly_fertilizer if day == "Sunday" else "None",
                        "method": "Top dressing" if day == "Sunday" else "None"
                    },
                    "pesticide": {
                        "name": "Neem Spray" if day == "Tuesday" else "None",
                        "quantity": weekly_pesticide if day == "Tuesday" else "None",
                        "method": "Foliar spray" if day == "Tuesday" else "None"
                    },
                    "other_tasks": [
                        "Check soil moisture",
                        "Look for pests",
                        "Support plant if needed"
                    ]
                }
                daily_tasks.append(tasks)
        
        return {
            'plant_name': plant_name,
            'week_number': week_number,
            'schedule_type': user_type,
            'daily_tasks': daily_tasks,
            'weekly_summary': f'Week {week_number} basic care schedule for {plant_name}',
            'next_week_preparation': 'Monitor growth and adjust schedule as needed',
            'data_source': 'fallback'
        }
    
    def _get_fallback_image_analysis(self, plant_name, week_number):
        """Fallback image analysis"""
        return {
            'growth_stage': 'Vegetative',
            'health_status': 'Healthy',
            'plant_height_estimate': '6-12 inches',
            'leaf_condition': 'Good',
            'water_needs': 'Medium',
            'next_week_focus': 'Continue regular watering and monitoring',
            'issues_detected': [],
            'recommendations': [
                'Maintain regular watering schedule',
                'Monitor for pests regularly',
                'Check soil moisture daily'
            ],
            'data_source': 'fallback',
            'analysis_time': str(datetime.now())
        }
