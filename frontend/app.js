// Session Management
class SessionManager {
    constructor() {
        this.SESSION_KEY = 'plantRecommendationSession';
        this.USER_KEY = 'currentUser';
        this.PROGRESS_KEY = 'userProgress';
        this.API_BASE = 'http://localhost:5000';
    }
    
    // Save session data
    saveSession(userData, userProgress) {
        console.log('SessionManager.saveSession called with:', { userData, userProgress });
        
        const sessionData = {
            user: userData,
            progress: userProgress,
            timestamp: new Date().toISOString(),
            lastActivity: Date.now()
        };
        
        console.log('Session data to be saved:', sessionData);
        
        localStorage.setItem(this.SESSION_KEY, JSON.stringify(sessionData));
        localStorage.setItem(this.USER_KEY, JSON.stringify(userData));
        localStorage.setItem(this.PROGRESS_KEY, JSON.stringify(userProgress));
        
        // Verify what was saved
        const savedUser = localStorage.getItem(this.USER_KEY);
        console.log('Saved user data in localStorage:', savedUser);
    }
    
    // Database-first initialization
    async initializeFromDatabase(username) {
        try {
            // Fetch from database first
            const response = await fetch(`${this.API_BASE}/api/plants/user-data/${username}`);
            
            if (response.status === 404) {
                console.log('No user data found in database (404), checking localStorage');
                return this.loadSession();
            }
            
            const data = await response.json();
            
            if (data.success && data.user_progress) {
                // Restore from database
                console.log('Database response - full user_progress:', data.user_progress);
                console.log('Database response - sensor_values:', data.user_progress.sensor_values);
                this.saveSession(data.user, data.user_progress);
                return data.user_progress;
            } else {
                // No data in database, check localStorage
                return this.loadSession();
            }
            
        } catch (error) {
            console.error('Error initializing from database:', error);
            return this.loadSession();
        }
    }
    
    // Save user progress to database
    async saveUserProgressToDatabase(progressData) {
        try {
            const currentUser = this.getCurrentUser();
            if (!currentUser) return false;
            
            const response = await fetch(`${this.API_BASE}/api/plants/save-user-progress`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: currentUser.username,
                    progress_data: progressData
                })
            });
            
            const result = await response.json();
            return result.success;
            
        } catch (error) {
            console.error('Error saving user progress to database:', error);
            return false;
        }
    }
    
    // Track page visit
    async trackPageVisit(pageName) {
        try {
            const currentUser = this.getCurrentUser();
            if (!currentUser) return;
            
            const progressData = {
                last_active_page: pageName,
                last_visit_time: new Date().toISOString()
            };
            
            await this.saveUserProgressToDatabase(progressData);
            
        } catch (error) {
            console.error('Error tracking page visit:', error);
        }
    }
    
    // Load session data
    loadSession() {
        try {
            const sessionData = localStorage.getItem(this.SESSION_KEY);
            if (!sessionData) return null;
            
            const session = JSON.parse(sessionData);
            
            // Check if session is expired (24 hours)
            const now = Date.now();
            const sessionAge = now - new Date(session.timestamp).getTime();
            const maxAge = 24 * 60 * 60 * 1000; // 24 hours
            
            if (sessionAge > maxAge) {
                this.clearSession();
                return null;
            }
            
            return session;
            
        } catch (error) {
            console.error('Error loading session:', error);
            this.clearSession();
            return null;
        }
    }
    
    // Update last activity
    updateActivity() {
        try {
            const sessionData = localStorage.getItem(this.SESSION_KEY);
            if (sessionData) {
                const session = JSON.parse(sessionData);
                session.lastActivity = Date.now();
                localStorage.setItem(this.SESSION_KEY, JSON.stringify(session));
            }
        } catch (error) {
            console.error('Error updating activity:', error);
        }
    }
    
    // Check if navigation is allowed to a specific stage
    canNavigateToStage(targetStage) {
        const session = this.loadSession();
        if (!session || !session.progress) {
            return true; // Allow if no session exists
        }
        
        const currentStage = session.progress.current_stage || 'recommendation';
        
        // Allow all navigation
        return true;
    }
    
    // Show reset confirmation dialog (only for recommendation page)
    showResetConfirmation(targetStage, onConfirm) {
        const modal = document.createElement('div');
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 10000;
        `;
        
        modal.innerHTML = `
            <div style="background: white; padding: 30px; border-radius: 10px; max-width: 400px; text-align: center;">
                <h3 style="color: #d32f2f; margin-bottom: 20px;">
                    <i class="fas fa-exclamation-triangle"></i> Reset Progress?
                </h3>
                <p style="margin-bottom: 20px; color: #333;">
                    Going back to <strong>Recommendation</strong> will delete all your current progress and restart from the beginning.
                </p>
                <ul style="text-align: left; margin-bottom: 20px; color: #666;">
                    <li>All saved recommendations</li>
                    <li>Growth cycle information</li>
                    <li>Weekly schedules</li>
                    <li>Current plant selection</li>
                </ul>
                <p style="margin-bottom: 25px; color: #d32f2f; font-weight: bold;">
                    This action cannot be undone!
                </p>
                <div style="display: flex; gap: 10px; justify-content: center;">
                    <button id="confirmReset" style="background: #d32f2f; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">
                        <i class="fas fa-trash"></i> Yes, Reset Everything
                    </button>
                    <button id="cancelReset" style="background: #6c757d; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">
                        <i class="fas fa-times"></i> Cancel
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Add event listeners with small delay to ensure DOM is ready
        setTimeout(() => {
            const confirmBtn = document.getElementById('confirmReset');
            const cancelBtn = document.getElementById('cancelReset');
            
            if (confirmBtn) {
                confirmBtn.addEventListener('click', () => {
                    if (document.body.contains(modal)) {
                        document.body.removeChild(modal);
                    }
                    onConfirm();
                });
            }
            
            if (cancelBtn) {
                cancelBtn.addEventListener('click', () => {
                    if (document.body.contains(modal)) {
                        document.body.removeChild(modal);
                    }
                });
            }
            
            // Close on backdrop click
            modal.addEventListener('click', (e) => {
                if (e.target === modal && document.body.contains(modal)) {
                    document.body.removeChild(modal);
                }
            });
        }, 100);
    }
    
    // Check navigation and show confirmation if needed
    checkNavigation(targetStage, onNavigate) {
        if (!this.canNavigateToStage(targetStage)) {
            // Show reset confirmation for recommendation page
            this.showResetConfirmation(targetStage, async () => {
                const success = await this.deleteAllProgress();
                if (success) {
                    onNavigate();
                }
            });
        } else {
            onNavigate();
        }
    }
    
    // Delete all user progress from database
    async deleteAllProgress() {
        const session = this.loadSession();
        if (!session || !session.user) {
            return false;
        }
        
        try {
            const username = session.user.username;
            console.log('Deleting all progress for user:', username);
            
            // Delete from all tables
            const endpoints = [
                `/api/plants/delete-user-progress/${username}`,
                `/api/plants/delete-growth-cycles/${username}`,
                `/api/plants/delete-weekly-schedules/${username}`
            ];
            
            for (const endpoint of endpoints) {
                const response = await fetch(`${this.API_BASE}${endpoint}`, {
                    method: 'DELETE'
                });
                
                if (!response.ok) {
                    console.warn(`Failed to delete from ${endpoint}`);
                }
            }
            
            // Clear local session and storage
            this.clearSession();
            localStorage.clear();
            
            console.log('All progress deleted successfully');
            return true;
            
        } catch (error) {
            console.error('Error deleting all progress:', error);
            return false;
        }
    }
    
    // Clear session
    clearSession() {
        localStorage.removeItem(this.SESSION_KEY);
        localStorage.removeItem(this.USER_KEY);
        localStorage.removeItem(this.PROGRESS_KEY);
    }
    
    // Check if session is valid
    isSessionValid() {
        const session = this.loadSession();
        if (!session) return false;
        
        // Check if session is older than 24 hours
        const sessionAge = Date.now() - session.lastActivity;
        const maxAge = 24 * 60 * 60 * 1000; // 24 hours
        
        return sessionAge < maxAge;
    }
    
    // Get current user
    getCurrentUser() {
        try {
            const userData = localStorage.getItem(this.USER_KEY);
            console.log('SessionManager.getCurrentUser - raw userData:', userData);
            
            if (userData) {
                const parsed = JSON.parse(userData);
                console.log('SessionManager.getCurrentUser - parsed user:', parsed);
                
                // Check if the parsed data is actually a user object
                if (parsed && typeof parsed === 'object' && parsed.username) {
                    return parsed;
                } else {
                    console.warn('SessionManager.getCurrentUser - corrupted user data found, clearing session');
                    this.clearSession();
                    return null;
                }
            }
            
            return null;
            
        } catch (error) {
            console.error('SessionManager.getCurrentUser - error:', error);
            // Clear corrupted data
            this.clearSession();
            return null;
        }
    }
    
    // Clear corrupted data
    clearCorruptedData() {
        console.log('Clearing potentially corrupted session data...');
        this.clearSession();
        
        // Also clear the global variables
        if (typeof currentUser !== 'undefined') {
            currentUser = null;
        }
        if (typeof userProgress !== 'undefined') {
            userProgress = null;
        }
    }
}

