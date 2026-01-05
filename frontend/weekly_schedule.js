// Weekly Schedule Management

// Roman Urdu translation function
function translateToRomanUrdu(text) {
    const translations = {
        // Days of the week - Keep English names
        'Monday': 'Monday',
        'Tuesday': 'Tuesday',
        'Wednesday': 'Wednesday',
        'Thursday': 'Thursday',
        'Friday': 'Friday',
        'Saturday': 'Saturday',
        'Sunday': 'Sunday',
        
        // Common terms - Use English words with Roman Urdu descriptions
        'Water Requirements': 'Water Requirements (Pani Ki Zaroorat)',
        'Water': 'Water (Pani)',
        'Liters': 'Liters (Liter)',
        'Gallons': 'Gallons (Galon)',
        'Fertilizer': 'Fertilizer (Khad)',
        'Quantity': 'Quantity (Miqdar)',
        'Method': 'Method (Tareeqa)',
        'Pesticide': 'Pesticide (Kheet Marnay Wali Dawa)',
        'Other Tasks': 'Other Tasks (Digare Kaam)',
        'Daily Tasks': 'Daily Tasks (Rozana Kaam)',
        'No fertilizer today': 'No fertilizer today (Aaj khad nahi)',
        'No pesticide today': 'No pesticide today (Aaj kheet nahi)',
        'Weekly Summary': 'Weekly Summary (Hafte Ka Khulasah)',
        'Next Week Preparation': 'Next Week Preparation (Agle Hafte Ki Tayyari)',
        'Focus on regular care and monitoring': 'Focus on regular care and monitoring (Baqaygi dekhbhal aur hifazat karein)',
        'Continue current routine and monitor plant growth': 'Mojood rawabit jari rakhein aur poda ki barqat dekhein'
    };
    
    return translations[text] || text;
}

// Function to translate daily task details to Roman Urdu with English labels
function translateTaskDetailsToRomanUrdu(text) {
    const translations = {
        // Water related tasks
        'Water the plants thoroughly': 'Poudon ko puri tarah se pani dein',
        'Check soil moisture': 'Zameen ki moisture check karen',
        'Adjust watering based on weather': 'Weather ke mutabiq pani adjust karen',
        'Water in the morning': 'Subah pani dein',
        'Water in the evening': 'Shaam ko pani dein',
        
        // Fertilizer related tasks
        'Apply nitrogen fertilizer': 'Nitrogen fertilizer lagayein',
        'Apply organic compost': 'Organic compost lagayein',
        'Check plant nutrient needs': 'Poudon ki nutrient zarurat check karen',
        'Prepare fertilizer solution': 'Fertilizer solution tayyar karen',
        
        // Pesticide related tasks
        'Apply preventive pesticide': 'Preventive pesticide lagayein',
        'Check for pests': 'Kheet check karen',
        'Remove infected leaves': 'Infected patton ko hataein',
        'Apply organic pesticide': 'Organic pesticide lagayein',
        
        // General care tasks
        'Monitor plant growth': 'Poudon ki barqat monitor karen',
        'Check for diseases': 'Bemariyan check karen',
        'Remove weeds': 'Ghaas hataein',
        'Prune dead leaves': 'Murda patton ko kattein',
        'Support growing plants': 'Barhte huye poudon ko support dein',
        'Check soil pH': 'Zameen ka pH check karen',
        'Loosen soil around plants': 'Poudon ke gird zameen naram karen',
        'Add mulch': 'Mulch add karen',
        'Check drainage': 'Drainage check karen',
        
        // Harvest related tasks
        'Check for ripe produce': 'Pake phal check karen',
        'Harvest ready crops': 'Tayyar fasat kattein',
        'Store harvested produce': 'Kati hui fasat store karen',
        
        // Planting related tasks
        'Planting rice seeds: If using seeds, sow them directly in the prepared rows at a depth of about 1 inch. Space seeds about 2-3 inches apart within the row.': 'Chawal ke beej lagana: Agar beej use kar rahe hain to unhein tayyar khet mein 1 inch ki depth mein lagayein. Har beej ke darmiyan 2-3 inch ki doori rakhein.',
        'Organize garden area': 'Bagh ke area organize karen',
        'Plan next week activities': 'Agle hafte ki activities plan karen',
        'Record observations': 'Observations record karen',
        'Take photos of progress': 'Progress ki photos lein'
    };
    
    return translations[text] || text;
}

// Navigation functions
function goToRecommendations() {
    if (typeof sessionManager !== 'undefined') {
        sessionManager.checkNavigation('recommendation', () => {
            window.location.href = 'index.html';
        });
    } else {
        window.location.href = 'index.html';
    }
}

