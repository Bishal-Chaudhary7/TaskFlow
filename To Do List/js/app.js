// State
let tasks = JSON.parse(localStorage.getItem('taskflow_tasks')) || [];
let currentFilter = 'all';
let currentPriorityFilter = 'all';
let currentCategoryFilter = null;
let editingTaskId = null;
let notifiedTasks = JSON.parse(localStorage.getItem('taskflow_notified')) || {};
let notificationInterval = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    updateGreeting();
    updateDateDisplay();
    renderTasks();
    updateStats();
    updateBadges();
    loadTheme();
    requestNotificationPermission();
    startNotificationChecker();

    // Set default date in modal
    document.getElementById('task-date').valueAsDate = new Date();
});

// ==================== NOTIFICATION SYSTEM ====================

function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
                showToast('success', 'Notifications Enabled', 'You will receive alerts for upcoming tasks');
            }
        });
    }
}

function startNotificationChecker() {
    // Check every minute
    notificationInterval = setInterval(checkDueTasks, 60000);
    // Also check immediately on load
    checkDueTasks();
}

function checkDueTasks() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    tasks.forEach(task => {
        if (task.completed) return;

        const taskDate = new Date(task.date);
        taskDate.setHours(0, 0, 0, 0);

        const diffTime = taskDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        // Notification keys
        const dueTodayKey = `due_today_${task.id}`;
        const dueTomorrowKey = `due_tomorrow_${task.id}`;
        const overdueKey = `overdue_${task.id}`;

        // Due today - notify once
        if (diffDays === 0 && !notifiedTasks[dueTodayKey]) {
            sendNotification(
                'Task Due Today',
                `"${task.title}" is due today!`,
                'warning'
            );
            notifiedTasks[dueTodayKey] = true;
        }

        // Due tomorrow - notify once
        if (diffDays === 1 && !notifiedTasks[dueTomorrowKey]) {
            sendNotification(
                'Task Due Tomorrow',
                `"${task.title}" is due tomorrow.`,
                'info'
            );
            notifiedTasks[dueTomorrowKey] = true;
        }

        // Overdue - notify once per day (using date as part of key)
        const todayStr = today.toISOString().split('T')[0];
        const overdueDailyKey = `${overdueKey}_${todayStr}`;
        if (diffDays < 0 && !notifiedTasks[overdueDailyKey]) {
            const daysOverdue = Math.abs(diffDays);
            sendNotification(
                'Task Overdue',
                `"${task.title}" is ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue!`,
                'error'
            );
            notifiedTasks[overdueDailyKey] = true;
        }
    });

    // Clean up old notifications and save
    cleanupOldNotifications();
    localStorage.setItem('taskflow_notified', JSON.stringify(notifiedTasks));
}

function sendNotification(title, body, type = 'info') {
    const iconMap = {
        info: 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/svgs/solid/bell.svg',
        warning: 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/svgs/solid/exclamation-triangle.svg',
        error: 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/svgs/solid/times-circle.svg',
        success: 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/svgs/solid/check-circle.svg'
    };

    const notification = new Notification(title, {
        body: body,
        icon: iconMap[type] || iconMap.info,
        badge: iconMap[type] || iconMap.info,
        tag: `taskflow-${Date.now()}`,
        requireInteraction: type === 'error',
        silent: false
    });

    notification.onclick = () => {
        window.focus();
        notification.close();
    };
}

function cleanupOldNotifications() {
    // Remove notification records for tasks that no longer exist
    const taskIds = new Set(tasks.map(t => t.id));
    const keysToDelete = [];

    Object.keys(notifiedTasks).forEach(key => {
        // Extract task ID from keys like "due_today_123" or "overdue_123_2024-01-01"
        const parts = key.split('_');
        const taskId = parts.length > 2 && parts[0] === 'overdue'
            ? parts.slice(1, -3).join('_') || parts[1]
            : parts.slice(2).join('_');

        if (!taskIds.has(taskId)) {
            keysToDelete.push(key);
        }
    });

    keysToDelete.forEach(key => delete notifiedTasks[key]);
}

// Reset notifications for a task (e.g., when date is updated)
function resetTaskNotifications(taskId) {
    Object.keys(notifiedTasks).forEach(key => {
        if (key.includes(taskId)) {
            delete notifiedTasks[key];
        }
    });
    localStorage.setItem('taskflow_notified', JSON.stringify(notifiedTasks));
}

