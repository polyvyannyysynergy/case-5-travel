let currentUser = null;
let currentView = 'all'; // 'all' или 'my'

// Инициализация
window.addEventListener('DOMContentLoaded', () => {
    checkAuth();
});

// Проверка авторизации
async function checkAuth() {
    try {
        const response = await fetch('/api/me');
        if (response.ok) {
            const user = await response.json();
            currentUser = user;
            showMainContent();
            showAllTravels();
        } else {
            showAuthSection();
        }
    } catch (error) {
        showAuthSection();
    }
}

// Показать секцию авторизации
function showAuthSection() {
    document.getElementById('authSection').style.display = 'block';
    document.getElementById('mainContent').style.display = 'none';
    document.getElementById('navLinks').style.display = 'flex';
    document.getElementById('userInfo').style.display = 'none';
}

// Показать основной контент
function showMainContent() {
    document.getElementById('authSection').style.display = 'none';
    document.getElementById('mainContent').style.display = 'block';
    document.getElementById('navLinks').style.display = 'none';
    document.getElementById('userInfo').style.display = 'flex';
    
    if (currentUser) {
        document.getElementById('usernameDisplay').textContent = currentUser.username;
        document.getElementById('myTravelsLink').style.display = 'inline';
        document.getElementById('allTravelsLink').style.display = 'inline';
    }
}

// Авторизация
function showLogin(event) {
    if (event) event.preventDefault();
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('registerForm').style.display = 'none';
    document.querySelectorAll('.auth-tabs .tab-btn').forEach((btn, idx) => {
        btn.classList.toggle('active', idx === 0);
    });
    document.getElementById('authError').textContent = '';
    document.getElementById('regError').textContent = '';
}

function showRegister(event) {
    if (event) event.preventDefault();
    document.getElementById('registerForm').style.display = 'block';
    document.getElementById('loginForm').style.display = 'none';
    document.querySelectorAll('.auth-tabs .tab-btn').forEach((btn, idx) => {
        btn.classList.toggle('active', idx === 1);
    });
    document.getElementById('authError').textContent = '';
    document.getElementById('regError').textContent = '';
}

async function handleLogin(event) {
    event.preventDefault();
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            currentUser = data;
            showMainContent();
            showAllTravels();
        } else {
            document.getElementById('authError').textContent = data.error;
        }
    } catch (error) {
        document.getElementById('authError').textContent = 'Ошибка соединения с сервером';
    }
}

async function handleRegister(event) {
    event.preventDefault();
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;

    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });

        const data = await response.json();

        if (response.ok) {
            currentUser = data;
            showMainContent();
            showAllTravels();
        } else {
            document.getElementById('regError').textContent = data.error;
        }
    } catch (error) {
        document.getElementById('regError').textContent = 'Ошибка соединения с сервером';
    }
}

async function logout() {
    try {
        await fetch('/api/logout', { method: 'POST' });
        currentUser = null;
        showAuthSection();
        document.getElementById('travelsContainer').innerHTML = '';
    } catch (error) {
        console.error('Ошибка выхода:', error);
    }
}

// Загрузка путешествий
async function showAllTravels() {
    currentView = 'all';
    document.getElementById('pageTitle').textContent = 'Все путешествия';
    await loadTravels();
}

async function showMyTravels() {
    currentView = 'my';
    document.getElementById('pageTitle').textContent = 'Мои путешествия';
    await loadTravels(true);
}

async function loadTravels(myOnly = false) {
    try {
        const url = myOnly ? '/api/my-travels' : '/api/travels';
        const response = await fetch(url);
        const travels = await response.json();
        displayTravels(travels);
    } catch (error) {
        console.error('Ошибка загрузки путешествий:', error);
        document.getElementById('travelsContainer').innerHTML = '<p>Ошибка загрузки путешествий</p>';
    }
}

function displayTravels(travels) {
    const container = document.getElementById('travelsContainer');
    
    if (travels.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #6b7280; padding: 2rem;">Путешествия не найдены</p>';
        return;
    }
    
    container.innerHTML = '';
    
    travels.forEach((travel, index) => {
        const travelCard = createTravelCard(travel);
        travelCard.style.animationDelay = `${index * 0.1}s`;
        container.appendChild(travelCard);
    });
}

function createTravelCard(travel) {
    const card = document.createElement('div');
    card.className = 'post-card';
    
    const isOwner = currentUser && currentUser.userId === travel.user_id;
    
    card.innerHTML = `
        ${travel.image_url ? `
            <div class="travel-image">
                <img src="${travel.image_url}" alt="${escapeHtml(travel.title)}" onclick="viewTravel(${travel.id})">
            </div>
        ` : ''}
        <div class="travel-header">
            <h3 class="post-title">${escapeHtml(travel.title)}</h3>
            ${isOwner ? `<button class="btn-delete-small" onclick="deleteTravel(${travel.id})" title="Удалить">×</button>` : ''}
        </div>
        <div class="travel-info">
            <p><strong>Автор:</strong> ${escapeHtml(travel.username)}</p>
            <p><strong>📍 Место:</strong> ${escapeHtml(travel.location_name)}</p>
            ${travel.cost ? `<p><strong>💰 Стоимость:</strong> ${travel.cost} ₽</p>` : ''}
            ${travel.latitude && travel.longitude ? `
                <p><strong>🗺️ Координаты:</strong> ${travel.latitude.toFixed(6)}, ${travel.longitude.toFixed(6)}</p>
                <a href="https://www.google.com/maps?q=${travel.latitude},${travel.longitude}" target="_blank" class="map-link">
                    Открыть на карте
                </a>
            ` : ''}
        </div>
        ${travel.description ? `<div class="post-content">${escapeHtml(travel.description)}</div>` : ''}
        <div class="travel-footer">
            <span class="travel-date">${formatDate(travel.created_at)}</span>
            <button class="btn-comment" onclick="viewTravel(${travel.id})">Подробнее</button>
        </div>
    `;
    
    return card;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('ru-RU', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
}

// Создание путешествия
function showCreateTravelModal() {
    document.getElementById('travelForm').reset();
    document.getElementById('imagePreview').style.display = 'none';
    document.getElementById('createTravelModal').style.display = 'block';
}

function closeCreateTravelModal() {
    document.getElementById('createTravelModal').style.display = 'none';
    document.getElementById('travelForm').reset();
    document.getElementById('imagePreview').style.display = 'none';
}

function previewImage(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('previewImg').src = e.target.result;
            document.getElementById('imagePreview').style.display = 'block';
        };
        reader.readAsDataURL(input.files[0]);
    }
}

