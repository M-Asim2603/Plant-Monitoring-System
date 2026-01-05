// Growth Cycle Management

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
    // Stay on current page
}

function goToWeeklySchedule() {
    if (selectedPlant) {
        // Ensure field size is saved to localStorage before navigating
        if (userProgress && userProgress.field_size && userProgress.field_unit) {
            localStorage.setItem('fieldSize', userProgress.field_size.toString());
            localStorage.setItem('fieldUnit', userProgress.field_unit);
        }
        
        const plantDataEncoded = encodeURIComponent(JSON.stringify(selectedPlant));
        window.location.href = `weekly_schedule.html?plant=${plantDataEncoded}`;
    } else {
        alert('Please complete growth cycle first');
    }
}

// Logout function for growth cycle page
function logout() {
    console.log('Logout function called in growth cycle');
    
    // Clear user data
    currentUser = null;
    userProgress = null;
    selectedPlant = null;
    
    // Clear localStorage
    localStorage.clear();
    
    // Redirect to login page
    window.location.href = 'index.html';
}

// Global variables
let selectedPlant = null;

// Initialize page
document.addEventListener('DOMContentLoaded', async function() {
    console.log('Growth cycle page loaded');
    // Load user data and initialize growth cycle
    await loadUserData();
    
    // Additional chatbot initialization attempt
    setTimeout(() => {
        const userData = localStorage.getItem('currentUser');
        if (userData) {
            const user = JSON.parse(userData);
            if (user.username) {
                const chatbotIcon = document.getElementById('chatbotIcon');
                if (chatbotIcon) {
                    chatbotIcon.style.display = 'flex';
                    console.log('Chatbot icon displayed on growth cycle page');
                }
            }
        }
    }, 500); // Added missing closing brace and changed timeout to 500
});

async function loadUserData() {
    // Get data from URL parameters or localStorage
    const urlParams = new URLSearchParams(window.location.search);
    const plantData = urlParams.get('plant');
    const userData = localStorage.getItem('currentUser');
    
    if (userData) {
        currentUser = JSON.parse(userData);
        // Update user info display
        if (document.getElementById('userType')) {
            const userType = (currentUser.user_type || currentUser.type || '').toString();
            document.getElementById('userType').textContent = userType ? (userType.charAt(0).toUpperCase() + userType.slice(1)) : '';
        }
        if (document.getElementById('username')) {
            document.getElementById('username').textContent = currentUser.username;
        }
        
        // Load user progress from database
        await loadUserProgress();
        
        // Initialize chatbot after user data is loaded
        setTimeout(() => {
            // Direct chatbot initialization
            const chatbotIcon = document.getElementById('chatbotIcon');
            if (chatbotIcon && currentUser.username) {
                chatbotIcon.style.display = 'flex';
                
                // Add event listeners if they don't exist
                const closeBtn = document.getElementById('closeChatbot');
                const sendBtn = document.getElementById('sendMessage');
                const chatInput = document.getElementById('chatbotInput');
                
                if (closeBtn && !closeBtn.hasAttribute('data-listener')) {
                    closeBtn.setAttribute('data-listener', 'true');
                    closeBtn.addEventListener('click', toggleChatbot);
                }
                
                if (sendBtn && !sendBtn.hasAttribute('data-listener')) {
                    sendBtn.setAttribute('data-listener', 'true');
                    sendBtn.addEventListener('click', sendChatMessage);
                }
                
                if (chatInput && !chatInput.hasAttribute('data-listener')) {
                    chatInput.setAttribute('data-listener', 'true');
                    chatInput.addEventListener('keypress', function(e) {
                        if (e.key === 'Enter') {
                            sendChatMessage();
                        }
                    });
                }
                
                const icon = document.getElementById('chatbotIcon');
                if (icon && !icon.hasAttribute('data-listener')) {
                    icon.setAttribute('data-listener', 'true');
                    icon.addEventListener('click', toggleChatbot);
                }
            }
        }, 100);
    }
    
    if (plantData) {
        selectedPlant = JSON.parse(decodeURIComponent(plantData));
    } else {
        // Check for stored plant data from localStorage
        const storedPlant = localStorage.getItem('selectedPlant');
        if (storedPlant) {
            selectedPlant = JSON.parse(storedPlant);
        } else {
            // Try to get from restored user progress
            if (userProgress && userProgress.selected_plant) {
                selectedPlant = userProgress.selected_plant;
                console.log('Got selected plant from user progress:', selectedPlant);
            }
        }
    }
    
    // Initialize after loading data
    if (currentUser && selectedPlant) {
        console.log('Calling initializeGrowthCycle...');
        await initializeGrowthCycle();
    } else {
        console.error('Missing required information:', {currentUser: !!currentUser, selectedPlant: !!selectedPlant});
        showError('Missing required information. Please start over.');
    }
}