// Initialize session manager
const sessionManager = new SessionManager();

// Global variables
let currentUser = null;
let userProgress = null;

// Notification system
function showNotification(title, message, type = 'info') {
    // Check if browser supports notifications
    if ("Notification" in window) {
        // Request permission if not granted
        if (Notification.permission === "default") {
            Notification.requestPermission().then(permission => {
                if (permission === "granted") {
                    new Notification(title, {
                        body: message,
                        icon: '/favicon.ico'
                    });
                } else {
                    // Fallback to alert
                    console.log('Notification permission denied, using alert');
                    alert(`${title}: ${message}`);
                }
            });
        } else if (Notification.permission === "granted") {
            new Notification(title, {
                body: message,
                icon: '/favicon.ico'
            });
        } else {
            // Fallback to alert
            console.log('Notification permission denied, using alert');
            alert(`${title}: ${message}`);
        }
    } else {
        // Browser doesn't support notifications, use alert
        console.log('Browser does not support notifications, using alert');
        alert(`${title}: ${message}`);
    }
}

// Initialize page setup after DOM is ready
function initializePage() {
    console.log('DOM Content Loaded');
    
    // Check for corrupted data and clear if necessary
    const currentUserData = localStorage.getItem('currentUser');
    if (currentUserData) {
        try {
            const parsed = JSON.parse(currentUserData);
            // Check if user data is corrupted (username is number or user_type is hash)
            if (typeof parsed.username === 'number' || 
                (typeof parsed.user_type === 'string' && parsed.user_type.length === 64)) {
                console.warn('Corrupted user data detected, clearing localStorage');
                localStorage.removeItem('currentUser');
                localStorage.removeItem('userProgress');
                localStorage.removeItem('plantRecommendationSession');
            }
        } catch (error) {
            console.warn('Invalid user data in localStorage, clearing');
            localStorage.removeItem('currentUser');
            localStorage.removeItem('userProgress');
            localStorage.removeItem('plantRecommendationSession');
        }
    }
    
    // Try to restore user session
    const sessionData = sessionManager.loadSession();
    if (sessionData && sessionData.user) {
        currentUser = sessionData.user;
        userProgress = sessionData.progress || {};
        console.log('User session restored:', currentUser);
        console.log('User progress restored:', userProgress);
        
        // Validate user data
        if (!currentUser || !currentUser.username || typeof currentUser.username === 'number') {
            console.warn('Invalid user data in session, clearing and showing login');
            sessionManager.clearCorruptedData();
            showLoginPage();
            return;
        }
        
        // Show dashboard if user is logged in
        if (userProgress && userProgress.current_stage && userProgress.current_stage !== 'recommendation') {
            // User has progress, navigate to their stage instead of dashboard
            navigateToUserStage();
        } else {
            // New user or no progress, show dashboard
            showDashboard();
        }
    } else {
        // Show login page if no session
        showLoginPage();
    }
    
    // Set up activity tracking
    setupActivityTracking();
}

// Single DOMContentLoaded event
document.addEventListener('DOMContentLoaded', initializePage);

function showLoginPage() {
    const authPage = document.getElementById('authPage');
    const dashboardPage = document.getElementById('dashboardPage');
    
    if (authPage) authPage.classList.remove('hidden');
    if (dashboardPage) dashboardPage.classList.add('hidden');
    showLogin(); // Show login tab by default
}

// Setup activity tracking
function setupActivityTracking() {
    // Track user activity to maintain session
    const activities = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    
    activities.forEach(activity => {
        document.addEventListener(activity, () => {
            sessionManager.updateActivity();
        });
    });
    
    setInterval(() => {
        if (!sessionManager.isSessionValid()) {
            logout();
        }
    }, 30 * 60 * 1000); // 30 minutes
}

// Check for existing session
function checkExistingSession() {
    console.log('Checking for existing session...');
    
    // Check if user is already logged in (from localStorage)
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            console.log('User found in localStorage:', currentUser.username);
            
            // Validate user session with backend
            validateUserSession();
            
        } catch (error) {
            clearSessionAndShowLogin();
        }
    } else {
        console.log('No user found, showing login page');
        clearSessionAndShowLogin();
    }
}

// Validate user session with backend
async function validateUserSession() {
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/user-progress/${currentUser.username}`);
        const data = await response.json();
        
        if (data.success) {
            // Session is valid, load user progress
            userProgress = data.progress || {
                current_stage: 'recommendations',
                sensor_values: {},
                selected_plant: null,
                field_size: null,
                field_unit: null,
                growth_cycle_data: null,
                weekly_schedules: {},
                current_week: 1
            };
            console.log('Session validated, showing dashboard');
            showDashboard();
        } else {
            // Session invalid, clear and show login
            clearSessionAndShowLogin();
        }
        
    } catch (error) {
        console.error('Error validating session:', error);
        clearSessionAndShowLogin();
    }
}

// Clear session and show login
function clearSessionAndShowLogin() {
    currentUser = null;
    userProgress = null;
    localStorage.clear();
    showLoginPage();
}

// Test logout function - simple and direct for testing
function testLogout() {
    console.log('Test logout function called');
    
    // Clear user data
    currentUser = null;
    userProgress = null;
    
    // Clear localStorage
    localStorage.clear();
    
    // Hide chatbot icon
    const chatbotIcon = document.getElementById('chatbotIcon');
    const chatbotContainer = document.getElementById('chatbotContainer');
    if (chatbotIcon) {
        chatbotIcon.style.display = 'none';
    }
    if (chatbotContainer) {
        chatbotContainer.style.display = 'none';
    }
    
    // Check if we're on about.html, if so redirect to index.html
    if (window.location.pathname.includes('about.html')) {
        window.location.href = 'index.html';
        return;
    }
    
    // Show login page, hide dashboard (for index.html)
    const authPage = document.getElementById('authPage');
    const dashboardPage = document.getElementById('dashboardPage');
    
    if (authPage) {
        authPage.classList.remove('hidden');
        authPage.style.display = 'block';
    }
    if (dashboardPage) {
        dashboardPage.classList.add('hidden');
        dashboardPage.style.display = 'none';
    }
    
    // Clear forms
    const loginUsername = document.getElementById('loginUsername');
    const loginPassword = document.getElementById('loginPassword');
    
    if (loginUsername) loginUsername.value = '';
    if (loginPassword) loginPassword.value = '';
    
    console.log('Logout completed');
}

// Profile function - shows user profile information
function showProfile() {
    console.log('Profile function called');
    
    if (!currentUser) {
        alert('Please login first');
        return;
    }
    
    // Create profile modal
    const profileModal = document.createElement('div');
    profileModal.className = 'modal fade';
    profileModal.innerHTML = `
        <div class="modal-dialog">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">
                        <i class="fas fa-user"></i> User Profile
                    </h5>
                    <button type="button" class="btn-close" onclick="closeProfileModal()"></button>
                </div>
                <div class="modal-body">
                    <div class="text-center mb-3">
                        <i class="fas fa-user-circle fa-5x text-primary"></i>
                    </div>
                    <table class="table table-borderless">
                        <tr>
                            <td><strong>Username:</strong></td>
                            <td>${currentUser.username}</td>
                        </tr>
                        <tr>
                            <td><strong>User Type:</strong></td>
                            <td><span class="badge bg-primary">${currentUser.user_type}</span></td>
                        </tr>
                        <tr>
                            <td><strong>Email:</strong></td>
                            <td>${currentUser.email || 'Not provided'}</td>
                        </tr>
                        <tr>
                            <td><strong>Member Since:</strong></td>
                            <td>${new Date().toLocaleDateString()}</td>
                        </tr>
                    </table>
                    <div class="alert alert-info">
                        <i class="fas fa-info-circle"></i>
                        <strong>Account Status:</strong> Active
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeProfileModal()">Close</button>
                    <button type="button" class="btn btn-primary" onclick="editProfile()">
                        <i class="fas fa-edit"></i> Edit Profile
                    </button>
                </div>
            </div>
        </div>
    `;
    
    // Add modal to page
    document.body.appendChild(profileModal);
    
    // Show modal
    profileModal.style.display = 'block';
    profileModal.classList.add('show');
    document.body.classList.add('modal-open');
}

// Close profile modal
function closeProfileModal() {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        modal.remove();
    });
    document.body.classList.remove('modal-open');
}

// Edit profile function
function editProfile() {
    alert('Profile editing feature coming soon!');
    closeProfileModal();
}

async function loadUserProgress() {
    try {
        console.log('Loading user progress for:', currentUser.username);
        
        // First check if we already have progress from login response
        if (userProgress && userProgress.current_stage) {
            console.log('Using existing user progress from login:', userProgress);
            return userProgress;
        }
        
        // If not, fetch from backend
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/user-progress/${currentUser.username}`);
        const data = await response.json();
        
        console.log('User progress response:', data);
        
        if (data.success && data.progress) {
            userProgress = data.progress;
            console.log('User progress loaded successfully:', userProgress);
            
            // Save to localStorage for persistence
            localStorage.setItem('userProgress', JSON.stringify(userProgress));
        } else {
            // Start fresh if no progress found
            console.log('No user progress found, initializing default progress');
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
            
            // Save default progress to localStorage
            localStorage.setItem('userProgress', JSON.stringify(userProgress));
        }
        
        return userProgress;
        
    } catch (error) {
        console.error('Error loading user progress:', error);
        // Initialize default progress on error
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
        return userProgress;
    }
}

