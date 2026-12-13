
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

        const data = await response.json();
        const tvs = Array.isArray(data) ? data : data.tvs;
        tvListContainer.innerHTML = '';

        tvs.forEach(tv => {
            const card = document.createElement('article');
            card.className = 'card';

            const img = document.createElement('img');
            img.src = tv.image_url;
            img.alt = tv.title;

            const h3 = document.createElement('h3');
            h3.textContent = tv.title;  // безопасно!

            const p = document.createElement('p');
            p.textContent = `${tv.price.toLocaleString()} ₽ · Для комнаты ${tv.area}`;

            const actions = document.createElement('div');
            actions.className = 'card-actions';

            const link = document.createElement('a');
            link.href = `item.html?id=${tv.id}`;
            link.className = 'btn';
            link.textContent = 'Подробнее';

            const btn = document.createElement('button');
            btn.className = 'btn add-to-compare';
            btn.textContent = 'Добавить к сравнению';
            btn.dataset.tvId = tv.id;
            btn.addEventListener('click', () => addToCompare(tv.id));

            actions.appendChild(link);
            actions.appendChild(btn);
            card.appendChild(img);
            card.appendChild(h3);
            card.appendChild(p);
            card.appendChild(actions);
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
    const tvId = urlParams.get('id');

    if (!tvId) {
        document.getElementById('tv-title').textContent = 'Телевизор не выбран';
        document.getElementById('tv-price').textContent = '';
        document.getElementById('tv-description').textContent = 'Укажите ID товара в адресе: item.html?id=...';
        return;
    }

    try {
        const response = await fetch(`/api/tvs/${tvId}`);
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
        document.getElementById('tv-price').textContent = '';
        document.getElementById('tv-description').textContent = 'Проверьте правильность ID товара.';
    }
}
/* ===== 4. КУРСЫ ВАЛЮТ ===== */
async function loadCurrencyRates() {
    const priceElement = document.getElementById('tv-price');
    const ratesElement = document.getElementById('currency-rates');
    if (!priceElement || !ratesElement) return;
    
    const rubPrice = parseFloat(priceElement.textContent.replace(/[^\d]/g, ''));
    if (isNaN(rubPrice)) return;
    
    ratesElement.innerHTML = '<p>Загрузка курсов...</p>';
    
    try {
        const resp = await fetch('/api/exchange-rate');
        if (!resp.ok) throw new Error('Ошибка');
        const data = await resp.json();
        
        ratesElement.innerHTML = `
            <p><strong>Курс ЦБ РФ:</strong> 1 USD = ${data.usd.toFixed(2)} ?, 1 EUR = ${data.eur.toFixed(2)} ?</p>
            <p>Цена в долларах: <strong>$${(rubPrice / data.usd).toFixed(2)}</strong></p>
            <p>Цена в евро: <strong>€${(rubPrice / data.eur).toFixed(2)}</strong></p>
        `;
    } catch (e) {
        ratesElement.innerHTML = '<p class="error">Не удалось загрузить курс валют</p>';
    }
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

        let diagonal;
        if (area <= 10) diagonal = '32';
        else if (area <= 15) diagonal = '43';
        else if (area <= 22) diagonal = '50';
        else if (area <= 30) diagonal = '55';
        else diagonal = '65';

        // Передаём диагональ в каталог через query
        resultDiv.innerHTML = `
            <div class="result-box">
                <h3>Рекомендуемая диагональ: ${diagonal} дюймов</h3>
                <a href="catalog.html?diag=${diagonal}" class="btn">Посмотреть модели</a>
            </div>`;
    });
}

