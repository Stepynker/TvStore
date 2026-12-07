
const API_URL = '';

/*1. ЗАГРУЗКА КАТАЛОГА*/
async function loadCatalog() {
    const tvListContainer = document.getElementById('tv-list');
    if (!tvListContainer) return;

    tvListContainer.innerHTML = '<p>Загрузка каталога...</p>';
    tvListContainer.style.display = 'grid';
    tvListContainer.style.gridTemplateColumns = 'repeat(auto-fill, minmax(260px, 1fr))';
    tvListContainer.style.gap = '24px';
    try {
        const response = await fetch(`${API_URL}/api/tvs`);
        if (!response.ok) throw new Error('Ошибка загрузки каталога');

        const tvs = await response.json();
        tvListContainer.innerHTML = '';

        tvs.forEach(tv => {
            const card = document.createElement('article');
            card.className = 'card';
            card.innerHTML = `
                <img src="${tv.image_url}" alt="${tv.title}">
                <h3>${tv.title}</h3>
                <p>${tv.price.toLocaleString()} ₽ · Для комнаты ${tv.area}</p>
                <div class="card-actions">
                    <a href="item.html?id=${tv.id}" class="btn">Подробнее</a>
                    <button class="btn add-to-compare">Добавить к сравнению</button>
                </div>
            `;
            tvListContainer.appendChild(card);
        });

        applyCardStyles();
        setupCatalogFilter();
        setupComparison();
    } catch (error) {
        tvListContainer.innerHTML = '<p class="error">Не удалось загрузить каталог. Проверьте, запущен ли сервер.</p>';
        console.error('Ошибка загрузки каталога:', error);
    }
}

/* ===== 2. ВЫРАВНИВАНИЕ КАРТОЧЕК ===== */
function applyCardStyles() {
    const cards = document.querySelectorAll('.card');
    cards.forEach(card => {
        card.style.display = 'flex';
        card.style.flexDirection = 'column';
        card.style.height = '100%';

        const img = card.querySelector('img');
        if (img) {
            img.style.width = '100%';
            img.style.height = '200px';
            img.style.objectFit = 'cover';
            img.style.background = '#ffffff';
            img.style.borderRadius = '5px';
            img.style.marginBottom = '10px';
            img.style.flexShrink = '0';
        }

        const actions = card.querySelector('.card-actions');
        if (actions) {
            actions.style.marginTop = 'auto';
            actions.style.display = 'flex';
            actions.style.flexDirection = 'column';
            actions.style.gap = '10px';
            actions.style.paddingTop = '12px';
            actions.querySelectorAll('.btn').forEach(btn => {
                btn.style.width = '100%';
                btn.style.marginTop = '0';
                btn.style.textAlign = 'center';
            });
        }
    });
}

/* ===== 3. ЗАГРУЗКА ОДНОГО ТОВАРА ===== */
async function loadTVById() {
    const titleElement = document.getElementById('tv-title');
    if (!titleElement) return;

    const urlParams = new URLSearchParams(window.location.search);
    const tvId = urlParams.get('id') || 8;

    try {
        const response = await fetch(`${API_URL}/api/tvs/${tvId}`);
        if (!response.ok) throw new Error('Телевизор не найден');

        const tv = await response.json();

        document.getElementById('tv-title').textContent = tv.title;
        document.getElementById('tv-price').textContent = `${tv.price.toLocaleString()} ₽`;
        document.getElementById('tv-description').textContent = tv.description;

        const imageElement = document.getElementById('tv-image');
        imageElement.src = tv.image_url;
        imageElement.alt = tv.title;

        document.getElementById('tv-specs').innerHTML = `
            <li><strong>Диагональ:</strong> ${tv.diagonal} дюймов</li>
            <li><strong>Рекомендуемая площадь:</strong> ${tv.area}</li>
        `;

        loadCurrencyRates();
        setupComparison();
    } catch (error) {
        document.getElementById('tv-title').textContent = 'Телевизор не найден';
        console.error('Ошибка загрузки товара:', error);
    }
}

/* ===== 4. КУРСЫ ВАЛЮТ ===== */
function loadCurrencyRates() {
    const priceElement = document.getElementById('tv-price');
    const ratesElement = document.getElementById('currency-rates');
    if (!priceElement || !ratesElement) return;

    const rubPrice = parseFloat(priceElement.textContent.replace(/[^\d]/g, ''));
    if (isNaN(rubPrice)) return;

    const usdRate = 80.54;
    const eurRate = 90.24;

    ratesElement.innerHTML =
        '<p><strong>Курс ЦБ РФ:</strong> 1 USD = ' + usdRate + ' ₽, 1 EUR = ' + eurRate + ' ₽</p>' +
        '<p>Цена в долларах: <strong>$' + (rubPrice / usdRate).toFixed(2) + '</strong></p>' +
        '<p>Цена в евро: <strong>€' + (rubPrice / eurRate).toFixed(2) + '</strong></p>';
}