// Setup logout button functionality
function setupLogoutButton() {
    console.log('Setting up logout button');
    
    // Find all logout buttons and add click handlers
    const logoutButtons = document.querySelectorAll('[onclick*="logout"]');
    logoutButtons.forEach(button => {
        if (!button.hasAttribute('data-setup')) {
            button.setAttribute('data-setup', 'true');
            button.addEventListener('click', function(e) {
                e.preventDefault();
                logout();
            });
        }
    });
    
    // Also find buttons by ID if they exist
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn && !logoutBtn.hasAttribute('data-setup')) {
        logoutBtn.setAttribute('data-setup', 'true');
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            logout();
        });
    }
}

// Navigate to user's current stage
function navigateToUserStage() {
    console.log('Navigating to user stage:', userProgress.current_stage);
    showDashboard();
    
    // Ensure logout button is accessible
    setupLogoutButton();
    
    // Check if user has sensor values and display them
    if (userProgress.sensor_values && Object.keys(userProgress.sensor_values).length > 0) {
        displayExistingSensorValues();
    }
    
    // Navigate based on user's last active page or current stage
    setTimeout(() => {
        const targetPage = userProgress.last_active_page || userProgress.current_stage;
        
        switch(targetPage) {
            case 'weekly_schedule':
                console.log('Navigating to weekly schedule');
                showSection('weekly_schedule');
                if (userProgress.selected_plant) {
                    loadWeeklyScheduleData();
                }
                break;
                
            case 'growth_cycle':
                console.log('Navigating to growth cycle');
                showSection('growth_cycle');
                if (userProgress.selected_plant) {
                    loadGrowthCycleData();
                }
                break;
                
            case 'field_size':
                console.log('Navigating to field size prompt');
                if (userProgress.selected_plant) {
                    showPlantSelectionResults();
                    // Show field size prompt after a short delay
                    setTimeout(() => {
                        const userType = currentUser.user_type || currentUser.type || '';
                        const fieldUnit = userType === 'farmer' ? 'acres' : 'square_meters';
                        promptForFieldSize(userProgress.selected_plant, fieldUnit);
                    }, 500);
                }
                break;
                
            case 'recommendations':
                console.log('Showing recommendations');
                // User is at the beginning, show recommendations
                if (userProgress.selected_plant) {
                    showPlantSelectionResults();
                }
                break;
                
            default:
                console.log('Unknown stage, showing dashboard');
                break;
        }
    }, 100);
}

// Display existing sensor values
function displayExistingSensorValues() {
    const sensorValues = userProgress.sensor_values;
    
    // Fill sensor value inputs
    if (document.getElementById('temperature')) {
        document.getElementById('temperature').value = sensorValues.temperature || '';
    }
    if (document.getElementById('humidity')) {
        document.getElementById('humidity').value = sensorValues.humidity || '';
    }
    if (document.getElementById('moisture')) {
        document.getElementById('moisture').value = sensorValues.moisture || '';
    }
    
    // Show message that sensor values are already entered
    const sensorSection = document.getElementById('sensorSection');
    if (sensorSection) {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-info';
        alertDiv.innerHTML = `
            <i class="fas fa-info-circle"></i> 
            Your environmental conditions are already set:
            <br>Temperature: ${sensorValues.temperature}°C, 
            Humidity: ${sensorValues.humidity}%, 
            Moisture: ${sensorValues.moisture}%
            <br><small>You can modify these values if needed.</small>
        `;
        sensorSection.insertBefore(alertDiv, sensorSection.firstChild);
    }
}

// Show plant selection results
function showPlantSelectionResults() {
    const recommendationsSection = document.getElementById('recommendationsSection');
    if (recommendationsSection) {
        let html = `
            <div class="alert alert-success">
                <h4><i class="fas fa-check-circle"></i> Plant Selected</h4>
                <p><strong>Plant:</strong> ${userProgress.selected_plant.name}</p>
                <p><strong>Category:</strong> ${userProgress.selected_plant.category}</p>
                ${userProgress.field_size ? `<p><strong>Field Size:</strong> ${userProgress.field_size} ${userProgress.field_unit}</p>` : ''}
                <div class="mt-3">
                    ${!userProgress.field_size ? `
                        <button class="btn btn-primary" onclick="promptForFieldSize()">
                            <i class="fas fa-ruler-combined"></i> Enter Field Size
                        </button>
                    ` : ''}
                    <button class="btn btn-success ms-2" onclick="goToGrowthCycle()">
                        <i class="fas fa-chart-line"></i> View Growth Cycle
                    </button>
                </div>
            </div>
        `;
        recommendationsSection.innerHTML = html;
    }
}

// Prompt for field size
function promptForFieldSize() {
    let fieldSizePrompt = '';
    let fieldUnit = '';

    const userType = (currentUser && (currentUser.user_type || currentUser.type)) || '';
    
    if (userType === 'farmer') {
        fieldSizePrompt = 'Enter your field size (in acres):';
        fieldUnit = 'acres';
    } else {
        fieldSizePrompt = 'Enter your garden size (in square meters):';
        fieldUnit = 'square_meters';
    }
    
    const fieldSize = prompt(fieldSizePrompt);
    
    if (fieldSize && !isNaN(fieldSize)) {
        saveFieldSize(parseFloat(fieldSize), fieldUnit).then(() => {
            showPlantSelectionResults();
        });
    }
}

// Navigation functions for dashboard
function goToGrowthCycle() {
    if (userProgress && userProgress.selected_plant) {
        const plantDataEncoded = encodeURIComponent(JSON.stringify(userProgress.selected_plant));
        window.location.href = `growth_cycle.html?plant=${plantDataEncoded}`;
    }
}

function goToWeeklySchedule() {
    if (userProgress && userProgress.selected_plant) {
        const plantDataEncoded = encodeURIComponent(JSON.stringify(userProgress.selected_plant));
        window.location.href = `weekly_schedule.html?plant=${plantDataEncoded}`;
    }
}

function goToRecommendations() {
    const currentUser = sessionManager.getCurrentUser();
    
    if (currentUser) {
        sessionManager.initializeFromDatabase(currentUser.username).then(progress => {
            window.location.href = 'index.html';
        });
    } else {
        window.location.href = 'index.html';
    }
}

