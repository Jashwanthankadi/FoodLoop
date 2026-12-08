// FoodLoop Dashboard & UI App Engine
// Driven by Vanilla JS, Leaflet & Chart.js

const API_BASE = ""; // Relative path to FastAPI

// Global App States
let currentUser = null;
let currentToken = null;
let activeTab = 'home';
let notifications = [];
let map = null;
let mapMarkers = [];
let impactChartInstance = null;

// Mock Scanner / Modal helpers
let activeQRDonationId = null;
let activeQRMode = null; // 'pickup' or 'delivery'
let activeQRTargetCode = "";
let activeRedirectionDonationId = null;

// Leaflet Icons Definition
const RED_PIN = "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png";
const ORANGE_PIN = "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png";
const GREEN_PIN = "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png";
const BLUE_PIN = "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png";

// On Page Load
document.addEventListener("DOMContentLoaded", () => {
    // 1. Verify User Login status
    currentToken = localStorage.getItem("foodloop_token");
    const storedUser = localStorage.getItem("foodloop_user");
    
    if (!currentToken || !storedUser) {
        window.location.href = "/login.html";
        return;
    }
    
    currentUser = JSON.parse(storedUser);
    
    // Set Profile Info
    document.getElementById("profile-name").innerText = currentUser.name;
    document.getElementById("profile-role").innerText = currentUser.role;
    document.getElementById("profile-avatar").innerText = currentUser.name.charAt(0).toUpperCase();
    
    // Add date
    const dateOpts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById("current-date-str").innerText = new Date().toLocaleDateString("en-US", dateOpts);
    
    // Set user location coords badge
    document.getElementById("active-coordinates").innerText = `Lat: ${currentUser.latitude.toFixed(4)}, Lng: ${currentUser.longitude.toFixed(4)}`;
    
    // Pre-fill coordinates and phone on Donor Form if Donor
    if (currentUser.role === 'donor') {
        const latInput = document.getElementById("post-lat");
        const lngInput = document.getElementById("post-lng");
        const addrInput = document.getElementById("post-address");
        const phoneInput = document.getElementById("post-phone");
        
        if (latInput) latInput.value = currentUser.latitude;
        if (lngInput) lngInput.value = currentUser.longitude;
        if (addrInput) addrInput.value = currentUser.address;
        if (phoneInput) phoneInput.value = currentUser.phone;
        
        // Default prepared / expiry dates
        const prepInput = document.getElementById("post-prep-time");
        const expInput = document.getElementById("post-expiry-time");
        
        const now = new Date();
        const future = new Date();
        future.setHours(now.getHours() + 6);
        
        if (prepInput) prepInput.value = formatLocalDateTime(now);
        if (expInput) expInput.value = formatLocalDateTime(future);
    }
    
    // Setup Sidebar Items based on Role
    setupSidebarForRole(currentUser.role);
    
    // Load Initial Tab
    changeTab('home');
    
    // Set interval to check notifications and refresh current view periodically
    setInterval(refreshNotifications, 15000);
    setInterval(refreshDashboardData, 30000);
});

// Date formatting helper for <input type="datetime-local">
function formatLocalDateTime(date) {
    const tzoffset = date.getTimezoneOffset() * 60000; //offset in milliseconds
    const localISOTime = (new Date(date - tzoffset)).toISOString().slice(0, 16);
    return localISOTime;
}

// Mobile sidebar menu toggle
function toggleMobileMenu() {
    const aside = document.querySelector("aside");
    aside.classList.toggle("hidden");
    aside.classList.toggle("flex");
}

// Adjust sidebar content based on role
function setupSidebarForRole(role) {
    const linksNav = document.getElementById("sidebar-links");
    // Preserve existing Home, Impact, Notifications
}

// Dynamic Expiry Countdown Timer Helper
function getCountdown(expiryStr) {
    const exp = new Date(expiryStr);
    const now = new Date();
    const diff = exp - now;
    
    if (diff <= 0) {
        return { text: "Expired", class: "bg-red-100 text-red-800 border-red-200" };
    }
    
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    
    if (hrs < 2) {
        return { text: `${hrs}h ${mins}m (Urgent)`, class: "bg-red-50 text-red-700 border-red-100 animate-pulse font-bold" };
    } else if (hrs < 6) {
        return { text: `${hrs}h ${mins}m`, class: "bg-amber-50 text-amber-700 border-amber-100 font-semibold" };
    } else {
        return { text: `${hrs}h ${mins}m`, class: "bg-emerald-50 text-emerald-700 border-emerald-100" };
    }
}

// Switch UI tabs
function changeTab(tabId) {
    activeTab = tabId;
    
    // Update active state class in sidebar
    const tabs = ['home', 'impact', 'notifications'];
    tabs.forEach(t => {
        const btn = document.getElementById(`nav-${t}`);
        if (t === tabId) {
            btn.className = "w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-semibold transition bg-emerald-600 text-white shadow-md shadow-emerald-950/20";
        } else {
            btn.className = "w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-semibold transition text-slate-400 hover:bg-slate-800 hover:text-white";
        }
    });
    
    // Update Tab Titles
    const titleMap = {
        'home': `${currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1)} Dashboard`,
        'impact': 'Ecosystem Environmental Impact & Stats',
        'notifications': 'Notification Updates Feed'
    };
    document.getElementById("main-view-title").innerText = titleMap[tabId];
    
    // Hide all contents
    document.getElementById("tab-content-home").classList.add("hidden");
    document.getElementById("tab-content-impact").classList.add("hidden");
    document.getElementById("tab-content-notifications").classList.add("hidden");
    
    // Show active tab
    if (tabId === 'home') {
        document.getElementById("tab-content-home").classList.remove("hidden");
        // Show role specific view
        const roles = ['donor', 'ngo', 'volunteer', 'admin'];
        roles.forEach(r => {
            const v = document.getElementById(`${r}-view`);
            if (r === currentUser.role) {
                v.classList.remove("hidden");
            } else {
                v.classList.add("hidden");
            }
        });
        
        // Trigger specific loaders
        if (currentUser.role === 'donor') loadDonorDonations();
        if (currentUser.role === 'ngo') loadNGODonations();
        if (currentUser.role === 'volunteer') loadVolunteerTasks();
        if (currentUser.role === 'admin') loadAdminData();
        
    } else if (tabId === 'impact') {
        document.getElementById("tab-content-impact").classList.remove("hidden");
        loadImpactAnalytics();
    } else if (tabId === 'notifications') {
        document.getElementById("tab-content-notifications").classList.remove("hidden");
        loadNotifications();
    }
    
    hideDashboardAlert();
}