/* ===== 5. ПОДБОР ПО ПЛОЩАДИ ===== */
function selectTVByRoom() {
    const form = document.getElementById('room-form');
    if (!form) return;

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        const area = parseFloat(document.getElementById('room-area').value);
        const resultDiv = document.getElementById('tv-result');

        if (isNaN(area) || area <= 0) {
            resultDiv.innerHTML = '<p class="error">Введите корректную площадь (больше 0).</p>';
            return;
        }

        let diagonal, recommendation;
        if (area <= 10) { diagonal = '32 дюйма'; recommendation = 'Для маленькой комнаты или кухни.'; }
        else if (area <= 15) { diagonal = '40–43 дюйма'; recommendation = 'Оптимально для спальни.'; }
        else if (area <= 22) { diagonal = '50–55 дюймов'; recommendation = 'Для стандартной гостиной.'; }
        else if (area <= 30) { diagonal = '58–65 дюймов'; recommendation = 'Для просторной гостиной.'; }
        else { diagonal = '65+ дюймов'; recommendation = 'Для очень большой комнаты.'; }

        resultDiv.innerHTML = `
            <div class="result-box">
                <h3>Рекомендуемая диагональ: ${diagonal}</h3>
                <p>${recommendation}</p>
                <a href="catalog.html" class="btn">Посмотреть модели</a>
            </div>`;
    });
}

/* ===== 6. ВАЛИДАЦИЯ КОНТАКТОВ ===== */
function validateContactForm() {
    const form = document.getElementById('contact-form');
    if (!form) return;

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        let isValid = true;
        document.querySelectorAll('.field-error').forEach(el => el.remove());

        const nameInput = document.getElementById('contact-name');
        if (nameInput.value.trim().length < 2) {
            showError(nameInput, 'Имя должно содержать минимум 2 символа');
            isValid = false;
        }

        const emailInput = document.getElementById('contact-email');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())) {
            showError(emailInput, 'Введите корректный email');
            isValid = false;
        }

        const messageInput = document.getElementById('contact-message');
        if (messageInput.value.trim().length < 10) {
            showError(messageInput, 'Сообщение должно содержать минимум 10 символов');
            isValid = false;
        }

        if (isValid) {
            document.getElementById('form-result').innerHTML = '<p class="success">Спасибо! Сообщение отправлено.</p>';
            form.reset();
        }
    });
}

function showError(inputElement, message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'field-error';
    errorDiv.textContent = message;
    inputElement.parentNode.appendChild(errorDiv);
    inputElement.style.borderColor = '#e53e3e';
}

/* ===== 7. ФИЛЬТР КАТАЛОГА ===== */
function setupCatalogFilter() {
    const filterForm = document.getElementById('catalog-filter');
    if (!filterForm) return;

    const diagSelect = document.getElementById('filter-diag');
    const priceInput = document.getElementById('filter-price');

    function applyFilter() {
        const selectedDiag = diagSelect.value;
        const maxPrice = parseFloat(priceInput.value) || Infinity;

        document.querySelectorAll('.card').forEach(card => {
            const title = card.querySelector('h3').textContent;
            const priceText = card.querySelector('p').textContent;
            const priceMatch = priceText.match(/[\d\s]+/);
            const price = priceMatch ? parseFloat(priceMatch[0].replace(/\s/g, '')) : 0;

            const diagOk = selectedDiag === 'any' || title.includes(selectedDiag);
            card.style.display = (diagOk && price <= maxPrice) ? '' : 'none';
        });
    }

    diagSelect.addEventListener('change', applyFilter);
    priceInput.addEventListener('input', applyFilter);
    filterForm.addEventListener('submit', function (e) {
        e.preventDefault();
        applyFilter();
    });
}

/* ===== 8. СРАВНЕНИЕ ===== */
function getCardTitle(btn) {
    const card = btn.closest('.card') || btn.closest('.item-info');
    if (!card) return '';
    const h3 = card.querySelector('h3');
    if (h3) return h3.textContent;
    const h1 = document.getElementById('tv-title');
    return h1 ? h1.textContent : '';
}

function setupComparison() {
    let comparisonList = JSON.parse(localStorage.getItem('comparison')) || [];
    updateComparisonCounter();

    document.querySelectorAll('.add-to-compare').forEach(btn => {
        if (!btn.dataset.bound) {
            btn.dataset.bound = 'true';
            btn.addEventListener('click', function () {
                const title = getCardTitle(this);
                if (!title) return;

                if (comparisonList.includes(title)) {
                    alert('Этот товар уже добавлен к сравнению!');
                    return;
                }
                if (comparisonList.length >= 3) {
                    alert('Можно сравнить не более 3 товаров. Удалите один из списка.');
                    return;
                }

                comparisonList.push(title);
                localStorage.setItem('comparison', JSON.stringify(comparisonList));
                updateComparisonCounter();
                this.textContent = '✓ Добавлено';
                this.disabled = true;
            });
        }

        const title = getCardTitle(btn);
        if (comparisonList.includes(title)) {
            btn.textContent = '✓ Добавлено';
            btn.disabled = true;
        }
    });

    if (document.getElementById('compare-list')) {
        renderComparisonPage();
    }
}