function resetAllProgress(username) {
    // Reset user progress to start fresh
    fetch(`${sessionManager.API_BASE}/api/plants/reset-progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username })
    });
}

function requestProgressReset() {
    const confirmed = confirm(
        'This will completely reset your plant monitoring progress:\n\n' +
        '• All sensor values\n' +
        '• Selected plant\n' +
        '• Growth cycle data\n' +
        '• Weekly schedules\n\n' +
        'This action cannot be undone. Continue?'
    );
    
    if (confirmed && currentUser) {
        resetAllProgress(currentUser.username);
        // Clear local storage and reload
        localStorage.clear();
        window.location.reload();
    }
}

function showLogin() {
    const loginTab = document.getElementById('loginTab');
    const signupTab = document.getElementById('signupTab');
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    
    if (loginTab) loginTab.classList.add('active');
    if (signupTab) signupTab.classList.remove('active');
    if (loginForm) loginForm.classList.remove('hidden');
    if (signupForm) signupForm.classList.add('hidden');
}

function showSignup() {
    const signupTab = document.getElementById('signupTab');
    const loginTab = document.getElementById('loginTab');
    const signupForm = document.getElementById('signupForm');
    const loginForm = document.getElementById('loginForm');
    
    if (signupTab) signupTab.classList.add('active');
    if (loginTab) loginTab.classList.remove('active');
    if (signupForm) signupForm.classList.remove('hidden');
    if (loginForm) loginForm.classList.add('hidden');
}

// Login function
async function login() {
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    
    console.log('Login attempt:', { username, password: '***' });
    
    if (!username || !password) {
        alert('Please enter username and password');
        return;
    }
    
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Store user data
            currentUser = data.user;
            userProgress = data.progress || {};
            
            // Save session
            if (typeof sessionManager !== 'undefined') {
                sessionManager.saveSession(currentUser, userProgress);
            } else {
                localStorage.setItem('currentUser', JSON.stringify(currentUser));
                localStorage.setItem('userProgress', JSON.stringify(userProgress));
            }
            
            // Show dashboard (allow users to get new recommendations)
            showDashboard();
        } else {
            alert(data.message || 'Login failed');
        }
        
    } catch (error) {
        console.error('Login error:', error);
        alert('Network error. Please try again.');
    }
}

// Ensure login is globally accessible
window.login = login;

// Ensure proceedWithRecommendations is globally accessible
window.proceedWithRecommendations = proceedWithRecommendations;

// Ensure proceedToShowDashboard is globally accessible
window.proceedToShowDashboard = proceedToShowDashboard;

// Signup function
async function signup() {
    const username = document.getElementById('signupUsername').value;
    const email = document.getElementById('signupEmail').value;
    const password = document.getElementById('signupPassword').value;
    const userTypeElement = document.querySelector('input[name="userType"]:checked');
    const userType = userTypeElement ? userTypeElement.value : '';
    
    if (!username || !email || !password || !userType) {
        alert('Please fill all fields');
        return;
    }
    
    showAuthLoading(true);
    
    try {
        console.log('Making signup API call to:', `${sessionManager.API_BASE}/api/plants/signup`);
        console.log('Request data:', { username, email, password: '***', user_type: userType });
        
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/signup`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: username,
                email: email,
                password: password,
                user_type: userType
            })
        });
        
        console.log('Response status:', response.status);
        console.log('Response headers:', response.headers);
        
        const data = await response.json();
        console.log('Response data:', data);
        
        if (data.success) {
            currentUser = data.user;
            
            // Load user progress from backend (will be empty for new users)
            await loadUserProgress();
            
            // Save session
            sessionManager.saveSession(currentUser, userProgress);
            
            // Hide auth forms completely before navigation
            showAuthLoading(false);
            
            // Navigate to appropriate stage
            navigateToUserStage();
            
            // Show success message after dashboard is loaded
            setTimeout(() => {
                alert('Signup successful! Welcome to AgriMate.');
            }, 500);
            
        } else {
            showAuthLoading(false);
            
            if (data.suggestions && data.suggestions.length > 0) {
                // Show username suggestions
                const suggestions = data.suggestions.join(', ');
                const message = `Username "${username}" is already taken. Try these alternatives: ${suggestions}`;
                alert(message);
                
                // Auto-fill first suggestion
                document.getElementById('signupUsername').value = data.suggestions[0];
            } else {
                // Show the error message
                alert(data.message || 'Signup failed');
            }
            
            // Make sure we stay on the signup form
            showSignup();
        }
        
    } catch (error) {
        console.error('Signup error:', error);
        showAuthLoading(false);
        
        // Check if it's a network error
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            alert('Network error. Please check your connection and try again.');
        } else {
            alert('An error occurred during signup. Please try again.');
        }
        
        // Make sure we stay on the signup form
        showSignup();
    }
}

// Show auth loading
function showAuthLoading(show) {
    if (show) {
        document.getElementById('loginForm').classList.add('hidden');
        document.getElementById('signupForm').classList.add('hidden');
        document.getElementById('authLoading').classList.remove('hidden');
    } else {
        document.getElementById('authLoading').classList.add('hidden');
        // Show the appropriate form
        if (document.getElementById('loginTab').classList.contains('active')) {
            document.getElementById('loginForm').classList.remove('hidden');
        } else {
            document.getElementById('signupForm').classList.remove('hidden');
        }
    }
}

// Show dashboard
function showDashboard() {
    console.log('showDashboard called, currentUser:', currentUser);
    
    // Show dashboard directly (no navigation lock)
    proceedToShowDashboard();
}

function proceedToShowDashboard() {
    try {
        const authPage = document.getElementById('authPage');
        const dashboardPage = document.getElementById('dashboardPage');
        
        console.log('Found authPage:', authPage);
        console.log('Found dashboardPage:', dashboardPage);
        
        if (authPage) {
            authPage.classList.add('hidden');
            authPage.style.display = 'none';
            console.log('Hidden authPage');
        }
        
        if (dashboardPage) {
            dashboardPage.classList.remove('hidden');
            dashboardPage.style.display = 'block';
            console.log('Shown dashboardPage');
        }
        
        // Update user info display using consistent function
        updateUserInfoDisplay();
        
        // Force update user info display with retry logic
        forceUpdateUserInfoDisplay();
        
        // Restore saved state from database
        restoreDashboardState();
        
        // Show recommendations section by default
        const recommendationsSection = document.getElementById('recommendationsSection');
        const categorySection = document.getElementById('categorySection');
        const resultsSection = document.getElementById('resultsSection');
        
        if (recommendationsSection) {
            recommendationsSection.classList.remove('hidden');
        }
        if (categorySection) {
            categorySection.classList.remove('hidden');
        }
        
        console.log('Dashboard shown successfully');
        
    } catch (error) {
        console.error('Error showing dashboard:', error);
    }
}