// Show API Response Alerts
function showDashboardAlert(type, message) {
    const alertBox = document.getElementById("dashboard-alert");
    const alertMsg = document.getElementById("dashboard-alert-msg");
    const alertIcon = document.getElementById("dashboard-alert-icon");
    
    alertMsg.innerText = message;
    alertBox.classList.remove("hidden");
    
    if (type === 'success') {
        alertBox.className = "mx-6 mt-4 p-4 rounded-xl text-sm flex items-center justify-between bg-emerald-50 text-emerald-800 border border-emerald-100 shadow-sm z-30";
        alertIcon.setAttribute('data-lucide', 'check-circle');
    } else {
        alertBox.className = "mx-6 mt-4 p-4 rounded-xl text-sm flex items-center justify-between bg-red-50 text-red-800 border border-red-100 shadow-sm z-30";
        alertIcon.setAttribute('data-lucide', 'alert-circle');
    }
    lucide.createIcons();
}

function hideDashboardAlert() {
    const alertBox = document.getElementById("dashboard-alert");
    if (alertBox) alertBox.classList.add("hidden");
}

// Fetch helper with Authorization token automatically injected
async function apiFetch(endpoint, options = {}) {
    const headers = options.headers || {};
    if (currentToken) {
        headers['Authorization'] = `Bearer ${currentToken}`;
    }
    
    const config = {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...headers
        }
    };
    
    const res = await fetch(endpoint, config);
    const data = await res.json();
    
    if (!res.ok) {
        if (res.status === 401) {
            // Token expired or invalid, force logout
            handleLogout();
            throw new Error("Session expired. Please log in again.");
        }
        throw new Error(data.detail || "API Request Failed.");
    }
    
    return data;
}

// Refresh notifications feed badge silently
async function refreshNotifications() {
    try {
        const notifs = await apiFetch("/api/notifications");
        const unreadCount = notifs.filter(n => !n.read).length;
        const badge = document.getElementById("notif-badge");
        if (unreadCount > 0) {
            badge.innerText = unreadCount;
            badge.classList.remove("hidden");
        } else {
            badge.classList.add("hidden");
        }
    } catch (e) {
        console.warn("Notifications refresh failed silently.");
    }
}

// Periodically refresh the active tab's records
function refreshDashboardData() {
    if (activeTab === 'home') {
        if (currentUser.role === 'donor') loadDonorDonations();
        if (currentUser.role === 'ngo') loadNGODonations();
        if (currentUser.role === 'volunteer') loadVolunteerTasks();
        if (currentUser.role === 'admin') loadAdminData();
    } else if (activeTab === 'notifications') {
        loadNotifications();
    }
}

// --- DONOR WORKFLOWS ---
async function handlePostDonation(e) {
    e.preventDefault();
    hideDashboardAlert();
    
    const food_name = document.getElementById("post-food-name").value;
    const category = document.getElementById("post-category").value;
    const food_type = document.getElementById("post-food-type").value;
    const quantity = document.getElementById("post-quantity").value;
    const estimated_meals = parseInt(document.getElementById("post-meals").value);
    
    // Formats HTML standard input representation into standard JSON UTC ISO representation
    const rawPrep = document.getElementById("post-prep-time").value;
    const rawExpiry = document.getElementById("post-expiry-time").value;
    const prepared_time = new Date(rawPrep).toISOString();
    const expiry_time = new Date(rawExpiry).toISOString();
    
    const pickup_address = document.getElementById("post-address").value;
    const latitude = parseFloat(document.getElementById("post-lat").value);
    const longitude = parseFloat(document.getElementById("post-lng").value);
    const contact_phone = document.getElementById("post-phone").value;
    
    // Safety Checklist Validation
    const isHygieneMaintained = document.getElementById("check-hygiene").checked;
    const isProperlyStored = document.getElementById("check-store").checked;
    const isFresh = document.getElementById("check-fresh").checked;
    const isCookedSafely = document.getElementById("check-cooked").checked;
    
    const payload = {
        food_name, category, quantity, estimated_meals, food_type,
        prepared_time, expiry_time, pickup_address, latitude, longitude,
        contact_phone,
        safety_checklist: {
            isHygieneMaintained, isProperlyStored, isFresh, isCookedSafely
        }
    };
    
    try {
        await apiFetch("/api/donations", {
            method: 'POST',
            body: JSON.stringify(payload)
        });
        
        showDashboardAlert('success', 'Food donation published successfully! Nearby NGOs have been alerted.');
        
        // Reset checklist and fields
        document.getElementById("post-food-name").value = "";
        document.getElementById("post-quantity").value = "";
        document.getElementById("post-meals").value = "";
        document.getElementById("check-hygiene").checked = false;
        document.getElementById("check-store").checked = false;
        document.getElementById("check-fresh").checked = false;
        document.getElementById("check-cooked").checked = false;
        
        loadDonorDonations();
        
    } catch (err) {
        showDashboardAlert('error', err.message);
    }
}