async function loadUserProgress() {
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/user-progress/${currentUser.username}`, {
            method: 'GET'
        });
        
        if (response.status === 404) {
            console.log('No user progress found (404), using defaults');
            userProgress = {
                current_stage: 'growth_cycle',
                current_week: 1,
                field_size: null,
                field_unit: null,
                growth_cycle_data: null,
                selected_plant: null,
                weekly_schedules: {}
            };
            return;
        }
        
        const data = await response.json();
        
        if (data.success) {
            userProgress = data.progress;
        } else {
            console.error('Error loading user progress:', data.error);
            userProgress = {
                current_stage: 'growth_cycle',
                current_week: 1,
                field_size: null,
                field_unit: null,
                growth_cycle_data: null,
                selected_plant: null,
                weekly_schedules: {}
            };
        }
    } catch (error) {
        console.error('Error loading user progress:', error);
        userProgress = {
            current_stage: 'growth_cycle',
            current_week: 1,
            field_size: null,
            field_unit: null,
            growth_cycle_data: null,
            selected_plant: null,
            weekly_schedules: {}
        };
    }
}

async function initializeGrowthCycle() {
    if (!selectedPlant || !currentUser) {
        showError('Missing required information. Please start over.');
        return;
    }
    
    // Update plant header
    const plantNameElement = document.getElementById('plantName');
    if (plantNameElement) {
        plantNameElement.textContent = selectedPlant.name;
    }
    
    // Check if growth cycle data is already stored
    if (userProgress && userProgress.growth_cycle_data) {
        // Growth cycle data exists, display it directly
        displayGrowthCycle(userProgress.growth_cycle_data);
        return;
    }
    
    // Try to fetch growth cycle data from database
    console.log('Trying to fetch growth cycle from database...');
    await fetchGrowthCycleFromDatabase();
    
    // Check if data was fetched
    if (userProgress && userProgress.growth_cycle_data) {
        console.log('Growth cycle data fetched successfully');
        displayGrowthCycle(userProgress.growth_cycle_data);
        return;
    }
    
    // Check localStorage as backup for growth cycle data
    const storedGrowthData = localStorage.getItem('growthCycleData');
    if (storedGrowthData && storedGrowthData !== 'undefined' && storedGrowthData !== 'null') {
        try {
            const growthData = JSON.parse(storedGrowthData);
            if (growthData && growthData.growth_rate) {
                displayGrowthCycle(growthData);
                return;
            }
        } catch (error) {
            console.error('Error parsing stored growth data:', error);
            // Clear invalid data
            localStorage.removeItem('growthCycleData');
        }
    }
    
    // Check if field size is already stored in user progress
    if (userProgress && userProgress.field_size && userProgress.field_unit) {
        // Field size already exists, get growth cycle directly
        await getGrowthCycleWithFieldSize(userProgress.field_size, userProgress.field_unit);
    } else {
        // Check localStorage as backup for field size
        const fieldSize = localStorage.getItem('fieldSize');
        const fieldUnit = localStorage.getItem('fieldUnit');
        
        if (fieldSize && fieldUnit) {
            // Field size exists in localStorage, use it
            await getGrowthCycleWithFieldSize(parseFloat(fieldSize), fieldUnit);
        } else {
            // No field size found, show input
            showFieldSizeInput();
        }
    }
}

async function getGrowthCycleWithFieldSize(fieldSize, fieldUnit) {
    // Hide field size section and show loading
    const fieldSizeSection = document.getElementById('fieldSizeSection');
    const loadingSection = document.getElementById('loadingSection');
    
    if (fieldSizeSection) fieldSizeSection.classList.add('hidden');
    if (loadingSection) loadingSection.classList.remove('hidden');
    
    // Get growth cycle data
    await fetchGrowthCycleData(fieldSize, fieldUnit);
}

async function fetchGrowthCycleData(fieldSize, fieldUnit) {
    try {
        // Check if growth cycle data already exists in user progress
        if (userProgress && userProgress.growth_cycle_data) {
            console.log('Using stored growth cycle data from user progress');
            displayGrowthCycle(userProgress.growth_cycle_data);
            return;
        }
        
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/growth-cycle`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                plant_name: selectedPlant.name,
                plant_category: selectedPlant.category,
                field_size: fieldSize,
                field_unit: fieldUnit,
                user_type: currentUser.user_type || currentUser.type
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Store growth cycle data
            const growthData = data.growth_cycle; // Changed from data.growth_data
            localStorage.setItem('growthCycleData', JSON.stringify(growthData));
            
            // Save growth cycle data to database
            await saveGrowthCycleData(growthData);
            
            // Display growth cycle with null check
            if (growthData && growthData.growth_rate) {
                displayGrowthCycle(growthData);
            } else {
                console.error('Invalid growth data structure:', growthData);
                alert('Error: Invalid growth cycle data received from server');
            }
        } else {
            alert('Error getting growth cycle: ' + data.error);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error connecting to server. Please make sure backend is running.');
    } finally {
        // Hide loading
        const loadingSection = document.getElementById('loadingSection');
        if (loadingSection) loadingSection.classList.add('hidden');
    }
}