// ==================== SIDEBAR / HAMBURGER ====================

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    sidebar.classList.toggle('active');
    overlay.classList.toggle('active');
    document.body.style.overflow = sidebar.classList.contains('active') ? 'hidden' : '';
}

// ==================== THEME ====================

function loadTheme() {
    const theme = localStorage.getItem('taskflow_theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeIcon(theme);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('taskflow_theme', next);
    updateThemeIcon(next);
}

function updateThemeIcon(theme) {
    const icon = document.getElementById('theme-icon');
    const text = document.getElementById('theme-text');
    const mobileIcon = document.getElementById('mobile-theme-icon');

    if (theme === 'dark') {
        if (icon) icon.className = 'fas fa-sun';
        if (text) text.textContent = 'Light Mode';
        if (mobileIcon) mobileIcon.className = 'fas fa-sun';
    } else {
        if (icon) icon.className = 'fas fa-moon';
        if (text) text.textContent = 'Dark Mode';
        if (mobileIcon) mobileIcon.className = 'fas fa-moon';
    }
}

// ==================== GREETING ====================

function updateGreeting() {
    const hour = new Date().getHours();
    let greeting = 'Good Morning!';
    if (hour >= 12 && hour < 17) greeting = 'Good Afternoon!';
    else if (hour >= 17) greeting = 'Good Evening!';
    document.getElementById('greeting').textContent = greeting;
}

function updateDateDisplay() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('date-display').textContent = new Date().toLocaleDateString('en-US', options);
}

// ==================== FILTERS ====================

function setFilter(filter) {
    currentFilter = filter;
    currentCategoryFilter = null;
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    document.querySelector(`[data-filter="${filter}"]`)?.classList.add('active');
    updateSectionTitle();
    renderTasks();
}

function setCategoryFilter(category) {
    currentCategoryFilter = category;
    currentFilter = 'category';
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    // Handle both click event and manual calls
    const target = event?.currentTarget;
    if (target) {
        target.classList.add('active');
    } else {
        // Find the button by onclick content for programmatic calls
        document.querySelectorAll('.nav-item').forEach(item => {
            if (item.getAttribute('onclick')?.includes(`'${category}'`)) {
                item.classList.add('active');
            }
        });
    }
    updateSectionTitle();
    renderTasks();
}

