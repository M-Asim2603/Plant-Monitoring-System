import sqlite3
import json
import os
from datetime import datetime
from typing import Dict, List, Optional

class DatabaseManager:
    def __init__(self):
        self.db_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'agrimate.db')
        self.init_database()
    
    def init_database(self):
        """Initialize SQLite database with required tables"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        # Users table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                user_type TEXT NOT NULL,
                created_at TEXT NOT NULL,
                last_login TEXT
            )
        ''')
        
        # Growth cycles table (NEW)
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS growth_cycles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                plant_name TEXT NOT NULL,
                plant_category TEXT NOT NULL,
                field_size REAL NOT NULL,
                field_unit TEXT NOT NULL,
                user_type TEXT NOT NULL,
                growth_cycle_data TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(username, plant_name, field_size, field_unit, user_type)
            )
        ''')
        
        # User progress table (Navigation state only)
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS user_progress (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                current_stage TEXT,
                sensor_values TEXT,
                selected_plant TEXT,
                field_size REAL,
                field_unit TEXT,
                growth_cycle_data TEXT,
                weekly_schedules TEXT,
                current_week INTEGER,
                last_activity TEXT,
                FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
            )
        ''')
        
        # Weekly schedules table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS weekly_schedules (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                week_number INTEGER NOT NULL,
                schedule_data TEXT NOT NULL,
                photo_data TEXT,
                analysis TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
            )
        ''')
        
        conn.commit()
        conn.close()
        print("Database initialized successfully")
    
    def get_connection(self):
        """Get database connection with foreign keys enabled"""
        conn = sqlite3.connect(self.db_path)
        # Enable foreign key constraints
        conn.execute('PRAGMA foreign_keys = ON')
        return conn
    
    def signup(self, username: str, email: str, password: str, user_type: str) -> Dict:
        """Register new user in database"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            # Check if username exists
            cursor.execute("SELECT username FROM users WHERE username = ?", (username,))
            if cursor.fetchone():
                return {'success': False, 'error': 'Username already exists'}
            
            # Check if email exists
            cursor.execute("SELECT email FROM users WHERE email = ?", (email,))
            if cursor.fetchone():
                return {'success': False, 'error': 'Email already registered'}
            
            # Insert new user
            hashed_password = self._hash_password(password)
            cursor.execute('''
                INSERT INTO users (username, email, password, user_type, created_at)
                VALUES (?, ?, ?, ?, ?)
            ''', (username, email, hashed_password, user_type, datetime.now().isoformat()))
            
            # Initialize user progress
            cursor.execute('''
                INSERT INTO user_progress (username, current_stage, sensor_values, selected_plant, 
                                        field_size, field_unit, growth_cycle_data, weekly_schedules, current_week, last_activity)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (username, 'recommendations', '{}', None, None, None, None, '{}', 1, datetime.now().isoformat()))
            
            conn.commit()
            conn.close()
            
            return {
                'success': True,
                'user': {
                    'username': username,
                    'email': email,
                    'user_type': user_type
                }
            }
            
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def login(self, username: str, password: str) -> Dict:
        """Authenticate user"""
        try:
            print(f"Login attempt for username: {username}")
            conn = self.get_connection()
            cursor = conn.cursor()
            
            cursor.execute('''
                SELECT id, username, email, password, user_type, created_at, last_login
                FROM users WHERE username = ? AND password = ?
            ''', (username, self._hash_password(password)))
            user = cursor.fetchone()
            print(f"User found: {user is not None}")
            
            if user and self._verify_password(password, user[3]):
                print("Password verified successfully")
                # Update last login
                cursor.execute('''
                    UPDATE users SET last_login = ? WHERE username = ?
                ''', (datetime.now().isoformat(), username))
                
                # Get user progress
                cursor.execute('''
                    SELECT id, username, current_stage, sensor_values, selected_plant, 
                           field_size, field_unit, growth_cycle_data, weekly_schedules, current_week, last_activity 
                    FROM user_progress WHERE username = ?
                ''', (username,))
                progress = cursor.fetchone()
                
                if progress:
                    print(f"Progress found - ID: {progress[0]}, Stage: {progress[2]}, Sensor: {progress[3]}, Plant: {progress[4]}")
                else:
                    print("No progress found for user")
                
                conn.commit()
                conn.close()
                
                result = {
                    'success': True,
                    'user': {
                        'username': user[1],  # Fixed: was user[0]
                        'email': user[2],     # Fixed: was user[1]
                        'user_type': user[4]  # Fixed: was user[3]
                    },
                    'progress': {
                        'current_stage': progress[2] if progress else 'recommendations',
                        'sensor_values': json.loads(progress[3]) if progress and progress[3] and progress[3] not in ['{}', 'None', 'null'] else {},
                        'selected_plant': json.loads(progress[4]) if progress and progress[4] and progress[4] not in ['{}', 'None', 'null'] else None,
                        'field_size': progress[5] if progress and progress[5] is not None else None,
                        'field_unit': progress[6] if progress and progress[6] else None,
                        'growth_cycle_data': json.loads(progress[7]) if progress and progress[7] and progress[7] not in ['{}', 'None', 'null'] else None,
                        'weekly_schedules': json.loads(progress[8]) if progress and progress[8] and progress[8] not in ['{}', 'None', 'null'] else {},
                        'current_week': progress[9] if progress and progress[9] is not None else 1
                    }
                }
                print("Login successful, returning result")
                return result
            else:
                print("Invalid username or password")
                if 'conn' in locals():
                    conn.close()
                return {'success': False, 'error': 'Invalid username or password'}
                
        except Exception as e:
            print(f"Login exception: {str(e)}")
            if 'conn' in locals():
                try:
                    conn.close()
                except:
                    pass
            return {'success': False, 'error': str(e)}
    
    def save_user_progress(self, username: str, progress_data: Dict) -> Dict:
        """Save user progress - merges with existing data"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            # First, get existing progress
            cursor.execute('''
                SELECT current_stage, sensor_values, selected_plant, field_size, field_unit, 
                       growth_cycle_data, weekly_schedules, current_week
                FROM user_progress WHERE username = ?
            ''', (username,))
            existing = cursor.fetchone()
            
            # Merge existing data with new data
            if existing:
                merged_data = {
                    'current_stage': progress_data.get('current_stage', existing[0]),
                    'sensor_values': progress_data.get('sensor_values', json.loads(existing[1]) if existing[1] and existing[1] not in ['{}', 'null', 'None'] else {}),
                    'selected_plant': progress_data.get('selected_plant', json.loads(existing[2]) if existing[2] and existing[2] not in ['{}', 'null', 'None'] else None),
                    'field_size': progress_data.get('field_size', existing[3]),
                    'field_unit': progress_data.get('field_unit', existing[4]),
                    'growth_cycle_data': progress_data.get('growth_cycle_data', json.loads(existing[5]) if existing[5] and existing[5] not in ['{}', 'null', 'None'] else None),
                    'weekly_schedules': progress_data.get('weekly_schedules', json.loads(existing[6]) if existing[6] and existing[6] not in ['{}', 'null', 'None'] else {}),
                    'current_week': progress_data.get('current_week', existing[7] if existing[7] is not None else 1)
                }
            else:
                # No existing data, use only new data
                merged_data = {
                    'current_stage': progress_data.get('current_stage', 'recommendations'),
                    'sensor_values': progress_data.get('sensor_values', {}),
                    'selected_plant': progress_data.get('selected_plant', None),
                    'field_size': progress_data.get('field_size', None),
                    'field_unit': progress_data.get('field_unit', None),
                    'growth_cycle_data': progress_data.get('growth_cycle_data', None),
                    'weekly_schedules': progress_data.get('weekly_schedules', {}),
                    'current_week': progress_data.get('current_week', 1)
                }
            
            # Update with merged data
            if existing:
                cursor.execute('''
                    UPDATE user_progress SET 
                        current_stage = ?, sensor_values = ?, selected_plant = ?,
                        field_size = ?, field_unit = ?, growth_cycle_data = ?,
                        weekly_schedules = ?, current_week = ?, last_activity = ?
                    WHERE username = ?
                ''', (
                    merged_data['current_stage'],
                    json.dumps(merged_data['sensor_values']),
                    json.dumps(merged_data['selected_plant']),
                    merged_data['field_size'],
                    merged_data['field_unit'],
                    json.dumps(merged_data['growth_cycle_data']),
                    json.dumps(merged_data['weekly_schedules']),
                    merged_data['current_week'],
                    datetime.now().isoformat(),
                    username
                ))
            else:
                # Insert new record
                cursor.execute('''
                    INSERT INTO user_progress (
                        username, current_stage, sensor_values, selected_plant,
                        field_size, field_unit, growth_cycle_data,
                        weekly_schedules, current_week, last_activity
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    username,
                    merged_data['current_stage'],
                    json.dumps(merged_data['sensor_values']),
                    json.dumps(merged_data['selected_plant']),
                    merged_data['field_size'],
                    merged_data['field_unit'],
                    json.dumps(merged_data['growth_cycle_data']),
                    json.dumps(merged_data['weekly_schedules']),
                    merged_data['current_week'],
                    datetime.now().isoformat()
                ))
            
            conn.commit()
            conn.close()
            return {'success': True}
            
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    # Reset user progress for new plant cycle
    def reset_user_progress(self, username: str) -> Dict:
        """Reset user progress to start a new plant cycle"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            # Reset all progress data but keep user info
            cursor.execute('''
                UPDATE user_progress SET 
                    current_stage = 'recommendations',
                    sensor_values = '{}',
                    selected_plant = 'null',
                    field_size = NULL,
                    field_unit = NULL,
                    growth_cycle_data = 'null',
                    weekly_schedules = '{}',
                    current_week = 1,
                    last_activity = ?
                WHERE username = ?
            ''', (datetime.now().isoformat(), username))
            
            conn.commit()
            conn.close()
            return {'success': True, 'message': 'User progress reset successfully'}
            
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    # Get user progress
    def get_user_progress(self, username: str) -> Dict:
        """Get user progress"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            cursor.execute('''
                SELECT id, username, current_stage, sensor_values, selected_plant, 
                       field_size, field_unit, growth_cycle_data, weekly_schedules, current_week, last_activity 
                FROM user_progress WHERE username = ?
            ''', (username,))
            progress = cursor.fetchone()
            
            conn.close()
            
            if progress:
                return {
                    'success': True,
                    'progress': {
                        'current_stage': progress[2],
                        'sensor_values': json.loads(progress[3]) if progress[3] and progress[3] not in ['{}', 'null', 'None'] else {},
                        'selected_plant': json.loads(progress[4]) if progress[4] and progress[4] not in ['{}', 'null', 'None'] else None,
                        'field_size': progress[5],
                        'field_unit': progress[6],
                        'growth_cycle_data': json.loads(progress[7]) if progress[7] and progress[7] not in ['{}', 'null', 'None'] else None,
                        'weekly_schedules': json.loads(progress[8]) if progress[8] and progress[8] not in ['{}', 'null', 'None'] else {},
                        'current_week': progress[9] if progress[9] is not None else 1
                    }
                }
            else:
                return {'success': False, 'error': 'User progress not found'}
                
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def save_weekly_schedule(self, username: str, week_number: int, schedule_data: Dict) -> Dict:
        """Save weekly schedule"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            cursor.execute('''
                INSERT INTO weekly_schedules (username, week_number, schedule_data, created_at)
                VALUES (?, ?, ?, ?)
            ''', (username, week_number, json.dumps(schedule_data), datetime.now().isoformat()))
            
            conn.commit()
            conn.close()
            return {'success': True}
            
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def get_weekly_schedules(self, username: str) -> Dict:
        """Get all weekly schedules for user"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            cursor.execute('''
                SELECT week_number, schedule_data FROM weekly_schedules 
                WHERE username = ? ORDER BY week_number
            ''', (username,))
            schedules = cursor.fetchall()
            
            conn.close()
            
            schedule_dict = {}
            for week, data in schedules:
                schedule_dict[week] = json.loads(data)
            
            return {
                'success': True,
                'schedules': schedule_dict
            }
            
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def delete_user_progress(self, username: str) -> Dict:
        """Delete user progress records"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            cursor.execute('DELETE FROM user_progress WHERE username = ?', (username,))
            conn.commit()
            conn.close()
            
            return {'success': True}
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def delete_growth_cycles(self, username: str) -> Dict:
        """Delete all growth cycle records for user"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            cursor.execute('DELETE FROM growth_cycles WHERE username = ?', (username,))
            conn.commit()
            conn.close()
            
            return {'success': True}
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def delete_weekly_schedules(self, username: str) -> Dict:
        """Delete all weekly schedule records for user"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            cursor.execute('DELETE FROM weekly_schedules WHERE username = ?', (username,))
            conn.commit()
            conn.close()
            
            return {'success': True}
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def save_growth_cycle(self, username: str, plant_name: str, plant_category: str, 
                         field_size: float, field_unit: str, user_type: str, 
                         growth_cycle_data: Dict) -> Dict:
        """Save growth cycle data"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            cursor.execute(''' 
                INSERT OR REPLACE INTO growth_cycles 
                (username, plant_name, plant_category, field_size, field_unit, user_type, growth_cycle_data, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ''', (username, plant_name, plant_category, field_size, field_unit, user_type, 
                  json.dumps(growth_cycle_data), datetime.now().isoformat()))
            
            conn.commit()
            conn.close()
            
            return {'success': True}
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def get_growth_cycle(self, username: str, plant_name: str, plant_category: str,
                        field_size: float, field_unit: str, user_type: str) -> Dict:
        """Get growth cycle data"""
        try:
            conn = self.get_connection()
            cursor = conn.cursor()
            
            cursor.execute(''' 
                SELECT growth_cycle_data FROM growth_cycles 
                WHERE username = ? AND plant_name = ? AND plant_category = ? 
                AND field_size = ? AND field_unit = ? AND user_type = ?
            ''', (username, plant_name, plant_category, field_size, field_unit, user_type))
            
            result = cursor.fetchone()
            conn.close()
            
            if result:
                return {'success': True, 'growth_cycle_data': json.loads(result[0])}
            else:
                return {'success': False, 'error': 'Growth cycle not found'}
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    def _hash_password(self, password: str) -> str:
        """Hash password using SHA-256"""
        import hashlib
        return hashlib.sha256(password.encode()).hexdigest()
    
    def _verify_password(self, password: str, hashed: str) -> bool:
        """Verify password"""
        import hashlib
        return hashlib.sha256(password.encode()).hexdigest() == hashed