async function saveGrowthCycleData(growthData) {
    try {
        // Get field size from userProgress or localStorage
        let fieldSize = userProgress && userProgress.field_size ? userProgress.field_size : localStorage.getItem('fieldSize');
        let fieldUnit = userProgress && userProgress.field_unit ? userProgress.field_unit : localStorage.getItem('fieldUnit');

        // If still not found, try to get from DOM
        if (!fieldSize) {
            const fieldSizeElement = document.getElementById('fieldSize');
            if (fieldSizeElement) {
                fieldSize = fieldSizeElement.value;
            }
        }
        if (!fieldUnit) {
            const fieldUnitElement = document.getElementById('fieldUnit');
            if (fieldUnitElement) {
                fieldUnit = fieldUnitElement.value;
            }
        }

        if (!fieldSize || !fieldUnit) {
            console.error('Field size or unit not found for saving growth cycle');
            return;
        }

        // Save to growth_cycles table
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/save-growth-cycle`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: currentUser.username,
                plant_name: selectedPlant.name,
                plant_category: selectedPlant.category,
                field_size: parseFloat(fieldSize),
                field_unit: fieldUnit,
                user_type: currentUser.user_type || currentUser.type,
                growth_cycle_data: growthData
            })
        });

        const data = await response.json();

        if (data.success) {
            console.log('Growth cycle saved successfully to growth_cycles table');

            // Update user progress
            if (!userProgress) userProgress = {};
            userProgress.current_stage = 'weekly_schedule';
            userProgress.selected_plant = selectedPlant;
            userProgress.field_size = parseFloat(fieldSize);
            userProgress.field_unit = fieldUnit;
            userProgress.growth_cycle_data = growthData;

            // Save to database
            if (typeof sessionManager !== 'undefined') {
                await sessionManager.saveUserProgressToDatabase(userProgress);
                sessionManager.saveSession(currentUser, userProgress);
            }

            // Save to localStorage for persistence
            localStorage.setItem('growthCycleData', JSON.stringify(growthData));
            localStorage.setItem('fieldSize', fieldSize);
            localStorage.setItem('fieldUnit', fieldUnit);
        } else {
            console.error('Error saving growth cycle data:', data.error);
        }
    } catch (error) {
        console.error('Error saving growth cycle:', error);
    }
}

// Fetch growth cycle data from database
async function fetchGrowthCycleFromDatabase() {
    if (!currentUser || !selectedPlant) {
        console.log('Missing user or plant, cannot fetch from database');
        return;
    }
    
    try {
        console.log('Fetching growth cycle from database for:', currentUser.username, selectedPlant.name);
        
        // Get field size from userProgress or localStorage
        let fieldSize = userProgress && userProgress.field_size ? userProgress.field_size : localStorage.getItem('fieldSize');
        let fieldUnit = userProgress && userProgress.field_unit ? userProgress.field_unit : localStorage.getItem('fieldUnit');
        
        console.log('Field size/unit:', fieldSize, fieldUnit);
        
        if (!fieldSize || !fieldUnit) {
            console.log('No field size found, cannot fetch from database');
            return;
        }
        
        const requestBody = {
            username: currentUser.username,
            plant_name: selectedPlant.name,
            plant_category: selectedPlant.category,
            field_size: parseFloat(fieldSize),
            field_unit: fieldUnit,
            user_type: currentUser.user_type || currentUser.type
        };
        
        console.log('Request body:', requestBody);
        
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/get-growth-cycle`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });
        
        console.log('Response status:', response.status);
        const data = await response.json();
        console.log('Response data:', data);
        
        if (data.success && data.growth_cycle_data) {
            console.log('Growth cycle data fetched from database');
            displayGrowthCycle(data.growth_cycle_data);
            
            // Update userProgress with the fetched data
            if (!userProgress) userProgress = {};
            userProgress.growth_cycle_data = data.growth_cycle_data;
            
            // Save to session
            if (typeof sessionManager !== 'undefined') {
                sessionManager.saveSession(currentUser, userProgress);
            }
        } else {
            console.log('No growth cycle data found in database');
            console.log('Success:', data.success);
            console.log('Error:', data.error);
        }
    } catch (error) {
        console.error('Error fetching growth cycle from database:', error);
    }
}