// Restore dashboard state from database
async function restoreDashboardState() {
    if (!currentUser || !currentUser.username) {
        console.log('No current user, skipping state restoration');
        return;
    }
    
    try {
        console.log('Restoring dashboard state for user:', currentUser.username);
        
        // Fetch user progress from database
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/user-progress/${currentUser.username}`);
        
        if (response.status === 404) {
            console.log('No saved progress found for user (404), using defaults');
            userProgress = {
                current_stage: 'recommendation',
                sensor_values: {},
                selected_plant: null,
                field_size: null,
                field_unit: null,
                growth_cycle_data: null,
                weekly_schedules: {},
                current_week: 1
            };
            return;
        }
        
        const data = await response.json();
        
        if (data.success && data.progress) {
            userProgress = data.progress;
            console.log('User progress restored from database:', userProgress);
            
            // Restore recommendation inputs if they exist
            if (userProgress.recommendation_inputs) {
                restoreRecommendationInputs(userProgress.recommendation_inputs);
            }
            
            // Restore selected plant if it exists
            if (userProgress.selected_plant) {
                restoreSelectedPlant(userProgress.selected_plant);
            }
            
            // Update session manager
            sessionManager.saveSession(currentUser, userProgress);
            
        } else {
            console.log('No saved progress found for user');
            userProgress = {
                current_stage: 'recommendation',
                sensor_values: {},
                selected_plant: null,
                field_size: null,
                field_unit: null,
                growth_cycle_data: null,
                weekly_schedules: {},
                current_week: 1
            };
        }
        
    } catch (error) {
        console.error('Error restoring dashboard state:', error);
        // Set default user progress on error
        userProgress = {
            current_stage: 'recommendation',
            sensor_values: {},
            selected_plant: null,
            field_size: null,
            field_unit: null,
            growth_cycle_data: null,
            weekly_schedules: {},
            current_week: 1
        };
    }
}

// Restore recommendation inputs
function restoreRecommendationInputs(inputs) {
    console.log('Restoring recommendation inputs:', inputs);
    
    // Restore field size
    if (inputs.field_size) {
        const fieldSizeInput = document.getElementById('fieldSize');
        if (fieldSizeInput) {
            fieldSizeInput.value = inputs.field_size;
            console.log('Restored field size:', inputs.field_size);
        }
    }
    
    // Restore field unit
    if (inputs.field_unit) {
        const fieldUnitSelect = document.getElementById('fieldUnit');
        if (fieldUnitSelect) {
            fieldUnitSelect.value = inputs.field_unit;
            console.log('Restored field unit:', inputs.field_unit);
        }
    }
    
    // Restore sensor values
    if (inputs.sensor_values) {
        const tempInput = document.getElementById('temperature');
        const humidityInput = document.getElementById('humidity');
        const moistureInput = document.getElementById('moisture');
        
        if (tempInput && inputs.sensor_values.temperature) {
            tempInput.value = inputs.sensor_values.temperature;
            console.log('Restored temperature:', inputs.sensor_values.temperature);
        }
        if (humidityInput && inputs.sensor_values.humidity) {
            humidityInput.value = inputs.sensor_values.humidity;
            console.log('Restored humidity:', inputs.sensor_values.humidity);
        }
        if (moistureInput && inputs.sensor_values.moisture) {
            moistureInput.value = inputs.sensor_values.moisture;
            console.log('Restored moisture:', inputs.sensor_values.moisture);
        }
    }
    
    // Restore user type
    if (inputs.user_type) {
        const userTypeSelect = document.getElementById('userType');
        if (userTypeSelect) {
            userTypeSelect.value = inputs.user_type;
            console.log('Restored user type:', inputs.user_type);
        }
    }
}

// Restore selected plant
function restoreSelectedPlant(plant) {
    console.log('Restoring selected plant:', plant);
    
    // Show selected plant section if it exists
    const selectedPlantSection = document.getElementById('selectedPlantSection');
    if (selectedPlantSection) {
        selectedPlantSection.classList.remove('hidden');
        
        // Update plant display
        const plantNameElement = document.getElementById('selectedPlantName');
        const plantCategoryElement = document.getElementById('selectedPlantCategory');
        
        if (plantNameElement) {
            plantNameElement.textContent = plant.name || 'Unknown Plant';
        }
        if (plantCategoryElement) {
            plantCategoryElement.textContent = plant.category || 'Unknown Category';
        }
        
        // Store globally for other functions
        selectedPlant = plant;
        
        console.log('Selected plant restored and displayed');
    }
}

// Update user info display function - used consistently across all pages
function updateUserInfoDisplay() {
    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', updateUserInfoDisplay);
        return;
    }
    
    // For index.html page, use header elements
    const userTypeElement = document.getElementById('headerUserType') || document.getElementById('userType');
    const usernameElement = document.getElementById('headerUsername') || document.getElementById('username');
    
    console.log('updateUserInfoDisplay - Current user data:', currentUser);
    console.log('updateUserInfoDisplay - User data type:', typeof currentUser);
    
    // Check if currentUser is a hash string (the issue)
    if (typeof currentUser === 'string' && currentUser.length === 64) {
        console.log('updateUserInfoDisplay - ERROR: currentUser appears to be a hash instead of user object');
        // Try to load from localStorage as fallback
        const userData = localStorage.getItem('currentUser');
        if (userData) {
            try {
                currentUser = JSON.parse(userData);
                console.log('updateUserInfoDisplay - Loaded user from localStorage:', currentUser);
            } catch (e) {
                console.error('updateUserInfoDisplay - Failed to parse user data:', e);
            }
        }
    }
    
    if (userTypeElement) {
        if (currentUser && (currentUser.user_type || currentUser.type)) {
            const userType = (currentUser.user_type || currentUser.type).toString();
            userTypeElement.textContent = userType.charAt(0).toUpperCase() + userType.slice(1);
            console.log('updateUserInfoDisplay - Updated userType display to:', userType);
        } else {
            userTypeElement.textContent = '';
            console.log('updateUserInfoDisplay - No user type found');
        }
    } else {
        console.log('updateUserInfoDisplay - userType element not found');
    }
    
    if (usernameElement) {
        if (currentUser && currentUser.username) {
            usernameElement.textContent = currentUser.username;
            console.log('updateUserInfoDisplay - Updated username display to:', currentUser.username);
        } else {
            usernameElement.textContent = '';
            console.log('updateUserInfoDisplay - No username found');
        }
    } else {
        console.log('updateUserInfoDisplay - username element not found');
    }
}

// Force update user info display - call this when needed
function forceUpdateUserInfoDisplay() {
    console.log('forceUpdateUserInfoDisplay called');
    
    // Wait for DOM to be ready
    const checkAndUpdate = () => {
        // For index.html page, use header elements
        const userTypeElement = document.getElementById('headerUserType') || document.getElementById('userType');
        const usernameElement = document.getElementById('headerUsername') || document.getElementById('username');
        
        console.log('forceUpdateUserInfoDisplay - Checking elements:', {
            userTypeElement: !!userTypeElement,
            usernameElement: !!usernameElement,
            currentUser: currentUser
        });
        
        if (userTypeElement && usernameElement && currentUser) {
            if (currentUser.user_type || currentUser.type) {
                const userType = (currentUser.user_type || currentUser.type).toString();
                userTypeElement.textContent = userType.charAt(0).toUpperCase() + userType.slice(1);
                console.log('forceUpdateUserInfoDisplay - User type updated:', userType);
            }
            
            if (currentUser.username) {
                usernameElement.textContent = currentUser.username;
                console.log('forceUpdateUserInfoDisplay - Username updated:', currentUser.username);
            }
        } else {
            console.log('forceUpdateUserInfoDisplay - Elements or user data not ready, retrying...');
            setTimeout(checkAndUpdate, 100);
        }
    };
    
    checkAndUpdate();
}

// Section navigation
function showSection(section) {
    // Hide all sections with null checks
    const recommendationsSection = document.getElementById('recommendationsSection');
    const growthCycleSection = document.getElementById('growthCycleSection');
    const weeklyScheduleSection = document.getElementById('weeklyScheduleSection');
            
    if (recommendationsSection) recommendationsSection.classList.add('hidden');
    if (growthCycleSection) growthCycleSection.classList.add('hidden');
    if (weeklyScheduleSection) weeklyScheduleSection.classList.add('hidden');
            
    // Update tab styles with null checks
    const tabs = document.querySelectorAll('.btn-group .btn');
    if (tabs) {
        tabs.forEach(btn => {
            btn.classList.remove('active');
        });
    }
            
    // Show selected section with null checks
    switch(section) {
        case 'recommendations':
            if (recommendationsSection) {
                recommendationsSection.classList.remove('hidden');
                const recommendationsTab = document.getElementById('recommendationsTab');
                if (recommendationsTab) recommendationsTab.classList.add('active');
            }
            break;
        case 'growth_cycle':
            if (growthCycleSection) {
                growthCycleSection.classList.remove('hidden');
                const growthCycleTab = document.getElementById('growthCycleTab');
                if (growthCycleTab) growthCycleTab.classList.add('active');
            }
            break;
        case 'weekly_schedule':
            if (weeklyScheduleSection) {
                weeklyScheduleSection.classList.remove('hidden');
                const weeklyScheduleTab = document.getElementById('weeklyScheduleTab');
                if (weeklyScheduleTab) weeklyScheduleTab.classList.add('active');
            }
            break;
    }
}

// Load growth cycle data
function loadGrowthCycleData() {
    if (userProgress && userProgress.growth_cycle_data) {
        // Display existing growth cycle data
        const growthData = userProgress.growth_cycle_data;
        const growthCycleSection = document.getElementById('growthCycleSection');
        
        if (growthCycleSection) {
            let html = `
                <div class="alert alert-success">
                    <h4><i class="fas fa-chart-line"></i> Growth Cycle Data</h4>
                    <p>Plant: ${growthData.plant_name || 'N/A'}</p>
                    <p>Field Size: ${growthData.field_size || 'N/A'} ${growthData.field_unit || ''}</p>
                    <p>Data Source: ${growthData.data_source || 'N/A'}</p>
                    <button class="btn btn-primary mt-2" onclick="viewFullGrowthCycle()">
                        <i class="fas fa-eye"></i> View Full Growth Cycle
                    </button>
                </div>
            `;
            growthCycleSection.innerHTML = html;
        }
    } else {
        // Prompt to complete growth cycle first
        const growthCycleSection = document.getElementById('growthCycleSection');
        if (growthCycleSection) {
            growthCycleSection.innerHTML = `
                <div class="alert alert-warning">
                    <i class="fas fa-exclamation-triangle"></i> 
                    Please complete plant selection and growth cycle first.
                    <button class="btn btn-primary mt-2" onclick="showSection('recommendations')">
                        <i class="fas fa-arrow-left"></i> Go to Recommendations
                    </button>
                </div>
            `;
        }
    }
}

// Load weekly schedule data
function loadWeeklyScheduleData() {
    if (userProgress && userProgress.weekly_schedules && Object.keys(userProgress.weekly_schedules).length > 0) {
        // Display existing weekly schedule data
        const schedules = userProgress.weekly_schedules;
        const currentWeek = userProgress.current_week || 1;
        const weeklyScheduleSection = document.getElementById('weeklyScheduleSection');
        
        if (weeklyScheduleSection) {
            let html = `
                <div class="alert alert-success">
                    <h4><i class="fas fa-calendar-week"></i> Weekly Schedule Progress</h4>
                    <p>Current Week: ${currentWeek}</p>
                    <p>Completed Weeks: ${Object.keys(schedules).length}</p>
                    <button class="btn btn-primary mt-2" onclick="viewFullWeeklySchedule()">
                        <i class="fas fa-eye"></i> View Full Weekly Schedule
                    </button>
                </div>
            `;
            weeklyScheduleSection.innerHTML = html;
        }
    } else {
        // Prompt to complete growth cycle first
        const weeklyScheduleSection = document.getElementById('weeklyScheduleSection');
        if (weeklyScheduleSection) {
            weeklyScheduleSection.innerHTML = `
                <div class="alert alert-warning">
                    <i class="fas fa-exclamation-triangle"></i> 
                    Please complete growth cycle first.
                    <button class="btn btn-primary mt-2" onclick="showSection('growth_cycle')">
                        <i class="fas fa-arrow-left"></i> Go to Growth Cycle
                    </button>
                </div>
            `;
        }
    }
}

// View full growth cycle
function viewFullGrowthCycle() {
    if (userProgress && userProgress.selected_plant) {
        const plantData = userProgress.selected_plant;
        const plantDataEncoded = encodeURIComponent(JSON.stringify(plantData));
        window.open(`growth_cycle.html?plant=${plantDataEncoded}`, '_blank');
    }
}

// View full weekly schedule
function viewFullWeeklySchedule() {
    if (userProgress && userProgress.selected_plant) {
        const plantData = userProgress.selected_plant;
        const plantDataEncoded = encodeURIComponent(JSON.stringify(plantData));
        window.open(`weekly_schedule.html?plant=${plantDataEncoded}`, '_blank');
    }
}

// Select a plant and proceed to field size input - Unified function
async function selectPlant(plantName, plantCategory) {
    if (!currentUser || !currentUser.username) {
        alert('Please login first');
        return;
    }
    
    // Confirm selection
    const confirmed = confirm(`Are you sure you want to plant "${plantName}"? This will take you to the growth cycle page.`);
    if (!confirmed) {
        return;
    }
    
    try {
        // Prepare plant data
        const plantData = {
            name: plantName,
            category: plantCategory,
            timestamp: new Date().toISOString()
        };
        
        // Save plant selection to backend
        const saveResponse = await fetch(`${sessionManager.API_BASE}/api/plants/save-plant-selection`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: currentUser.username,
                plant_data: plantData
            })
        });
        
        const saveResult = await saveResponse.json();
        if (!saveResult.success) {
            console.error('Failed to save plant selection:', saveResult.error);
        }
        
        // Get additional plant details from API if needed
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/select-plant`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                plant_name: plantName,
                plant_category: plantCategory,
                user_type: currentUser.user_type || currentUser.type
            })
        });
        
        const data = await response.json();
        
        let fullPlantData = plantData;
        if (data.success && data.plant) {
            // Enhance plant data with API response
            fullPlantData = {
                ...plantData,
                urdu_name: data.plant.urdu_name || plantName,
                scientific_name: data.plant.scientific_name || plantName,
                english_name: data.plant.english_name || plantName
            };
        }
        
        // Update local progress
        userProgress.selected_plant = fullPlantData;
        userProgress.current_stage = 'field_size';
        
        // Save session
        if (typeof sessionManager !== 'undefined') {
            sessionManager.saveSession(currentUser, userProgress);
        }
        
        // Prompt for field size
        let fieldSizePrompt = '';
        let fieldUnit = '';
        
        if (currentUser.user_type === 'farmer' || currentUser.type === 'farmer') {
            fieldSizePrompt = 'Enter your field size (in acres):';
            fieldUnit = 'acres';
        } else {
            fieldSizePrompt = 'Enter your garden size (in square meters):';
            fieldUnit = 'square_meters';
        }
        
        const fieldSize = prompt(fieldSizePrompt);
        
        if (fieldSize && !isNaN(fieldSize)) {
            // Save field size to backend
            await saveFieldSize(parseFloat(fieldSize), fieldUnit);
            
            // Navigate to growth cycle page
            const plantDataEncoded = encodeURIComponent(JSON.stringify(fullPlantData));
            window.location.href = `growth_cycle.html?plant=${plantDataEncoded}`;
        } else {
            alert('Please enter a valid field size');
        }
        
    } catch (error) {
        console.error('Error in selectPlant:', error);
        alert('An error occurred while selecting the plant. Please try again.');
    }
}