async function loadDonorDonations() {
    const container = document.getElementById("donor-listings-container");
    try {
        const donations = await apiFetch("/api/donations");
        container.innerHTML = "";
        
        if (donations.length === 0) {
            container.innerHTML = `<p class="text-slate-400 text-sm text-center py-12">No food donations created yet.</p>`;
            return;
        }
        
        donations.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        
        donations.forEach(d => {
            const countInfo = getCountdown(d.expiry_time);
            
            // Map statuses to styling
            const statusMap = {
                'posted': { text: 'Open / Posted', bg: 'bg-blue-50 text-blue-800 border-blue-100' },
                'ngo_accepted': { text: 'NGO Claimed', bg: 'bg-purple-50 text-purple-800 border-purple-100' },
                'volunteer_assigned': { text: 'Rider Dispatched', bg: 'bg-indigo-50 text-indigo-800 border-indigo-100' },
                'picked_up': { text: 'In Transit', bg: 'bg-amber-50 text-amber-800 border-amber-100' },
                'delivered': { text: 'Delivered', bg: 'bg-emerald-50 text-emerald-800 border-emerald-100' },
                'expired': { text: 'Expired', bg: 'bg-red-50 text-red-800 border-red-100' },
                'redirected': { text: 'Redirected', bg: 'bg-slate-100 text-slate-800 border-slate-200' }
            };
            
            const currentStatus = statusMap[d.status] || { text: d.status, bg: 'bg-slate-100' };
            
            // Formulate Timeline Progression UI
            const stages = ['posted', 'ngo_accepted', 'picked_up', 'delivered'];
            let currentStageIdx = stages.indexOf(d.status);
            if (d.status === 'volunteer_assigned') currentStageIdx = 1.5; // halfway between accepted and picked up
            
            let timelineHtml = `
                <div class="flex items-center justify-between text-[10px] text-slate-400 font-semibold mt-4 border-t border-slate-50 pt-3">
                    <span class="${currentStageIdx >= 0 ? 'text-emerald-600 font-bold' : ''}">Posted</span>
                    <i data-lucide="chevrons-right" class="w-3.5 h-3.5"></i>
                    <span class="${currentStageIdx >= 1 ? 'text-emerald-600 font-bold' : ''}">NGO Accepted</span>
                    <i data-lucide="chevrons-right" class="w-3.5 h-3.5"></i>
                    <span class="${currentStageIdx >= 2 ? 'text-emerald-600 font-bold' : ''}">In Transit</span>
                    <i data-lucide="chevrons-right" class="w-3.5 h-3.5"></i>
                    <span class="${currentStageIdx >= 3 ? 'text-emerald-600 font-bold' : ''}">Delivered</span>
                </div>
            `;
            
            if (d.status === 'expired' || d.status === 'redirected') {
                timelineHtml = `
                    <div class="mt-4 border-t border-slate-50 pt-3 flex items-center space-x-2 text-[10px] font-bold text-red-600 uppercase">
                        <i data-lucide="alert-octagon" class="w-4 h-4"></i>
                        <span>Workflow Interrupted: Food ${d.status === 'expired' ? 'Expired' : `Redirected to ${d.redirection_type.replace('_', ' ')}`}</span>
                    </div>
                `;
            }
            
            // Redirection suggestion button if open and expired / close to expiry
            let redirectionBtn = "";
            if (d.status === 'posted' && countInfo.text === 'Expired') {
                redirectionBtn = `
                    <button onclick="openRedirectionModal('${d.id}', '${d.category}')" 
                      class="mt-3 w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-1.5 rounded-lg text-xs transition duration-200">
                      Redirect to Secondary Purpose (Biogas/Feed)
                    </button>
                `;
            }
            
            const card = document.createElement("div");
            card.className = "p-5 border border-slate-100 rounded-2xl bg-white shadow-sm flex flex-col justify-between hover:border-slate-200 transition duration-200";
            card.innerHTML = `
                <div class="flex justify-between items-start">
                    <div>
                        <span class="text-xs font-bold text-emerald-600 uppercase tracking-widest bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">${d.category}</span>
                        <h4 class="font-bold text-base text-slate-900 mt-2">${d.food_name}</h4>
                        <p class="text-xs text-slate-500 mt-1 flex items-center"><i data-lucide="layers" class="w-3.5 h-3.5 mr-1 text-slate-400"></i> ${d.quantity} (~${d.estimated_meals} meals)</p>
                    </div>
                    <span class="text-[10px] uppercase font-bold px-2.5 py-1 rounded-full border ${currentStatus.bg}">${currentStatus.text}</span>
                </div>
                
                <div class="grid grid-cols-2 gap-4 mt-3 bg-slate-50 p-2.5 rounded-xl text-xs">
                    <div>
                        <span class="text-slate-400 block font-semibold text-[10px] uppercase">Expires In:</span>
                        <span class="font-bold">${countInfo.text}</span>
                    </div>
                    <div>
                        <span class="text-slate-400 block font-semibold text-[10px] uppercase">Pickup Code:</span>
                        <span class="font-mono font-bold">${d.pickup_code}</span>
                    </div>
                </div>
                
                ${redirectionBtn}
                ${timelineHtml}
            `;
            container.appendChild(card);
        });
        
        lucide.createIcons();
    } catch (e) {
        container.innerHTML = `<p class="text-red-500 text-sm text-center py-12">Failed to load donations: ${e.message}</p>`;
    }
}