function showFieldSizeInput() {
    // Set up field size input based on user type
    const fieldSizeLabel = document.getElementById('fieldSizeLabel');
    const fieldUnitSelect = document.getElementById('fieldUnit');

    const userType = (currentUser && (currentUser.user_type || currentUser.type)) || '';
    
    if (userType === 'farmer') {
        if (fieldSizeLabel) fieldSizeLabel.textContent = 'Field Size (acres)';
        if (fieldUnitSelect) {
            fieldUnitSelect.innerHTML = '<option value="acres">Acres</option><option value="hectares">Hectares</option>';
        }
    } else {
        if (fieldSizeLabel) fieldSizeLabel.textContent = 'Garden Size (square meters)';
        if (fieldUnitSelect) {
            fieldUnitSelect.innerHTML = '<option value="square_meters">Square Meters</option><option value="square_feet">Square Feet</option>';
        }
    }
    
    // Show field size section
    const fieldSizeSection = document.getElementById('fieldSizeSection');
    if (fieldSizeSection) {
        fieldSizeSection.classList.remove('hidden');
    }
}

async function getGrowthCycle() {
    // Database-first initialization
    if (currentUser && selectedPlant) {
        const fieldSize = document.getElementById('fieldSize').value;
        const fieldUnit = document.getElementById('fieldUnit').value;
        
        if (fieldSize && fieldUnit) {
            // Check growth_cycles table first
            try {
                const response = await fetch(`${sessionManager.API_BASE}/api/plants/get-growth-cycle`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        username: currentUser.username,
                        plant_name: selectedPlant.name,
                        plant_category: selectedPlant.category,
                        field_size: parseFloat(fieldSize),
                        field_unit: fieldUnit,
                        user_type: currentUser.user_type || currentUser.type
                    })
                });
                
                const result = await response.json();
                
                if (result.success) {
                    console.log('Using existing growth cycle from database');
                    displayGrowthCycle(result.growth_cycle_data);
                    
                    // Update user progress to growth_cycle stage
                    await sessionManager.saveUserProgressToDatabase({
                        current_stage: 'growth_cycle',
                        selected_plant: selectedPlant,
                        field_size: parseFloat(fieldSize),
                        field_unit: fieldUnit
                    });
                    
                    return; // Don't proceed with new API call
                }
            } catch (error) {
                console.log('Growth cycle not found in database, generating new one');
            }
        }
    }
    
    // Validation
    const fieldSize = document.getElementById('fieldSize').value;
    const fieldUnit = document.getElementById('fieldUnit').value;
    
    if (!fieldSize || !fieldUnit) {
        alert('Please fill in all field size information');
        return;
    }
    
    if (fieldSize <= 0) {
        alert('Field size must be greater than 0');
        return;
    }
    
    // Create cache key
    const cacheKey = `growth_cycle_${selectedPlant.name}_${selectedPlant.category}_${fieldSize}_${fieldUnit}_${currentUser.user_type || currentUser.type}`;
    
    // Check cache first
    const cachedData = localStorage.getItem(cacheKey);
    if (cachedData) {
        console.log('Using cached growth cycle data');
        const data = JSON.parse(cachedData);
        if (data.success) {
            displayGrowthCycle(data.growth_cycle);
            return;
        }
    }
    
    // Show loading
    document.getElementById('fieldSizeSection').classList.add('hidden');
    document.getElementById('loadingSection').classList.remove('hidden');
    
    try {
        const response = await fetch(`${sessionManager.API_BASE}/api/plants/growth-cycle`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                plant_name: selectedPlant.name,
                plant_category: selectedPlant.category,
                field_size: parseFloat(fieldSize),
                field_unit: fieldUnit,
                user_type: currentUser.user_type || currentUser.type
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Cache the response
            localStorage.setItem(cacheKey, JSON.stringify(data));
            console.log('Growth cycle data cached');
            
            // Save growth cycle data to database
            await saveGrowthCycleData(data.growth_cycle);
            
            displayGrowthCycle(data.growth_cycle); // Changed from data.growth_cycle
        } else {
            showError('Error getting growth cycle: ' + data.error);
        }
    } catch (error) {
        console.error('Error:', error);
        showError('Error connecting to server. Please try again.');
    } finally {
        // Hide loading
        document.getElementById('loadingSection').classList.add('hidden');
    }
}