// Save field size
async function saveFieldSize(fieldSize, fieldUnit) {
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
        
        const data = await response.json();
        
        if (data.success) {
            // Update local progress
            userProgress.field_size = fieldSize;
            userProgress.field_unit = fieldUnit;
            userProgress.current_stage = 'growth_cycle';
            
            // Update session
            sessionManager.saveSession(currentUser, userProgress);
            
            // Save to localStorage for persistence across pages
            localStorage.setItem('fieldSize', fieldSize.toString());
            localStorage.setItem('fieldUnit', fieldUnit);
        }
        
    } catch (error) {
        console.error('Error saving field size:', error);
    }
}

// Save sensor values
async function saveSensorValues(sensorValues) {
    console.log('saveSensorValues called with:', sensorValues);
    if (!currentUser) {
        console.log('No currentUser, returning');
        return;
    }
    
    try {
        console.log('Sending sensor values to backend:', {
            username: currentUser.username,
            sensor_values: sensorValues
        });
        
        // Save to database
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/save-sensor-values`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: currentUser.username,
                sensor_values: sensorValues
            })
        });
        
        console.log('Save sensor values response status:', response.status);
        const data = await response.json();
        console.log('Save sensor values response:', data);
        
        if (data.success) {
            console.log('Sensor values saved successfully, updating local progress');
            // Update local progress
            userProgress.sensor_values = sensorValues;
            
            // Save to database user_progress
            console.log('Calling saveUserProgressToDatabase');
            await sessionManager.saveUserProgressToDatabase(userProgress);
            
            // Update session
            console.log('Updating session');
            sessionManager.saveSession(currentUser, userProgress);
        }
        
    } catch (error) {
        console.error('Error saving sensor values:', error);
    }
}

// Enhanced analyzeConditions with data saving
async function analyzeConditions() {
    // Database-first initialization
    const currentUser = sessionManager.getCurrentUser();
    if (currentUser) {
        const progress = await sessionManager.initializeFromDatabase(currentUser.username);
        
        // Check if sensor data already exists and restore it
        if (progress && progress.sensor_values) {
            // Restore sensor values
            const tempInput = document.getElementById('temperature');
            const humidityInput = document.getElementById('humidity');
            const moistureInput = document.getElementById('moisture');
            
            if (tempInput) tempInput.value = progress.sensor_values.temperature || '';
            if (humidityInput) humidityInput.value = progress.sensor_values.humidity || '';
            if (moistureInput) moistureInput.value = progress.sensor_values.moisture || '';
        }
        
        // If selected plant exists, show it but still allow new analysis
        if (progress && progress.selected_plant) {
            showSelectedPlant(progress.selected_plant);
            if (progress.recommendations) {
                showRecommendations(progress.recommendations);
            }
            // Don't return - allow new analysis to proceed
        }
    }
    
    const temperature = document.getElementById('temperature').value;
    const humidity = document.getElementById('humidity').value;
    const moisture = document.getElementById('moisture').value;
    
    if (!temperature || !humidity || !moisture) {
        alert('Please enter all sensor values');
        return;
    }
    
    const sensorValues = {
        temperature: parseFloat(temperature),
        humidity: parseFloat(humidity),
        moisture: parseFloat(moisture)
    };
    
    // Save sensor values to database
    await saveSensorValues(sensorValues);
    
    // Continue with existing logic
    const cacheKey = `analyze_conditions_${sensorValues.temperature}_${sensorValues.humidity}_${sensorValues.moisture}`;
    
    // Check cache first
    const cachedData = localStorage.getItem(cacheKey);
    if (cachedData) {
        console.log('Using cached condition analysis data');
        const data = JSON.parse(cachedData);
        if (data.success) {
            displayCategorySuggestions(data);
            return;
        }
    }
    
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/analyze-conditions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(sensorValues)
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Cache response
            localStorage.setItem(cacheKey, JSON.stringify(data));
            console.log('Condition analysis data cached');
            
            displayCategorySuggestions(data);
        } else {
            alert(data.message || 'Analysis failed');
        }
        
    } catch (error) {
        console.error('Analysis error:', error);
        alert('Network error. Please try again.');
    }
}

// Analyze conditions and get category suggestions
async function analyzeConditionsLegacy() {
    const temperature = parseFloat(document.getElementById('temperature').value);
    const humidity = parseFloat(document.getElementById('humidity').value);
    const moisture = parseFloat(document.getElementById('moisture').value);
    
    if (!temperature || !humidity || !moisture) {
        alert('Please enter all sensor values');
        return;
    }
    
    // Save sensor values to backend first
    const sensorValues = {
        temperature: temperature,
        humidity: humidity,
        moisture: moisture
    };
    await saveSensorValues(sensorValues);
    
    // Create cache key for condition analysis
    const cacheKey = `analyze_conditions_${temperature}_${humidity}_${moisture}`;
    
    // Check cache first
    const cachedData = localStorage.getItem(cacheKey);
    if (cachedData) {
        console.log('Using cached condition analysis data');
        const data = JSON.parse(cachedData);
        if (data.success) {
            displayCategorySuggestions(data);
            return;
        }
    }
    
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/analyze-conditions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                temperature,
                humidity,
                moisture
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Cache response
            localStorage.setItem(cacheKey, JSON.stringify(data));
            console.log('Condition analysis data cached');
            
            displayCategorySuggestions(data);
        } else {
            alert(data.message || 'Analysis failed');
        }
        
    } catch (error) {
        console.error('Analysis error:', error);
        alert('Network error. Please try again.');
    }
}

// Display category suggestions
function displayCategorySuggestions(data) {
    const categorySection = document.getElementById('categorySection');
    const categorySuggestions = document.getElementById('categorySuggestions');
    const plantCategorySelect = document.getElementById('plantCategory');
    
    // Show category section
    if (categorySection) categorySection.classList.remove('hidden');
    
    // Display recommended categories
    if (categorySuggestions) {
        categorySuggestions.innerHTML = '';
        data.recommended_categories.forEach(([category, score]) => {
            const categoryCard = document.createElement('div');
            categoryCard.className = 'd-inline-block me-2 mb-2';
            categoryCard.innerHTML = `
                <button class="btn btn-outline-primary" onclick="selectCategory('${category}')">
                    ${category} (${(score * 100).toFixed(1)}% match)
                </button>
            `;
            categorySuggestions.appendChild(categoryCard);
        });
    }
    
    // Populate category dropdown
    if (plantCategorySelect) {
        plantCategorySelect.innerHTML = '<option value="">Select a category</option>';
        data.available_categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            plantCategorySelect.appendChild(option);
        });
    }
    
    // Scroll to category section
    if (categorySection) {
        categorySection.scrollIntoView({ behavior: 'smooth' });
    }
}

// Select category from suggestions
function selectCategory(category) {
    const plantCategorySelect = document.getElementById('plantCategory');
    if (plantCategorySelect) {
        plantCategorySelect.value = category;
    }
}

// Get plant recommendations with ML
async function getRecommendations() {
    console.log('getRecommendations called');
    
    // Proceed directly with recommendations (no navigation lock)
    proceedWithRecommendations();
}

async function proceedWithRecommendations() {
    const temperature = parseFloat(document.getElementById('temperature').value);
    const humidity = parseFloat(document.getElementById('humidity').value);
    const moisture = parseFloat(document.getElementById('moisture').value);
    const plantCategory = document.getElementById('plantCategory').value;
    
    if (!temperature || !humidity || !moisture) {
        alert('Please enter all sensor values');
        return;
    }
    
    if (!plantCategory) {
        alert('Please select a plant category');
        return;
    }
    
    // Create cache key for recommendations
    const cacheKey = `recommendations_${temperature}_${humidity}_${moisture}_${plantCategory}`;
    
    // Check cache first
    const cachedData = localStorage.getItem(cacheKey);
    if (cachedData) {
        console.log('Using cached recommendations data');
        const data = JSON.parse(cachedData);
        if (data.success) {
            displayMLRecommendations(data);
            return;
        }
    }
    
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/recommend-by-category`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                temperature,
                humidity,
                moisture,
                plant_category: plantCategory
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Cache response
            localStorage.setItem(cacheKey, JSON.stringify(data));
            console.log('Recommendations data cached');
            
            displayMLRecommendations(data);
        } else {
            alert(data.message || 'Recommendation failed');
        }
        
    } catch (error) {
        console.error('Recommendation error:', error);
        alert('Network error. Please try again.');
    }
}

