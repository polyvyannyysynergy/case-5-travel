let currentUser = null;
let editingBookId = null;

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
            loadBooks();
            loadFilters();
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
    document.getElementById('adminPanel').style.display = 'none';
    document.getElementById('navLinks').style.display = 'flex';
    document.getElementById('userInfo').style.display = 'none';
}

// Показать основной контент
function showMainContent() {
    document.getElementById('authSection').style.display = 'none';
    document.getElementById('mainContent').style.display = 'grid';
    document.getElementById('adminPanel').style.display = 'none';
    document.getElementById('navLinks').style.display = 'none';
    document.getElementById('userInfo').style.display = 'flex';
    
    if (currentUser) {
        document.getElementById('usernameDisplay').textContent = currentUser.username;
        
        if (currentUser.role === 'admin') {
            document.getElementById('adminLink').style.display = 'inline';
        } else {
            document.getElementById('adminLink').style.display = 'none';
        }
        
        document.getElementById('myRentalsLink').style.display = 'inline';
        document.getElementById('catalogLink').style.display = 'inline';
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
            loadBooks();
            loadFilters();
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
            loadBooks();
            loadFilters();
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
        document.getElementById('booksContainer').innerHTML = '';
    } catch (error) {
        console.error('Ошибка выхода:', error);
    }
}

// Загрузка книг
async function loadBooks() {
    const category = document.getElementById('filterCategory')?.value || '';
    const author = document.getElementById('filterAuthor')?.value || '';
    const year = document.getElementById('filterYear')?.value || '';
    const sortBy = document.getElementById('sortBy')?.value || 'title';

    let url = '/api/books?';
    const params = [];
    if (category) params.push(`category=${encodeURIComponent(category)}`);
    if (author) params.push(`author=${encodeURIComponent(author)}`);
    if (year) params.push(`year=${year}`);
    params.push(`sortBy=${sortBy}`);
    url += params.join('&');

    try {
        const response = await fetch(url);
        const books = await response.json();
        displayBooks(books);
    } catch (error) {
        console.error('Ошибка загрузки книг:', error);
        document.getElementById('booksContainer').innerHTML = '<p>Ошибка загрузки книг</p>';
    }
}

async function loadFilters() {
    try {
        const [categoriesResponse, authorsResponse] = await Promise.all([
            fetch('/api/categories'),
            fetch('/api/authors')
        ]);
        
        const categories = await categoriesResponse.json();
        const authors = await authorsResponse.json();

        const categorySelect = document.getElementById('filterCategory');
        const authorSelect = document.getElementById('filterAuthor');
        
        categories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.name;
            option.textContent = cat.name;
            categorySelect.appendChild(option);
        });

        authors.forEach(auth => {
            const option = document.createElement('option');
            option.value = auth.name;
            option.textContent = auth.name;
            authorSelect.appendChild(option);
        });
    } catch (error) {
        console.error('Ошибка загрузки фильтров:', error);
    }
}

function displayBooks(books) {
    const container = document.getElementById('booksContainer');
    
    if (books.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #6b7280; padding: 2rem;">Книги не найдены</p>';
        return;
    }
    
    container.innerHTML = '';
    
    books.forEach((book, index) => {
        const bookCard = createBookCard(book);
        bookCard.style.animationDelay = `${index * 0.1}s`;
        container.appendChild(bookCard);
    });
}