// --- NGO WORKFLOWS & MAPS ---
async function loadNGODonations() {
    const grid = document.getElementById("ngo-donations-grid");
    try {
        const donations = await apiFetch("/api/donations");
        grid.innerHTML = "";
        
        // Filter elements
        const maxDist = parseFloat(document.getElementById("filter-distance").value) || 10;
        const selCat = document.getElementById("filter-category").value;
        const selRisk = document.getElementById("filter-risk").value;
        
        // Apply filters
        const filtered = donations.filter(d => {
            const matchDistance = d.distance <= maxDist;
            const matchCategory = selCat === 'all' || d.category === selCat;
            const matchRisk = selRisk === 'all' || d.ml_waste_risk === selRisk;
            return matchDistance && matchCategory && matchRisk;
        });
        
        // Populate Leaflet Map Markers
        initLeafletMap(filtered);
        
        if (filtered.length === 0) {
            grid.innerHTML = `<p class="text-slate-400 text-sm text-center py-12 col-span-3">No matching donations found nearby.</p>`;
            return;
        }
        
        filtered.sort((a, b) => b.match_score - a.match_score);
        
        filtered.forEach(d => {
            const countInfo = getCountdown(d.expiry_time);
            
            // Risk Level Styling
            let riskBadge = "";
            if (d.ml_waste_risk === "High Risk") {
                riskBadge = `<span class="bg-red-100 text-red-800 border border-red-200 text-[10px] font-bold px-2 py-0.5 rounded-full">High Waste Risk</span>`;
            } else if (d.ml_waste_risk === "Medium Risk") {
                riskBadge = `<span class="bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-full">Medium Waste Risk</span>`;
            } else {
                riskBadge = `<span class="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full">Low Waste Risk</span>`;
            }
            
            let actionBtn = "";
            if (d.status === "posted") {
                actionBtn = `
                    <button onclick="acceptDonation('${d.id}')" 
                      class="flex-grow bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs transition duration-200">
                      Accept Food Request
                    </button>
                `;
            } else if (d.status === "ngo_accepted" || d.status === "volunteer_assigned" || d.status === "picked_up") {
                actionBtn = `
                    <button disabled class="flex-grow bg-slate-100 text-slate-400 border border-slate-200 font-bold py-2.5 rounded-xl text-xs cursor-not-allowed">
                      Pending Delivery (${d.status.replace('_', ' ')})
                    </button>
                `;
            } else if (d.status === "delivered") {
                actionBtn = `
                    <div class="w-full flex items-center justify-center space-x-1.5 py-2.5 bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl text-xs font-bold">
                        <i data-lucide="check-circle" class="w-4 h-4"></i>
                        <span>Inventory Delivered</span>
                    </div>
                `;
            }
            
            const card = document.createElement("div");
            card.className = "bg-white border border-slate-100 rounded-3xl p-5 shadow-sm flex flex-col justify-between hover:border-slate-200 transition duration-200";
            card.innerHTML = `
                <div class="space-y-3">
                    <div class="flex justify-between items-start">
                        <span class="text-xs font-bold text-slate-400 tracking-wider">${d.category}</span>
                        ${riskBadge}
                    </div>
                    
                    <h4 class="font-extrabold text-slate-900 text-base leading-tight">${d.food_name}</h4>
                    
                    <div class="flex items-center space-x-4 text-xs font-semibold text-slate-500">
                        <span class="flex items-center"><i data-lucide="map-pin" class="w-4 h-4 mr-1 text-slate-400"></i> ${d.distance} km away</span>
                        <span class="flex items-center"><i data-lucide="layers" class="w-4 h-4 mr-1 text-slate-400"></i> ~${d.estimated_meals} meals</span>
                    </div>
                    
                    <div class="bg-slate-50 p-3 rounded-2xl grid grid-cols-2 gap-2 text-xs">
                        <div>
                            <span class="text-slate-400 text-[10px] block uppercase font-bold">Expires in:</span>
                            <span class="font-bold">${countInfo.text}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 text-[10px] block uppercase font-bold">Recommendation:</span>
                            <span class="font-bold text-emerald-600">${d.match_score}% Match</span>
                        </div>
                    </div>
                </div>

                <div class="flex gap-2 mt-4 pt-3 border-t border-slate-50">
                    ${actionBtn}
                </div>
            `;
            grid.appendChild(card);
        });
        lucide.createIcons();
    } catch (e) {
        grid.innerHTML = `<p class="text-red-500 text-sm text-center py-12 col-span-3">Failed to load NGO deck: ${e.message}</p>`;
    }
}