function goToGrowthCycle() {
    if (selectedPlant) {
        const plantDataEncoded = encodeURIComponent(JSON.stringify(selectedPlant));
        window.location.href = `growth_cycle.html?plant=${plantDataEncoded}`;
    } else {
        alert('Please complete recommendation first');
    }
}

function goToWeeklySchedule() {
    // Stay on current page
}

async function loadUserProgress() {
    // Create cache key for user progress
    const cacheKey = `user_progress_${currentUser.username}`;
    
    // Check cache first
    const cachedData = localStorage.getItem(cacheKey);
    if (cachedData) {
        console.log('Using cached user progress data');
        const data = JSON.parse(cachedData);
        if (data.success) {
            userProgress = data.progress;
            return;
        }
    }
    
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/user-progress/${currentUser.username}`);
        const data = await response.json();
        
        if (data.success) {
            // Cache the response
            localStorage.setItem(cacheKey, JSON.stringify(data));
            console.log('User progress data cached');
            
            userProgress = data.progress;
        } else {
            console.error('Error loading user progress:', data.error);
            userProgress = null;
        }
    } catch (error) {
        console.error('Error loading user progress:', error);
        userProgress = null;
    }
}

async function saveFieldSizeToBackend(fieldSize, fieldUnit) {
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/save-field-size`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: currentUser.username,
                field_size: fieldSize,
                field_unit: fieldUnit
            })
        });
        const result = await response.json();
        if (!result.success) {
            console.error('Failed to save field size:', result.error);
        }
    } catch (error) {
        console.error('Error saving field size:', error);
    }
}