function setPriorityFilter(priority) {
    currentPriorityFilter = priority;
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[data-priority="${priority}"]`)?.classList.add('active');
    renderTasks();
}

function updateSectionTitle() {
    const titles = {
        'all': 'All Tasks',
        'today': "Today's Tasks",
        'upcoming': 'Upcoming Tasks',
        'completed': 'Completed Tasks',
        'category': currentCategoryFilter ? currentCategoryFilter.charAt(0).toUpperCase() + currentCategoryFilter.slice(1) + ' Tasks' : 'All Tasks'
    };
    document.getElementById('section-title').textContent = titles[currentFilter] || 'All Tasks';
}

// ==================== SEARCH ====================

function searchTasks() {
    renderTasks();
}

// ==================== TASK MANAGEMENT ====================

function getFilteredTasks() {
    let filtered = [...tasks];
    const searchTerm = document.getElementById('search-input').value.toLowerCase();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Apply filter
    switch (currentFilter) {
        case 'today':
            filtered = filtered.filter(t => {
                const d = new Date(t.date);
                d.setHours(0, 0, 0, 0);
                return d.getTime() === today.getTime() && !t.completed;
            });
            break;
        case 'upcoming':
            filtered = filtered.filter(t => {
                const d = new Date(t.date);
                d.setHours(0, 0, 0, 0);
                return d > today && !t.completed;
            });
            break;
        case 'completed':
            filtered = filtered.filter(t => t.completed);
            break;
        case 'category':
            filtered = filtered.filter(t => t.category === currentCategoryFilter);
            break;
        default:
            filtered = filtered.filter(t => !t.completed);
            // Also show completed at bottom for 'all'
            const completed = tasks.filter(t => t.completed);
            if (currentFilter === 'all') filtered = [...filtered, ...completed];
    }

    // Apply priority filter
    if (currentPriorityFilter !== 'all') {
        filtered = filtered.filter(t => t.priority === currentPriorityFilter);
    }

    // Apply search
    if (searchTerm) {
        filtered = filtered.filter(t =>
            t.title.toLowerCase().includes(searchTerm) ||
            (t.description && t.description.toLowerCase().includes(searchTerm))
        );
    }

    // Sort: pending first, then by date, then by priority
    return filtered.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        if (dateA.getTime() !== dateB.getTime()) return dateA - dateB;
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
}

function renderTasks() {
    const list = document.getElementById('task-list');
    const filtered = getFilteredTasks();

    if (filtered.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">
                    <i class="fas fa-clipboard-check"></i>
                </div>
                <h3>No tasks found</h3>
                <p>Get started by adding your first task above</p>
            </div>
        `;
        return;
    }

    list.innerHTML = filtered.map(task => {
        const isOverdue = !task.completed && new Date(task.date) < new Date(new Date().setHours(0, 0, 0, 0));
        const dateStr = formatDate(task.date);
        const priorityIcon = { high: 'fa-arrow-up', medium: 'fa-minus', low: 'fa-arrow-down' };

        return `
            <div class="task-item ${task.completed ? 'completed' : ''}" data-id="${task.id}">
                <div class="task-checkbox ${task.completed ? 'checked' : ''}" onclick="toggleComplete('${task.id}')">
                    <i class="fas fa-check"></i>
                </div>
                <div class="task-content">
                    <div class="task-text">${escapeHtml(task.title)}</div>
                    <div class="task-meta">
                        <span class="task-tag tag-${task.category}">${task.category}</span>
                        <span class="task-priority priority-${task.priority}">
                            <i class="fas ${priorityIcon[task.priority]}"></i>
                            ${task.priority}
                        </span>
                        <span class="task-date ${isOverdue ? 'overdue' : ''}">
                            <i class="fas fa-calendar"></i>
                            ${isOverdue ? 'Overdue: ' : ''}${dateStr}
                        </span>
                    </div>
                </div>
                <div class="task-actions">
                    <button class="action-btn" onclick="editTask('${task.id}')" title="Edit">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button class="action-btn delete" onclick="deleteTask('${task.id}')" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function formatDate(dateStr) {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    date.setHours(0, 0, 0, 0);

    if (date.getTime() === today.getTime()) return 'Today';
    if (date.getTime() === tomorrow.getTime()) return 'Tomorrow';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== QUICK ADD ====================

function handleQuickAdd(event) {
    if (event.key === 'Enter') quickAddTask();
}

function quickAddTask() {
    const input = document.getElementById('quick-add-input');
    const title = input.value.trim();
    if (!title) return;

    const task = {
        id: Date.now().toString(),
        title: title,
        description: '',
        date: new Date().toISOString().split('T')[0],
        priority: document.getElementById('quick-priority').value,
        category: document.getElementById('quick-category').value,
        completed: false,
        createdAt: new Date().toISOString()
    };

    tasks.push(task);
    saveTasks();
    input.value = '';
    renderTasks();
    updateStats();
    updateBadges();
    showToast('success', 'Task Added', 'Your new task has been created successfully');

    // Check immediately for notifications on new tasks
    checkDueTasks();
}

// ==================== MODAL ====================

function openModal(taskId = null) {
    editingTaskId = taskId;
    const modal = document.getElementById('modal');
    const title = document.getElementById('modal-title');
    const submit = document.getElementById('modal-submit');

    if (taskId) {
        const task = tasks.find(t => t.id === taskId);
        title.textContent = 'Edit Task';
        submit.textContent = 'Update Task';
        document.getElementById('task-id').value = task.id;
        document.getElementById('task-title').value = task.title;
        document.getElementById('task-desc').value = task.description || '';
        document.getElementById('task-date').value = task.date;
        document.getElementById('task-priority').value = task.priority;
        document.getElementById('task-category').value = task.category;
    } else {
        title.textContent = 'Add New Task';
        submit.textContent = 'Add Task';
        document.getElementById('task-form').reset();
        document.getElementById('task-id').value = '';
        document.getElementById('task-date').valueAsDate = new Date();
    }

    modal.classList.add('active');
}

function closeModal() {
    document.getElementById('modal').classList.remove('active');
    editingTaskId = null;
}

function handleFormSubmit(event) {
    event.preventDefault();

    const title = document.getElementById('task-title').value.trim();
    const description = document.getElementById('task-desc').value.trim();
    const date = document.getElementById('task-date').value;
    const priority = document.getElementById('task-priority').value;
    const category = document.getElementById('task-category').value;

    if (editingTaskId) {
        const task = tasks.find(t => t.id === editingTaskId);
        const oldDate = task.date;

        task.title = title;
        task.description = description;
        task.date = date;
        task.priority = priority;
        task.category = category;

        // Reset notifications if date changed
        if (oldDate !== date) {
            resetTaskNotifications(editingTaskId);
        }

        showToast('info', 'Task Updated', 'Your task has been updated successfully');
    } else {
        const task = {
            id: Date.now().toString(),
            title,
            description,
            date,
            priority,
            category,
            completed: false,
            createdAt: new Date().toISOString()
        };
        tasks.push(task);
        showToast('success', 'Task Added', 'Your new task has been created successfully');
    }

    saveTasks();
    closeModal();
    renderTasks();
    updateStats();
    updateBadges();

    // Check for new notifications
    checkDueTasks();
}

// ==================== TASK ACTIONS ====================

function toggleComplete(id) {
    const task = tasks.find(t => t.id === id);
    task.completed = !task.completed;
    saveTasks();
    renderTasks();
    updateStats();
    updateBadges();

    if (task.completed) {
        showToast('success', 'Task Completed', 'Great job! Keep it up!');
        // Clear notifications for completed tasks
        resetTaskNotifications(id);
    } else {
        // Re-check notifications if un-completed
        checkDueTasks();
    }
}

function editTask(id) {
    openModal(id);
}

function deleteTask(id) {
    const item = document.querySelector(`[data-id="${id}"]`);
    item.classList.add('removing');

    setTimeout(() => {
        tasks = tasks.filter(t => t.id !== id);
        // Clean up notifications for deleted task
        resetTaskNotifications(id);
        saveTasks();
        renderTasks();
        updateStats();
        updateBadges();
        showToast('error', 'Task Deleted', 'Task has been removed from your list');
    }, 300);
}

// ==================== STATS & BADGES ====================

function updateStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    document.getElementById('stat-total').textContent = tasks.length;
    document.getElementById('stat-pending').textContent = tasks.filter(t => !t.completed).length;
    document.getElementById('stat-completed').textContent = tasks.filter(t => t.completed).length;
    document.getElementById('stat-overdue').textContent = tasks.filter(t => {
        const d = new Date(t.date);
        d.setHours(0, 0, 0, 0);
        return !t.completed && d < today;
    }).length;
}

function updateBadges() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    document.getElementById('badge-all').textContent = tasks.filter(t => !t.completed).length;
    document.getElementById('badge-today').textContent = tasks.filter(t => {
        const d = new Date(t.date);
        d.setHours(0, 0, 0, 0);
        return d.getTime() === today.getTime() && !t.completed;
    }).length;
    document.getElementById('badge-upcoming').textContent = tasks.filter(t => {
        const d = new Date(t.date);
        d.setHours(0, 0, 0, 0);
        return d > today && !t.completed;
    }).length;
    document.getElementById('badge-completed').textContent = tasks.filter(t => t.completed).length;
}

// ==================== STORAGE ====================

function saveTasks() {
    localStorage.setItem('taskflow_tasks', JSON.stringify(tasks));
}

// ==================== TOAST ====================

function showToast(type, title, message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const iconMap = { success: 'fa-check', error: 'fa-trash', info: 'fa-pen', warning: 'fa-exclamation-triangle' };

    toast.innerHTML = `
        <div class="toast-icon"><i class="fas ${iconMap[type] || 'fa-info'}"></i></div>
        <div class="toast-content">
            <div class="toast-title">${title}</div>
            <div class="toast-message">${message}</div>
        </div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(20px)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ==================== EVENT LISTENERS ====================

// Close modal on overlay click
document.getElementById('modal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modal')) closeModal();
});

// Escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeModal();
        // Also close sidebar on mobile
        const sidebar = document.getElementById('sidebar');
        if (sidebar.classList.contains('active')) {
            toggleSidebar();
        }
    }
});

// Handle window resize
window.addEventListener('resize', () => {
    if (window.innerWidth >= 768) {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        sidebar.classList.remove('active');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
    }
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (notificationInterval) {
        clearInterval(notificationInterval);
    }
});