/* ===== 6. ВАЛИДАЦИЯ КОНТАКТОВ ===== */
function validateContactForm() {
    const form = document.getElementById('contact-form');
    if (!form) return;

    form.addEventListener('submit', async function (event) {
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
            try {
                const resp = await fetch('/api/contacts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: nameInput.value.trim(),
                        email: emailInput.value.trim(),
                        message: messageInput.value.trim()
                    })
                });
                if (!resp.ok) throw new Error('Ошибка отправки');
                document.getElementById('form-result').innerHTML = '<p class="success">Спасибо! Сообщение отправлено.</p>';
                form.reset();
            } catch (e) {
                document.getElementById('form-result').innerHTML = '<p class="error">Ошибка отправки. Попробуйте позже.</p>';
            }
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

    async function applyFilter() {
        const diag = diagSelect.value;
        const maxPrice = priceInput.value ? parseInt(priceInput.value) : null;

        // Обновляем URL (пункт "Добавить 3")
        const params = new URLSearchParams();
        if (diag && diag !== 'any') params.set('diag', diag);
        if (maxPrice) params.set('max_price', maxPrice);
        const qs = params.toString();
        history.replaceState(null, '', 'catalog.html' + (qs ? '?' + qs : ''));

        // Запрашиваем с сервера
        const url = `/api/tvs?${qs}`;
        try {
            const resp = await fetch(url);
            const data = await resp.json();
            renderCatalog(data.tvs);
        } catch (e) {
            console.error(e);
        }
    }

    diagSelect.addEventListener('change', applyFilter);
    priceInput.addEventListener('input', applyFilter);
    filterForm.addEventListener('submit', (e) => { e.preventDefault(); applyFilter(); });

    // Читаем параметры из URL при загрузке
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('diag')) diagSelect.value = urlParams.get('diag');
    if (urlParams.get('max_price')) priceInput.value = urlParams.get('max_price');
    if (urlParams.toString()) applyFilter();
}

function renderCatalog(tvs) {
    const tvListContainer = document.getElementById('tv-list');
    if (!tvListContainer) return;

    tvListContainer.innerHTML = '';
    tvListContainer.style.display = 'grid';
    tvListContainer.style.gridTemplateColumns = 'repeat(auto-fill, minmax(260px, 1fr))';
    tvListContainer.style.gap = '24px';

    tvs.forEach(tv => {
        const card = document.createElement('article');
        card.className = 'card';
        card.innerHTML = `
            <img src="${tv.image_url}" alt="">
            <h3></h3>
            <p></p>
            <div class="card-actions">
                <a href="item.html?id=${tv.id}" class="btn">Подробнее</a>
                <button class="btn add-to-compare" data-tv-id="${tv.id}">Добавить к сравнению</button>
            </div>
        `;
        // Безопасная вставка текста (пункт 6)
        card.querySelector('h3').textContent = tv.title;
        card.querySelector('p').textContent = `${tv.price.toLocaleString()} ₽ · Для комнаты ${tv.area}`;
        card.querySelector('img').alt = tv.title;
        tvListContainer.appendChild(card);
    });

    applyCardStyles();
    setupComparison();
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
            btn.addEventListener('click', async function () {
                const tvId = parseInt(this.dataset.tvId);
                if (!tvId) return;

                const userId = parseInt(localStorage.getItem('userId'));
                if (!userId) {
                    alert('Войдите в систему, чтобы добавлять в сравнение');
                    return;
                }

                if (comparisonList.includes(tvId)) {
                    alert('Этот товар уже добавлен к сравнению!');
                    return;
                }
                if (comparisonList.length >= 3) {
                    alert('Можно сравнить не более 3 товаров. Удалите один из списка.');
                    return;
                }

                try {
                    const resp = await fetch('/api/comparisons', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ user_id: userId, tv_id: tvId })
                    });
                    
                    if (!resp.ok) {
                        const data = await resp.json();
                        throw new Error(data.detail || 'Ошибка');
                    }

                    comparisonList.push(tvId);
                    localStorage.setItem('comparison', JSON.stringify(comparisonList));
                    updateComparisonCounter();
                    this.textContent = '? Добавлено';
                    this.disabled = true;
                } catch (e) {
                    alert(e.message);
                }
            });
        }

        const tvId = parseInt(btn.dataset.tvId);
        if (comparisonList.includes(tvId)) {
            btn.textContent = '? Добавлено';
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

    const userId = parseInt(localStorage.getItem('userId'));
    if (!userId) {
        container.innerHTML = '<p>Войдите в систему, чтобы видеть список сравнения.</p>';
        return;
    }

    const localList = JSON.parse(localStorage.getItem('comparison')) || [];
    if (localList.length === 0) {
        container.innerHTML = '<p>Список сравнения пуст. <a href="catalog.html">Добавьте товары из каталога</a>.</p>';
        return;
    }

    fetch(`/api/comparisons/${userId}`)
        .then(r => {
            if (!r.ok) throw new Error('Сервер недоступен');
            return r.json();
        })
        .then(tvs => {
            buildComparisonTable(tvs, container, userId);
        })
        .catch(err => {
            container.innerHTML = '<p class="error">Не удалось загрузить данные для сравнения. Проверьте сервер.</p>';
            console.error(err);
        });
}