async function saveWeeklyScheduleToBackend(weekNumber, scheduleData) {
    if (!currentUser || !currentUser.username) {
        console.error('Cannot save weekly schedule: No current user or username');
        return;
    }
    
    if (!weekNumber || !scheduleData) {
        console.error('Cannot save weekly schedule: Missing week number or schedule data');
        return;
    }
    
    try {
        // Save weekly schedule to database
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/save-weekly-schedule`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: currentUser.username,
                week_number: weekNumber,
                schedule_data: scheduleData
            })
        });
        
        const result = await response.json();
        if (!result.success) {
            console.error('Failed to save weekly schedule:', result.message);
        } else {
            console.log('Weekly schedule saved successfully');
            
            // Update user progress with current week
            if (!userProgress.weekly_schedules) {
                userProgress.weekly_schedules = {};
            }
            userProgress.weekly_schedules[weekNumber] = scheduleData;
            userProgress.current_week = weekNumber;
            
            // Save to database user_progress
            await sessionManager.saveUserProgressToDatabase(userProgress);
            
            // Update session
            sessionManager.saveSession(currentUser, userProgress);
        }
    } catch (error) {
        console.error('Error saving weekly schedule:', error);
    }
}

// Logout function for weekly schedule page
function logout() {
    console.log('Logout function called in weekly schedule');
    
    // Clear user data
    currentUser = null;
    userProgress = null;
    selectedPlant = null;
    currentWeek = 1;
    previousWeekAnalysis = null;
    
    // Clear localStorage
    localStorage.clear();
    
    // Redirect to login page
    window.location.href = 'index.html';
}

// Global variables
let selectedPlant = null;
let currentWeek = 1;
let previousWeekAnalysis = null;

// Initialize weekly schedule page
document.addEventListener('DOMContentLoaded', async function() {
    console.log('Weekly schedule page loaded');
    
    // Track page visit
    if (typeof sessionManager !== 'undefined') {
        await sessionManager.trackPageVisit('weekly_schedule');
    }
    
    // Get current user from session
    const sessionData = sessionManager.loadSession();
    if (sessionData && sessionData.user) {
        currentUser = sessionData.user;
        userProgress = sessionData.progress || {};
        console.log('User session restored:', currentUser);
        console.log('User progress restored:', userProgress);
    }
    
    // Get data from URL parameters or localStorage
    const urlParams = new URLSearchParams(window.location.search);
    const plantData = urlParams.get('plant');
    const userData = localStorage.getItem('currentUser');
    
    if (userData) {
        currentUser = JSON.parse(userData);
        
        // Update user info display using consistent function
        if (typeof updateUserInfoDisplay === 'function') {
            updateUserInfoDisplay();
        } else {
            // Fallback for weekly schedule page
            const userTypeElement = document.getElementById('userType');
            const usernameElement = document.getElementById('username');
            
            console.log('Weekly schedule - Found userTypeElement:', userTypeElement);
            console.log('Weekly schedule - Found usernameElement:', usernameElement);
            console.log('Weekly schedule - Current user data:', currentUser);
            
            if (userTypeElement) {
                if (currentUser && (currentUser.user_type || currentUser.type)) {
                    const userType = (currentUser.user_type || currentUser.type).toString();
                    userTypeElement.textContent = userType.charAt(0).toUpperCase() + userType.slice(1);
                    console.log('Weekly schedule - Updated userType display to:', userType);
                } else {
                    userTypeElement.textContent = '';
                    console.log('Weekly schedule - No user type found');
                }
            } else {
                console.log('Weekly schedule - userType element not found');
            }
            
            if (usernameElement) {
                if (currentUser && currentUser.username) {
                    usernameElement.textContent = currentUser.username;
                    console.log('Weekly schedule - Updated username display to:', currentUser.username);
                } else {
                    usernameElement.textContent = '';
                    console.log('Weekly schedule - No username found');
                }
            } else {
                console.log('Weekly schedule - username element not found');
            }
        }
    }
    
    if (plantData) {
        selectedPlant = JSON.parse(decodeURIComponent(plantData));
        console.log('Got selected plant from URL:', selectedPlant);
    } else {
        // Check for stored plant data from localStorage
        const storedPlant = localStorage.getItem('selectedPlant');
        if (storedPlant) {
            selectedPlant = JSON.parse(storedPlant);
            console.log('Got selected plant from localStorage:', selectedPlant);
        } else {
            // Try to get from restored user progress
            if (userProgress && userProgress.selected_plant) {
                selectedPlant = userProgress.selected_plant;
                console.log('Got selected plant from user progress:', selectedPlant);
            } else {
                console.log('No selected plant found anywhere');
            }
        }
    }
    
    console.log('Final selectedPlant:', selectedPlant);
    console.log('Final currentUser:', currentUser);
    initializeWeeklySchedule();
});

async function initializeWeeklySchedule() {
    // Load user progress from localStorage
    const storedUserProgress = localStorage.getItem('userProgress');
    
    if (storedUserProgress) {
        userProgress = JSON.parse(storedUserProgress);
    }
    
    // Restore current week from localStorage
    const storedCurrentWeek = localStorage.getItem('currentWeek');
    if (storedCurrentWeek) {
        currentWeek = parseInt(storedCurrentWeek);
        console.log('Restored current week from localStorage:', currentWeek);
    }
    
    if (!selectedPlant || !currentUser) {
        showError('Missing required information. Please start over.');
        return;
    }
    
    // Update plant header
    const plantNameElement = document.getElementById('plantName');
    if (plantNameElement) {
        plantNameElement.textContent = selectedPlant.name;
    }
    
    // Always try to fetch weekly schedules from database first
    console.log('Fetching weekly schedules from database...');
    await fetchWeeklySchedulesFromDatabase();
    
    // Check if data was fetched and display it
    if (userProgress && userProgress.weekly_schedules && Object.keys(userProgress.weekly_schedules).length > 0) {
        console.log('Weekly schedules fetched from database successfully');
        
        // Set current week from user progress
        currentWeek = userProgress.current_week || currentWeek;
        
        // Display stored schedule for current week
        const weekKey = currentWeek.toString();
        if (userProgress.weekly_schedules[weekKey]) {
            displayWeeklySchedule({
                week_number: currentWeek,
                schedule: userProgress.weekly_schedules[weekKey]
            });
            return;
        }
    }
    
    // Check if user progress exists and has weekly schedules (fallback)
    if (userProgress && userProgress.weekly_schedules && Object.keys(userProgress.weekly_schedules).length > 0) {
        // Use stored data from user progress
        console.log('Using stored weekly schedule data from user progress');
        
        // Set current week from user progress
        currentWeek = userProgress.current_week || currentWeek;
        
        // Display stored schedule for current week
        const weekKey = currentWeek.toString();
        if (userProgress.weekly_schedules[weekKey]) {
            displayWeeklySchedule({
                week_number: currentWeek,
                schedule: userProgress.weekly_schedules[weekKey]
            });
            return;
        }
    }
    
    // Update week number display
    document.getElementById('weekNumber').textContent = currentWeek;
    document.getElementById('currentWeek').textContent = currentWeek;
    
    // Also update upload section week number if it's visible
    const uploadSection = document.getElementById('uploadSection');
    if (uploadSection && !uploadSection.classList.contains('hidden')) {
        document.getElementById('currentWeek').textContent = currentWeek;
        console.log('Updated upload section week number to:', currentWeek);
    }
    
    // Get field size from user progress or localStorage
    let fieldSize = localStorage.getItem('fieldSize') || (userProgress && userProgress.field_size);
    let fieldUnit = localStorage.getItem('fieldUnit') || (userProgress && userProgress.field_unit);
    
    console.log('Field size check - localStorage:', localStorage.getItem('fieldSize'), 'userProgress:', userProgress ? userProgress.field_size : 'null');
    console.log('Field unit check - localStorage:', localStorage.getItem('fieldUnit'), 'userProgress:', userProgress ? userProgress.field_unit : 'null');
    
    // If still no field size, prompt user
    if (!fieldSize) {
        fieldSize = prompt('Enter your field size:');
        const userType = (currentUser.user_type || currentUser.type || '').toString();
        fieldUnit = userType === 'farmer' ? 'acres' : 'square_meters';
        
        if (fieldSize) {
            // Save field size to backend and localStorage
            await saveFieldSizeToBackend(parseFloat(fieldSize), fieldUnit);
            localStorage.setItem('fieldSize', fieldSize);
            localStorage.setItem('fieldUnit', fieldUnit);
        }
    }
    
    if (fieldSize) {
        getWeeklySchedule(fieldSize, fieldUnit);
    } else {
        showError('Field size is required to generate schedule.');
    }
}

async function getWeeklySchedule(fieldSize, fieldUnit) {
    // Show loading
    document.getElementById('loadingSection').classList.remove('hidden');
    document.getElementById('scheduleSection').classList.add('hidden');
    document.getElementById('errorSection').classList.add('hidden');
    
    // Database-first initialization
    if (currentUser) {
        const progress = await sessionManager.initializeFromDatabase(currentUser.username);
        
        // Check if weekly schedule data already exists for current week
        if (progress && progress.weekly_schedules && progress.weekly_schedules[currentWeek]) {
            console.log('Using database weekly schedule data for week', currentWeek);
            
            // Restore existing weekly schedule data
            displayWeeklySchedule(progress.weekly_schedules[currentWeek]);
            
            // Update current week if different
            if (progress.current_week && progress.current_week !== currentWeek) {
                currentWeek = progress.current_week;
                updateWeekDisplay();
            }
            
            return; // Don't proceed with new API call
        }
    }
    
    // Create cache key
    const cacheKey = `weekly_schedule_${selectedPlant.name}_${selectedPlant.category}_${fieldSize}_${fieldUnit}_${currentUser.user_type || currentUser.type}_week${currentWeek}`;
    
    // Check cache first
    const cachedData = localStorage.getItem(cacheKey);
    if (cachedData) {
        console.log('Using cached weekly schedule data');
        const data = JSON.parse(cachedData);
        console.log('Cached data structure:', data);
        if (data.success) {
            // Check if the data has the expected structure
            let scheduleData = data.weekly_schedule;
            if (!scheduleData && data.schedule) {
                scheduleData = data.schedule;
            }
            if (!scheduleData && data.data) {
                scheduleData = data.data;
            }
            console.log('Schedule data to display:', scheduleData);
            
            if (scheduleData) {
                displayWeeklySchedule(scheduleData);
                
                // Save weekly schedule to backend (only if not already saved)
                await saveWeeklyScheduleToBackend(currentWeek, scheduleData);
                return;
            } else {
                console.error('No valid schedule data found in cached response');
            }
        }
    }
    
    try {
        console.log('Making API call for week', currentWeek);
        
        // Prepare request body
        const requestBody = {
            plant_name: selectedPlant.name,
            plant_category: selectedPlant.category,
            field_size: parseFloat(fieldSize),
            field_unit: fieldUnit,
            user_type: currentUser.user_type || currentUser.type,
            week_number: currentWeek
        };
        
        // Week 1: Add sensor values from user progress or use defaults
        if (currentWeek === 1) {
            if (userProgress && userProgress.sensor_values) {
                requestBody.sensor_values = userProgress.sensor_values;
            } else {
                // Use default sensor values if not available
                requestBody.sensor_values = {
                    temperature: 25,
                    humidity: 60,
                    moisture: 40
                };
                console.log('Using default sensor values for week 1:', requestBody.sensor_values);
            }
        }
        // Week 2+: Add previous week analysis
        else if (currentWeek > 1 && previousWeekAnalysis) {
            requestBody.previous_week_analysis = previousWeekAnalysis;
            console.log('Adding previous week analysis for Week', currentWeek);
        }
        
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/weekly-schedule`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });
        
        console.log('API response status:', response.status);
        const data = await response.json();
        console.log('API response data:', data);
        
        if (data.success) {
            // Cache the response
            localStorage.setItem(cacheKey, JSON.stringify(data));
            console.log('Weekly schedule data cached');
            
            displayWeeklySchedule(data.schedule);
            
            // Save weekly schedule to backend
            await saveWeeklyScheduleToBackend(currentWeek, data.schedule);
        } else {
            console.error('API error:', data.error);
            showError('Error getting weekly schedule: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Network error:', error);
        showError('Error connecting to server. Please try again.');
    } finally {
        // Hide loading
        document.getElementById('loadingSection').classList.add('hidden');
    }
}

