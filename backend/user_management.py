import os
import json
import hashlib
from datetime import datetime
from typing import Dict, List, Optional

class UserManager:
    def __init__(self):
        self.db_manager = None  # Will be injected
        self._ensure_data_files()
    
    def _ensure_data_files(self):
        """Create data files if they don't exist"""
        # This method is kept for compatibility but no longer needed with database
        pass
    
    def _hash_password(self, password: str) -> str:
        """Hash password using SHA-256"""
        return hashlib.sha256(password.encode()).hexdigest()
    
    def signup(self, username: str, email: str, password: str, user_type: str) -> Dict:
        """Register new user using database"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.signup(username, email, password, user_type)
    
    def login(self, username: str, password: str) -> Dict:
        """Login user using database only"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.login(username, password)
    
    def get_user_data(self, username: str) -> Dict:
        """Get user's progress data using database"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.get_user_progress(username)
    
    def update_user_data(self, username: str, data: Dict) -> Dict:
        """Update user's progress data using database"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.save_user_progress(username, data)
    
    def save_sensor_values(self, username: str, sensor_values: Dict) -> Dict:
        """Save sensor values for user"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.save_user_progress(username, {
            'sensor_values': sensor_values
        })
    
    def save_plant_selection(self, username: str, plant_data: Dict) -> Dict:
        """Save plant selection for user"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.save_user_progress(username, {
            'selected_plant': plant_data
        })
    
    def save_field_size(self, username: str, field_size: float, field_unit: str) -> Dict:
        """Save field size for user"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.save_user_progress(username, {
            'field_size': field_size,
            'field_unit': field_unit
        })
    
    def save_growth_cycle_data(self, username: str, growth_data: Dict) -> Dict:
        """Save growth cycle data for user"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.save_user_progress(username, {
            'growth_cycle_data': growth_data
        })
    
    def save_weekly_schedule(self, username: str, week_number: int, schedule_data: Dict) -> Dict:
        """Save weekly schedule for user"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.save_weekly_schedule(username, week_number, schedule_data)
    
    def save_week_photo(self, username: str, week_number: int, photo_data: str, analysis: Dict) -> Dict:
        """Save weekly photo and analysis for user"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        # Save to weekly_schedules table with photo data
        schedule_data = {
            'photo_data': photo_data,
            'analysis': analysis
        }
        
        # Save weekly schedule
        result = self.db_manager.save_weekly_schedule(username, week_number, schedule_data)
        
        if result['success']:
            # Also update current_week in user_progress to advance to next week
            next_week = week_number + 1
            self.db_manager.save_user_progress(username, {
                'current_week': next_week
            })
        
        return result
    
    def get_user_progress(self, username: str) -> Dict:
        """Get complete user progress for resuming"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.get_user_progress(username)
    
    def reset_user_progress(self, username: str) -> Dict:
        """Reset user progress to start new plant cycle"""
        if not self.db_manager:
            return {'success': False, 'error': 'Database manager not initialized'}
        
        return self.db_manager.reset_user_progress(username)