function displayGrowthCycle(growthData) {
    // Hide loading, show results
    document.getElementById('growthResults').classList.remove('hidden');
    
    // Display each section with null checks
    if (growthData.growth_rate) {
        displayGrowthRate(growthData.growth_rate);
    }
    if (growthData.water_requirements) {
        displayWaterRequirements(growthData.water_requirements);
    }
    if (growthData.seed_requirements) {
        displaySeedRequirements(growthData.seed_requirements);
    }
    if (growthData.fertilizer_requirements) {
        displayFertilizerRequirements(growthData.fertilizer_requirements);
    }
    if (growthData.pesticide_requirements) {
        displayPesticideRequirements(growthData.pesticide_requirements);
    }
    
    // Scroll to results
    document.getElementById('growthResults').scrollIntoView({ behavior: 'smooth' });
}

function displayGrowthRate(growthRate) {
    const content = document.getElementById('growthRateContent');
    
    let html = '';
    
    // Add plant information header with visible text
    if (selectedPlant) {
        html += `
            <div class="growth-stage plant-info-header">
                <h5><i class="fas fa-leaf text-white"></i> Plant Information (Pouda Ki Malumat)</h5>
                <div class="row">
                    <div class="col-md-6">
                        <p><strong>English Name:</strong> ${selectedPlant.name || 'N/A'}</p>
                        <p><strong>Urdu Name:</strong> ${selectedPlant.urdu_name || 'N/A'}</p>
                        <p><strong>Scientific Name:</strong> ${selectedPlant.scientific_name || 'N/A'}</p>
                    </div>
                    <div class="col-md-6">
                        <p><strong>Category:</strong> ${selectedPlant.category || 'N/A'}</p>
                        <p><strong>Field Size:</strong> ${userProgress && userProgress.field_size ? userProgress.field_size + ' ' + userProgress.field_unit : 'N/A'}</p>
                        <p><strong>User Type:</strong> ${currentUser && (currentUser.user_type || currentUser.type) ? (currentUser.user_type || currentUser.type).charAt(0).toUpperCase() + (currentUser.user_type || currentUser.type).slice(1) : 'N/A'}</p>
                    </div>
                </div>
                
                <div class="plant-description mt-3">
                    <h6><i class="fas fa-info-circle"></i> Is Pouday Ke Bare Mein (About This Plant)</h6>
                    <p class="mb-2">Yeh <strong>${selectedPlant.name}</strong> (${selectedPlant.urdu_name}) hai, jo Pakistan mein widely cultivate kiya jata hai.</p>
                    <p class="mb-2"><strong>Tareekh (History):</strong> Yeh crop region mein bohat saalon se grow ki ja rahi hai aur Pakistani agriculture ka important part hai.</p>
                    <p class="mb-2"><strong>Ahamiyat (Importance):</strong> Ye Pakistan ke bohat se farming families ko food security aur income provide karta hai.</p>
                    <p class="mb-0"><strong>Growing Conditions:</strong> Ye Pakistani climate mein proper care aur management ke sath acche se thrive karta hai.</p>
                </div>
            </div>
        `;
    }
    
    if (growthRate && typeof growthRate === 'object') {
        // Handle different growth rate data structures
        if (growthRate.stages && growthRate.stages.length > 0) {
            html += `
                <div class="growth-stage">
                    <h6><i class="fas fa-chart-line text-success"></i> Growth Stages (Talluq Ke Marahil)</h6>
                    ${growthRate.stages.map(stage => `
                        <div class="stage-item">
                            <h6>${stage.stage || 'Stage'}</h6>
                            <p class="mb-0"><strong>Duration:</strong> ${stage.days || 'N/A'} days</p>
                            ${stage.description ? `<p class="mb-0 text-muted">${stage.description}</p>` : ''}
                        </div>
                    `).join('')}
                </div>
            `;
        } else if (growthRate.description) {
            html += `
                <div class="growth-stage">
                    <h6><i class="fas fa-chart-line text-success"></i> Growth Information (Talluq Ki Malumat)</h6>
                    <p class="mb-0">${growthRate.description}</p>
                </div>
            `;
        } else {
            html += `
                <div class="growth-stage">
                    <h6><i class="fas fa-info-circle text-success"></i> Growth Rate Information</h6>
                    <p class="mb-0">Growth rate data is available for your ${selectedPlant ? selectedPlant.name : 'plant'}.</p>
                    <p class="mb-0 text-muted">Field size: ${userProgress && userProgress.field_size ? userProgress.field_size + ' ' + userProgress.field_unit : 'N/A'}</p>
                </div>
            `;
        }
    } else {
        html += '<p class="text-muted">Growth rate information not available.</p>';
    }
    
    content.innerHTML = html;
}