function createBookCard(book) {
    const card = document.createElement('div');
    card.className = 'post-card';
    
    card.innerHTML = `
        <div class="book-header">
            <h3 class="post-title">${escapeHtml(book.title)}</h3>
            <span class="book-status ${book.is_available ? 'available' : 'unavailable'}">
                ${book.is_available ? 'Доступна' : 'Недоступна'}
            </span>
        </div>
        <div class="book-info">
            <p><strong>Автор:</strong> ${escapeHtml(book.author_name)}</p>
            <p><strong>Категория:</strong> ${escapeHtml(book.category_name)}</p>
            <p><strong>Год:</strong> ${book.year}</p>
        </div>
        ${book.description ? `<div class="post-content">${escapeHtml(book.description)}</div>` : ''}
        <div class="book-prices">
            ${book.price > 0 ? `<div>Покупка: <strong>${book.price} ₽</strong></div>` : ''}
            ${book.rental_price_2w > 0 ? `<div>Аренда 2 недели: <strong>${book.rental_price_2w} ₽</strong></div>` : ''}
            ${book.rental_price_1m > 0 ? `<div>Аренда 1 месяц: <strong>${book.rental_price_1m} ₽</strong></div>` : ''}
            ${book.rental_price_3m > 0 ? `<div>Аренда 3 месяца: <strong>${book.rental_price_3m} ₽</strong></div>` : ''}
        </div>
        <div class="post-actions">
            <button class="btn-comment" onclick="viewBook(${book.id})">Просмотр</button>
            ${book.is_available ? `<button class="btn-edit" onclick="showRentModal(${book.id})">Оформить заказ</button>` : ''}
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

function applyFilters() {
    loadBooks();
}

function clearFilters() {
    document.getElementById('filterCategory').value = '';
    document.getElementById('filterAuthor').value = '';
    document.getElementById('filterYear').value = '';
    document.getElementById('sortBy').value = 'title';
    loadBooks();
}

// Просмотр книги
async function viewBook(bookId) {
    try {
        const response = await fetch(`/api/books/${bookId}`);
        const book = await response.json();
        
        document.getElementById('bookModalTitle').textContent = book.title;
        document.getElementById('bookModalContent').innerHTML = `
            <div class="book-detail">
                <p><strong>Автор:</strong> ${escapeHtml(book.author_name)}</p>
                <p><strong>Категория:</strong> ${escapeHtml(book.category_name)}</p>
                <p><strong>Год написания:</strong> ${book.year}</p>
                ${book.description ? `<p><strong>Описание:</strong></p><p>${escapeHtml(book.description)}</p>` : ''}
                <div class="book-prices">
                    <h4>Цены:</h4>
                    ${book.price > 0 ? `<p>Покупка: <strong>${book.price} ₽</strong></p>` : ''}
                    ${book.rental_price_2w > 0 ? `<p>Аренда 2 недели: <strong>${book.rental_price_2w} ₽</strong></p>` : ''}
                    ${book.rental_price_1m > 0 ? `<p>Аренда 1 месяц: <strong>${book.rental_price_1m} ₽</strong></p>` : ''}
                    ${book.rental_price_3m > 0 ? `<p>Аренда 3 месяца: <strong>${book.rental_price_3m} ₽</strong></p>` : ''}
                </div>
                ${book.is_available ? `<button class="btn-primary" onclick="closeBookModal(); showRentModal(${book.id});" style="margin-top: 1rem;">Оформить заказ</button>` : ''}
            </div>
        `;
        document.getElementById('bookModal').style.display = 'block';
    } catch (error) {
        console.error('Ошибка загрузки книги:', error);
        alert('Ошибка загрузки книги');
    }
}

function closeBookModal() {
    document.getElementById('bookModal').style.display = 'none';
}

// Аренда/покупка
async function showRentModal(bookId) {
    try {
        const response = await fetch(`/api/books/${bookId}`);
        const book = await response.json();
        
        document.getElementById('rentModalContent').innerHTML = `
            <div class="book-rent-options">
                <h3>${escapeHtml(book.title)}</h3>
                ${book.price > 0 ? `
                    <div class="rent-option" onclick="rentBook(${book.id}, 'buy')">
                        <h4>Купить</h4>
                        <p class="price">${book.price} ₽</p>
                    </div>
                ` : ''}
                ${book.rental_price_2w > 0 ? `
                    <div class="rent-option" onclick="rentBook(${book.id}, 'rent', '2w')">
                        <h4>Аренда на 2 недели</h4>
                        <p class="price">${book.rental_price_2w} ₽</p>
                    </div>
                ` : ''}
                ${book.rental_price_1m > 0 ? `
                    <div class="rent-option" onclick="rentBook(${book.id}, 'rent', '1m')">
                        <h4>Аренда на 1 месяц</h4>
                        <p class="price">${book.rental_price_1m} ₽</p>
                    </div>
                ` : ''}
                ${book.rental_price_3m > 0 ? `
                    <div class="rent-option" onclick="rentBook(${book.id}, 'rent', '3m')">
                        <h4>Аренда на 3 месяца</h4>
                        <p class="price">${book.rental_price_3m} ₽</p>
                    </div>
                ` : ''}
            </div>
        `;
        document.getElementById('rentModal').style.display = 'block';
    } catch (error) {
        console.error('Ошибка загрузки книги:', error);
        alert('Ошибка загрузки книги');
    }
}

function closeRentModal() {
    document.getElementById('rentModal').style.display = 'none';
}

async function rentBook(bookId, type, rentalPeriod) {
    if (!confirm('Подтвердите оформление заказа')) {
        return;
    }

    try {
        const response = await fetch(`/api/books/${bookId}/rent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type, rental_period: rentalPeriod })
        });

        if (response.ok) {
            alert('Заказ успешно оформлен!');
            closeRentModal();
            loadBooks();
        } else {
            const data = await response.json();
            alert(data.error || 'Ошибка оформления заказа');
        }
    } catch (error) {
        console.error('Ошибка оформления заказа:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Мои книги
async function loadMyRentals() {
    try {
        const response = await fetch('/api/my-rentals');
        const rentals = await response.json();
        
        document.getElementById('booksContainer').innerHTML = `
            <div style="width: 100%;">
                <h2 style="margin-bottom: 2rem;">Мои книги</h2>
                ${rentals.length === 0 ? '<p style="text-align: center; color: #6b7280; padding: 2rem;">У вас нет оформленных заказов</p>' : ''}
                ${rentals.map(rental => `
                    <div class="post-card">
                        <h3>${escapeHtml(rental.title)}</h3>
                        <p><strong>Автор:</strong> ${escapeHtml(rental.author_name)}</p>
                        <p><strong>Тип:</strong> ${rental.type === 'buy' ? 'Покупка' : `Аренда (${rental.rental_period})`}</p>
                        <p><strong>Цена:</strong> ${rental.price} ₽</p>
                        <p><strong>Дата оформления:</strong> ${formatDate(rental.start_date)}</p>
                        ${rental.end_date ? `<p><strong>Дата окончания:</strong> ${formatDate(rental.end_date)}</p>` : ''}
                        <p><strong>Статус:</strong> ${rental.status === 'active' ? 'Активна' : 'Завершена'}</p>
                    </div>
                `).join('')}
            </div>
        `;
        
        document.getElementById('mainContent').style.display = 'grid';
        document.getElementById('adminPanel').style.display = 'none';
    } catch (error) {
        console.error('Ошибка загрузки аренд:', error);
    }
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('ru-RU');
}

// Админ-панель
function showAdminPanel() {
    document.getElementById('mainContent').style.display = 'none';
    document.getElementById('adminPanel').style.display = 'block';
    showAdminTab('books', null);
}

function showAdminTab(tab, event) {
    document.querySelectorAll('.admin-tab-content').forEach(t => t.style.display = 'none');
    document.querySelectorAll('.admin-tabs .tab-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(`admin${tab.charAt(0).toUpperCase() + tab.slice(1)}Tab`).style.display = 'block';
    
    if (event && event.target) {
        event.target.classList.add('active');
    } else {
        const buttons = document.querySelectorAll('.admin-tabs .tab-btn');
        const tabs = ['books', 'authors', 'categories', 'rentals', 'reminders'];
        const index = tabs.indexOf(tab);
        if (index >= 0 && buttons[index]) {
            buttons[index].classList.add('active');
        }
    }
    
    switch(tab) {
        case 'books':
            loadAdminBooks();
            break;
        case 'authors':
            loadAdminAuthors();
            break;
        case 'categories':
            loadAdminCategories();
            break;
        case 'rentals':
            loadAdminRentals();
            break;
        case 'reminders':
            loadAdminReminders();
            break;
    }
}

async function loadAdminBooks() {
    try {
        const [booksResponse, authorsResponse, categoriesResponse] = await Promise.all([
            fetch('/api/books'),
            fetch('/api/admin/authors'),
            fetch('/api/admin/categories')
        ]);
        
        const books = await booksResponse.json();
        window.adminAuthors = await authorsResponse.json();
        window.adminCategories = await categoriesResponse.json();

        const container = document.getElementById('adminBooksContainer');
        container.innerHTML = books.map(book => `
            <div class="post-card">
                <h3>${escapeHtml(book.title)}</h3>
                <p>Автор: ${escapeHtml(book.author_name)} | Категория: ${escapeHtml(book.category_name)} | Год: ${book.year}</p>
                <p>Статус: ${book.is_available ? 'Доступна' : 'Недоступна'}</p>
                <div class="post-actions">
                    <button class="btn-edit" onclick="editBook(${book.id})">Редактировать</button>
                    <button class="btn-delete" onclick="deleteBook(${book.id})">Удалить</button>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Ошибка загрузки книг:', error);
    }
}

async function loadAdminAuthors() {
    try {
        const response = await fetch('/api/admin/authors');
        const authors = await response.json();
        const container = document.getElementById('adminAuthorsContainer');
        container.innerHTML = authors.map(author => `
            <div class="post-card">
                <h3>${escapeHtml(author.name)}</h3>
            </div>
        `).join('');
    } catch (error) {
        console.error('Ошибка загрузки авторов:', error);
    }
}

async function loadAdminCategories() {
    try {
        const response = await fetch('/api/admin/categories');
        const categories = await response.json();
        const container = document.getElementById('adminCategoriesContainer');
        container.innerHTML = categories.map(category => `
            <div class="post-card">
                <h3>${escapeHtml(category.name)}</h3>
            </div>
        `).join('');
    } catch (error) {
        console.error('Ошибка загрузки категорий:', error);
    }
}

async function loadAdminRentals() {
    try {
        const response = await fetch('/api/admin/rentals');
        const rentals = await response.json();
        const container = document.getElementById('adminRentalsContainer');
        container.innerHTML = rentals.map(rental => `
            <div class="post-card">
                <h3>${escapeHtml(rental.title)}</h3>
                <p>Пользователь: ${escapeHtml(rental.username)}</p>
                <p>Тип: ${rental.type === 'buy' ? 'Покупка' : `Аренда (${rental.rental_period})`}</p>
                <p>Цена: ${rental.price} ₽</p>
                <p>Начало: ${formatDate(rental.start_date)}</p>
                ${rental.end_date ? `<p>Окончание: ${formatDate(rental.end_date)}</p>` : ''}
                <p>Статус: ${rental.status}</p>
                ${rental.status === 'active' && rental.type === 'rent' ? `
                    <button class="btn-edit" onclick="completeRental(${rental.id})">Завершить аренду</button>
                ` : ''}
            </div>
        `).join('');
    } catch (error) {
        console.error('Ошибка загрузки аренд:', error);
    }
}

async function loadAdminReminders() {
    try {
        const response = await fetch('/api/admin/reminders');
        const reminders = await response.json();
        const container = document.getElementById('adminRemindersContainer');
        
        if (reminders.length === 0) {
            container.innerHTML = '<p>Нет напоминаний</p>';
            return;
        }
        
        container.innerHTML = reminders.map(reminder => `
            <div class="post-card">
                <h3>${escapeHtml(reminder.title)}</h3>
                <p>Пользователь: ${escapeHtml(reminder.username)} (${reminder.email})</p>
                <p>Окончание аренды: ${formatDate(reminder.end_date)}</p>
                <button class="btn-primary" onclick="sendReminder(${reminder.id})">Отправить напоминание</button>
            </div>
        `).join('');
    } catch (error) {
        console.error('Ошибка загрузки напоминаний:', error);
    }
}

// Управление книгами (админ)
function showCreateBookModal() {
    editingBookId = null;
    document.getElementById('bookFormTitle').textContent = 'Добавить книгу';
    document.getElementById('bookForm').reset();
    
    loadAuthorCategorySelects();
    document.getElementById('bookFormModal').style.display = 'block';
}

function loadAuthorCategorySelects() {
    const authorSelect = document.getElementById('bookAuthor');
    const categorySelect = document.getElementById('bookCategory');
    
    authorSelect.innerHTML = '<option value="">Выберите автора</option>';
    categorySelect.innerHTML = '<option value="">Выберите категорию</option>';
    
    if (window.adminAuthors) {
        window.adminAuthors.forEach(author => {
            const option = document.createElement('option');
            option.value = author.id;
            option.textContent = author.name;
            authorSelect.appendChild(option);
        });
    }
    
    if (window.adminCategories) {
        window.adminCategories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            categorySelect.appendChild(option);
        });
    }
}

function closeBookFormModal() {
    document.getElementById('bookFormModal').style.display = 'none';
    editingBookId = null;
}

async function editBook(bookId) {
    try {
        const response = await fetch(`/api/books/${bookId}`);
        const book = await response.json();
        
        editingBookId = bookId;
        document.getElementById('bookFormTitle').textContent = 'Редактировать книгу';
        
        if (!window.adminAuthors || !window.adminCategories) {
            const [authorsResponse, categoriesResponse] = await Promise.all([
                fetch('/api/admin/authors'),
                fetch('/api/admin/categories')
            ]);
            window.adminAuthors = await authorsResponse.json();
            window.adminCategories = await categoriesResponse.json();
        }
        
        loadAuthorCategorySelects();
        
        setTimeout(() => {
            document.getElementById('bookTitle').value = book.title;
            document.getElementById('bookAuthor').value = book.author_id;
            document.getElementById('bookCategory').value = book.category_id;
            document.getElementById('bookYear').value = book.year;
            document.getElementById('bookDescription').value = book.description || '';
            document.getElementById('bookPrice').value = book.price || '';
            document.getElementById('bookRental2w').value = book.rental_price_2w || '';
            document.getElementById('bookRental1m').value = book.rental_price_1m || '';
            document.getElementById('bookRental3m').value = book.rental_price_3m || '';
            document.getElementById('bookStatus').value = book.status;
        }, 100);
        
        document.getElementById('bookFormModal').style.display = 'block';
    } catch (error) {
        console.error('Ошибка загрузки книги:', error);
        alert('Ошибка загрузки книги');
    }
}

async function handleBookSubmit(event) {
    event.preventDefault();
    
    const data = {
        title: document.getElementById('bookTitle').value,
        author_id: parseInt(document.getElementById('bookAuthor').value),
        category_id: parseInt(document.getElementById('bookCategory').value),
        year: parseInt(document.getElementById('bookYear').value),
        description: document.getElementById('bookDescription').value,
        price: parseFloat(document.getElementById('bookPrice').value) || 0,
        rental_price_2w: parseFloat(document.getElementById('bookRental2w').value) || 0,
        rental_price_1m: parseFloat(document.getElementById('bookRental1m').value) || 0,
        rental_price_3m: parseFloat(document.getElementById('bookRental3m').value) || 0,
        status: document.getElementById('bookStatus').value,
        is_available: document.getElementById('bookStatus').value === 'available'
    };
    
    const url = editingBookId ? `/api/admin/books/${editingBookId}` : '/api/admin/books';
    const method = editingBookId ? 'PUT' : 'POST';
    
    try {
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            closeBookFormModal();
            loadAdminBooks();
        } else {
            const errorData = await response.json();
            alert(errorData.error || 'Ошибка сохранения книги');
        }
    } catch (error) {
        console.error('Ошибка сохранения книги:', error);
        alert('Ошибка соединения с сервером');
    }
}

async function deleteBook(bookId) {
    if (!confirm('Вы уверены, что хотите удалить эту книгу?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/admin/books/${bookId}`, { method: 'DELETE' });
        
        if (response.ok) {
            loadAdminBooks();
        } else {
            alert('Ошибка удаления книги');
        }
    } catch (error) {
        console.error('Ошибка удаления книги:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Управление авторами (админ)
function showCreateAuthorModal() {
    document.getElementById('authorName').value = '';
    document.getElementById('authorModal').style.display = 'block';
}

function closeAuthorModal() {
    document.getElementById('authorModal').style.display = 'none';
}

async function handleAuthorSubmit(event) {
    event.preventDefault();
    const name = document.getElementById('authorName').value;
    
    try {
        const response = await fetch('/api/admin/authors', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
        });
        
        if (response.ok) {
            closeAuthorModal();
            loadAdminAuthors();
        } else {
            const errorData = await response.json();
            alert(errorData.error || 'Ошибка создания автора');
        }
    } catch (error) {
        console.error('Ошибка создания автора:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Управление категориями (админ)
function showCreateCategoryModal() {
    document.getElementById('categoryName').value = '';
    document.getElementById('categoryModal').style.display = 'block';
}

function closeCategoryModal() {
    document.getElementById('categoryModal').style.display = 'none';
}

async function handleCategorySubmit(event) {
    event.preventDefault();
    const name = document.getElementById('categoryName').value;
    
    try {
        const response = await fetch('/api/admin/categories', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
        });
        
        if (response.ok) {
            closeCategoryModal();
            loadAdminCategories();
        } else {
            const errorData = await response.json();
            alert(errorData.error || 'Ошибка создания категории');
        }
    } catch (error) {
        console.error('Ошибка создания категории:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Напоминания и аренды (админ)
async function sendReminder(rentalId) {
    try {
        const response = await fetch(`/api/admin/reminders/${rentalId}/send`, { method: 'POST' });
        
        if (response.ok) {
            alert('Напоминание отправлено');
            loadAdminReminders();
        } else {
            alert('Ошибка отправки напоминания');
        }
    } catch (error) {
        console.error('Ошибка отправки напоминания:', error);
        alert('Ошибка соединения с сервером');
    }
}

async function completeRental(rentalId) {
    if (!confirm('Завершить аренду?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/admin/rentals/${rentalId}/complete`, { method: 'POST' });
        
        if (response.ok) {
            alert('Аренда завершена');
            loadAdminRentals();
        } else {
            alert('Ошибка завершения аренды');
        }
    } catch (error) {
        console.error('Ошибка завершения аренды:', error);
        alert('Ошибка соединения с сервером');
    }
}

// Закрытие модальных окон
window.onclick = function(event) {
    const modals = ['bookModal', 'rentModal', 'bookFormModal', 'authorModal', 'categoryModal'];
    modals.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
}