// Display Enhanced Rule-Based recommendations
function displayMLRecommendations(data) {
    const resultsSection = document.getElementById('resultsSection');
    const recommendationsList = document.getElementById('recommendationsList');
    const categoryDisplay = document.getElementById('categoryDisplay');
    
    if (resultsSection) resultsSection.classList.remove('hidden');
    if (recommendationsList) {
        recommendationsList.innerHTML = '';
        
        // Update category display outside container
        if (categoryDisplay) {
            categoryDisplay.textContent = data.category;
        }
        
        if (data.recommendations && data.recommendations.length === 0) {
            recommendationsList.innerHTML = `
                <div class="alert alert-warning">
                    <i class="fas fa-exclamation-triangle"></i> AgriMate couldn't find suitable plants for "${data.category}" with current conditions. 
                    Try selecting a different category or adjusting environmental parameters.
                </div>
            `;
            return;
        }
        
        if (data.recommendations) {
            data.recommendations.forEach((plant, index) => {
                const plantCard = document.createElement('div');
                plantCard.className = 'plant-card';
                
                const scorePercent = Math.round(plant.compatibility_score * 100);
                const confidencePercent = Math.round(plant.confidence * 100);
                
                plantCard.innerHTML = `
                    <div class="d-flex justify-content-between align-items-start">
                        <div class="flex-grow-1">
                            <h5><i class="fas fa-leaf text-success"></i> ${plant.english_name}</h5>
                            <p class="text-muted mb-1">
                                <i class="fas fa-language"></i> ${plant.urdu_name} | 
                                <i class="fas fa-flask"></i> ${plant.scientific_name}
                            </p>
                            <p class="mb-2"><strong>Category:</strong> ${plant.plant_type}</p>
                            <div class="row small mb-2">
                                <div class="col-md-4">
                                    <i class="fas fa-thermometer-half text-danger"></i> 
                                    ${plant.requirements.min_temp}°C - ${plant.requirements.max_temp}°C
                                </div>
                                <div class="col-md-4">
                                    <i class="fas fa-tint text-info"></i> 
                                    pH ${plant.requirements.min_ph} - ${plant.requirements.max_ph}
                                </div>
                                <div class="col-md-4">
                                    <i class="fas fa-water text-primary"></i> 
                                    Moisture ≥ ${plant.requirements.min_moisture}%
                                </div>
                            </div>
                            <div class="d-flex justify-content-between align-items-center">
                                <span class="score-badge">
                                    <i class="fas fa-star"></i> ${scorePercent}% Match
                                </span>
                                <small class="text-muted">
                                    <i class="fas fa-calculator"></i> AgriMate Confidence: ${confidencePercent}% (${plant.confidence_level || 'Good'})
                                </small>
                            </div>
                            <p class="mt-2 mb-0"><strong>AgriMate Reason:</strong> ${plant.reason}</p>
                            <div class="mt-3">
                                <button class="btn btn-success btn-sm" onclick="selectPlant('${plant.english_name}', '${plant.plant_type}')">
                                    <i class="fas fa-check-circle"></i> Select This Plant
                                </button>
                            </div>
                        </div>
                    </div>
                `;
                
                recommendationsList.appendChild(plantCard);
            });
        }
    }
    
    // Scroll to results smoothly
    if (resultsSection) {
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    // Hide chatbot icon initially
    const chatbotIcon = document.getElementById('chatbotIcon');
    const chatbotContainer = document.getElementById('chatbotContainer');
    if (chatbotIcon) {
        chatbotIcon.style.display = 'none';
    }
    if (chatbotContainer) {
        chatbotContainer.style.display = 'none';
    }
    
    // Check if user is already logged in (from localStorage)
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            
            // Wait for sessionManager to be available, then check for redirection
            setTimeout(() => {
                if (typeof sessionManager !== 'undefined') {
                    sessionManager.initializeFromDatabase(currentUser.username).then(progress => {
                        if (progress && progress.current_stage && progress.current_stage !== 'recommendations') {
                            // Redirect to last saved stage
                            switch(progress.current_stage) {
                                case 'growth_cycle':
                                    window.location.href = 'growth_cycle.html';
                                    break;
                                case 'weekly_schedule':
                                    window.location.href = 'weekly_schedule.html';
                                    break;
                                default:
                                    showDashboard();
                            }
                        } else {
                            showDashboard();
                        }
                    }).catch(error => {
                        console.log('Database check failed, showing dashboard:', error);
                        showDashboard();
                    });
                } else {
                    console.log('SessionManager not available, showing dashboard');
                    showDashboard();
                }
            }, 100);
        } catch (error) {
            console.error('Error parsing saved user:', error);
            showLoginPage();
        }
    } else {
        console.log('No saved user found');
        showLoginPage();
    }
});

// Save user state to localStorage
window.addEventListener('beforeunload', function() {
    if (currentUser && currentUser.username) {
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
    }
});

// Chatbot functionality
function initializeChatbot() {
    // Show chatbot icon only if user is logged in
    const userData = localStorage.getItem('currentUser');
    if (userData) {
        try {
            const user = JSON.parse(userData);
            if (user.username) {
                const chatbotIcon = document.getElementById('chatbotIcon');
                if (chatbotIcon) {
                    chatbotIcon.style.display = 'flex';
                }
            }
        } catch (error) {
            console.error('Error initializing chatbot:', error);
        }
    }
    
    // Add event listeners
    const chatbotIcon = document.getElementById('chatbotIcon');
    const closeChatbot = document.getElementById('closeChatbot');
    const sendMessage = document.getElementById('sendMessage');
    const chatbotInput = document.getElementById('chatbotInput');
    
    if (chatbotIcon) {
        chatbotIcon.addEventListener('click', toggleChatbot);
    }
    if (closeChatbot) {
        closeChatbot.addEventListener('click', toggleChatbot);
    }
    if (sendMessage) {
        sendMessage.addEventListener('click', sendChatMessage);
    }
    if (chatbotInput) {
        chatbotInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                sendChatMessage();
            }
        });
    }
}

function toggleChatbot() {
    const chatbotContainer = document.getElementById('chatbotContainer');
    const chatbotIcon = document.getElementById('chatbotIcon');
    
    if (chatbotContainer && chatbotIcon) {
        if (chatbotContainer.style.display === 'none' || chatbotContainer.style.display === '') {
            chatbotContainer.style.display = 'flex';
            chatbotIcon.style.display = 'none';
        } else {
            chatbotContainer.style.display = 'none';
            chatbotIcon.style.display = 'flex';
        }
    }
}