function displayWaterRequirements(waterReq) {
    const content = document.getElementById('waterRequirementsContent');
    
    let html = '';
    if (waterReq && typeof waterReq === 'object') {
        if (waterReq.total_liters || waterReq.daily_requirement) {
            html = `
                <div class="row">
                    <div class="col-md-6">
                        <h5><i class="fas fa-tint"></i> Water Requirements:</h5>
                        ${waterReq.total_liters ? `<p><strong>Total:</strong> ${waterReq.total_liters} Liters</p>` : ''}
                        ${waterReq.daily_requirement ? `<p><strong>Daily:</strong> ${waterReq.daily_requirement} Liters</p>` : ''}
                        ${waterReq.frequency ? `<p><strong>Frequency:</strong> ${waterReq.frequency}</p>` : ''}
                    </div>
                    <div class="col-md-6">
                        ${waterReq.irrigation_method ? `<h5><i class="fas fa-shower"></i> Irrigation Method:</h5><p>${waterReq.irrigation_method}</p>` : ''}
                        ${waterReq.notes ? `<p class="text-muted">${waterReq.notes}</p>` : ''}
                    </div>
                </div>
            `;
        } else if (waterReq.description) {
            html = `
                <div class="growth-stage">
                    <h6><i class="fas fa-tint text-info"></i> Water Requirements</h6>
                    <p class="mb-0">${waterReq.description}</p>
                </div>
            `;
        } else {
            html = `
                <div class="growth-stage">
                    <h6><i class="fas fa-tint text-info"></i> Water Requirements</h6>
                    <p class="mb-0">Water requirements calculated for your field size of ${userProgress && userProgress.field_size ? userProgress.field_size + ' ' + userProgress.field_unit : 'N/A'}.</p>
                </div>
            `;
        }
    } else {
        html = '<p class="text-muted">Water requirements information not available.</p>';
    }
    
    content.innerHTML = html;
}

