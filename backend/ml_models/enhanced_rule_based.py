import csv
import os
import math

class EnhancedRuleBasedEngine:
    def __init__(self):
        self.csv_path = os.path.join(os.path.dirname(__file__), '../../Plant_Recommendation.csv')
        self.plants = []
        self._load_data()
    
    def _load_data(self):
        """Load plant data from CSV"""
        try:
            with open(self.csv_path, 'r', encoding='utf-8') as file:
                reader = csv.DictReader(file)
                self.plants = list(reader)
            print(f"Loaded {len(self.plants)} plants for enhanced rule-based recommendations")
        except Exception as e:
            print(f"Error loading plant data: {e}")
            self.plants = []
    
    def _calculate_temperature_score(self, user_temp, min_temp, max_temp):
        """Calculate temperature compatibility score with weighted scoring"""
        try:
            user_temp = float(user_temp)
            min_temp = float(min_temp)
            max_temp = float(max_temp)
            
            # Perfect match if within optimal range
            if min_temp <= user_temp <= max_temp:
                # Calculate how centered the temperature is in the optimal range
                optimal_center = (min_temp + max_temp) / 2
                range_width = max_temp - min_temp
                if range_width > 0:
                    distance_from_center = abs(user_temp - optimal_center)
                    centered_score = 1 - (distance_from_center / (range_width / 2))
                    return min(centered_score, 1.0) * 1.0  # Weight: 1.0
                return 1.0
            
            # Partial score if close to range
            elif user_temp < min_temp:
                diff = min_temp - user_temp
                if diff <= 5:  # Within 5 degrees below minimum
                    return 0.7 - (diff * 0.1)  # Decrease score
                elif diff <= 10:
                    return 0.3 - (diff * 0.02)
                else:
                    return 0.0
            else:  # user_temp > max_temp
                diff = user_temp - max_temp
                if diff <= 5:  # Within 5 degrees above maximum
                    return 0.7 - (diff * 0.1)
                elif diff <= 10:
                    return 0.3 - (diff * 0.02)
                else:
                    return 0.0
        except:
            return 0.0
    
        
    def _calculate_moisture_score(self, user_moisture, min_moisture):
        """Calculate moisture compatibility score"""
        try:
            user_moisture = float(user_moisture)
            min_moisture = float(min_moisture)
            
            # Perfect match if above minimum
            if user_moisture >= min_moisture:
                # Bonus for optimal moisture levels
                if user_moisture <= min_moisture + 20:
                    return 0.8 * (1 - ((user_moisture - min_moisture) / 40))
                else:
                    # Decrease score gradually for excessive moisture
                    excess = user_moisture - (min_moisture + 20)
                    return max(0.4 - (excess * 0.01), 0.0) * 0.8  # Weight: 0.8
            else:
                # Below minimum - penalize based on deficit
                deficit = min_moisture - user_moisture
                if deficit <= 10:
                    return 0.5 - (deficit * 0.03)
                else:
                    return max(0.2 - (deficit * 0.01), 0.0)
        except:
            return 0.0
    
    def _calculate_humidity_score(self, user_humidity, plant_type):
        """Calculate humidity compatibility based on plant type"""
        try:
            user_humidity = float(user_humidity)
            
            # Plant type-specific humidity preferences
            humidity_preferences = {
                'Cereal': {'optimal': (60, 80), 'weight': 0.7},
                'Cash Crop': {'optimal': (65, 85), 'weight': 0.7},
                'Fruit Tree': {'optimal': (50, 70), 'weight': 0.6},
                'Vegetable': {'optimal': (60, 80), 'weight': 0.7},
                'Herb': {'optimal': (50, 70), 'weight': 0.6},
                'Flower': {'optimal': (40, 60), 'weight': 0.5}
            }
            
            pref = humidity_preferences.get(plant_type, {'optimal': (50, 70), 'weight': 0.6})
            optimal_min, optimal_max = pref['optimal']
            weight = pref['weight']
            
            if optimal_min <= user_humidity <= optimal_max:
                # Perfect range
                return weight
            elif user_humidity < optimal_min:
                diff = optimal_min - user_humidity
                if diff <= 15:
                    return weight * (0.8 - (diff * 0.02))
                else:
                    return weight * 0.2
            else:
                diff = user_humidity - optimal_max
                if diff <= 15:
                    return weight * (0.8 - (diff * 0.02))
                else:
                    return weight * 0.2
        except:
            return 0.0
    
    def _calculate_seasonal_bonus(self, plant_type, temperature):
        """Calculate seasonal compatibility bonus"""
        try:
            temperature = float(temperature)
            
            # Seasonal bonuses based on temperature ranges
            if temperature >= 25 and temperature <= 35:
                # Summer/Kharif season
                summer_plants = ['Cereal', 'Cash Crop', 'Vegetable', 'Flower']
                if plant_type in summer_plants:
                    return 0.1
            elif temperature >= 15 and temperature <= 25:
                # Winter/Rabi season
                winter_plants = ['Cereal', 'Vegetable', 'Flower', 'Fruit Tree']
                if plant_type in winter_plants:
                    return 0.1
            elif temperature >= 20 and temperature <= 30:
                # Year-round optimal
                year_round_plants = ['Fruit Tree', 'Herb']
                if plant_type in year_round_plants:
                    return 0.1
            
            return 0.0
        except:
            return 0.0
    
    def _calculate_overall_score(self, plant, temp, humidity, moisture):
        """Calculate overall compatibility score with enhanced algorithm"""
        try:
            # Individual component scores
            temp_score = self._calculate_temperature_score(temp, plant['min_temp'], plant['max_temp'])
            moisture_score = self._calculate_moisture_score(moisture, plant['min_moisture'])
            humidity_score = self._calculate_humidity_score(humidity, plant['plant_type'])
            
            # Calculate weighted average (adjusted weights without pH)
            total_weight = 1.0 + 0.8 + 0.7  # Sum of weights (temp + moisture + humidity)
            weighted_score = (temp_score + moisture_score + humidity_score) / total_weight
            
            # Apply seasonal bonus
            seasonal_bonus = self._calculate_seasonal_bonus(plant['plant_type'], temp)
            
            # Apply category-specific bonuses
            category_bonus = 0.0
            if plant['plant_type'] == 'Vegetable' and 18 <= float(temp) <= 30:
                category_bonus = 0.05  # Vegetables thrive in this range
            elif plant['plant_type'] == 'Cereal' and 15 <= float(temp) <= 30:
                category_bonus = 0.05  # Cereals thrive in this range
            elif plant['plant_type'] == 'Fruit Tree' and 20 <= float(temp) <= 35:
                category_bonus = 0.05  # Fruit trees thrive in this range
            
            # Final score with bonuses
            final_score = min(weighted_score + seasonal_bonus + category_bonus, 1.0)
            
            # Ensure minimum score for viable plants
            if temp_score > 0.3 and moisture_score > 0.3:
                final_score = max(final_score, 0.4)  # Minimum 40% for viable plants
            
            return final_score
        except:
            return 0.0
    
    def recommend_by_category(self, temp, humidity, moisture, plant_category):
        """
        Recommend plants from specific category using enhanced rule-based system
        
        Args:
            temp: Temperature in Celsius
            humidity: Humidity percentage
            moisture: Soil moisture percentage
            plant_category: Category to filter by
        
        Returns:
            List of recommended plants with enhanced compatibility scores
        """
        recommendations = []
        
        for plant in self.plants:
            # Filter by plant category
            if plant['plant_type'].lower() != plant_category.lower():
                continue
            
            # Calculate enhanced compatibility score
            score = self._calculate_overall_score(plant, temp, humidity, moisture)
            
            # Only include plants with good compatibility (40% or higher)
            if score >= 0.4:
                # Determine confidence level based on score
                if score >= 0.8:
                    confidence_level = "Excellent"
                    confidence_percent = 85 + (score - 0.8) * 50  # 85-95%
                elif score >= 0.6:
                    confidence_level = "Good"
                    confidence_percent = 70 + (score - 0.6) * 75  # 70-85%
                else:
                    confidence_level = "Fair"
                    confidence_percent = 40 + (score - 0.4) * 150  # 40-70%
                
                recommendations.append({
                    'plant_id': int(plant['plant_id']),
                    'english_name': plant['english_name'],
                    'urdu_name': plant['urdu_name'],
                    'scientific_name': plant['scientific_name'],
                    'plant_type': plant['plant_type'],
                    'compatibility_score': score,
                    'confidence': confidence_percent / 100,
                    'confidence_level': confidence_level,
                    'reason': self._generate_reason(plant, temp, humidity, moisture, score),
                    'source': 'enhanced_rule_based',
                    'requirements': {
                        'min_temp': float(plant['min_temp']),
                        'max_temp': float(plant['max_temp']),
                        'min_moisture': float(plant['min_moisture'])
                    }
                })
        
        # Sort by compatibility score (highest first)
        recommendations.sort(key=lambda x: x['compatibility_score'], reverse=True)
        
        return recommendations[:5]  # Return top 5 recommendations
    
    def _generate_reason(self, plant, temp, humidity, moisture, score):
        """Generate detailed reason for recommendation"""
        try:
            temp = float(temp)
            moisture = float(moisture)
            min_temp = float(plant['min_temp'])
            max_temp = float(plant['max_temp'])
            min_moisture = float(plant['min_moisture'])
            
            reasons = []
            
            # Temperature analysis
            if min_temp <= temp <= max_temp:
                reasons.append(f"Perfect temperature range ({min_temp}°C-{max_temp}°C)")
            elif temp < min_temp:
                reasons.append(f"Temperature slightly below optimal but acceptable")
            else:
                reasons.append(f"Temperature slightly above optimal but acceptable")
            
            # Moisture analysis
            if moisture >= min_moisture:
                reasons.append(f"Adequate soil moisture (≥{min_moisture}%)")
            else:
                reasons.append(f"Soil moisture needs improvement")
            
            # Overall assessment
            if score >= 0.8:
                reasons.append("Excellent overall compatibility")
            elif score >= 0.6:
                reasons.append("Good growing conditions")
            else:
                reasons.append("Suitable with minor adjustments")
            
            return "; ".join(reasons)
        except:
            return "Enhanced rule-based analysis indicates good compatibility"
    
    def analyze_conditions(self, temp, humidity, moisture):
        """Analyze conditions and suggest best categories using rule-based approach"""
        category_scores = {}
        
        for plant in self.plants:
            category = plant['plant_type']
            score = self._calculate_overall_score(plant, temp, humidity, moisture)
            
            if category not in category_scores:
                category_scores[category] = []
            category_scores[category].append(score)
        
        # Calculate average scores by category
        category_averages = {}
        for category, scores in category_scores.items():
            if scores:  # Only if we have scores for this category
                avg_score = sum(scores) / len(scores)
                # Boost score if category has high-scoring plants
                max_score = max(scores)
                if max_score >= 0.7:
                    avg_score += 0.1  # Bonus for having excellent matches
                category_averages[category] = min(avg_score, 1.0)
        
        return sorted(category_averages.items(), key=lambda x: x[1], reverse=True)
    
    def get_available_categories(self):
        """Get all available plant categories"""
        categories = set()
        for plant in self.plants:
            categories.add(plant['plant_type'])
        return sorted(list(categories))