async function sendChatMessage() {
    const input = document.getElementById('chatbotInput');
    const message = input ? input.value.trim() : '';
    
    if (!message) return;
    
    // Add user message to chat
    addMessageToChat(message, 'user');
    if (input) input.value = '';
    
    // Show typing indicator
    addMessageToChat('...', 'bot', true);
        
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/chatbot`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                message: message
            })
        });
        
        const data = await response.json();
        
        // Remove typing indicator
        removeTypingIndicator();
        
        if (data.success) {
            addMessageToChat(data.response, 'bot');
        } else {
            addMessageToChat('Error: ' + data.error, 'bot');
        }
        
    } catch (error) {
        removeTypingIndicator();
        addMessageToChat('Server se connection nahi ho raha. Kuch der baad try karein.', 'bot');
    }
}

function addMessageToChat(message, sender, isTyping = false) {
    const messagesContainer = document.getElementById('chatbotMessages');
    if (!messagesContainer) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `${sender}-message`;
    
    if (isTyping) {
        messageDiv.id = 'typingIndicator';
        messageDiv.innerHTML = '<i class="fas fa-ellipsis-h"></i> Typing...';
    } else {
        messageDiv.textContent = message;
    }
    
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function removeTypingIndicator() {
    const typingIndicator = document.getElementById('typingIndicator');
    if (typingIndicator) {
        typingIndicator.remove();
    }
}

// Update showDashboard function to initialize chatbot
const originalShowDashboard = showDashboard;
showDashboard = function() {
    originalShowDashboard();
    initializeChatbot();
};

// Make chatbot functions globally accessible
window.toggleChatbot = toggleChatbot;
window.sendChatMessage = sendChatMessage;
window.addMessageToChat = addMessageToChat;
window.removeTypingIndicator = removeTypingIndicator;

// Reset user data (sensor values, selected plant, field size, growth cycle, weekly schedules)

// Start fresh with new values (allows overwrite of existing data)
async function startFresh() {
    if (!currentUser || !currentUser.username) {
        alert('Please login first');
        return;
    }
    
    // Show confirmation dialog
    const confirmed = confirm(
        'This will let you start fresh with new values:\n' +
        '• Enter new sensor values\n' +
        '• Select a new plant\n' +
        '• Set new field size\n\n' +
        'Your existing data will be overwritten.\n\n' +
        'Do you want to start fresh?'
    );
    
    if (!confirmed) {
        return; // User cancelled
    }
    
    try {
        console.log('Starting fresh for user:', currentUser.username);
        
        // Delete all user data from database (except user account)
        try {
            const endpoints = [
                `/api/plants/delete-user-progress/${currentUser.username}`,
                `/api/plants/delete-growth-cycles/${currentUser.username}`,
                `/api/plants/delete-weekly-schedules/${currentUser.username}`
            ];
            
            for (const endpoint of endpoints) {
                const response = await fetch(`${sessionManager.API_BASE}${endpoint}`, {
                    method: 'DELETE'
                });
                
                if (!response.ok) {
                    console.warn(`Failed to delete from ${endpoint}`);
                }
            }
        } catch (deleteError) {
            console.error('Error deleting database data:', deleteError);
        }
        
        // Clear specific localStorage items
        localStorage.removeItem('fieldSize');
        localStorage.removeItem('fieldUnit');
        localStorage.removeItem('selectedPlant');
        localStorage.removeItem('sensorValues');
        
        // Reset user progress to defaults but keep user logged in
        userProgress = {
            current_stage: 'recommendations',
            sensor_values: {},
            selected_plant: null,
            field_size: null,
            field_unit: null,
            growth_cycle_data: null,
            weekly_schedules: {},
            current_week: 1
        };
        
        // Update session
        if (typeof sessionManager !== 'undefined') {
            sessionManager.saveSession(currentUser, userProgress);
        }
        
        // Show success message and refresh recommendations section
        alert('All your data has been cleared! You can start fresh with new values.');
        
        // Show recommendations section and hide others
        showSection('recommendationsSection');
        showSection('categorySection');
        hideSection('resultsSection');
        hideSection('growthCycleSection');
        hideSection('weeklyScheduleSection');
        
        // Clear any existing form values
        const fieldSizeInput = document.getElementById('fieldSize');
        const tempInput = document.getElementById('temperature');
        const humidityInput = document.getElementById('humidity');
        const moistureInput = document.getElementById('moisture');
        
        if (fieldSizeInput) fieldSizeInput.value = '';
        if (tempInput) tempInput.value = '';
        if (humidityInput) humidityInput.value = '';
        if (moistureInput) moistureInput.value = '';
        
    } catch (error) {
        console.error('Error starting fresh:', error);
        alert('Error starting fresh. Please try again.');
    }
}

// Make startFresh globally available
window.startFresh = startFresh;

// Helper function to hide section
function hideSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        section.classList.add('hidden');
    }
}

// Helper function to show selected plant
function showSelectedPlant(plant) {
    const selectedPlantSection = document.getElementById('selectedPlantSection');
    if (selectedPlantSection) {
        selectedPlantSection.classList.remove('hidden');
        
        const plantNameElement = document.getElementById('selectedPlantName');
        const plantCategoryElement = document.getElementById('selectedPlantCategory');
        
        if (plantNameElement) plantNameElement.textContent = plant.name || 'Unknown Plant';
        if (plantCategoryElement) plantCategoryElement.textContent = plant.category || 'Unknown Category';
    }
}

// Helper function to show recommendations
function showRecommendations(recommendations) {
    const resultsSection = document.getElementById('resultsSection');
    if (resultsSection) {
        resultsSection.classList.remove('hidden');
        // You can add more logic here to display specific recommendations
    }
}

// Logout function
function logout() {
    // Clear user data
    currentUser = null;
    userProgress = null;
    
    // Clear localStorage
    localStorage.clear();
    
    // Hide chatbot
    const chatbotIcon = document.getElementById('chatbotIcon');
    const chatbotContainer = document.getElementById('chatbotContainer');
    if (chatbotIcon) chatbotIcon.style.display = 'none';
    if (chatbotContainer) chatbotContainer.style.display = 'none';
    
    // Redirect to login page
    if (window.location.pathname.includes('about.html') || 
        window.location.pathname.includes('growth_cycle.html') || 
        window.location.pathname.includes('weekly_schedule.html')) {
        window.location.href = 'index.html';
    } else {
        // Show login page, hide dashboard
        const authPage = document.getElementById('authPage');
        const dashboardPage = document.getElementById('dashboardPage');
        
        if (authPage) {
            authPage.classList.remove('hidden');
            authPage.style.display = 'block';
        }
        if (dashboardPage) {
            dashboardPage.classList.add('hidden');
            dashboardPage.style.display = 'none';
        }
    }
    
    console.log('Logout completed');
}

// Make logout globally available
window.logout = logout;

// Make all other necessary functions globally available
window.showLogin = showLogin;
window.showSignup = showSignup;
window.signup = signup;
window.analyzeConditions = analyzeConditions;
window.getRecommendations = getRecommendations;
window.selectCategory = selectCategory;
window.selectPlant = selectPlant;
window.goToGrowthCycle = goToGrowthCycle;
window.goToWeeklySchedule = goToWeeklySchedule;
window.goToRecommendations = goToRecommendations;
window.showProfile = showProfile;
window.closeProfileModal = closeProfileModal;
window.editProfile = editProfile;
window.requestProgressReset = requestProgressReset;
window.showSection = showSection;
window.viewFullGrowthCycle = viewFullGrowthCycle;
window.viewFullWeeklySchedule = viewFullWeeklySchedule;
// Get sensor values from ESP32 and auto-fill fields
async function getSensorValuesFromESP32() {
    try {
        // You need to update this IP to match your ESP32's IP address
        const esp32IP = '192.168.100.150'; // Change this to your ESP32's IP
        const response = await fetch(`http://${esp32IP}/sensor-data`);
        
        if (!response.ok) {
            throw new error('Failed to fetch sensor data from ESP32');
        }
        
        const data = await response.json();
        
        // Auto-fill the sensor value fields
        const tempField = document.getElementById('temperature');
        const humidityField = document.getElementById('humidity');
        const moistureField = document.getElementById('moisture');
        
        if (tempField && data.temperature) {
            tempField.value = data.temperature;
        }
        
        if (humidityField && data.humidity) {
            humidityField.value = data.humidity;
        }
        
        if (moistureField && data.soilMoisture) {
            moistureField.value = data.soilMoisture;
        }
        
        alert('Sensor values retrieved from ESP32 successfully!');
        
    } catch (error) {
        console.error('Error getting ESP32 sensor values:', error);
        alert('Failed to get sensor values from ESP32. Make sure ESP32 is connected and update the IP address.');
    }
}

// Make function globally available
window.getSensorValuesFromESP32 = getSensorValuesFromESP32;
