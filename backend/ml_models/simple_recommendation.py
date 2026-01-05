import csv
import os
import math

class SimpleRecommendationEngine:
    def __init__(self):
        self.csv_path = os.path.join(os.path.dirname(__file__), '../Plant_Recommendation.csv')
        self.plants = []
        self._load_data()
    
    def _load_data(self):
        """Load plant data from CSV"""
        try:
            with open(self.csv_path, 'r', encoding='utf-8') as file:
                reader = csv.DictReader(file)
                self.plants = list(reader)
        except Exception as e:
            print(f"Error loading plant data: {e}")
            self.plants = []
    
    def _calculate_score(self, plant, temp, humidity, moisture, ph):
        """Calculate compatibility score for a plant"""
        try:
            score = 0
            factors = 0
            
            # Temperature compatibility
            if temp >= float(plant['min_temp']) and temp <= float(plant['max_temp']):
                score += 1
            factors += 1
            
            # pH compatibility
            if ph >= float(plant['min_ph']) and ph <= float(plant['max_ph']):
                score += 1
            factors += 1
            
            # Moisture compatibility
            if moisture >= float(plant['min_moisture']):
                score += 1
            factors += 1
            
            # Return normalized score
            return score / factors if factors > 0 else 0
        except:
            return 0
    
    def recommend(self, temp, humidity, moisture, ph, plant_type=None):
        """
        Recommend plants based on conditions
        
        Args:
            temp: Temperature in Celsius
            humidity: Humidity percentage
            moisture: Soil moisture percentage
            ph: Soil pH value
            plant_type: Optional filter for plant type
        
        Returns:
            List of recommended plants with scores
        """
        recommendations = []
        
        for plant in self.plants:
            # Filter by plant type if specified
            if plant_type and plant['plant_type'].lower() != plant_type.lower():
                continue
            
            # Calculate compatibility score
            score = self._calculate_score(plant, temp, humidity, moisture, ph)
            
            # Only include plants with good compatibility
            if score > 0.3:
                recommendations.append({
                    'plant_id': int(plant['plant_id']),
                    'english_name': plant['english_name'],
                    'urdu_name': plant['urdu_name'],
                    'scientific_name': plant['scientific_name'],
                    'plant_type': plant['plant_type'],
                    'compatibility_score': score,
                    'reason': f'Suitable for temperature {temp}°C, pH {ph}, and moisture {moisture}%',
                    'source': 'algorithm',
                    'requirements': {
                        'min_temp': float(plant['min_temp']),
                        'max_temp': float(plant['max_temp']),
                        'min_ph': float(plant['min_ph']),
                        'max_ph': float(plant['max_ph']),
                        'min_moisture': float(plant['min_moisture'])
                    }
                })
        
        # Sort by compatibility score (highest first)
        recommendations.sort(key=lambda x: x['compatibility_score'], reverse=True)
        
        return recommendations[:5]  # Return top 5 recommendations