function displayWeeklySchedule(schedule) {
    console.log('displayWeeklySchedule called with:', schedule);
    console.log('schedule structure:', JSON.stringify(schedule, null, 2));
    
    // Check if schedule is valid
    if (!schedule) {
        console.error('Invalid schedule data provided');
        showError('Invalid schedule data received');
        return;
    }
    
    // Handle the case where schedule contains nested data
    let actualSchedule = schedule;
    if (schedule.schedule) {
        actualSchedule = schedule.schedule;
        console.log('Using nested schedule data:', actualSchedule);
    }
    
    // Hide loading and error sections
    document.getElementById('loadingSection').classList.add('hidden');
    document.getElementById('errorSection').classList.add('hidden');
    
    // Show schedule section
    document.getElementById('scheduleSection').classList.remove('hidden');
    
    // Update week number
    document.getElementById('weekNumber').textContent = schedule.week_number || currentWeek;
    document.getElementById('currentWeek').textContent = schedule.week_number || currentWeek;
    
    // Generate schedule HTML
    let scheduleHtml = '';
    
    if (actualSchedule.schedule_type === 'farming') {
        scheduleHtml = generateFarmerSchedule(actualSchedule.daily_tasks);
    } else {
        console.log('Calling generateGardenerSchedule with daily_tasks:', actualSchedule.daily_tasks);
        scheduleHtml = generateGardenerSchedule(actualSchedule.daily_tasks);
    }
    
    // Add weekly summary
    scheduleHtml += `
        <div class="alert alert-info mt-4">
            <h5><i class="fas fa-info-circle"></i> Weekly Summary</h5>
            <p>${schedule.weekly_summary || 'Focus on regular care and monitoring.'}</p>
            <p><strong>Next Week Preparation:</strong> ${schedule.next_week_preparation || 'Continue current routine and monitor plant growth.'}</p>
        </div>
    `;
    
    document.getElementById('weeklySchedule').innerHTML = scheduleHtml;
    
    // Scroll to schedule
    document.getElementById('scheduleSection').scrollIntoView({ behavior: 'smooth' });
}