function buildComparisonTable(tvs, container, userId) {
    if (tvs.length === 0) {
        container.innerHTML = '<p>Список сравнения пуст. <a href="catalog.html">Добавьте товары из каталога</a>.</p>';
        return;
    }

    let html = '<h3>Выбранные товары:</h3><table class="comparison-table"><thead><tr><th>Характеристика</th>';
    tvs.forEach(tv => {
        const safeTitle = tv.title.replace(/"/g, '&quot;');
        html += `<th>${tv.title} <button class="remove-from-compare" data-tv-id="${tv.id}" data-user-id="${userId}" title="Удалить из сравнения">*</button></th>`;
    });
    html += '</tr></thead><tbody>';

    const rows = [
        { label: 'Диагональ', key: 'diagonal' },
        { label: 'Площадь комнаты', key: 'area' },
        { label: 'Цена', key: 'price', format: v => `${v.toLocaleString()} ?` }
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
        btn.addEventListener('click', async function () {
            const tvId = parseInt(this.dataset.tvId);
            const userId = parseInt(this.dataset.userId);
            await removeFromComparison(userId, tvId);
        });
    });
}

async function removeFromComparison(userId, tvId) {
    try {
        const resp = await fetch(`/api/comparisons/${userId}/${tvId}`, {
            method: 'DELETE'
        });
        if (!resp.ok) throw new Error('Ошибка удаления');
        
        let list = JSON.parse(localStorage.getItem('comparison')) || [];
        list = list.filter(id => id !== tvId);
        localStorage.setItem('comparison', JSON.stringify(list));
        updateComparisonCounter();
        renderComparisonPage();
    } catch (e) {
        alert(e.message);
    }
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
        authLi.innerHTML = '';
        const badge = document.createElement('div');
        badge.className = 'profile-badge';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'profile-name';
        nameSpan.textContent = `👤 ${username}`;  // безопасно!

        const logoutLink = document.createElement('a');
        logoutLink.href = '#';
        logoutLink.className = 'logout-link';
        logoutLink.textContent = 'Выйти';
        logoutLink.addEventListener('click', (e) => {
            e.preventDefault();
            fetch('/api/logout', { method: 'POST' }).finally(() => {
                localStorage.removeItem('username');
                localStorage.removeItem('userId');
                window.location.reload();
            });
        });

        badge.appendChild(nameSpan);
        badge.appendChild(logoutLink);
        authLi.appendChild(badge);
    } else {
        authLi.innerHTML = '<a href="login.html">Войти</a>';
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
function filterTvs(tvs, filters) {
    return tvs.filter(tv => {
        const diagOk = !filters.diagonal || filters.diagonal === 'any' || tv.diagonal === filters.diagonal;
        const priceOk = filters.maxPrice == null || isNaN(filters.maxPrice) || tv.price <= filters.maxPrice;
        return diagOk && priceOk;
    });
}
function mergeComparisons(localIds, serverIds, limit = 3) {
    // Убираем дубли и неположительные
    const cleanServer = [...new Set(serverIds)].filter(id => id > 0);
    const cleanLocal = [...new Set(localIds)].filter(id => id > 0);

    // Начинаем с серверных
    const result = [...cleanServer];
    const toUpload = [];

    // Добавляем локальные, которых нет на сервере
    for (const id of cleanLocal) {
        if (result.length >= limit) break;
        if (!result.includes(id)) {
            result.push(id);
            toUpload.push(id);
        }
    }

    return { ids: result, toUpload };
}
window.addToCompare = async function(tvId) {
    const userId = parseInt(localStorage.getItem('userId'));
    if (!userId) {
        alert('Войдите в систему, чтобы добавлять в сравнение');
        return;
    }
    
    try {
        const resp = await fetch('/api/comparisons', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user_id: userId, tv_id: tvId })
        });
        
        if (!resp.ok) {
            const data = await resp.json();
            throw new Error(data.detail || 'Ошибка');
        }
        
        let list = JSON.parse(localStorage.getItem('comparison')) || [];
        if (!list.includes(tvId)) {
            list.push(tvId);
            localStorage.setItem('comparison', JSON.stringify(list));
        }
        updateComparisonCounter();
        alert('Телевизор добавлен к сравнению');
    } catch (e) {
        alert(e.message);
    }
};