function renderComparisonPage() {
    const container = document.getElementById('compare-list');
    if (!container) return;

    const localList = JSON.parse(localStorage.getItem('comparison')) || [];
    if (localList.length === 0) {
        container.innerHTML = '<p>Список сравнения пуст. <a href="catalog.html">Добавьте товары из каталога</a>.</p>';
        return;
    }

    fetch(`${API_URL}/api/tvs`)
        .then(r => {
            if (!r.ok) throw new Error('Сервер недоступен');
            return r.json();
        })
        .then(allTvs => {
            const tvs = allTvs.filter(tv => localList.includes(tv.title));
            buildComparisonTable(tvs, container);
        })
        .catch(err => {
            container.innerHTML = '<p class="error">Не удалось загрузить данные для сравнения. Проверьте сервер.</p>';
            console.error(err);
        });
}

function buildComparisonTable(tvs, container) {
    if (tvs.length === 0) {
        container.innerHTML = '<p>Список сравнения пуст. <a href="catalog.html">Добавьте товары из каталога</a>.</p>';
        return;
    }

    let html = '<h3>Выбранные товары:</h3><table class="comparison-table"><thead><tr><th>Характеристика</th>';
    tvs.forEach(tv => {
        const safeTitle = tv.title.replace(/"/g, '&quot;');
        html += `<th>${tv.title} <button class="remove-from-compare" data-title="${safeTitle}" title="Удалить из сравнения">×</button></th>`;
    });
    html += '</tr></thead><tbody>';

    const rows = [
        { label: 'Диагональ', key: 'diagonal' },
        { label: 'Площадь комнаты', key: 'area' },
        { label: 'Цена', key: 'price', format: v => `${v.toLocaleString()} ₽` }
    ];

    rows.forEach(row => {
        html += `<tr><td><strong>${row.label}</strong></td>`;
        tvs.forEach(tv => {
            const value = row.format ? row.format(tv[row.key]) : tv[row.key];
            html += `<td>${value}</td>`;
        });
        html += '</tr>';
    });

    html += '</tbody></table>';
    container.innerHTML = html;

    container.querySelectorAll('.remove-from-compare').forEach(btn => {
        btn.addEventListener('click', function () {
            removeFromComparison(this.dataset.title);
        });
    });
}

function removeFromComparison(title) {
    let list = JSON.parse(localStorage.getItem('comparison')) || [];
    list = list.filter(t => t !== title);
    localStorage.setItem('comparison', JSON.stringify(list));
    updateComparisonCounter();
    renderComparisonPage();
}

function updateComparisonCounter() {
    const counter = document.getElementById('compare-counter');
    if (counter) {
        const list = JSON.parse(localStorage.getItem('comparison')) || [];
        counter.textContent = list.length;
    }
}

/* ===== 9. РЕГИСТРАЦИЯ И ВХОД ===== */
async function handleRegister(event) {
    event.preventDefault();
    const username = document.getElementById('reg-username').value;
    const password = document.getElementById('reg-password').value;
    const resultDiv = document.getElementById('reg-result');

    try {
        const response = await fetch(`${API_URL}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Ошибка регистрации');
        resultDiv.innerHTML = `<p class="success">${data.message}. <a href="login.html">Войти</a></p>`;
    } catch (error) {
        resultDiv.innerHTML = `<p class="error">${error.message}</p>`;
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    const resultDiv = document.getElementById('login-result');

    try {
        const response = await fetch(`${API_URL}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Ошибка входа');

        localStorage.setItem('userId', data.user_id);
        localStorage.setItem('username', data.username);
        resultDiv.innerHTML = `<p class="success">Вход выполнен! Перенаправление...</p>`;
        setTimeout(() => { window.location.href = 'index.html'; }, 1500);
    } catch (error) {
        resultDiv.innerHTML = `<p class="error">${error.message}</p>`;
    }
}

function updateHeaderAuth() {
    const username = localStorage.getItem('username');
    const menu = document.querySelector('.menu');
    if (!menu) return;

    let authLi = document.getElementById('auth-menu-item');
    if (!authLi) {
        authLi = document.createElement('li');
        authLi.id = 'auth-menu-item';
        menu.appendChild(authLi);
    }

    if (username) {
        authLi.innerHTML = `
            <div class="profile-badge">
                <span class="profile-name">👤 ${username}</span>
                <a href="#" id="logout-btn" class="logout-link">Выйти</a>
            </div>`;

        document.getElementById('logout-btn').addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('username');
            localStorage.removeItem('userId');
            window.location.reload();
        });
    } else {
        authLi.innerHTML = `<a href="login.html">Войти</a>`;
    }
}

/* ===== 10. ЗАПУСК ===== */
document.addEventListener('DOMContentLoaded', function () {
    updateHeaderAuth();

    const regForm = document.getElementById('register-form');
    if (regForm) regForm.addEventListener('submit', handleRegister);

    const loginForm = document.getElementById('login-form');
    if (loginForm) loginForm.addEventListener('submit', handleLogin);

    loadCatalog();
    loadTVById();
    selectTVByRoom();
    validateContactForm();
    setupComparison();

    setTimeout(applyCardStyles, 100);
});