// Leaflet Map Initialization and Pin Mounting
function initLeafletMap(donations) {
    const lat = currentUser.latitude;
    const lng = currentUser.longitude;
    
    // Create map if not initialized
    if (!map) {
        map = L.map('ngo-leaflet-map').setView([lat, lng], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);
    } else {
        // Clear previous markers
        mapMarkers.forEach(m => map.removeLayer(m));
        mapMarkers = [];
    }
    
    // Custom Markers
    const ngoIcon = L.icon({ iconUrl: BLUE_PIN, shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png', iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41] });
    const redPin = L.icon({ iconUrl: RED_PIN, shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png', iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41] });
    const orangePin = L.icon({ iconUrl: ORANGE_PIN, shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png', iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41] });
    const greenPin = L.icon({ iconUrl: GREEN_PIN, shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png', iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41] });

    // NGO Home Marker
    const homeMarker = L.marker([lat, lng], { icon: ngoIcon }).addTo(map).bindPopup("<b class='font-bold'>Your NGO Headquarters</b>");
    mapMarkers.push(homeMarker);
    
    // Add markers for all available donations
    donations.forEach(d => {
        let pinColor = greenPin;
        if (d.ml_waste_risk === "High Risk") pinColor = redPin;
        if (d.ml_waste_risk === "Medium Risk") pinColor = orangePin;
        
        let popupHtml = `
            <div class="p-1 space-y-1.5 text-xs">
                <b class="font-bold text-slate-900 block">${d.food_name}</b>
                <span class="block text-slate-500">${d.category} (${d.quantity})</span>
                <span class="block"><b>Score:</b> <span class="text-emerald-600 font-bold">${d.match_score}%</span></span>
                <span class="block"><b>Waste Risk:</b> <span class="font-semibold">${d.ml_waste_risk}</span></span>
        `;
        
        if (d.status === "posted") {
            popupHtml += `
                <button onclick="acceptDonation('${d.id}')" 
                  class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1 px-2 rounded mt-2 cursor-pointer transition">
                  Accept Donation
                </button>
            `;
        } else {
            popupHtml += `<span class="block text-slate-400 font-bold uppercase tracking-wider text-[9px] mt-1">${d.status}</span>`;
        }
        popupHtml += `</div>`;
        
        const m = L.marker([d.latitude, d.longitude], { icon: pinColor }).addTo(map).bindPopup(popupHtml);
        mapMarkers.push(m);
    });
    
    // Leaflet rendering size fix
    setTimeout(() => {
        map.invalidateSize();
    }, 200);
}

// Bind globally for Leaflet maps clicks
window.acceptDonation = async function(id) {
    hideDashboardAlert();
    try {
        await apiFetch(`/api/donations/${id}/accept`, { method: 'PUT' });
        showDashboardAlert('success', 'Food donation claimed successfully! Dispatch alerts sent to local volunteers.');
        loadNGODonations();
    } catch (e) {
        showDashboardAlert('error', e.message);
    }
};

// Open redirection dialogue recommendations
window.openRedirectionModal = function(donationId, category) {
    activeRedirectionDonationId = donationId;
    const container = document.getElementById("redirect-options-container");
    container.innerHTML = "";
    
    // Tailored redirections depending on food type
    let options = [];
    if (category.includes("Meal")) {
        options = [
            { type: "animal_feeding", label: "Animal Feeding Hubs", desc: "Redistribute safely to shelter dogs or farming cooperative partners.", icon: "paw" },
            { type: "composting", label: "Composting Facility", desc: "Convert leftover organic waste into soil nourishing humus.", icon: "leaf" }
        ];
    } else {
        options = [
            { type: "composting", label: "Organic Composting Site", desc: "Return fruit, vegetable or bakery leftovers to local gardens.", icon: "leaf" },
            { type: "biogas", label: "Biogas Energy Plants", desc: "Extract safe bio-methane electricity from decomposing scraps.", icon: "zap" }
        ];
    }
    
    options.forEach(opt => {
        const row = document.createElement("button");
        row.className = "w-full text-left p-3.5 border border-slate-100 rounded-xl hover:bg-slate-50 transition flex items-center space-x-3.5 cursor-pointer";
        row.onclick = () => submitRedirection(opt.type);
        row.innerHTML = `
            <div class="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                <i data-lucide="${opt.icon === 'paw' ? 'dog' : opt.icon}" class="w-5 h-5"></i>
            </div>
            <div>
                <h4 class="font-bold text-sm text-slate-900">${opt.label}</h4>
                <p class="text-[11px] text-slate-500 mt-0.5 leading-normal">${opt.desc}</p>
            </div>
        `;
        container.appendChild(row);
    });
    
    document.getElementById("redirection-overlay").classList.remove("hidden");
    lucide.createIcons();
};

function closeRedirectionModal() {
    document.getElementById("redirection-overlay").classList.add("hidden");
    activeRedirectionDonationId = null;
}

async function submitRedirection(type) {
    if (!activeRedirectionDonationId) return;
    try {
        await apiFetch(`/api/donations/${activeRedirectionDonationId}/redirect`, {
            method: 'PUT',
            body: JSON.stringify({ redirection_type: type })
        });
        
        closeRedirectionModal();
        showDashboardAlert('success', `Donation redirected successfully to ${type.replace('_', ' ')}.`);
        if (currentUser.role === 'donor') loadDonorDonations();
        if (currentUser.role === 'ngo') loadNGODonations();
    } catch (e) {
        showDashboardAlert('error', e.message);
    }
}

// --- VOLUNTEER WORKFLOWS ---
async function loadVolunteerTasks() {
    const availableContainer = document.getElementById("volunteer-available-tasks");
    const activeContainer = document.getElementById("volunteer-active-tasks");
    
    try {
        const donations = await apiFetch("/api/donations");
        availableContainer.innerHTML = "";
        activeContainer.innerHTML = "";
        
        // Filter tasks
        const unclaimed = donations.filter(d => d.status === "ngo_accepted");
        const claimed = donations.filter(d => d.status in { 'volunteer_assigned': 1, 'picked_up': 1 } && d.volunteer_id === currentUser.id);
        
        // 1. Unclaimed pickups
        if (unclaimed.length === 0) {
            availableContainer.innerHTML = `<p class="text-slate-400 text-sm py-12 text-center col-span-3">No pending food pickups available right now.</p>`;
        } else {
            unclaimed.forEach(d => {
                const countInfo = getCountdown(d.expiry_time);
                
                const card = document.createElement("div");
                card.className = "bg-white border border-slate-100 rounded-3xl p-5 shadow-sm flex flex-col justify-between hover:border-slate-200 transition duration-200 text-xs";
                card.innerHTML = `
                    <div class="space-y-3">
                        <div class="flex justify-between items-center">
                            <span class="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">${d.category}</span>
                            <span class="text-[10px] text-slate-400 font-semibold">${d.distance} km away</span>
                        </div>
                        <h4 class="font-extrabold text-slate-900 text-sm leading-tight">${d.food_name}</h4>
                        <div class="space-y-1.5 text-slate-500 font-medium">
                            <p class="flex items-start"><i data-lucide="map-pin" class="w-4 h-4 mr-1.5 text-slate-400 flex-shrink-0"></i> <span><b>From:</b> ${d.pickup_address}</span></p>
                            <p class="flex items-center"><i data-lucide="layers" class="w-4 h-4 mr-1.5 text-slate-400 flex-shrink-0"></i> <span><b>Volume:</b> ${d.quantity} (~${d.estimated_meals} meals)</span></p>
                            <p class="flex items-center"><i data-lucide="hourglass" class="w-4 h-4 mr-1.5 text-slate-400 flex-shrink-0"></i> <span><b>Expires:</b> ${countInfo.text}</span></p>
                        </div>
                    </div>
                    <button onclick="claimVolunteerTask('${d.id}')" 
                      class="mt-4 w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded-xl transition duration-200 cursor-pointer text-center">
                      Accept Pickup Task
                    </button>
                `;
                availableContainer.appendChild(card);
            });
        }
        
        // 2. Claimed / Active Dispatches
        if (claimed.length === 0) {
            activeContainer.innerHTML = `<p class="text-slate-400 text-sm py-12 text-center col-span-2">No active dispatches. Select a task below to get started!</p>`;
        } else {
            claimed.forEach(d => {
                let verificationHtml = "";
                
                if (d.status === "volunteer_assigned") {
                    verificationHtml = `
                        <div class="mt-4 pt-3 border-t border-slate-100 flex gap-2">
                            <button onclick="openQRScanner('${d.id}', 'pickup', '${d.pickup_code}')"
                              class="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold py-2 rounded-xl text-center text-xs flex items-center justify-center space-x-1.5">
                                <i data-lucide="qr-code" class="w-4 h-4"></i>
                                <span>Verify Food Pickup</span>
                            </button>
                        </div>
                    `;
                } else if (d.status === "picked_up") {
                    verificationHtml = `
                        <div class="mt-4 pt-3 border-t border-slate-100 flex gap-2">
                            <button onclick="openQRScanner('${d.id}', 'delivery', '${d.delivery_code}')"
                              class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded-xl text-center text-xs flex items-center justify-center space-x-1.5">
                                <i data-lucide="qr-code" class="w-4 h-4"></i>
                                <span>Verify NGO Delivery</span>
                            </button>
                        </div>
                    `;
                }
                
                const card = document.createElement("div");
                card.className = "bg-white border border-slate-200 rounded-3xl p-5 shadow-sm flex flex-col justify-between border-l-4 border-l-amber-500 text-xs";
                card.innerHTML = `
                    <div class="space-y-3">
                        <div class="flex justify-between items-center">
                            <span class="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-100 uppercase tracking-widest text-[9px]">${d.status.replace('_', ' ')}</span>
                            <span class="font-mono text-slate-400">ID: ${d.id}</span>
                        </div>
                        <h4 class="font-extrabold text-slate-900 text-base leading-tight">${d.food_name}</h4>
                        <div class="space-y-1.5 text-slate-500">
                            <p class="flex items-start"><i data-lucide="store" class="w-4 h-4 mr-1.5 text-slate-400 flex-shrink-0"></i> <span><b>Donor Pick Location:</b> ${d.pickup_address}</span></p>
                            <p class="flex items-center"><i data-lucide="phone" class="w-4 h-4 mr-1.5 text-slate-400 flex-shrink-0"></i> <span><b>Donor Contact:</b> ${d.contact_phone}</span></p>
                            <p class="flex items-center font-bold text-amber-600"><i data-lucide="key-round" class="w-4 h-4 mr-1.5 flex-shrink-0"></i> <span><b>Verification Code:</b> ${d.status === 'volunteer_assigned' ? d.pickup_code : d.delivery_code}</span></p>
                        </div>
                    </div>
                    ${verificationHtml}
                `;
                activeContainer.appendChild(card);
            });
        }
        
        lucide.createIcons();
    } catch (e) {
        availableContainer.innerHTML = `<p class="text-red-500 text-sm py-12 text-center col-span-3">Failed to load rider tasks: ${e.message}</p>`;
    }
}

async function claimVolunteerTask(id) {
    hideDashboardAlert();
    try {
        await apiFetch(`/api/donations/${id}/assign-volunteer`, { method: 'PUT' });
        showDashboardAlert('success', 'Task claimed successfully! Dispatch rules logged.');
        loadVolunteerTasks();
    } catch (e) {
        showDashboardAlert('error', e.message);
    }
}

// QR verification scanner overlays
function openQRScanner(donationId, mode, targetCode) {
    activeQRDonationId = donationId;
    activeQRMode = mode;
    activeQRTargetCode = targetCode;
    
    document.getElementById("qr-scanner-title").innerText = mode === 'pickup' ? "Scan Pickup Code" : "Scan Delivery Code";
    document.getElementById("qr-scanner-desc").innerText = mode === 'pickup' 
        ? "Verify package pickup with the Donor. Click the helper code below to mock scan." 
        : "Verify final hand-off at NGO kitchen. Click the helper code below to mock scan.";
        
    document.getElementById("qr-simulated-code").innerText = targetCode;
    document.getElementById("qr-input-code").value = "";
    document.getElementById("qr-scanner-overlay").classList.remove("hidden");
}

function closeQRScanner() {
    document.getElementById("qr-scanner-overlay").classList.add("hidden");
    activeQRDonationId = null;
    activeQRMode = null;
    activeQRTargetCode = "";
}

function autoFillQR() {
    document.getElementById("qr-input-code").value = activeQRTargetCode;
}

async function submitQRVerification() {
    const code = document.getElementById("qr-input-code").value.trim().toUpperCase();
    if (!code) {
        alert("Please enter or scan the verification code first.");
        return;
    }
    
    if (code !== activeQRTargetCode) {
        alert("Verification code mismatch. Please scan or enter the correct code shown.");
        return;
    }
    
    const endpoint = activeQRMode === 'pickup' 
        ? `/api/donations/${activeQRDonationId}/pickup` 
        : `/api/donations/${activeQRDonationId}/deliver`;
        
    try {
        await apiFetch(endpoint, {
            method: 'PUT',
            body: JSON.stringify({ code })
        });
        
        closeQRScanner();
        showDashboardAlert('success', activeQRMode === 'pickup' 
            ? 'Pickup verified successfully! Food is now in transit.' 
            : 'Delivery completed! The FoodLoop is closed.');
            
        loadVolunteerTasks();
    } catch (e) {
        alert(`Verification failed: ${e.message}`);
    }
}

// --- ADMIN SYSTEM CONTROLS ---
async function loadAdminData() {
    const usersTable = document.getElementById("admin-users-table");
    const donationsTable = document.getElementById("admin-donations-table");
    
    try {
        const users = await apiFetch("/api/admin/users");
        usersTable.innerHTML = "";
        
        users.forEach(u => {
            let roleBadge = "";
            if (u.role === 'admin') roleBadge = `<span class="bg-red-100 text-red-800 text-[10px] font-bold px-2 py-0.5 rounded">Admin</span>`;
            else if (u.role === 'donor') roleBadge = `<span class="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded">Donor</span>`;
            else if (u.role === 'ngo') roleBadge = `<span class="bg-purple-100 text-purple-800 text-[10px] font-bold px-2 py-0.5 rounded">NGO</span>`;
            else roleBadge = `<span class="bg-teal-100 text-teal-800 text-[10px] font-bold px-2 py-0.5 rounded">Volunteer</span>`;
            
            let details = "N/A";
            if (u.role === 'ngo') details = `Cap: ${u.ngoDetails?.capacity || 100} meals`;
            if (u.role === 'volunteer') details = `Vehicle: ${u.volunteerDetails?.vehicleType || 'motorcycle'}`;
            
            const tr = document.createElement("tr");
            tr.className = "border-b border-slate-50 hover:bg-slate-50/50";
            tr.innerHTML = `
                <td class="p-3 font-bold text-slate-900">${u.name}</td>
                <td class="p-3">${u.email}</td>
                <td class="p-3">${roleBadge}</td>
                <td class="p-3 font-mono">${u.phone}</td>
                <td class="p-3 text-xs text-slate-500">${details}</td>
                <td class="p-3 text-right">
                    <button onclick="adminDeleteUser('${u.id}')" class="text-red-500 hover:text-red-700 font-bold text-xs cursor-pointer">
                        Remove User
                    </button>
                </td>
            `;
            usersTable.appendChild(tr);
        });
        
        const donations = await apiFetch("/api/donations");
        donationsTable.innerHTML = "";
        
        donations.forEach(d => {
            const tr = document.createElement("tr");
            tr.className = "border-b border-slate-50 hover:bg-slate-50/50";
            tr.innerHTML = `
                <td class="p-3 font-bold text-slate-900">${d.food_name}</td>
                <td class="p-3 text-xs text-slate-500">${d.category} (${d.quantity})</td>
                <td class="p-3"><span class="text-[10px] px-2 py-0.5 rounded-full border border-slate-200 bg-slate-50 uppercase font-semibold text-slate-600">${d.status}</span></td>
                <td class="p-3 font-mono text-xs">${d.donor_id}</td>
                <td class="p-3 text-xs">NGO: ${d.ngo_id || 'None'} / Vol: ${d.volunteer_id || 'None'}</td>
                <td class="p-3 text-right">
                    <button onclick="adminDeleteDonation('${d.id}')" class="text-red-500 hover:text-red-700 font-bold text-xs cursor-pointer">
                        Delete Post
                    </button>
                </td>
            `;
            donationsTable.appendChild(tr);
        });
        
    } catch (e) {
        usersTable.innerHTML = `<tr><td colspan="6" class="text-center p-6 text-red-500">Failed to load admin controls: ${e.message}</td></tr>`;
    }
}

async function adminDeleteUser(id) {
    if (!confirm("Are you sure you want to delete this user? All their active listings will be removed.")) return;
    try {
        await apiFetch(`/api/admin/users/${id}`, { method: 'DELETE' });
        showDashboardAlert('success', 'User removed successfully.');
        loadAdminData();
    } catch (e) {
        showDashboardAlert('error', e.message);
    }
}

async function adminDeleteDonation(id) {
    if (!confirm("Are you sure you want to delete this donation post?")) return;
    try {
        await apiFetch(`/api/donations/${id}`, { method: 'DELETE' });
        showDashboardAlert('success', 'Donation post deleted successfully.');
        loadAdminData();
    } catch (e) {
        showDashboardAlert('error', e.message);
    }
}

// --- IMPACT ANALYTICS GRAPH DRAWING ---
async function loadImpactAnalytics() {
    try {
        const stats = await apiFetch("/api/analytics");
        
        // Update labels
        document.getElementById("impact-total").innerText = stats.totalDonations;
        document.getElementById("impact-meals").innerText = stats.mealsSaved;
        document.getElementById("impact-deliveries").innerText = stats.completedDeliveries;
        document.getElementById("impact-waste").innerText = `${stats.foodWasteReducedKg} kg`;
        document.getElementById("impact-co2").innerText = `${stats.co2ImpactKg} kg`;
        
        // Planting trees comparison text
        const estimatedTrees = Math.round(stats.co2ImpactKg / 20.0); // 1 tree absorbs ~20kg CO2 per year
        document.getElementById("carbon-equivalence").innerText = `
            Your CO₂ mitigation of ${stats.co2ImpactKg} kg corresponds to planting approximately ${estimatedTrees} trees. Keep redistributing to decrease greenhouse emission impacts!
        `;
        
        // Ecosystem status sidebar details
        const list = document.getElementById("ecosystem-user-list");
        list.innerHTML = `
            <div class="flex justify-between items-center"><span>Donors registered</span><span class="font-bold text-slate-900">${stats.userStats.donors}</span></div>
            <div class="flex justify-between items-center"><span>NGO networks</span><span class="font-bold text-slate-900">${stats.userStats.ngos}</span></div>
            <div class="flex justify-between items-center"><span>Volunteer riders</span><span class="font-bold text-slate-900">${stats.userStats.volunteers}</span></div>
        `;
        
        // Chart.js initialization
        const months = stats.monthlyTrends.map(t => t.month);
        const deliveries = stats.monthlyTrends.map(t => t.deliveries);
        const meals = stats.monthlyTrends.map(t => t.meals);
        
        const ctx = document.getElementById('impactChart').getContext('2d');
        
        if (impactChartInstance) {
            impactChartInstance.destroy();
        }
        
        impactChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: months,
                datasets: [
                    {
                        label: 'Meals Redistributed',
                        data: meals,
                        backgroundColor: 'rgba(16, 185, 129, 0.85)', // Tailwind emerald-500
                        borderRadius: 8,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Successful Deliveries',
                        data: deliveries,
                        backgroundColor: 'rgba(99, 102, 241, 0.85)', // Tailwind indigo-500
                        borderRadius: 8,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: { display: true, text: 'Meals' },
                        grid: { color: 'rgba(241, 245, 249, 1)' }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        title: { display: true, text: 'Deliveries' },
                        grid: { drawOnChartArea: false } // only show grid lines for left axis
                    }
                },
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            font: { family: 'Plus Jakarta Sans', weight: 'bold' }
                        }
                    }
                }
            }
        });
        
    } catch (e) {
        console.error("Failed to load impact details.", e);
    }
}

// --- NOTIFICATION UTILITIES ---
async function loadNotifications() {
    const list = document.getElementById("notifications-feed-list");
    try {
        notifications = await apiFetch("/api/notifications");
        list.innerHTML = "";
        
        if (notifications.length === 0) {
            list.innerHTML = `<p class="text-slate-400 text-sm text-center py-12">No notifications yet.</p>`;
            return;
        }
        
        notifications.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        
        notifications.forEach(n => {
            const timeStr = new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const item = document.createElement("div");
            
            // Highlight unread notifications
            const borderStyle = n.read ? "border-slate-100" : "border-emerald-300 bg-emerald-50/20";
            const readBtn = n.read ? "" : `
                <button onclick="readNotification('${n.id}')" class="text-xs text-emerald-600 hover:text-emerald-700 font-bold">
                    Mark Read
                </button>
            `;
            
            item.className = `p-4 border ${borderStyle} rounded-2xl flex items-start justify-between gap-4 transition duration-200`;
            item.innerHTML = `
                <div class="flex items-start space-x-3 text-xs">
                    <div class="p-2 bg-emerald-50 text-emerald-600 rounded-xl mt-0.5">
                        <i data-lucide="bell" class="w-4 h-4"></i>
                    </div>
                    <div>
                        <h4 class="font-extrabold text-slate-900 text-sm">${n.title}</h4>
                        <p class="text-slate-600 mt-1">${n.message}</p>
                        <span class="text-[10px] text-slate-400 font-semibold block mt-1.5">${timeStr}</span>
                    </div>
                </div>
                ${readBtn}
            `;
            list.appendChild(item);
        });
        lucide.createIcons();
    } catch (e) {
        list.innerHTML = `<p class="text-red-500 text-sm text-center py-12">Failed to load feed: ${e.message}</p>`;
    }
}

async function readNotification(id) {
    try {
        await apiFetch(`/api/notifications/${id}/read`, { method: 'PUT' });
        loadNotifications();
        refreshNotifications();
    } catch (e) {
        console.error(e);
    }
}

async function readAllNotifications() {
    const unread = notifications.filter(n => !n.read);
    if (unread.length === 0) return;
    
    try {
        for (const n of unread) {
            await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PUT' });
        }
        loadNotifications();
        refreshNotifications();
    } catch (e) {
        console.error(e);
    }
}

// Log Out Trigger
function handleLogout() {
    localStorage.removeItem("foodloop_token");
    localStorage.removeItem("foodloop_user");
    window.location.href = "/login.html";
}