function generateFarmerSchedule(dailyTasks) {
    let html = '<div class="row">';
    
    dailyTasks.forEach(task => {
        html += `
            <div class="col-md-6 col-lg-4">
                <div class="day-card">
                    <h5><i class="fas fa-calendar-day"></i> ${translateToRomanUrdu(task.day)}</h5>
                    
                    <div class="task-section">
                        <h6><i class="fas fa-tint text-primary"></i> ${translateToRomanUrdu('Water Requirements')}</h6>
                        <div class="info-badge">
                            <i class="fas fa-glass-water"></i> ${task.water_liters} ${translateToRomanUrdu('Liters')}
                        </div>
                        <div class="info-badge">
                            <i class="fas fa-droplet"></i> ${task.water_gallons.toFixed(1)} ${translateToRomanUrdu('Gallons')}
                        </div>
                    </div>
                    
                    ${task.fertilizer.name !== 'None' ? `
                        <div class="task-section">
                            <h6><i class="fas fa-flask text-success"></i> ${translateToRomanUrdu('Fertilizer')}</h6>
                            <p><strong>${translateToRomanUrdu('Quantity')}:</strong> ${task.fertilizer.quantity}</p>
                            <p><strong>${translateToRomanUrdu('Method')}:</strong> ${task.fertilizer.method}</p>
                        </div>
                    ` : ''}
                    
                    ${task.pesticide.name !== 'None' ? `
                        <div class="task-section">
                            <h6><i class="fas fa-shield-alt text-warning"></i> ${translateToRomanUrdu('Pesticide')}</h6>
                            <p><strong>${translateToRomanUrdu('Quantity')}:</strong> ${task.pesticide.quantity}</p>
                            <p><strong>${translateToRomanUrdu('Method')}:</strong> ${task.pesticide.method}</p>
                        </div>
                    ` : ''}
                    
                    <div class="task-section">
                        <h6><i class="fas fa-tasks text-info"></i> ${translateToRomanUrdu('Other Tasks')}</h6>
                        <ul class="mb-0">
                            ${task.other_tasks.map(t => `<li>${translateTaskDetailsToRomanUrdu(t)}</li>`).join('')}
                        </ul>
                    </div>
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    return html;
}

function generateGardenerSchedule(dailyTasks) {
    let html = '';
    
    dailyTasks.forEach(task => {
        html += `
            <div class="day-card">
                <h4><i class="fas fa-calendar-day"></i> ${translateToRomanUrdu(task.day)}</h4>
                
                <div class="row">
                    <div class="col-md-4">
                        <div class="task-section">
                            <h6><i class="fas fa-tint text-primary"></i> ${translateToRomanUrdu('Water')}</h6>
                            <div class="info-badge">
                                <i class="fas fa-glass-water"></i> ${task.water_liters || '0'} L
                            </div>
                            <div class="info-badge">
                                <i class="fas fa-droplet"></i> ${task.water_gallons ? task.water_gallons.toFixed(1) : '0.0'} Gal
                            </div>
                        </div>
                    </div>
                    
                    <div class="col-md-4">
                        ${task.fertilizer && task.fertilizer.name && task.fertilizer.name !== 'None' ? `
                            <div class="task-section">
                                <h6><i class="fas fa-flask text-success"></i> ${translateToRomanUrdu('Fertilizer')}</h6>
                                <p><strong>${task.fertilizer.name}</strong></p>
                                <p><strong>${translateToRomanUrdu('Quantity')}:</strong> ${task.fertilizer.quantity}</p>
                                <p><strong>${translateToRomanUrdu('Method')}:</strong> ${task.fertilizer.method}</p>
                            </div>
                        ` : `<div class="task-section"><p class="text-muted">${translateToRomanUrdu('No fertilizer today')}</p></div>`}
                    </div>
                    
                    <div class="col-md-4">
                        ${task.pesticide && task.pesticide.name && task.pesticide.name !== 'None' ? `
                            <div class="task-section">
                                <h6><i class="fas fa-shield-alt text-warning"></i> ${translateToRomanUrdu('Pesticide')}</h6>
                                <p><strong>${task.pesticide.name}</strong></p>
                                <p><strong>${translateToRomanUrdu('Quantity')}:</strong> ${task.pesticide.quantity}</p>
                                <p><strong>${translateToRomanUrdu('Method')}:</strong> ${task.pesticide.method}</p>
                            </div>
                        ` : `<div class="task-section"><p class="text-muted">${translateToRomanUrdu('No pesticide today')}</p></div>`}
                    </div>
                </div>
                
                <div class="task-section mt-3">
                    <h6><i class="fas fa-tasks text-info"></i> ${translateToRomanUrdu('Daily Tasks')}</h6>
                    <div class="row">
                        ${task.other_tasks.map(t => `
                            <div class="col-md-6">
                                <i class="fas fa-check text-success"></i> ${translateTaskDetailsToRomanUrdu(t)}
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    });
    
    return html;
}

// Image upload handling
document.getElementById('imageInput').addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('previewImg').src = e.target.result;
            document.getElementById('imagePreview').classList.remove('hidden');
        };
        reader.readAsDataURL(file);
    }
});

async function analyzeImage() {
    const imageInput = document.getElementById('imageInput');
    const file = imageInput.files[0];
    
    if (!file) {
        alert('Please select an image first');
        return;
    }
    
    // Convert image to base64
    const reader = new FileReader();
    reader.onload = async function(e) {
        const base64Data = e.target.result.split(',')[1]; // Remove data URL prefix
        
        // Create better cache key for image analysis (using more unique hash of image data)
        const imageHash = base64Data.substring(0, 100); // Use first 100 chars for better uniqueness
        const cacheKey = `image_analysis_${selectedPlant.name}_${currentWeek}_${imageHash}`;
        
        console.log('New image uploaded, cache key:', cacheKey);
        
        // Clear any existing cache for this week to force fresh analysis
        const weekCacheKeys = Object.keys(localStorage).filter(key => 
            key.startsWith(`image_analysis_${selectedPlant.name}_${currentWeek}_`) && key !== cacheKey
        );
        weekCacheKeys.forEach(key => localStorage.removeItem(key));
        
        // Check cache first (but only for this exact image)
        const cachedData = localStorage.getItem(cacheKey);
        if (cachedData) {
            console.log('Using cached image analysis data for this exact image');
            const data = JSON.parse(cachedData);
            if (data.success) {
                displayAnalysisResults(data.analysis);
                previousWeekAnalysis = data.analysis;
                return;
            }
        }
        
        try {
            const response = await fetch(`${sessionManager.API_BASE}/api/plants/analyze-plant-image`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    image_data: base64Data,
                    plant_name: selectedPlant.name,
                    week_number: currentWeek
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                // Cache the response
                localStorage.setItem(cacheKey, JSON.stringify(data));
                console.log('Image analysis data cached');
                
                displayAnalysisResults(data.analysis);
                previousWeekAnalysis = data.analysis;
            } else {
                showError('Error analyzing image: ' + data.error);
            }
        } catch (error) {
            console.error('Error:', error);
            showError('Error analyzing image. Please try again.');
        }
    };
    reader.readAsDataURL(file);
}

function displayAnalysisResults(analysis) {
    // Show analysis section
    document.getElementById('analysisSection').classList.remove('hidden');
    document.getElementById('uploadSection').classList.add('hidden');
    
    // Check if plant is ready for harvest
    const isHarvestReady = analysis.growth_stage && (
        analysis.growth_stage.toLowerCase().includes('harvest') ||
        analysis.growth_stage.toLowerCase().includes('mature') ||
        analysis.growth_stage.toLowerCase().includes('ready') ||
        analysis.health_status === 'ready for harvest'
    );
    
    // Display analysis results
    let resultsHtml = `
        <div class="row">
            <div class="col-md-6">
                <p><strong>Growth Stage:</strong> ${analysis.growth_stage}</p>
                <p><strong>Health Status:</strong> <span class="badge ${analysis.health_status === 'healthy' ? 'bg-success' : 'bg-warning'}">${analysis.health_status}</span></p>
                <p><strong>Plant Height:</strong> ${analysis.plant_height_estimate}</p>
                <p><strong>Leaf Condition:</strong> ${analysis.leaf_condition}</p>
            </div>
            <div class="col-md-6">
                <p><strong>Water Needs:</strong> ${analysis.water_needs}</p>
                <p><strong>Next Week Focus:</strong> ${analysis.next_week_focus}</p>
            </div>
        </div>
    `;
    
    if (analysis.issues_detected && analysis.issues_detected.length > 0) {
        resultsHtml += `
            <div class="mt-3">
                <h6><i class="fas fa-exclamation-triangle text-warning"></i> Issues Detected:</h6>
                <ul>
                    ${analysis.issues_detected.map(issue => `<li>${issue}</li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    if (analysis.recommendations && analysis.recommendations.length > 0) {
        resultsHtml += `
            <div class="mt-3">
                <h6><i class="fas fa-lightbulb text-info"></i> Recommendations:</h6>
                <ul>
                    ${analysis.recommendations.map(rec => `<li>${rec}</li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    // Add harvest congratulations or schedule button
    if (isHarvestReady) {
        resultsHtml += `
            <div class="mt-4 alert alert-success">
                <h5><i class="fas fa-trophy text-warning"></i> Mubarak ho! Aap ka pooda tayyar hai!</h5>
                <p class="mb-2">Aap ka ${selectedPlant.name} ka pooda harvest stage par pohonch gaya hai!</p>
                <p class="mb-3">Ab aap apni mehnat ka hasil le sakte hain. Bohat mubarak ho!</p>
                <button class="btn btn-success" onclick="startNewCycle()">
                    <i class="fas fa-redo"></i> Naya Shuru Karen
                </button>
            </div>
        `;
    } else {
        resultsHtml += `
            <div class="mt-3">
                <button class="btn btn-primary" onclick="generateScheduleFromAnalysis()">
                    <i class="fas fa-calendar-alt"></i> Next Week Schedule Banayein
                </button>
            </div>
        `;
    }
    
    document.getElementById('analysisResults').innerHTML = resultsHtml;
    
    // Enable next week button only if not harvest ready
    if (!isHarvestReady) {
        document.getElementById('nextWeekBtn').disabled = false;
    } else {
        document.getElementById('nextWeekBtn').disabled = true;
    }
}

function generateScheduleFromAnalysis() {
    console.log('Generating next week schedule based on analysis...');
    
    // Get field size from localStorage
    const fieldSize = localStorage.getItem('fieldSize');
    const fieldUnit = localStorage.getItem('fieldUnit');
    
    if (fieldSize) {
        // Call the existing getNextWeekSchedule function which handles schedule generation
        getNextWeekSchedule();
    } else {
        showError('Field size information lost. Please refresh the page.');
    }
}

function startNewCycle() {
    // Confirm with user before starting new cycle
    if (confirm('Kya aap nayil cycle shuru karna chahte hain?')) {
        // Clear user progress
        userProgress = {
            current_stage: 'recommendations',
            sensor_values: {},
            selected_plant: null,
            field_size: null,
            field_unit: null,
            growth_cycle_data: null,
            weekly_schedules: {},
            current_week: 1,
            last_activity: null
        };
        
        // Clear localStorage
        localStorage.removeItem('currentWeek');
        localStorage.removeItem('selectedPlant');
        localStorage.removeItem('fieldSize');
        localStorage.removeItem('fieldUnit');
        
        // Save cleared progress to backend
        if (currentUser) {
            fetch(`${sessionManager.API_BASE}/api/plants/user-progress/${currentUser.username}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(userProgress)
            }).then(() => {
                // Redirect to recommendations page
                window.location.href = 'index.html';
            }).catch(error => {
                console.error('Error resetting progress:', error);
                // Still redirect even if backend update fails
                window.location.href = 'index.html';
            });
        } else {
            // Redirect to recommendations page
            window.location.href = 'index.html';
        }
    }
}

async function getNextWeekSchedule() {
    currentWeek++;
    previousWeekAnalysis = document.getElementById('analysisResults').innerHTML;
    
    // Save current week to localStorage
    localStorage.setItem('currentWeek', currentWeek.toString());
    console.log('Saved current week to localStorage:', currentWeek);
    
    // Update week display
    document.getElementById('weekNumber').textContent = currentWeek;
    document.getElementById('currentWeek').textContent = currentWeek;
    
    // Continue image upload for all weeks until plant reaches final stage
    console.log('Week', currentWeek, '- showing image upload for continued monitoring');
    
    // Hide analysis section and show upload section
    document.getElementById('analysisSection').classList.add('hidden');
    document.getElementById('uploadSection').classList.remove('hidden');
    document.getElementById('imagePreview').classList.add('hidden');
    document.getElementById('nextWeekBtn').disabled = true;
    
    // Ensure week number is updated in upload section
    document.getElementById('currentWeek').textContent = currentWeek;
    console.log('Upload section shown for week:', currentWeek);
    
    // Get field size from localStorage
    const fieldSize = localStorage.getItem('fieldSize');
    const fieldUnit = localStorage.getItem('fieldUnit');
    
    if (fieldSize) {
        await getWeeklySchedule(fieldSize, fieldUnit);
    } else {
        showError('Field size information lost. Please refresh the page.');
    }
}

// Fetch weekly schedules from database
async function fetchWeeklySchedulesFromDatabase() {
    if (!currentUser || !selectedPlant) {
        console.log('Missing user or plant, cannot fetch weekly schedules from database');
        return;
    }
    
    try {
        console.log('Fetching weekly schedules from database for:', currentUser.username, selectedPlant.name);
        
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/weekly-schedules/${currentUser.username}/${selectedPlant.name}`);
        const data = await response.json();
        
        if (data.success && data.schedules && data.schedules.length > 0) {
            console.log('Weekly schedules fetched from database:', data.schedules.length, 'weeks');
            
            // Update userProgress with fetched schedules
            if (!userProgress) userProgress = {};
            userProgress.weekly_schedules = {};
            
            // Convert array to object format
            data.schedules.forEach(schedule => {
                userProgress.weekly_schedules[schedule.week_number.toString()] = schedule.schedule_data;
            });
            
            // Set current week to the latest week
            const latestWeek = Math.max(...data.schedules.map(s => s.week_number));
            currentWeek = latestWeek;
            userProgress.current_week = currentWeek;
            
            // Display the latest week
            const weekKey = currentWeek.toString();
            if (userProgress.weekly_schedules[weekKey]) {
                displayWeeklySchedule({
                    week_number: currentWeek,
                    schedule: userProgress.weekly_schedules[weekKey]
                });
            }
            
            // Update week display
            document.getElementById('weekNumber').textContent = currentWeek;
            document.getElementById('currentWeek').textContent = currentWeek;
            
            // Save to session
            if (typeof sessionManager !== 'undefined') {
                sessionManager.saveSession(currentUser, userProgress);
            }
            
            console.log('Weekly schedules restored from database');
        } else {
            console.log('No weekly schedules found in database');
        }
    } catch (error) {
        console.error('Error fetching weekly schedules from database:', error);
    }
}

function showError(message) {
    document.getElementById('errorMessage').textContent = message;
    document.getElementById('errorSection').classList.remove('hidden');
    document.getElementById('loadingSection').classList.add('hidden');
    document.getElementById('scheduleSection').classList.add('hidden');
}

// Reset all data function
function resetAllData() {
    // This function should be defined elsewhere or removed
    alert('Reset function is not available on this page. Please go to the dashboard to reset your progress.');
}

// Update week display function
function updateWeekDisplay() {
    document.getElementById('weekNumber').textContent = currentWeek;
    document.getElementById('currentWeek').textContent = currentWeek;
}