function getCurrentLocation() {
    if (!navigator.geolocation) {
        alert('Геолокация не поддерживается вашим браузером');
        return;
    }

    document.getElementById('travelLatitude').placeholder = 'Получение...';
    document.getElementById('travelLongitude').placeholder = 'Получение...';

    navigator.geolocation.getCurrentPosition(
        (position) => {
            document.getElementById('travelLatitude').value = position.coords.latitude.toFixed(6);
            document.getElementById('travelLongitude').value = position.coords.longitude.toFixed(6);
            alert('Геопозиция получена успешно!');
        },
        (error) => {
            alert('Ошибка получения геопозиции: ' + error.message);
            document.getElementById('travelLatitude').placeholder = 'Широта';
            document.getElementById('travelLongitude').placeholder = 'Долгота';
        }
    );
}

async function handleTravelSubmit(event) {
    event.preventDefault();
    
    const formData = new FormData();
    formData.append('title', document.getElementById('travelTitle').value);
    formData.append('description', document.getElementById('travelDescription').value);
    formData.append('location_name', document.getElementById('travelLocation').value);
    formData.append('latitude', document.getElementById('travelLatitude').value || null);
    formData.append('longitude', document.getElementById('travelLongitude').value || null);
    formData.append('cost', document.getElementById('travelCost').value || null);
    
    const imageInput = document.getElementById('travelImage');
    if (imageInput.files[0]) {
        formData.append('image', imageInput.files[0]);
    }
    
    try {
        const response = await fetch('/api/travels', {
            method: 'POST',
            body: formData
        });
        
        if (response.ok) {
            closeCreateTravelModal();
            await loadTravels(currentView === 'my');
        } else {
            const errorData = await response.json();
            alert(errorData.error || 'Ошибка создания путешествия');
        }
    } catch (error) {
        console.error('Ошибка создания путешествия:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Просмотр путешествия
async function viewTravel(travelId) {
    try {
        const response = await fetch(`/api/travels/${travelId}`);
        const travel = await response.json();
        
        const content = document.getElementById('viewTravelContent');
        content.innerHTML = `
            ${travel.image_url ? `
                <div class="travel-image-full">
                    <img src="${travel.image_url}" alt="${escapeHtml(travel.title)}">
                </div>
            ` : ''}
            <h2>${escapeHtml(travel.title)}</h2>
            <div class="travel-detail">
                <p><strong>Автор:</strong> ${escapeHtml(travel.username)}</p>
                <p><strong>📍 Местоположение:</strong> ${escapeHtml(travel.location_name)}</p>
                ${travel.latitude && travel.longitude ? `
                    <p><strong>🗺️ Координаты:</strong> ${travel.latitude}, ${travel.longitude}</p>
                    <a href="https://www.google.com/maps?q=${travel.latitude},${travel.longitude}" target="_blank" class="btn-primary" style="display: inline-block; margin: 0.5rem 0;">
                        Открыть на Google Maps
                    </a>
                ` : ''}
                ${travel.cost ? `<p><strong>💰 Стоимость путешествия:</strong> ${travel.cost} ₽</p>` : ''}
                ${travel.description ? `<div style="margin-top: 1rem;"><strong>Описание:</strong><p style="margin-top: 0.5rem;">${escapeHtml(travel.description)}</p></div>` : ''}
                <p style="margin-top: 1rem; color: #6b7280;"><strong>Дата:</strong> ${formatDate(travel.created_at)}</p>
            </div>
        `;
        
        document.getElementById('viewTravelModal').style.display = 'block';
    } catch (error) {
        console.error('Ошибка загрузки путешествия:', error);
        alert('Ошибка загрузки путешествия');
    }
}

function closeViewTravelModal() {
    document.getElementById('viewTravelModal').style.display = 'none';
}

// Удаление путешествия
async function deleteTravel(travelId) {
    if (!confirm('Вы уверены, что хотите удалить это путешествие?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/travels/${travelId}`, { method: 'DELETE' });
        
        if (response.ok) {
            await loadTravels(currentView === 'my');
        } else {
            const errorData = await response.json();
            alert(errorData.error || 'Ошибка удаления путешествия');
        }
    } catch (error) {
        console.error('Ошибка удаления путешествия:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Закрытие модальных окон при клике вне их
window.onclick = function(event) {
    const modals = ['createTravelModal', 'viewTravelModal'];
    modals.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
}