function displaySeedRequirements(seedReq) {
    const content = document.getElementById('seedRequirementsContent');
    
    let html = '';
    
    // Calculate seed requirements based on field size
    const fieldSize = userProgress && userProgress.field_size ? parseFloat(userProgress.field_size) : 0;
    const fieldUnit = userProgress && userProgress.field_unit ? userProgress.field_unit : '';
    let seedRequirement = '';
    
    if (selectedPlant && fieldSize > 0) {
        // Calculate seed requirements based on plant type and field size
        if (selectedPlant.category === 'Cereal') {
            if (fieldUnit === 'acres') {
                seedRequirement = `${(fieldSize * 25).toFixed(1)} kg`; // 25 kg per acre for cereals
            } else if (fieldUnit === 'square_meters') {
                seedRequirement = `${(fieldSize * 0.006).toFixed(2)} kg`; // 6g per square meter
            }
        } else if (selectedPlant.category === 'Vegetable') {
            if (fieldUnit === 'acres') {
                seedRequirement = `${(fieldSize * 2).toFixed(1)} kg`; // 2 kg per acre for vegetables
            } else if (fieldUnit === 'square_meters') {
                seedRequirement = `${(fieldSize * 0.0005).toFixed(2)} kg`; // 0.5g per square meter
            }
        } else {
            if (fieldUnit === 'acres') {
                seedRequirement = `${(fieldSize * 10).toFixed(1)} kg`; // 10 kg per acre default
            } else if (fieldUnit === 'square_meters') {
                seedRequirement = `${(fieldSize * 0.0025).toFixed(2)} kg`; // 2.5g per square meter default
            }
        }
    }
    
    // Seed requirements based on field size - SHOW FIRST
    html += `
        <div class="growth-stage">
            <h6><i class="fas fa-calculator text-info"></i> Field Size Ke Mutabiq Beej Ki Zarurat (Seed Requirement)</h6>
            <div class="seed-calculation">
                <p><strong>Required Seed Quantity:</strong> <span class="badge bg-primary">${seedRequirement}</span></p>
            </div>
        </div>
    `;
    
    // Best seeds in Pakistan section
    html += `
        <div class="growth-stage">
            <h6><i class="fas fa-award text-warning"></i> Pakistan Mein Behtareen Beej (Best Seeds in Pakistan)</h6>
            <div class="row">
                <div class="col-md-6">
                    <p><strong>Local Recommendations:</strong></p>
                    <ul class="seed-recommendations">
                        <li>National Agricultural Research Center (NARC) certified seeds</li>
                        <li>Pakistan Agricultural Research Council (PARC) approved varieties</li>
                        <li>Provincial Agricultural Department recommended seeds</li>
                        <li>Local market tested and proven varieties</li>
                    </ul>
                </div>
                <div class="col-md-6">
                    <p><strong>Selection Tips (Chunne Ke Tarkeeb):</strong></p>
                    <ul class="seed-tips">
                        <li>Hamesha certified seeds lein</li>
                        <li>Germination rate check karen (85% se zyada)</li>
                        <li>Local climate ke hisab se choose karen</li>
                        <li>Reputed suppliers se purchase karen</li>
                    </ul>
                </div>
            </div>
        </div>
    `;
    
    // Planting instructions in Roman Urdu
    html += `
        <div class="growth-stage">
            <h6><i class="fas fa-book text-success"></i> Beej Kaise Lagayein (How to Plant Seeds - Roman Urdu)</h6>
            <div class="planting-steps-urdu">
                <div class="step">
                    <span class="step-number">1</span>
                    <div class="step-content">
                        <h6>Zameen Tayyar Karen (Prepare Soil)</h6>
                        <p>Zameen saaf karen, ghaas aur patthar hataein. Zameen ko 6-8 inch tak khod kar naram karen. Zaroorat hone to organic compost milayein.</p>
                    </div>
                </div>
                <div class="step">
                    <span class="step-number">2</span>
                    <div class="step-content">
                        <h6>Khet Banayein (Create Rows)</h6>
                        <p>${selectedPlant ? selectedPlant.name : 'Crop'} ke liye proper spacing ke sath khet banayein. Paudon ke darmiyan duri maintain karen.</p>
                    </div>
                </div>
                <div class="step">
                    <span class="step-number">3</span>
                    <div class="step-content">
                        <h6>Beej Lagayein (Plant Seeds)</h6>
                        <p>Beej ko proper depth mein lagayein. Upar halke zameen se dhank dein. Beej ki quantity ${seedRequirement} rakhein.</p>
                    </div>
                </div>
                <div class="step">
                    <span class="step-number">4</span>
                    <div class="step-content">
                        <h6>Pani Dei Aur Mulch Lagayein (Water and Mulch)</h6>
                        <p>Halki lekin puri tarah se pani dein. Zameen ki moisture maintain karne ke liye halki mulch lagayein.</p>
                    </div>
                </div>
                <div class="step">
                    <span class="step-number">5</span>
                    <div class="step-content">
                        <h6>Angdai Ka Intezar Karen (Monitor Germination)</h6>
                        <p>7-14 din mein angdai ka intezar karen. Chhonchon ke khilaft birds se bachayein aur early growth monitor karen.</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Important precautions in Roman Urdu
    html += `
        <div class="growth-stage">
            <h6><i class="fas fa-exclamation-triangle text-danger"></i> Important Precautions (Ahem Tadbiren)</h6>
            <div class="row">
                <div class="col-md-6">
                    <p><strong>Planting Se Pehle:</strong></p>
                    <ul class="precautions">
                        <li>Zameen ka pH aur nutrients test karen</li>
                        <li>Zaroorat hone to beej ko fungicide se treat karen</li>
                        <li>Germination ke liye beej ko pani mein bhigoein</li>
                        <li>Seedbed properly prepare karen</li>
                    </ul>
                </div>
                <div class="col-md-6">
                    <p><strong>Planting Ke Doran:</strong></p>
                    <ul class="precautions">
                        <li>Proper planting depth maintain karen</li>
                        <li>Paudon ke darmiyan proper spacing rakhein</li>
                        <li>Optimal soil temperature mein plant karen</li>
                        <li>Planting ke turant pani dein</li>
                    </ul>
                </div>
            </div>
        </div>
    `;
    
    content.innerHTML = html;
}

function displayFertilizerRequirements(fertReq) {
    const content = document.getElementById('fertilizerRequirementsContent');
    
    let html = '';
    if (fertReq && typeof fertReq === 'object') {
        if (fertReq.organic || fertReq.inorganic) {
            html = '<div class="row">';
            
            if (fertReq.organic && fertReq.organic.length > 0) {
                html += `
                    <div class="col-md-6">
                        <h5><i class="fas fa-leaf text-success"></i> Organic Fertilizers:</h5>
                        ${fertReq.organic.map(fert => `
                            <div class="growth-stage">
                                <h6>${fert.name || 'Organic Fertilizer'}</h6>
                                <p class="mb-0">${fert.quantity || 'N/A'}</p>
                                ${fert.application_method ? `<p class="mb-0 text-muted">${fert.application_method}</p>` : ''}
                            </div>
                        `).join('')}
                    </div>
                `;
            }
            
            if (fertReq.inorganic && fertReq.inorganic.length > 0) {
                html += `
                    <div class="col-md-6">
                        <h5><i class="fas fa-flask text-warning"></i> Inorganic Fertilizers:</h5>
                        ${fertReq.inorganic.map(fert => `
                            <div class="growth-stage">
                                <h6>${fert.name || 'Inorganic Fertilizer'}</h6>
                                <p class="mb-0">${fert.quantity || 'N/A'}</p>
                                ${fert.application_method ? `<p class="mb-0 text-muted">${fert.application_method}</p>` : ''}
                            </div>
                        `).join('')}
                    </div>
                `;
            }
            
            html += '</div>';
        } else if (fertReq.description) {
            html = `
                <div class="growth-stage">
                    <h6><i class="fas fa-flask text-warning"></i> Fertilizer Requirements</h6>
                    <p class="mb-0">${fertReq.description}</p>
                </div>
            `;
        } else {
            html = `
                <div class="growth-stage">
                    <h6><i class="fas fa-flask text-warning"></i> Fertilizer Requirements</h6>
                    <p class="mb-0">Fertilizer requirements calculated for your field size of ${userProgress && userProgress.field_size ? userProgress.field_size + ' ' + userProgress.field_unit : 'N/A'}.</p>
                </div>
            `;
        }
    } else {
        html = '<p class="text-muted">Fertilizer requirements information not available.</p>';
    }
    
    content.innerHTML = html;
}

function displayPesticideRequirements(pestReq) {
    const content = document.getElementById('pesticideRequirementsContent');
    
    let html = '';
    if (pestReq && typeof pestReq === 'object') {
        if (pestReq.organic || pestReq.chemical) {
            html = '<div class="row">';
            
            if (pestReq.organic && pestReq.organic.length > 0) {
                html += `
                    <div class="col-md-6">
                        <h5><i class="fas fa-leaf text-success"></i> Organic Pesticides:</h5>
                        ${pestReq.organic.map(pest => `
                            <div class="growth-stage">
                                <h6>${pest.name || 'Organic Pesticide'}</h6>
                                <p class="mb-0">${pest.quantity || 'N/A'}</p>
                                ${pest.application_method ? `<p class="mb-0 text-muted">${pest.application_method}</p>` : ''}
                            </div>
                        `).join('')}
                    </div>
                `;
            }
            
            if (pestReq.chemical && pestReq.chemical.length > 0) {
                html += `
                    <div class="col-md-6">
                        <h5><i class="fas fa-vial text-warning"></i> Chemical Pesticides:</h5>
                        ${pestReq.chemical.map(pest => `
                            <div class="growth-stage">
                                <h6>${pest.name || 'Chemical Pesticide'}</h6>
                                <p class="mb-0">${pest.quantity || 'N/A'}</p>
                                ${pest.application_method ? `<p class="mb-0 text-muted">${pest.application_method}</p>` : ''}
                            </div>
                        `).join('')}
                    </div>
                `;
            }
            
            html += '</div>';
        } else if (pestReq.description) {
            html = `
                <div class="growth-stage">
                    <h6><i class="fas fa-shield-alt text-danger"></i> Pesticide Requirements</h6>
                    <p class="mb-0">${pestReq.description}</p>
                </div>
            `;
        } else {
            html = `
                <div class="growth-stage">
                    <h6><i class="fas fa-shield-alt text-danger"></i> Pesticide Requirements</h6>
                    <p class="mb-0">Pesticide requirements calculated for your field size of ${userProgress && userProgress.field_size ? userProgress.field_size + ' ' + userProgress.field_unit : 'N/A'}.</p>
                </div>
            `;
        }
    } else {
        html = '<p class="text-muted">Pesticide requirements information not available.</p>';
    }
    
    content.innerHTML = html;
}

// Utility functions
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'alert alert-danger';
    errorDiv.innerHTML = `<i class="fas fa-exclamation-triangle"></i> ${message}`;
    
    const container = document.querySelector('.main-container');
    if (container) {
        container.insertBefore(errorDiv, container.firstChild);
        setTimeout(() => errorDiv.remove(), 5000);
    }
}

// Reset all data function (imported from app.js)
function resetAllData() {
    // This function should be defined elsewhere or removed
    alert('Reset function is not available on this page. Please go to the dashboard to reset your progress.');
}
